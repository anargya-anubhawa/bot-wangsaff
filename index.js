/* Patch vendored Baileys before any static import can evaluate its socket modules. */
import "./lib/baileys-chat-theme-patch.js";
const runtime = await import("./index-runtime.js");
export const boot = runtime.boot;
