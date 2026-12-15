import type { FC } from "react";
import { ArticleIcon } from "@/components/ArticleIcon";
import { Tag } from "@/components/Tag";
import { clsx } from "clsx";
import { sprinkles } from "@/styles/sprinkles.css";
import type { ResolvedArticleIcon } from "@/utils/articleIcon";
type PostCardProps = {
  title: string;
  icon: ResolvedArticleIcon;
  createdAt: string;
  tags: string[];
  slug: string;
};

export const PostCard: FC<PostCardProps> = ({
  tags,
  createdAt,
  title,
  icon,
  slug,
}) => {
  return (
    <article
      className={clsx(
        sprinkles({ backgroundColor: "base300" }),
        "card shadow-accent duration-150 hover:-translate-y-1 hover:drop-shadow-lg",
      )}
    >
      <figure className=" pt-4 mx-auto">
        <ArticleIcon className="w-16 h-16 md:w-24 md:h-24" icon={icon} />
      </figure>
      <div className="card-body">
        <ul className="flex gap-2 justify-start flex-wrap z-10">
          {tags.map((tag) => (
            <Tag key={tag} tag={tag}>
              {tag}
            </Tag>
          ))}
        </ul>
        <a href={`/articles/${slug}`}>
          <h2 className="card-title">{title}</h2>
        </a>
        <div className="text-right">作成日 : {createdAt}</div>
        <a
          href={`/articles/${slug}`}
          className="absolute inset-0"
          aria-label="記事に移動"
          tabIndex={-1}
        ></a>
      </div>
    </article>
  );
};
