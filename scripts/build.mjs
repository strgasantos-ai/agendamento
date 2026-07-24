import { mkdir, readFile, writeFile } from "node:fs/promises";
import "./generate-icons.mjs";

const html = await readFile("index.html", "utf8");
const css = await readFile("styles.css", "utf8");
const js = await readFile("app.js", "utf8");
const hosting = await readFile(".openai/hosting.json", "utf8");
const favicon = await readFile("favicon-32.png");
const appleIcon = await readFile("apple-touch-icon.png");
const manifest = await readFile("manifest.webmanifest", "utf8");

await mkdir("dist/server", { recursive: true });
await mkdir("dist/.openai", { recursive: true });

const worker = `
const files = {
  "/": [${JSON.stringify(html)}, "text/html; charset=utf-8"],
  "/index.html": [${JSON.stringify(html)}, "text/html; charset=utf-8"],
  "/styles.css": [${JSON.stringify(css)}, "text/css; charset=utf-8"],
  "/app.js": [${JSON.stringify(js)}, "text/javascript; charset=utf-8"]
  ,"/manifest.webmanifest": [${JSON.stringify(manifest)}, "application/manifest+json; charset=utf-8"]
  ,"/favicon-32.png": [${JSON.stringify(favicon.toString("base64"))}, "image/png", true]
  ,"/apple-touch-icon.png": [${JSON.stringify(appleIcon.toString("base64"))}, "image/png", true]
};

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const file = files[path] ?? (
      request.method === "GET" &&
      !path.split("/").at(-1).includes(".")
        ? files["/index.html"]
        : undefined
    );
    if (!file) return new Response("Página não encontrada", { status: 404 });
    const body = file[2] ? Uint8Array.from(atob(file[0]), character => character.charCodeAt(0)) : file[0];
    return new Response(body, {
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
