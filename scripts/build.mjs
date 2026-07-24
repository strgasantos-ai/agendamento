import { mkdir, readFile, writeFile } from "node:fs/promises";

const html = await readFile("public/index.html", "utf8");
const css = await readFile("public/styles.css", "utf8");
const js = await readFile("public/app.js", "utf8");
const hosting = await readFile(".openai/hosting.json", "utf8");

await mkdir("dist/server", { recursive: true });
await mkdir("dist/.openai", { recursive: true });

const worker = `
const files = {
  "/": [${JSON.stringify(html)}, "text/html; charset=utf-8"],
  "/index.html": [${JSON.stringify(html)}, "text/html; charset=utf-8"],
  "/styles.css": [${JSON.stringify(css)}, "text/css; charset=utf-8"],
  "/app.js": [${JSON.stringify(js)}, "text/javascript; charset=utf-8"]
};

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const file = files[path];
    if (!file) return new Response("Página não encontrada", { status: 404 });
    return new Response(file[0], {
      headers: {
        "content-type": file[1],
        "cache-control": path === "/" || path === "/index.html" ? "no-cache" : "public, max-age=3600"
      }
    });
  }
};
`;

await writeFile("dist/server/index.js", worker);
await writeFile("dist/.openai/hosting.json", hosting);
