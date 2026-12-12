import type { Root } from "hast";
import { toString } from "hast-util-to-string";
import { truncate, type Options as TruncateOptions } from "hast-util-truncate";
import { defineHastPlugin } from "satteri";
import type { AstroPluginOptions } from "./AstroPluginOption.type";

type Options = TruncateOptions & AstroPluginOptions;

export function excerpt(
  options: Options = { property: "excerpt", ellipsis: "…" },
) {
  return defineHastPlugin({
    name: "excerpt",
    after(root, ctx) {
      const truncatedTree = truncate(root as Root, {
        ellipsis: "…",
        ...options,
      });
      const excerpt = toString(truncatedTree).replaceAll(/\s/g, " ");
      const frontmatter = ctx.data.astro?.frontmatter;
      if (frontmatter) frontmatter[options.property] = excerpt;
    },
  });
}
