import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createMeduxClient } from "./medux.mjs";

const client = createMeduxClient({ apiKey: process.env.MEDUX_API_KEY });
const files = new Map([
  ["/", ["../public/index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["../public/app.js", "text/javascript; charset=utf-8"]],
  ["/style.css", ["../public/style.css", "text/css; charset=utf-8"]]
]);
const limit = 15 * 1024 * 1024;

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readBody(req, max) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw new Error("Request is too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function shortText(value, name, max = 120) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new Error(name + " is required and must be at most " + max + " characters.");
  }
  return value.trim();
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "GET" && files.has(url.pathname)) {
      const [path, type] = files.get(url.pathname);
      const content = await readFile(new URL(path, import.meta.url));
      res.writeHead(200, { "Content-Type": type });
      return res.end(content);
    }
    if (req.method === "GET" && url.pathname === "/api/config") {
      return send(res, 200, { configured: Boolean(process.env.MEDUX_API_KEY) });
    }
    if (req.method === "POST" && url.pathname === "/api/voices") {
      if (req.headers["x-voice-consent"] !== "yes") {
        return send(res, 400, { error: "Confirm permission to use the voice sample first." });
      }
      const extension = url.searchParams.get("extension");
      if (!["wav", "mp3", "m4a"].includes(extension)) {
        return send(res, 400, { error: "Choose a WAV, MP3 or M4A file." });
      }
      const title = shortText(url.searchParams.get("title"), "Voice title");
      const bytes = await readBody(req, limit);
      if (!bytes.length) throw new Error("The audio file is empty.");
      return send(res, 200, await client.cloneVoice(bytes, extension, title));
    }
    if (req.method === "POST" && url.pathname === "/api/speech") {
      const data = JSON.parse((await readBody(req, 32 * 1024)).toString("utf8"));
      const text = shortText(data.text, "Script", 10000);
      const voice = shortText(data.voiceAssetId, "Voice asset ID", 256);
      const title = shortText(data.title || "Flawless voiceover", "Title");
      return send(res, 200, await client.createSpeech(text, voice, title));
    }
    if (req.method === "POST" && url.pathname === "/api/avatars") {
      if (req.headers["x-avatar-consent"] !== "yes") {
        return send(res, 400, { error: "Confirm permission to use the portrait first." });
      }
      const extension = url.searchParams.get("extension");
      if (!["jpg", "jpeg", "png"].includes(extension)) {
        return send(res, 400, { error: "Choose a JPG or PNG portrait." });
      }
      const title = shortText(url.searchParams.get("title"), "Avatar title");
      const bytes = await readBody(req, limit);
      if (!bytes.length) throw new Error("The image is empty.");
      return send(res, 200, await client.cloneAvatar(bytes, extension, title));
    }
    if (req.method === "POST" && url.pathname === "/api/videos") {
      const data = JSON.parse((await readBody(req, 32 * 1024)).toString("utf8"));
      const text = shortText(data.text, "Script", 10000);
      const voice = shortText(data.voiceAssetId, "Voice asset ID", 256);
      const avatar = shortText(data.avatarAssetId, "Avatar asset ID", 256);
      const title = shortText(data.title || "Flawless reel", "Title");
      return send(res, 200, await client.createVideo(text, voice, avatar, title));
    }
    if (req.method === "GET" && url.pathname.startsWith("/api/tasks/")) {
      const taskId = shortText(decodeURIComponent(url.pathname.slice(11)), "Task ID", 256);
      const kind = url.searchParams.get("kind");
      return send(res, 200, await client.getTask(taskId, ["voice", "avatar"].includes(kind) ? kind : undefined));
    }
    send(res, 404, { error: "Not found." });
  } catch (error) {
    send(res, 400, { error: error.message || "Request failed." });
  }
});

const port = Number(process.env.PORT || 3000);
server.listen(port, "127.0.0.1", () => {
  console.log("Flawless AI Clone is running at http://127.0.0.1:" + port);
});
