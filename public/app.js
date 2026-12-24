const el = (id) => document.getElementById(id);

async function api(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

async function followTask(initial, status, onResult, kind = "") {
  let result = initial;
  const taskId = result.taskId;
  for (let attempt = 0; attempt < 120; attempt++) {
    const state = String(result.status || "").toUpperCase();
    status.textContent = taskId
      ? "Task " + taskId + " · " + (state || "Submitted")
      : (state || "Request accepted");
    if (["FAILED", "EXPIRED", "CANCELLED"].includes(state)) {
      throw new Error(result.message || "Medux task " + state.toLowerCase() + ".");
    }
    if (state === "SUCCEEDED" || !taskId) {
      onResult(result);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 4000));
    result = await api("/api/tasks/" + encodeURIComponent(taskId) + "?kind=" + encodeURIComponent(kind));
  }
  status.textContent = "Task " + taskId + " is still processing. Check it in your Medux account.";
}

function busy(form, value) {
  form.querySelector("button").disabled = value;
}

el("clone-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = el("clone-status");
  const file = el("sample").files[0];
  const extension = file?.name.split(".").pop().toLowerCase();
  if (!file || !["wav", "mp3", "m4a"].includes(extension) || file.size > 15 * 1024 * 1024) {
    status.textContent = "Choose a WAV, MP3 or M4A file up to 15 MB.";
    return;
  }
  busy(form, true);
  status.textContent = "Uploading the selected recording to Medux…";
  try {
    const params = new URLSearchParams({ extension, title: el("voice-title").value.trim() });
    const result = await api("/api/voices?" + params, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "X-Voice-Consent": "yes" },
      body: file
    });
    await followTask(result, status, (finished) => {
      if (finished.voiceAssetId) {
        el("voice-id").value = finished.voiceAssetId;
        status.textContent += " · Voice ID: " + finished.voiceAssetId;
      } else {
        status.textContent += " · Check the voice asset ID in Medux and enter it below.";
      }
    }, "voice");
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy(form, false);
  }
});

el("avatar-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = el("avatar-status");
  const file = el("portrait").files[0];
  const extension = file?.name.split(".").pop().toLowerCase();
  if (!file || !["jpg", "jpeg", "png"].includes(extension) || file.size > 15 * 1024 * 1024) {
    status.textContent = "Choose a JPG or PNG portrait up to 15 MB.";
    return;
  }
  busy(form, true);
  status.textContent = "Uploading the selected portrait to Medux…";
  try {
    const params = new URLSearchParams({ extension, title: "Flawless Clinic Presenter" });
    const result = await api("/api/avatars?" + params, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "X-Avatar-Consent": "yes" },
      body: file
    });
    await followTask(result, status, (finished) => {
      if (finished.avatarAssetId) {
        el("avatar-id").value = finished.avatarAssetId;
        status.textContent += " · Avatar ID: " + finished.avatarAssetId;
      } else {
        status.textContent += " · Check the avatar asset ID in Medux and enter it below.";
      }
    }, "avatar");
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy(form, false);
  }
});

el("speech-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = el("speech-status");
  busy(form, true);
  el("player").hidden = true;
  el("download").hidden = true;
  status.textContent = "Submitting voiceover to Medux…";
  try {
    const result = await api("/api/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: el("script").value, voiceAssetId: el("voice-id").value.trim() })
    });
    await followTask(result, status, (finished) => {
      if (finished.outputUrl) {
        const url = new URL(finished.outputUrl);
        if (url.protocol !== "https:") throw new Error("Medux returned an unsupported audio URL.");
        el("player").src = url.href;
        el("player").hidden = false;
        el("download").href = url.href;
        el("download").hidden = false;
      } else {
        status.textContent += " · Open the task in Medux to retrieve its audio.";
      }
    });
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy(form, false);
  }
});

el("video-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = el("video-status");
  const text = el("script").value.trim();
  const voiceAssetId = el("voice-id").value.trim();
  const avatarAssetId = el("avatar-id").value.trim();
  if (!text || !voiceAssetId || !avatarAssetId) {
    status.textContent = "Enter the script, voice ID and avatar ID above first.";
    return;
  }
  busy(form, true);
  el("video-player").hidden = true;
  el("video-download").hidden = true;
  status.textContent = "Submitting the presenter video to Medux…";
  try {
    const result = await api("/api/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voiceAssetId, avatarAssetId })
    });
    await followTask(result, status, (finished) => {
      if (finished.outputUrl) {
        const url = new URL(finished.outputUrl);
        if (url.protocol !== "https:") throw new Error("Medux returned an unsupported video URL.");
        el("video-player").src = url.href;
        el("video-player").hidden = false;
        el("video-download").href = url.href;
        el("video-download").hidden = false;
      } else {
        status.textContent += " · Open the task in Medux to retrieve its video.";
      }
    });
  } catch (error) {
    status.textContent = error.message;
  } finally {
    busy(form, false);
  }
});

api("/api/config").then(({ configured }) => {
  el("config").textContent = configured
    ? "Medux is configured. You can upload a voice sample."
    : "Add MEDUX_API_KEY to .env.local and restart the app to use Medux.";
}).catch(() => {
  el("config").textContent = "Could not read the local configuration.";
});
