import "server-only";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

/** README do .vsix em HTML seguro. Imagens relativas viram a rota de arquivos da própria extensão. */
export function renderMarkdown(md: string, assetBase: string): string {
  const html = marked.parse(md, { gfm: true, breaks: false, async: false }) as string;
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "details", "summary", "picture", "source", "kbd", "sup", "sub", "del", "input"]),
    allowedAttributes: {
      a: ["href", "title", "name", "id"], img: ["src", "alt", "title", "width", "height", "align"], source: ["srcset", "media"],
      code: ["class"], th: ["align"], td: ["align"], p: ["align"], div: ["align"], h1: ["align", "id"], h2: ["id"], h3: ["id"],
      input: ["type", "checked", "disabled"],
    },
    allowedSchemes: ["https", "http", "mailto"],
    transformTags: {
      a: (tag, attribs) => ({ tagName: "a", attribs: { ...attribs, rel: "noopener nofollow", ...(attribs.href?.startsWith("#") ? {} : { target: "_blank" }) } }),
      img: (tag, attribs) => {
        const src = attribs.src || "";
        const fixed = /^(https?:)?\/\//.test(src) || src.startsWith("data:") ? src : `${assetBase}/${src.replace(/^\.?\//, "")}`;
        return { tagName: "img", attribs: { ...attribs, src: fixed, loading: "lazy" } };
      },
      input: (tag, attribs) => ({ tagName: "input", attribs: { type: "checkbox", disabled: "", ...(attribs.checked !== undefined ? { checked: "" } : {}) } }),
    },
  });
}
