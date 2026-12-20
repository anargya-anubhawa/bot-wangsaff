/**
 * VEA — Adobe PDF Services API (cloud office → PDF fallback)
 *
 * Used by `lib/pdf-convert.js` when LibreOffice is not installed on the bot
 * host (or failed): the document is uploaded to Adobe PDF Services, which
 * converts it with full fidelity, and the resulting PDF is downloaded back.
 * The free developer credentials only need two env vars in `.env`:
 *
 *   PDF_SERVICES_CLIENT_ID     (the Adobe "client_id" / API key)
 *   PDF_SERVICES_CLIENT_SECRET (the Adobe "client_secret")
 *
 * Get a free credential at
 * https://developer.adobe.com/document-services/docs/overview/pdf-services-api/
 *
 * REST flow (no SDK dependency, plain `fetch`):
 *   1. POST {base}/token                          → access_token (cached)
 *   2. POST {base}/assets {mediaType}             → {assetID, uploadUri}
 *   3. PUT  uploadUri (raw bytes, pre-signed S3)  → 200
 *   4. POST {base}/operation/createpdf {assetID}  → 201 + Location header
 *   5. GET  Location (poll)                       → done | in progress | failed
 *   6. GET  asset.downloadUri (pre-signed S3)     → PDF bytes
 *
 * Nothing here throws with credentials in the message: error texts are built
 * from Adobe's own `{error:{code,message}}` bodies and truncated.
 */
import { logger } from "./logger.js";

const DEFAULT_BASE_URL = "https://pdf-services.adobe.io";
const DEFAULT_POLL_MS = 2000;
/** Adobe cloud jobs can outlive the local LibreOffice timeout budget. */
const MIN_DEADLINE_MS = 120000;
const REQUEST_TIMEOUT_MS = 30000;

/**
 * Extensions the Create PDF operation accepts → media type sent to `/assets`.
 * (Per the OpenAPI `CreatePDFInternal` schema: bmp, doc, docx, gif, jpeg,
 * jpg, png, ppt, pptx, rtf, tif, tiff, txt, xls, xlsx, md.)
 */
export const ADOBE_MEDIA_TYPES = Object.freeze({
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  rtf: "application/rtf",
  txt: "text/plain",
  md: "text/markdown",
  html: "text/html",
  htm: "text/html",
  bmp: "image/bmp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  tif: "image/tiff",
  tiff: "image/tiff",
});

/** Media type Adobe needs for an extension, or null when unsupported. */
export function adobeMediaTypeFor(ext) {
  return ADOBE_MEDIA_TYPES[String(ext || "").toLowerCase()] || null;
}

/** True when the Adobe Create PDF operation accepts this extension. */
export function isAdobeSupported(ext) {
  return Boolean(adobeMediaTypeFor(ext));
}

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Adobe credentials from `.env`. Both values must be present and non-empty;
 * empty placeholders (the `.env.example` defaults) count as "not configured".
 * @returns {{clientId:string, clientSecret:string, baseUrl:string}|null}
 */
export function getAdobeConfig() {
  const clientId = String(process.env.PDF_SERVICES_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.PDF_SERVICES_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) return null;
  const baseUrl = (
    String(process.env.PDF_SERVICES_BASE_URL || "").trim() || DEFAULT_BASE_URL
  ).replace(/\/+$/, "");
  return { clientId, clientSecret, baseUrl };
}

/** True when the Adobe cloud fallback is usable (credentials present). */
export function isAdobeConfigured() {
  return Boolean(getAdobeConfig());
}

/* ─────────────────────────── access token (cached) ─────────────────────────── */

let tokenCache = null; // {clientId, token, expiresAt}
let tokenInflight = null; // Promise<string> | null

/** Test helper — forget the cached access token. */
export function resetAdobeTokenCache() {
  tokenCache = null;
  tokenInflight = null;
}

function fetchWithTimeout(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return Promise.resolve()
    .then(() => fetchImpl(url, { ...init, signal: controller.signal }))
    .finally(() => clearTimeout(timer));
}

/** Human-readable detail from an Adobe error/success JSON body (no secrets). */
function bodyDetail(body) {
  if (!body || typeof body !== "object") return "";
  const err = body.error;
  if (err && typeof err === "object") {
    const parts = [err.code, err.message].filter(Boolean);
    if (parts.length) return parts.join(": ");
  }
  if (typeof body.message === "string" && body.message) return body.message;
  return "";
}

async function readJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function adobeError(res, step) {
  const body = await readJsonSafe(res);
  const detail = bodyDetail(body);
  const status = res.status ? `HTTP ${res.status}` : "no response";
  return new Error(`Adobe PDF Services (${step}): ${status}${detail ? ` — ${detail}` : ""}`);
}

/**
 * Get (or reuse) an access token: POST {base}/token with the client
 * credentials as a form. Concurrent callers share one in-flight request.
 */
async function getAccessToken(config, fetchImpl, timeoutMs) {
  if (tokenCache && tokenCache.clientId === config.clientId && tokenCache.expiresAt > Date.now()) {
    return tokenCache.token;
  }
  if (!tokenInflight) {
    tokenInflight = (async () => {
      const res = await fetchWithTimeout(
        fetchImpl,
        `${config.baseUrl}/token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: config.clientId,
            client_secret: config.clientSecret,
          }),
        },
        timeoutMs,
      );
      if (!res.ok) throw await adobeError(res, "token");
      const body = await readJsonSafe(res);
      const token = body?.access_token;
      if (!token) throw new Error("Adobe PDF Services (token): response has no access_token");
      const expiresInMs = num(body?.expires_in, 3500) * 1000;
      // Keep a safety margin so a token never expires mid-job.
      tokenCache = {
        clientId: config.clientId,
        token,
        expiresAt: Date.now() + Math.max(expiresInMs - 60000, 30000),
      };
      return token;
    })().finally(() => {
      tokenInflight = null;
    });
  }
  return tokenInflight;
}

/**
 * Authenticated Adobe request with a single token-refresh retry on 401.
 * `makeToken()` is re-evaluated per attempt so the retry uses a fresh token.
 */
async function authedRequest(config, fetchImpl, url, init, timeoutMs, step) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken(config, fetchImpl, timeoutMs);
    const res = await fetchWithTimeout(
      fetchImpl,
      url,
      {
        ...init,
        headers: {
          ...(init.headers || {}),
          Authorization: `Bearer ${token}`,
          "x-api-key": config.clientId,
        },
      },
      timeoutMs,
    );
    if (res.status === 401 && attempt === 0) {
      tokenCache = null;
      continue;
    }
    if (!res.ok) throw await adobeError(res, step);
    return res;
  }
  throw new Error(`Adobe PDF Services (${step}): unauthorized after token refresh`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Extract the pre-signed download URI from a finished job-status body. */
function downloadUriOf(job) {
  return (
    job?.asset?.downloadUri ||
    job?.downloadUri ||
    job?.dowloadUri ||
    job?.result?.asset?.downloadUri ||
    null
  );
}

/* ─────────────────────────── entry point ─────────────────────────── */

/**
 * Convert an office document to PDF via Adobe PDF Services (Create PDF).
 *
 * @param {Buffer} buffer raw file bytes
 * @param {string} ext    lower-case input extension ("docx", "doc", "pptx", …)
 * @param {{timeoutMs?:number, pollMs?:number, fetchImpl?:Function}} [options]
 *        `fetchImpl` exists for tests; production uses the global `fetch`.
 * @returns {Promise<Buffer>} the resulting PDF bytes
 */
export async function convertWithAdobe(buffer, ext, options = {}) {
  const config = getAdobeConfig();
  if (!config) {
    throw new Error(
      "Adobe PDF Services is not configured (set PDF_SERVICES_CLIENT_ID and PDF_SERVICES_CLIENT_SECRET in .env).",
    );
  }
  const mediaType = adobeMediaTypeFor(ext);
  if (!mediaType) {
    throw new Error(`Adobe PDF Services does not support ".${String(ext || "").toLowerCase()}" files.`);
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new Error("Empty file");

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new Error("Adobe PDF Services needs a fetch implementation (Node >= 18).");
  }

  const budgetMs = Math.max(num(options.timeoutMs, 90000), MIN_DEADLINE_MS);
  const deadline = Date.now() + budgetMs;
  const pollMs = num(options.pollMs ?? process.env.PDF_ADOBE_POLL_MS, DEFAULT_POLL_MS);
  const remaining = () => {
    const left = deadline - Date.now();
    if (left <= 0) throw new Error("Adobe PDF Services conversion timed out");
    return Math.min(left, REQUEST_TIMEOUT_MS);
  };

  // 1) Reserve an upload slot (pre-signed URI + assetID).
  const assetRes = await authedRequest(
    config,
    fetchImpl,
    `${config.baseUrl}/assets`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaType }),
    },
    remaining(),
    "create asset",
  );
  const assetBody = await readJsonSafe(assetRes);
  const assetId = assetBody?.assetID;
  const uploadUri = assetBody?.uploadUri;
  if (!assetId || !uploadUri) {
    throw new Error("Adobe PDF Services (create asset): response missing assetID/uploadUri");
  }

  // 2) Upload the raw bytes straight to Adobe's storage (pre-signed PUT).
  const uploadRes = await fetchWithTimeout(
    fetchImpl,
    uploadUri,
    { method: "PUT", headers: { "Content-Type": mediaType }, body: buffer },
    remaining(),
  );
  if (!uploadRes.ok) throw await adobeError(uploadRes, "upload");

  // 3) Submit the Create PDF job; the poll URL comes back in `Location`.
  const jobRes = await authedRequest(
    config,
    fetchImpl,
    `${config.baseUrl}/operation/createpdf`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assetID: assetId }),
    },
    remaining(),
    "createpdf",
  );
  const location =
    (typeof jobRes.headers?.get === "function" && jobRes.headers.get("location")) ||
    jobRes.headers?.location ||
    null;
  if (!location) {
    throw new Error("Adobe PDF Services (createpdf): response has no Location header to poll");
  }

  // 4) Poll until done/failed or the overall deadline passes.
  for (;;) {
    const statusRes = await authedRequest(config, fetchImpl, location, { method: "GET" }, remaining(), "job status");
    const job = await readJsonSafe(statusRes);
    const status = String(job?.status || "").toLowerCase();
    if (status === "done") {
      const downloadUri = downloadUriOf(job);
      if (!downloadUri) {
        throw new Error("Adobe PDF Services (job status): done but no downloadUri in response");
      }
      // 5) Download the result (pre-signed; no auth headers).
      const dlRes = await fetchWithTimeout(fetchImpl, downloadUri, { method: "GET" }, remaining());
      if (!dlRes.ok) throw await adobeError(dlRes, "download");
      const pdf = Buffer.from(await dlRes.arrayBuffer());
      if (!pdf.length || pdf.subarray(0, 5).toString("latin1") !== "%PDF-") {
        throw new Error("Adobe PDF Services (download): result is not a PDF");
      }
      logger.info(`pdf: Adobe converted .${String(ext).toLowerCase()} (${buffer.length} → ${pdf.length} bytes)`);
      return pdf;
    }
    if (status === "failed") {
      const detail = bodyDetail(job) || job?.error?.code || "job failed";
      throw new Error(`Adobe PDF Services (createpdf): ${detail}`);
    }
    if (status !== "in progress" && status !== "in_progress" && status !== "") {
      throw new Error(`Adobe PDF Services (job status): unexpected status "${job?.status}"`);
    }
    if (Date.now() + pollMs >= deadline) {
      throw new Error("Adobe PDF Services conversion timed out");
    }
    await sleep(pollMs);
  }
}
