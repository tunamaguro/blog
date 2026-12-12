import katex, { type KatexOptions } from "katex";
import { defineHastPlugin } from "satteri";
import { htmlFragment } from "./htmlFragment";

type Options = Omit<KatexOptions, "displayMode" | "throwOnError">;

const classesOf = (className: unknown): unknown[] =>
  Array.isArray(className) ? className : [];

function render(value: string, displayMode: boolean, options: Options) {
  try {
    return katex.renderToString(value, {
      ...options,
      displayMode,
      throwOnError: true,
    });
  } catch {
    return katex.renderToString(value, {
      ...options,
      displayMode,
      strict: "ignore",
      throwOnError: false,
    });
  }
}

export function katexMath(options: Options = {}) {
  return defineHastPlugin({
    name: "katex",
    element: {
      filter: ["code"],
      visit(node, ctx) {
        const classes = classesOf(node.properties?.className);
        const languageMath = classes.includes("language-math");
        const mathDisplay = classes.includes("math-display");
        const mathInline = classes.includes("math-inline");
        if (!languageMath && !mathDisplay && !mathInline) return;

        const parent = ctx.parent(node);
        const inPre =
          languageMath &&
          parent?.type === "element" &&
          parent.tagName === "pre";
        const target = inPre ? parent : node;
        const html = render(
          ctx.textContent(node),
          inPre || mathDisplay,
          options,
        );
        ctx.replaceNode(target, htmlFragment(html));
      },
    },
  });
}
