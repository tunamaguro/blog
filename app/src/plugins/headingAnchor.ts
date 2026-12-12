import GithubSlugger from "github-slugger";
import { defineHastPlugin } from "satteri";
import { htmlFragment } from "./htmlFragment";

type Options = {
  content: string;
};

export function headingAnchor({ content }: Options) {
  const children = htmlFragment(content);

  return () => {
    const slugger = new GithubSlugger();
    return defineHastPlugin({
      name: "heading-anchor",
      element: {
        filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
        visit(node, ctx) {
          const existingId = node.properties?.id;
          const id =
            typeof existingId === "string"
              ? existingId
              : slugger.slug(ctx.textContent(node));
          ctx.setProperty(node, "id", id);
          ctx.appendChild(node, {
            type: "element",
            tagName: "a",
            properties: { ariaHidden: "true", tabIndex: -1, href: `#${id}` },
            children,
          });
        },
      },
    });
  };
}
