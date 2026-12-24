import test from "node:test";
import assert from "node:assert/strict";
import { createMeduxClient } from "../src/medux.mjs";

const json = (data, code = 0) => new Response(JSON.stringify({ code, message: code ? "invalid input" : "ok", data }));

test("voice upload uses the returned file ID before cloning", async () => {
  const calls = [];
  const client = createMeduxClient({
    apiKey: "example",
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      if (String(url).endsWith("/upload_urls")) {
        return json({ upload_url: "https://uploads.example/file", content_type: "audio/wav", file: { file_id: "file-1" } });
      }
      if (String(url).startsWith("https://uploads.example/")) return new Response(null, { status: 200 });
      return json({ task: { id: "task-1", status: "PENDING" } });
    }
  });
  const result = await client.cloneVoice(Buffer.from("sample"), "wav", "Clinic voice");
  assert.equal(result.taskId, "task-1");
  assert.equal(calls[1].options.method, "PUT");
  assert.deepEqual(JSON.parse(calls[2].options.body), { file_id: "file-1", title: "Clinic voice" });
});

test("video request uses the selected assets and vertical aspect ratio", async () => {
  let body;
  const client = createMeduxClient({
    apiKey: "example",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return json({ task: { id: "video-task" } });
    }
  });
  const result = await client.createVideo("Hello", "voice-1", "avatar-1", "Reel");
  assert.equal(result.taskId, "video-task");
  assert.equal(body.voice_asset_id, "voice-1");
  assert.equal(body.avatar_asset_id, "avatar-1");
  assert.equal(body.aspect_ratio, "9:16");
});

test("application errors are surfaced even when HTTP succeeds", async () => {
  const client = createMeduxClient({ apiKey: "example", fetchImpl: async () => json({}, 12) });
  await assert.rejects(client.createSpeech("Hello", "voice-1", "Test"), /invalid input/);
});

test("missing configuration stops before contacting Medux", async () => {
  const client = createMeduxClient({ fetchImpl: async () => { throw new Error("Unexpected request"); } });
  await assert.rejects(client.createSpeech("Hello", "voice-1", "Test"), /MEDUX_API_KEY/);
});
