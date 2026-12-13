---
title: "WebGPUで動作するvanity minerを作った"
createdAt: "2026-12-12"
emoji: "⛏️"
category: "tech"
tags:
  - Nostr
  - WebGPU
---

> 実装はAIが90%程度行いましたが、この記事は100%人間が書いています

## はじめに

[Nostr](https://github.com/nostr-protocol/nostr)という分散型SNSのプロトコルをご存知でしょうか?
このSNS(というよりプロトコル)は個人の識別に公開鍵と秘密鍵を利用しますが、このとき公開鍵の先頭部分に好きな文字の並びが来るような公開鍵を探すソフトウェア(vanity miner)があります。
今回はWebGPUへの入門として、これを作ったので紹介します

## できたもの

- Web版: https://tunamaguro.github.io/vanity-mining-webgpu/
- CLI版: https://github.com/tunamaguro/vanity-mining-webgpu/releases

実装にはWebGPUを使ったので、ブラウザでもCLIでも動きます。参考までに、私の環境で試した結果を載せます

- Desktopの場合(RTX 4080)

<details>
<summary>クリックして展開</summary>
<img src="/article/2026/nostr-vanity-miner/rtx4080-miner.gif" alt="RTX4080動作デモ" style="max-width:100%;max-height:600px;width:auto;height:auto;" loading="lazy">
</details>

- スマートフォンの場合(Adreno 619L)

<details>
<summary>クリックして展開</summary>
<p>5分ほどかかります。</p>
<video controls playsinline preload="none" style="max-width:100%;max-height:600px;" src="/article/2026/nostr-vanity-miner/adreno-miner.mp4"></video>
</details>

デスクトップ向けに最適化したのでスマートフォンでの速度が出てないですが、それでも4.3M key/secは出ており6文字のプレフィックスなら5分ほどで見つかります

## 公開鍵とVanity Address

Nostrでは各ユーザを公開鍵で識別し、公開鍵をbech32という形式で符号化した文字列が、ユーザのIDに相当します。適当に1個作ると、次のような形になります

```txt
npub1ud0dkkvpx7l673lw43y9j59zffjvh7z0v3kllvew3llsus4c760svutq67
```

`npub1`までは固定で、後ろの58文字のうち先頭52文字が公開鍵（32バイトのx座標）を、末尾6文字が誤り検出用のチェックサムを表します。このフォーマットは[NIP-19](https://github.com/nostr-protocol/nips/blob/master/19.md)で定義されています。
基本的に`npub1`の後ろ側はランダムで意味のある文字列ではないのですが、その中で意図的に特定の文字列を含んだ物はVanity Addressと呼びます。
秘密鍵から公開鍵は簡単に計算できますが、逆に公開鍵から秘密鍵を求めるのは現実的な時間ではできません。そのため、望みのVanity Addressを得るには、秘密鍵を次々に作って公開鍵を計算し、パターンに合うか確かめるしかありません。
この探索の通称をVanity Mining、それを行うソフトウェアをVanity Minerと呼びます

## 探索速度

今回作った[vanity-mining-webgpu](https://github.com/tunamaguro/vanity-mining-webgpu)と既存実装の[rana](https://github.com/grunch/rana)と速度を比較します

| 名前                 | ハード                   | 速度          |
| -------------------- | ------------------------ | ------------- |
| rana                 | i7-13700K                | 0.8M key/sec   |
| vanity-mining-webgpu | i7-13700K (llvmpipe)     | 540M key/sec  |
| vanity-mining-webgpu | UHD Graphics 770(vulkan) | 283M  key/sec |
| vanity-mining-webgpu | RTX 4080(vulkan)         | 21G  key/sec  |

既存実装に比べてCPU,GPUを使ったどの場合でも速くなっています

## 実装について

WGSLの学習が目的だったため楕円曲線暗号の部分の初期バージョンは手動で実装を行いました。それ以外のCLIやWeb向けの実装はClaude Codeが主に実装しました。
このときは素朴な実装だったため、RTX4080で6.6M key/sec程度でした。その後プロファイリングしながら最適化を行い、21G key/secほど出るようになりました。
これくらいの速度だと`npub1tunamagur0...`という10文字のプレフィックスを12時間程度で見つけられる計算です

同じGPUで約4000倍も変わった理由のうち大きいのは、鍵1つを調べるための計算を減らしたことです。
初期の実装は、鍵1つごとに有限体の逆元を1回ずつ計算していました。逆元1回は乗算500回ほどかかる重い処理で、これが全体のボトルネックでした。
効果がもっとも大きかったのは、逆元をまとめて計算する工夫です。各スレッドは点Pから$$P+G,P+2G…$$と続けて点を作るので、必要な逆元も複数個そろいます。
そこで複数の逆元をまとめて計算し高速化するテクニックを採用しました([参考](https://zenn.dev/herumi/articles/multi-inverse-of-ff))。
これによって速度が6.63 -> 139.2M key/secと約21倍になりました。ほかの最適化については[PR](https://github.com/tunamaguro/vanity-mining-webgpu/pulls?q=is%3Apr+state%3Aclosed)や[参考資料](#参考)をご覧ください。

最適化の過程では、Claude Codeが非常に役立ちました。最適化は「計測」「改善」「効果の測定」というサイクルを繰り返す形で進めましたが、計測周りはどうしても手間がかかります。
今回は計測結果とコードを読んで思いついた改善案をひたすらClaude Codeが検証し、効果のあるものを選別してくれました。方法検討を自分が行い、寝て起きたら検証が終わっているという形で非常に良い体験だったと思います。
途中からはClaude Codeに丸投げする形でも作業を続けてくれていたので、ハードにあった最適化というのがやりやすい時代になったのだと感じました

## 感想

シェーダー系の言語を触ったことがなかったのでどんなものかと思っていましたが、WGSLは想像以上に書きやすい言語でした。
ただ、私のスキル不足や異なるGPUに対応する都合上100%の性能を引き出しきれなかったのを悔しく思っています。次書くことがあれば、なんとか工夫してもっと速くできるようにしたいです。

<details>
<summary>性能を引き出しきれていないことについての蛇足</summary>

たとえば[nvidiaのPTXはi32 x i32 = i64の演算に対応している](https://docs.nvidia.com/cuda/parallel-thread-execution/index.html#integer-arithmetic-instructions-mul)のですが[WGSLが32bit整数までしか存在しない](https://www.w3.org/TR/WGSL/#integer-types)ため、ソフトウェア的に実装しています。
cudaだとこの辺まで詳しくプロファイルを取って最適化できるので、抽象化の辛さがあります。
WebGPUに対応するハードを増やすために致し方ない感じはしますが、どうしても限界を求めたくなります

</details>

## 参考

計算周りの最適化について[herumi](https://x.com/herumi)氏の資料が非常に学びになりました。ありがとうございます

- [Batch Processing Algorithm for Elliptic Curve Operations and Its AVX-512 Implementation](https://speakerdeck.com/herumi/batch-processing-algorithm-for-elliptic-curve-operations-and-its-avx-512-implementation)
- [楕円曲線暗号のPythonによる実装その1（有限体とECDH鍵共有）](https://zenn.dev/herumi/articles/sd202203-ecc-1)
- [多倍長整数の実装1（C/C++）](https://zenn.dev/herumi/articles/bitint-01-cpp)
- [有限体の実装1（加算）](https://zenn.dev/herumi/articles/finite-field-01-add)
- [楕円曲線暗号のための数学1（射影座標）](https://zenn.dev/herumi/articles/projective-coordinate)
- [有限体の複数の元の逆数を一度に求める高速な方法](https://zenn.dev/herumi/articles/multi-inverse-of-ff)
