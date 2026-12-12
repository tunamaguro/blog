import type { ElementContent } from "hast";
import { htmlToHast } from "satteri";

export function htmlFragment(html: string): ElementContent[] {
  const tree = htmlToHast(html, { fragment: true });
  return "children" in tree ? (tree.children as ElementContent[]) : [];
}
