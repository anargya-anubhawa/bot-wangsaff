/**
 * VEA — YouTube downloader resolver test (offline, axios stubbed)
 *
 * Regression context: the izuka AIO backend changed its response shape from
 * `result.videos[]/audios[]` ({url, quality:"1280x720"}) to
 * `result.formats[]` ({kind, quality:"720p", ext, downloadUrl}), which made
 * resolveVideo() return null for every video ("Gagal mendapatkan video.").
 * The local yt-dlp engine is disabled here via YTDLP_PATH so the public
 * provider chain is exercised deterministically; yt-dlp format picking is
 * unit-tested directly with fabricated format lists.
 */
import assert from "assert";

// Disable the local yt-dlp engine deterministically (authoritative override).
process.env.YTDLP_PATH = "/nonexistent/yt-dlp";

const axios = (await import("axios")).default;
const ytdl = await import("../src/scraper/ytdl.js");

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
  }
}

const URL_IN = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

/** Current AIO shape (result.formats[]). */
const AIO_NEW = {
  status: true,
  result: {
    title: "Test Title",
    thumbnailUrl: "https://media.example/thumb.jpg",
    durationLabel: "3:33",
    formats: [
      { id: "yt_137_1080p", kind: "video", quality: "1080p", ext: "mp4", downloadUrl: "https://media.example/v1080.mp4" },
      { id: "yt_136_720p", kind: "video", quality: "720p", ext: "mp4", downloadUrl: "https://media.example/v720.mp4" },
      { id: "yt_134_360p", kind: "video", quality: "360p", ext: "mp4", downloadUrl: "https://media.example/v360.mp4" },
      { id: "yt_audio_mp3", kind: "audio", quality: "High Quality 320kbps", ext: "mp3", downloadUrl: "https://media.example/a.mp3" },
      { id: "yt_thumbnail_hd", kind: "image", quality: "HD (1080p)", ext: "jpeg", downloadUrl: "https://media.example/t.jpg" },
    ],
  },
};

/** Legacy AIO shape (result.videos[]/audios[]). */
const AIO_OLD = {
  status: true,
  result: {
    title: "Legacy Title",
    thumbnail: "https://media.example/legacy-thumb.jpg",
    duration: "3:33",
    videos: [
      { url: "https://media.example/legacy720.mp4", quality: "1280x720", format: "mp4" },
      { url: "https://media.example/legacy360.mp4", quality: "640x360", format: "mp4" },
    ],
    audios: [{ url: "https://media.example/legacy-audio.m4a", format: "mp4" }],
  },
};

/** Newer izuka ytmp4 shape (result.data.medias[], locked entries have null url). */
const YTMP4_NEW = {
  status: true,
  result: {
    data: {
      title: "Medias Title",
      imageUrl: "https://media.example/medias-thumb.jpg",
      medias: [
        { url: null, quality: "2160p", format: "4K [.webm]", locked: true },
        { url: "https://media.example/medias720.mp4", quality: "720p", format: "HD [.mp4]" },
        { url: "https://media.example/medias360.mp4", quality: "360p", format: "SD [.mp4]" },
      ],
    },
  },
};

let aioPayload = AIO_NEW;
const originalGet = axios.get;
axios.get = async (url) => {
  const u = String(url);
  const payload = u.includes("aio-v2") ? aioPayload : u.includes("ytmp4") ? YTMP4_NEW : { status: false };
  return { status: 200, data: payload, headers: {} };
};

await check("resolutionLabel handles WxH, Np and plain labels", async () => {
  assert.equal(ytdl.resolutionLabel("1280x720"), "720");
  assert.equal(ytdl.resolutionLabel("720p"), "720");
  assert.equal(ytdl.resolutionLabel("720"), "720");
  assert.equal(ytdl.resolutionLabel("High Quality 320kbps"), null);
  assert.equal(ytdl.resolutionLabel(""), null);
});

await check("ensureYtDlp respects a missing authoritative YTDLP_PATH (disabled)", async () => {
  assert.equal(await ytdl.ensureYtDlp(), null);
});

await check("resolveVideo parses the NEW aio formats shape (720p + audio track)", async () => {
  aioPayload = AIO_NEW;
  const v = await ytdl.resolveVideo(URL_IN, "720");
  assert.ok(v, "resolveVideo must not return null for the new shape");
  assert.equal(v.url, "https://media.example/v720.mp4");
  assert.equal(v.audioUrl, "https://media.example/a.mp3");
  assert.equal(v.quality, "720");
  assert.equal(v.title, "Test Title");
  assert.equal(v.thumbnail, "https://media.example/thumb.jpg");
  assert.equal(v.duration, "3:33");
});

await check("resolveVideo still parses the LEGACY aio videos shape", async () => {
  aioPayload = AIO_OLD;
  const v = await ytdl.resolveVideo(URL_IN, "720");
  assert.ok(v);
  assert.equal(v.url, "https://media.example/legacy720.mp4");
  assert.equal(v.audioUrl, "https://media.example/legacy-audio.m4a");
  assert.equal(v.quality, "720");
});

await check("resolveAudio parses the NEW aio formats shape (kind=audio)", async () => {
  aioPayload = AIO_NEW;
  const a = await ytdl.resolveAudio(URL_IN);
  assert.ok(a);
  assert.equal(a.url, "https://media.example/a.mp3");
  assert.equal(a.title, "Test Title");
});

await check("resolveVideoQualities advertises only the real video ladder", async () => {
  aioPayload = AIO_NEW;
  const q = await ytdl.resolveVideoQualities(URL_IN);
  assert.deepEqual(q.qualities, ["360", "720", "1080"]);
  assert.equal(q.title, "Test Title");
});

await check("ytmp4 medias shape fallback picks the unlocked format", async () => {
  aioPayload = { status: false }; // force fall-through to the ytmp4 provider shape probe below
  // AIO probe returns status:false -> ok() false -> next video provider (izuka ytmp4)
  const v = await ytdl.resolveVideo(URL_IN, "720");
  assert.ok(v, "medias fallback must resolve");
  assert.equal(v.url, "https://media.example/medias720.mp4");
  aioPayload = AIO_NEW;
});

await check("ytDlpPickVideoFormat honors requested height, skips HLS, prefers progressive when unspecified or matching", async () => {
  const formats = [
    { format_id: "270", ext: "mp4", height: 1080, protocol: "m3u8_native", vcodec: "avc1.640028", acodec: "none", tbr: 4688, url: "https://manifest.googlevideo.com/api/manifest/hls_playlist/x" },
    { format_id: "137", ext: "mp4", height: 1080, protocol: "https", vcodec: "avc1.640028", acodec: "none", tbr: 3038, url: "https://x/v1080" },
    { format_id: "232", ext: "mp4", height: 720, protocol: "m3u8_native", vcodec: "avc1.4d401f", acodec: "none", tbr: 1248, url: "https://manifest.googlevideo.com/api/manifest/hls_playlist/y" },
    { format_id: "136", ext: "mp4", height: 720, protocol: "https", vcodec: "avc1.4d401f", acodec: "none", tbr: 993, url: "https://x/v720" },
    { format_id: "18", ext: "mp4", height: 360, protocol: "https", vcodec: "avc1.42001E", acodec: "mp4a.40.2", tbr: 444, url: "https://x/prog360" },
    { format_id: "134", ext: "mp4", height: 360, protocol: "https", vcodec: "avc1.4d401e", acodec: "none", tbr: 315, url: "https://x/v360" },
    { format_id: "133", ext: "mp4", height: 240, protocol: "https", vcodec: "avc1.4d4015", acodec: "none", tbr: 162, url: "https://x/v240" },
    { format_id: "140", ext: "m4a", protocol: "https", vcodec: "none", acodec: "mp4a.40.2", abr: 128, url: "https://x/a140" },
    { format_id: "251", ext: "webm", protocol: "https", vcodec: "none", acodec: "opus", abr: 160, url: "https://x/a251" },
  ];

  const pickedDefault = ytdl.ytDlpPickVideoFormat(formats, null);
  assert.equal(pickedDefault.video.format_id, "18", "unspecified quality prefers progressive MP4");
  assert.equal(pickedDefault.audioFormat, null, "progressive needs no separate audio");

  const picked360 = ytdl.ytDlpPickVideoFormat(formats, "360");
  assert.equal(picked360.video.format_id, "18", "matching progressive beats adaptive at same height");
  assert.equal(picked360.audioFormat, null);

  const picked720 = ytdl.ytDlpPickVideoFormat(formats, "720");
  assert.equal(picked720.video.format_id, "136", "720 picks direct adaptive MP4, skipping m3u8_native 232");
  assert.equal(picked720.audioFormat.format_id, "140", "m4a preferred over higher-bitrate webm");

  const picked240 = ytdl.ytDlpPickVideoFormat(formats, "240");
  assert.equal(picked240.video.format_id, "133", "240 step-down picks 240p instead of sticking to 360p");
  assert.equal(picked240.audioFormat.format_id, "140");
});

await check("ytDlpPickAudioFormat prefers m4a then highest bitrate", async () => {
  const formats = [
    { format_id: "251", ext: "webm", vcodec: "none", acodec: "opus", abr: 160, url: "https://x/a251" },
    { format_id: "140", ext: "m4a", vcodec: "none", acodec: "mp4a.40.2", abr: 128, url: "https://x/a140" },
  ];
  assert.equal(ytdl.ytDlpPickAudioFormat(formats).format_id, "140");
});

await check("googleVideoAddressFamily follows the ip param", async () => {
  assert.equal(ytdl.googleVideoAddressFamily("https://rr.example/videoplayback?ip=2404%3Aaa%3Abb"), 6);
  assert.equal(ytdl.googleVideoAddressFamily("https://rr.example/videoplayback?ip=203.0.113.9"), 4);
  assert.equal(ytdl.googleVideoAddressFamily("https://media.example/v.mp4"), undefined);
  assert.equal(ytdl.googleVideoAddressFamily("not a url"), undefined);
});

axios.get = originalGet;

let failed = 0;
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : ` — ${r.error}`}`);
  if (!r.ok) failed++;
}
console.log(`\n${results.length - failed}/${results.length} ytdl checks passed`);
process.exit(failed ? 1 : 0);
