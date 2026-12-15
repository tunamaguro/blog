import "katex/dist/katex.min.css";
import "./expressive_code.css";
import "./anchor_link.css";
import "./japanese_typesetting.css";
import { clsx } from "clsx";
import { sprinkles } from "@/styles/sprinkles.css";
import type { FC } from "react";
import { Tag } from "@/components/Tag";
import { ArticleIcon } from "@/components/ArticleIcon";
import type { ResolvedArticleIcon } from "@/utils/articleIcon";
import { ArticleInfo, type ArticleInfoProps } from "./ArticleInfo";

type MdDetailProps = {
  title: string;
  icon: ResolvedArticleIcon;
  createdAt: string;
  updatedAt?: string;
  slug?: string;
  metas?: ArticleInfoProps["info"];
  tags: string[];
  children: React.ReactNode;
};

export const MdDetail: FC<MdDetailProps> = ({
  icon,
  title,
  tags,
  children,
  createdAt,
  updatedAt,
  slug = "",
  metas = [],
}) => {
  return (
    <article>
      <div className="flex flex-col items-center gap-4 py-8" data-pagefind-body>
        <figure>
          <ArticleIcon
            className="w-20 md:w-24"
            icon={icon}
            data-pagefind-meta="image[src], image_alt[alt]"
          />
        </figure>
        <h1 className="text-center break-words text-2xl md:text-3xl font-bold">
          {title}
        </h1>
        <ArticleInfo
          info={[
            { key: "createdAt", name: "createdAt", value: createdAt },
            updatedAt
              ? { key: "updatedAt", name: "updatedAt", value: updatedAt }
              : null,
            ...metas,
          ]}
        />
        <ul className="grid grid-flow-col gap-4">
          {tags.map((tag) => (
            <Tag key={tag} tag={tag}>
              {tag}
            </Tag>
          ))}
        </ul>
      </div>
      <div
        className={clsx(
          sprinkles({ backgroundColor: "base300" }),
          "p-8 rounded-3xl",
        )}
      >
        <div className="japanese-typesetting prose max-w-none prose-img:mx-auto prose-video:mx-auto prose-headings:[&:not(th)]:flex prose-headings:[&:not(th)]:items-center prose-headings:[&:not(th)]:gap-x-2">
          {children}
        </div>
      </div>
    </article>
  );
};
