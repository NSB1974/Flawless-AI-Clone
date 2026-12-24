const API = "https://api.medux.io/api/app/v1";

export function createMeduxClient({ apiKey, fetchImpl = fetch } = {}) {
  async function request(path, body) {
    if (!apiKey) throw new Error("Set MEDUX_API_KEY in .env.local before using Medux.");
    const response = await fetchImpl(API + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        ...(body === undefined ? {} : { "Content-Type": "application/json" })
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || (result.code !== undefined && result.code !== 0)) {
      const message = result?.message || "Request failed";
      throw new Error("Medux: " + message + " (HTTP " + response.status +
        (result?.code !== undefined ? ", code " + result.code : "") + ")");
    }
    return result.data ?? {};
  }

  function summarize(data, kind) {
    const task = data.task ?? {};
    const asset = data.asset ?? {};
    const result = task.result ?? data.result ?? {};
    return {
      taskId: task.id ?? task.task_id ?? null,
      status: task.status ?? null,
      voiceAssetId: data.voice_asset_id ?? asset.voice_asset_id ??
        (kind === "voice" ? asset.id ?? asset.asset_id : null) ??
        (asset.type === "VOICE" || asset.category === "VOICE" ? asset.id : null) ??
        result.voice_asset_id ?? (kind === "voice" ? result.asset_id ?? task.asset_id : null) ?? null,
      avatarAssetId: data.avatar_asset_id ?? asset.avatar_asset_id ??
        (kind === "avatar" ? asset.id ?? asset.asset_id : null) ??
        result.avatar_asset_id ?? (kind === "avatar" ? result.asset_id ?? task.asset_id : null) ?? null,
      outputUrl: data.output_url ?? asset.output_url ?? result.output_url ??
        task.output_url ?? null,
      message: task.error_message ?? null
    };
  }

  async function uploadFile(bytes, extension, mediaType) {
    const upload = await request("/upload_urls", {
      extension,
      media_type: mediaType
    });
    const fileId = upload.file?.file_id ?? upload.file?.id;
    if (!upload.upload_url || !fileId || !upload.content_type) {
      throw new Error("Medux did not return an upload URL, file ID and content type.");
    }
    const transfer = await fetchImpl(upload.upload_url, {
      method: "PUT",
      headers: { "Content-Type": upload.content_type },
      body: bytes
    });
    if (!transfer.ok) throw new Error("Media upload failed (HTTP " + transfer.status + ").");
    return fileId;
  }

  return {
    async cloneVoice(bytes, extension, title) {
      const fileId = await uploadFile(bytes, extension, "AUDIO");
      return summarize(await request("/clone/voice", { file_id: fileId, title }), "voice");
    },
    async cloneAvatar(bytes, extension, title) {
      const fileId = await uploadFile(bytes, extension, "IMAGE");
      return summarize(await request("/clone/avatar/by_image", { file_id: fileId, title }), "avatar");
    },
    async createVideo(text, voiceAssetId, avatarAssetId, title) {
      return summarize(await request("/generate/video/text_driven", {
        text, voice_asset_id: voiceAssetId, avatar_asset_id: avatarAssetId,
        aspect_ratio: "9:16", title
      }));
    },
    async createSpeech(text, voiceAssetId, title) {
      return summarize(await request("/generate/audio", {
        text, voice_asset_id: voiceAssetId, title, model_id: "speech-standard"
      }));
    },
    async getTask(taskId, kind) {
      return summarize(await request("/tasks/" + encodeURIComponent(taskId)), kind);
    }
  };
}
