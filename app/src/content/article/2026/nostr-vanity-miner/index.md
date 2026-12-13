---
title: "WebGPUで動作するvanity minerを作った"
createdAt: "2026-12-12"
emoji: "⛏️"
category: "tech"
tags:
  - Nostr
  - WebGPU
---

この記事は [数値計算 Advent Calendar 2026](https://qiita.com/advent-calendar/2026/numerical_calculation) 16日目の記事です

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

| 名前                 | ハード                   | 速度         |
| -------------------- | ------------------------ | ------------ |
| rana                 | i7-13700K                | 0.8M key/sec |
| vanity-mining-webgpu | i7-13700K (llvmpipe)     | 540M key/sec |
| vanity-mining-webgpu | UHD Graphics 770(vulkan) | 283M key/sec |
| vanity-mining-webgpu | RTX 4080(vulkan)         | 21G  key/sec |

既存実装に比べてCPU,GPUを使ったどの場合でも速くなっています

## 実装について

WGSLの学習が目的だったため楕円曲線暗号の部分の初期バージョンは手動で実装を行いました。それ以外のCLIやWeb向けの実装はClaude Codeが主に実装しました。
このときは素朴な実装だったため、RTX4080で6.6M key/sec程度でした。その後プロファイリングしながら最適化を行い、21G key/secほど出るようになりました。
これくらいの速度だと`npub1tunamagur0...`という10文字のプレフィックスを15時間程度で見つけられる計算です

最適化の過程では、Claude Codeが非常に役立ちました。最適化は「計測」「改善」「効果の測定」というサイクルを繰り返す形で進めましたが、計測周りはどうしても手間がかかります。
今回は計測結果とコードを読んで思いついた改善案をひたすらClaude Codeが検証し、効果のあるものを選別してくれました。方法検討を自分が行い、寝て起きたら検証が終わっているという形で非常に良い体験だったと思います。
途中からはClaude Codeに丸投げする形でも作業を続けてくれていたので、ハードにあった最適化というのがやりやすい時代になったのだと感じました

## 最適化について

初期実装と比較すると6.6M key/secから21G key/secなので圧倒的に速くなりました。ここでの最適化の工夫を簡単に紹介します。

[初期実装](https://github.com/tunamaguro/vanity-mining-webgpu/blob/c30860d/crates/vanity-core/src/shaders/search.wgsl#L46-L68)から鍵を探している部分を抜き出すと次のようになっています。
`points`には各スレッドが探索を開始する公開鍵が入っており、自分のスレッド番号が`id.x`なので`points[id.x]`を取り出して`p`とします。
楕円曲線の生成元を`G`、1回のdispatchで1スレッドが調べる鍵の数を`params.steps`としています

```wgsl
    var p = points[id.x];
    for (var i = 0u; i < params.steps; i++) {
        // x座標からnpubを作り、指定したパターンと一致するか調べる
        let group = matching_group(npub_chars(p.x));
        if group != NO_MATCH {
            // 探索結果の記録(省略)
        }
        // 一致したかどうかにかかわらず次の公開鍵を計算する
        p = point_add(p, G);
    }
    points[id.x] = p;
```

公開鍵をnpubに変換して探している文字列と一致するか調べ、次の公開鍵を計算するというのを繰り返しています。最後に`p`を書き戻しておくことで、次に実行したときは続きから探索できます。
なぜ`G`を足すと次の公開鍵が計算できるのかというと、秘密鍵を $k$ 、対応する公開鍵を $P$ としたとき $P=kG$ なので、秘密鍵を1増やしたものに対応する公開鍵は

$$
(k+1)G=kG+G=P+G
$$

となるためです。以降、コード中の`p`を数式では $P$ と書きます

### 逆元をまとめて計算する

ここで楕円曲線上の加算`point_add`の重さが問題になります。たとえば[初期実装](https://github.com/tunamaguro/vanity-mining-webgpu/blob/c30860d82371742557fb678d9917a937fd112831/crates/vanity-core/src/shaders/point.wgsl#L27-L40)では次の計算を行っています。
足し合わせる2点を $P=(x_P,y_P), Q=(x_Q,y_Q)$ とします。探索ループの`point_add(p, G)`では $Q$ が生成元 $G$ です。
`fe_sub`、`fe_mul`、`fe_sqr`、`fe_inv`はそれぞれ有限体上で引き算、掛け算、2乗、逆元の計算を行う関数です。

```wgsl
// p.x != q.x として計算
fn point_add(p: Point, q: Point) -> Point {
    let y_sub = fe_sub(q.y, p.y);
    let x_sub = fe_sub(q.x, p.x);
    let L = fe_mul(y_sub, fe_inv(x_sub));
    
    var x3 = fe_sqr(L);
    x3 = fe_sub(x3, p.x);
    x3 = fe_sub(x3, q.x);

    var y3 = fe_mul(L, fe_sub(p.x, x3));
    y3 = fe_sub(y3, p.y);
    return Point(x3, y3);
}
```

このうち最初の3行で2点を通る直線の傾き`L`を求め、残りの部分で足し算の結果のx座標`x3`とy座標`y3`を求めています。
傾きを求める部分だけ数式で書くと

$$
L=\frac{y_Q-y_P}{x_Q-x_P}=(y_Q-y_P)(x_Q-x_P)^{-1}
$$

となります。要するにy座標の差をx座標の差で割っているだけですが、有限体上で割り算をするために分母の逆元を求める必要があり、この`fe_inv`が非常に重いです。
どのくらい重いのか[実装](https://github.com/tunamaguro/vanity-mining-webgpu/blob/c30860d82371742557fb678d9917a937fd112831/crates/vanity-core/src/shaders/field.wgsl#L108-L138)を見てみます。
有限体の計算で使う素数を $m$ 、逆元を求めたい値を $a$ とします。`point_add`の場合は $a=x_Q-x_P$ で、コード中の`x_sub`にあたります。
フェルマーの小定理を使うと $a^{-1}\equiv a^{m-2}\pmod m$ となります。

[初期実装](https://github.com/tunamaguro/vanity-mining-webgpu/blob/c30860d82371742557fb678d9917a937fd112831/crates/vanity-core/src/shaders/field.wgsl#L123-L138)では256bitの符号なし整数を`u32`を8個並べた配列(U256)で表しており、`P_2`には $m-2$ が入っています。
あとは掛ける値を`base`、計算結果を`r`として、P_2を下位から32bitずつ`pi`に取り出し、さらに1bitずつ`pj`に取り出します。
この計算は[要するに$a$の2倍を繰り返し$a^{m-2}$へ高速に近づける操作](https://zenn.dev/herumi/articles/extension-field-of-f2-impl#%E5%A4%9A%E9%A0%85%E5%BC%8F%E3%81%AE%E4%B9%97%E7%AE%97)です

```wgsl
// The inverse of a, as a^(p - 2) mod p (Fermat's little theorem). fe_inv(0) = 0.
fn fe_inv(a: U256) -> U256 {
    var base = a;
    var r = U256(1, 0, 0, 0, 0, 0, 0, 0);
    for (var i = 0u; i < 8; i++) {
        let pi = P_2[i];
        for (var j = 0u; j < 32; j++) {
            let pj = (pi >> j) & 0x1;
            if pj == 1 {
                r = fe_mul(r, base);
            }
            base = fe_sqr(base);
        }
    }
    return r;
}
```

内側のループは $8 \times 32=256$ 回実行されるので、`fe_sqr`は256回呼ばれます。`fe_mul`の方は`pj`が1のときだけなのですが、[実際に使っている値](https://github.com/tunamaguro/vanity-mining-webgpu/blob/c30860d82371742557fb678d9917a937fd112831/crates/vanity-core/src/shaders/field.wgsl#L118-L121)を見てみると

```wgsl
const P_2 = U256(
    0xfffffc2du, 0xfffffffeu, 0xffffffffu, 0xffffffffu,
    0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu,
);
```

2進数にするとほとんど1です。数えてみると256bit中249bitが1でした。
しかもこのときの`fe_sqr(a)`は中で`fe_mul(a, a)`を呼んでいるだけなので、次の公開鍵を1個計算するために逆元の部分だけで $256+249=505$ 回も乗算を行っていたことになります

幸いなことに[複数の逆元をまとめて求める方法](https://zenn.dev/herumi/articles/multi-inverse-of-ff)があります。たとえば0でない $a,b$ の逆元が欲しい場合、 $c=(ab)^{-1}$ を計算しておけば

$$
a^{-1}=bc,\quad b^{-1}=ac
$$

となるため、逆元の計算1回と乗算3回ですみます。では早速使ってみましょう。点の加算だけを2回分展開すると次のようになります

```wgsl
let p1 = point_add(p, G);
let p2 = point_add(p1, G);
```

困ったことに、1回目の`point_add`が終わらないと2回目の分母すらわかりません。
ところで2回目の足し算で欲しいのは $(P+G)+G$ です。これは $P+2G$ と同じなので、あらかじめ $2G$ を計算して`two_g`に入れておけば次のように書けます

```wgsl
let p1 = point_add(p, G);
let p2 = point_add(p, two_g);
```

こうするとどちらの計算にも元の`p`が使えます。2つの分母をそれぞれ`a`、bとすると

```wgsl
let a = fe_sub(G.x, p.x);
let b = fe_sub(two_g.x, p.x);
```

となり、点の加算を行う前に両方ともわかります。あとは積の逆元`c`を1回計算すれば、それぞれの逆元`a_inv`と`b_inv`が求まります

```wgsl
let c = fe_inv(fe_mul(a, b));
let a_inv = fe_mul(b, c);
let b_inv = fe_mul(a, c);
```

`point_add`の中で`fe_inv(x_sub)`を呼んでいたところに、1回目は`a_inv`、2回目は`b_inv`を使えばよいです

[実際の実装](https://github.com/tunamaguro/vanity-mining-webgpu/blob/4294e33/crates/vanity-core/src/shaders/search.wgsl#L80-L125)ではCPU側で $G,2G,3G,\ldots,32G$ を計算して表にしておき、32個分の逆元をまとめて求めるようにしました。
このとき調べるのは $P$ から $P+31G$ までの32個で、最後の $P+32G$ は次の探索の出発点として使用します。
これによってRTX 4080でプレフィックスを指定したときの探索速度が[6.63M key/secから139.2M key/sec](https://github.com/tunamaguro/vanity-mining-webgpu/commit/4294e33c83a9203b69244db9873d0d431bb4c694)と約21倍になりました

### npubのビット列を事前に作る

逆元の計算が早くなると、次に気になるのは公開鍵が特定のパターンを持つかどうかの検証です。`npub_chars`でx座標から`npub1`に続く58文字を作り、`matching_group`で指定したパターンと一致するか調べています。

```wgsl
let group = matching_group(npub_chars(p.x));
```

たとえば`npub1tunamagur0...`で始まる公開鍵を探す場合、必要なのは`tunamagur0`の10文字分だけです。bech32は1文字あたり5bitなので、x座標の先頭50bitがわかれば判定できます。
それにもかかわらず、最初の実装では律儀に末尾のチェックサムまで計算して58文字の文字列を作っていました。
そこであらかじめ`tunamagur0`の方をビット列に変換しておいて、x座標の先頭32bitとその次の18bitを比較するようにしました。
これでプレフィックスを指定した場合は139.2M key/secから184.5M key/secまで速くなりました。ちなみに、部分一致で探す場合は56.5M key/secから183.8M key/secとこちらの方が効果が大きかったです

### 計算量を減らしたら遅くなった

その後、逆元の計算で途中の結果を使い回す([参考](https://briansmith.org/ecc-inversion-addition-chains-01))ようにしたところ、二乗256回、乗算249回だったものが二乗255回、乗算15回で済むようになり、449M key/sec程度出るようになりました。
ところで、 $P+Q$ を計算するついでに $P-Q$ も調べるとどうなるでしょうか?

楕円曲線上の点 $Q$ と $-Q$ は[y座標の符号が異なるだけでx座標は同じ](https://zenn.dev/herumi/articles/sd202203-ecc-2#%E6%A5%95%E5%86%86%E6%9B%B2%E7%B7%9A%E3%81%AE%E7%82%B9%E3%81%AE%E8%B6%B3%E3%81%97%E7%AE%97)です。
`point_add`で逆元を求めているのはx座標の差 $x_Q-x_P$ なので、どちらの計算にも同じ逆元が使えます。
つまり $P+G$ を計算するついでに $P-G$ も、 $P+2G$ を計算するついでに $P-2G$ も調べられます

これでさらに速くなるかと思いきや、449M key/secから423M key/secに遅くなりました。少ない計算量でより多くの点を調べてるのになんで?

というわけで有限体の乗算(`fe_mul`)だけを取り出してベンチマークを取ったところ、命令数から見積もった速度の1/3程度しか出ていませんでした。
このときの`fe_mul`は筆算を[そのまま実装したようなもの](https://github.com/tunamaguro/vanity-mining-webgpu/blob/c30860d/crates/vanity-core/src/shaders/u256.wgsl#L89-L101)です。
256bitの整数同士の乗算では、掛ける数と掛けられる数の下からそれぞれ何桁目かを`i`と`j`として、二重ループの中で計算結果を`result[i + j]`に書き込んでいました。
どうもこの配列がうまくレジスタに載っておらず、さらに前後両方を調べるために計算途中で保持しておく値が増えたのがよくなかったようです

そこで256bitの整数を13bitずつ20個に分割し、ループをすべて展開したWGSLをRustで生成するようにしました。
なぜ13bitという中途半端な値にしたかというと、筆算をした際に同じ桁に最大20個の積を足し込む必要があり、13bitだと

$$
(2^{13}-1)^2 \times 20 = 1341849620 < 2^{32}
$$

となり、全部足し終わるまで繰り上がりを気にしなくてよいためです。ちなみに14bitにすると最大値同士の積を17個足した時点で`u32`からあふれます。
では、乗算の実装を変更したところでもう一度試してみます。$j$ を正の整数として、$P+jG$ のみを計算する場合と、逆元を使い回して $P+jG$ と $P-jG$ の両方を計算する場合で比較した結果が次の通りです([実装](https://github.com/tunamaguro/vanity-mining-webgpu/pull/11/changes/710292b28370a1e6272d571c43f3b42b5d82a634))

| 乗算の実装 | $P+jG$        | $P+jG$ と $P-jG$ |
| ---------- | ------------- | ---------------- |
| 変更前     | 449M key/sec  | 423M key/sec     |
| 変更後     | 2064M key/sec | 3335M key/sec    |

乗算と2乗を書き直しただけで約4.6倍速くなり、さらに前後両方を調べると今度は約1.6倍速くなりました。
一度試して遅くなったものをいつ試し直すか、なかなか難しいですね

### 1つの点から3つの公開鍵を調べる

Nostrで使われている楕円曲線secp256k1上の点を $P=(x,y)$ とすると、 $y^2=x^3+7$ が成り立ちます。
おもしろいことに、この有限体には1以外にも3乗すると1になる値があります。そのうちの1つを $\beta$ として、試しに $x$ に掛けてみます

$$
(\beta x)^3+7 =\beta^3x^3+7=x^3+7=y^2
$$

というわけで、 $(x,y)$ が曲線上にあるとき $(\beta x,y)$ も曲線上にあります。もう一度同じことをすると $(\beta^2x,y)$ も得られます。
公開鍵だけ作れても秘密鍵がわからないと意味がないのですが、都合のよいことに $\beta$ に対応する定数 $\lambda$ もわかっています。
元の秘密鍵が $k$ なら、残り2つの秘密鍵はそれぞれ $\lambda k,\lambda^2 k$ で求められます。
さらに $1+\beta+\beta^2=0$ なので、 $\beta x$ まで計算すれば残りの1つは $-x-\beta x$ で求まります。

[この性質](https://zenn.dev/herumi/articles/ecc-mul-glv-endo)(GLV法もしくはGLV準同型などと呼ぶそうです)を利用すると、3335M key/secから7850M key/sec程度になりました。
ここまでの最適化で、`fe_inv`を1回呼び出すごとに何個の鍵を調べられるようになったでしょうか

まず、逆元を32個まとめて計算するようにしました。このうち1個は次の探索の中心となる点を計算するために使用します。
残りの31個の逆元を使って計算できる点は次の通りです

$$
\begin{aligned}
    &P+G,P+2G,\ldots,P+31G\\
    &P-G,P-2G,\ldots,P-31G
\end{aligned}
$$

逆元1個につき2点計算できるので、中心の点 $P$ 自身も含めると $31 \times 2+1=63$ 点を調べることができます。
さらに、それぞれの点のx座標を $x$ とすると、自己準同型を利用することで $x,\beta x,\beta^2x$ の3つの公開鍵を調べることができます。
つまり、初期実装では1個の鍵を調べるごとに`fe_inv`を1回呼び出していましたが、この時点では`fe_inv`の呼び出し1回あたり $63 \times 3 = 189$ 個の鍵を調べられるようになりました

### 定数の置き場所を変える

このほかにも[色々と最適化を行い](https://github.com/tunamaguro/vanity-mining-webgpu/pull/11)、WSL2で逆元を32個ずつ求める場合に21G key/sec程度出るようになりました。
最後にもう1つだけWebGPUっぽい話をします。

逆元をまとめて計算するためにCPU側で用意した $G,2G,3G,\ldots$ の定数ですが、各スレッドがどこを読んでいるか考えてみます。
出発点の $P$ はスレッドごとに異なりますが、 $P+G$ を計算するときは全員が $G$ を、$P+2G$ を計算するときは全員が $2G$ を読んでいます。
同じ値を全スレッドで使い回すのならグローバルメモリではなく定数メモリに置いた方が速そうです

そこで[storageバッファ](https://webgpufundamentals.org/webgpu/lessons/webgpu-storage-buffers.html)から[uniformバッファ](https://webgpufundamentals.org/webgpu/lessons/webgpu-uniforms.html)に移動してみました([PR](https://github.com/tunamaguro/vanity-mining-webgpu/pull/28))。
プレフィックスを指定して探した場合の結果が次の通りです。この比較ではどちらもWindows上で逆元を64個ずつ求めています

| ハード                   |        storage |        uniform |
| ------------------------ | -------------: | -------------: |
| RTX 4080(vulkan)         | 24.67G key/sec | 25.30G key/sec |
| RTX 4080(DX12)           | 24.65G key/sec | 25.45G key/sec |
| UHD Graphics 770(vulkan) | 276.6M key/sec | 286.1M key/sec |
| UHD Graphics 770(DX12)   | 266.0M key/sec | 289.0M key/sec |

RTX 4080で2〜3%程度、UHD Graphics 770のDX12では9%近く速くなりました。
[実際にDX12でどういう命令が出ているか(Claude Codeが)調べた結果](https://github.com/tunamaguro/vanity-mining-webgpu/pull/28#issuecomment-7653484918)を見ると、RTX 4080では表の読み出しに定数キャッシュが使われるようになっており、同じアドレスを読むスレッドにまとめて値を渡せるようです。
おそらく`__constant__`を指定したときと同じような効果が出たのだと考えています

## 感想

シェーダー系の言語を触ったことがなかったのでどんなものかと思っていましたが、WGSLは想像以上に書きやすい言語でした。
ただ、私のスキル不足や異なるGPUに対応する都合上100%の性能を引き出しきれなかったのを悔しく思っています。次書くことがあれば、なんとか工夫してもっと速くできるようにしたいです。

## 参考

楕円曲線暗号自体や計算周りの最適化について[herumi](https://x.com/herumi)氏の資料が非常に学びになりました。ありがとうございます

- [Batch Processing Algorithm for Elliptic Curve Operations and Its AVX-512 Implementation](https://speakerdeck.com/herumi/batch-processing-algorithm-for-elliptic-curve-operations-and-its-avx-512-implementation)
- [楕円曲線暗号のPythonによる実装その1（有限体とECDH鍵共有）](https://zenn.dev/herumi/articles/sd202203-ecc-1)
- [多倍長整数の実装1（C/C++）](https://zenn.dev/herumi/articles/bitint-01-cpp)
- [有限体の実装1（加算）](https://zenn.dev/herumi/articles/finite-field-01-add)
- [楕円曲線暗号のための数学1（射影座標）](https://zenn.dev/herumi/articles/projective-coordinate)
- [有限体の複数の元の逆数を一度に求める高速な方法](https://zenn.dev/herumi/articles/multi-inverse-of-ff)
