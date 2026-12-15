import type { FC, ImgHTMLAttributes } from "react";
import { clsx } from "clsx";
import { Twemoji } from "@/components/Twemoji";
import type { ResolvedArticleIcon } from "@/utils/articleIcon";

type ArticleIconProps = {
  icon: ResolvedArticleIcon;
  className?: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet">;

export const ArticleIcon: FC<ArticleIconProps> = ({
  icon,
  className,
  ...ret
}) => {
  if (icon.type === "emoji") {
    return <Twemoji className={className} emoji={icon.emoji} {...ret} />;
  }
  return (
    <img
      className={clsx(className, "object-contain")}
      draggable="false"
      alt=""
      loading="lazy"
      decoding="async"
      src={icon.src}
      srcSet={icon.srcSet}
      width={icon.width}
      height={icon.height}
      {...ret}
    />
  );
};
