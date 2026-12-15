import { getImage } from "astro:assets";
import type { ImageMetadata } from "astro";

export type ResolvedArticleIcon =
  | { type: "emoji"; emoji: string }
  | {
      type: "image";
      src: string;
      srcSet: string;
      width: number;
      height: number;
    };

// アイコンの表示幅は最大で md:w-24 (96px)
const ICON_WIDTH = 96;

export const resolveArticleIcon = async ({
  emoji,
  icon,
}: {
  emoji?: string;
  icon?: ImageMetadata;
}): Promise<ResolvedArticleIcon> => {
  if (icon) {
    const image = await getImage({
      src: icon,
      width: ICON_WIDTH,
      densities: [1, 2],
      format: "webp",
    });
    return {
      type: "image",
      src: image.src,
      srcSet: image.srcSet.attribute,
      width: Number(image.attributes.width),
      height: Number(image.attributes.height),
    };
  }
  if (emoji) {
    return { type: "emoji", emoji };
  }
  throw Error("Neither emoji nor icon found");
};
