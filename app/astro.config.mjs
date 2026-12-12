import { defineConfig } from "astro/config";
import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";

import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
import react from "@astrojs/react";

// https://astro.build/config
import sitemap from "@astrojs/sitemap";

import { excerpt } from "./src/plugins/excerpt";
import { headingAnchor } from "./src/plugins/headingAnchor";
import { katexMath } from "./src/plugins/katex";
import { minutesRead } from "./src/plugins/readingTime";

// https://astro.build/config
import robotsTxt from "astro-robots-txt";

// https://astro.build/config
import expressiveCode from "astro-expressive-code";

// https://vanilla-extract.style/documentation/integrations/astro/
import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin";

// https://astro.build/config
export default defineConfig({
  markdown: {
    processor: satteri({
      features: { math: true },
      hastPlugins: [
        katexMath(),
        excerpt(),
        minutesRead(),
        headingAnchor({
          content: `
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon icon-tabler icons-tabler-outline icon-tabler-link anchor_link">
              <path stroke="none" d="M0 0h24v24H0z" fill="none" />
              <path d="M9 15l6 -6" />
              <path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464" />
              <path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463" />
            </svg>
            `,
        }),
      ],
    }),
  },
  integrations: [
    expressiveCode({
      themes: ["one-dark-pro"],
    }),
    mdx(),
    react(),
    sitemap(),
    robotsTxt(),
  ],
  site: "https://www.tunamaguro.dev/",
  // v7 の既定値 "jsx" では要素間の改行が空白として残らず、文言がくっついて表示される箇所があるため v6 までの挙動に戻している
  compressHTML: true,
  vite: {
    plugins: [tailwindcss(), vanillaExtractPlugin()],
  },
});
