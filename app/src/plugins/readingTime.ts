import type { Root } from "hast";
import { toString } from "hast-util-to-string";
import readingTime from "reading-time";
import { defineHastPlugin } from "satteri";
import type { AstroPluginOptions } from "./AstroPluginOption.type";

export function minutesRead(
  options: AstroPluginOptions = { property: "minutesRead" },
) {
  return defineHastPlugin({
    name: "minutes-read",
    after(root, ctx) {
      const stats = readingTime(toString(root as Root));
      const frontmatter = ctx.data.astro?.frontmatter;
      if (frontmatter) frontmatter[options.property] = stats.text;
    },
  });
}
