import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { valid, summary } from "./model.js";

const db = new DatabaseSync(process.env.DB_FILE || "projects.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, payload TEXT NOT NULL)",
);
const insert = db.prepare("INSERT INTO projects VALUES (?,?)");
const lookup = db.prepare("SELECT payload FROM projects WHERE id=?");
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".json": "application/json",
};
const server = createServer(async (req, res) => {
  const reply = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/api/projects" && req.method === "POST") {
      if (req.headers["content-type"] !== "application/json")
        return reply(415, { error: "Expected JSON" });
      let body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        body += part;
        if (body.length > 2048) return reply(413, { error: "Too large" });
      }
      let project;
      try {
        project = JSON.parse(body);
      } catch {
        return reply(400, { error: "Malformed JSON" });
      }
      if (!valid(project)) return reply(422, { error: "Invalid project" });
      const id = randomUUID();
      insert.run(id, JSON.stringify(project));
      return reply(201, { id, summary: summary(project) });
    }
    if (req.method !== "GET")
      return reply(405, { error: "Method not allowed" });
    if (path.startsWith("/api/projects/")) {
      const row = lookup.get(path.slice(14));
      if (!row) return reply(404, { error: "Unknown project" });
      const project = JSON.parse(row.payload);
      return reply(200, { project, summary: summary(project) });
    }
    const file = path === "/" ? "/index.html" : path;
    if (!/^\/(?:index\.html|assets\/[\w.-]+)$/.test(file))
      return reply(404, { error: "Not found" });
    const data = await readFile(new URL("./dist" + file, import.meta.url));
    res.writeHead(200, {
      "Content-Type": types[extname(file)] || "application/octet-stream",
    });
    res.end(data);
  } catch (e) {
    reply(e.code === "ENOENT" ? 404 : 500, { error: "Request failed" });
  }
});
server.listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () =>
  console.log("Listening on " + server.address().port),
);
