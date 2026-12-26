// Serves the job board at http://localhost:8080/ for a local run against `wrangler dev`
// of the recruiter Worker on port 8787. The published page may not connect to localhost,
// so that one address is added to its Content-Security-Policy here, and only here.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("public", import.meta.url));
const types = {
  ".css": "text/css", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".woff2": "font/woff2", ".hocon": "text/plain",
};

createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const file = join(root, normalize(path.endsWith("/") ? `${path}index.html` : path));
    if (!file.startsWith(root + sep)) throw new Error("outside the site");
    let body = await readFile(file);
    if (file === join(root, "index.html")) {
      body = body.toString().replace("connect-src 'self'", "connect-src 'self' http://localhost:8787");
    }
    response.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(8080, "127.0.0.1", () => console.log("Job board at http://localhost:8080/"));
