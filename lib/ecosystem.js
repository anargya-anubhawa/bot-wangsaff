/**
 * VEA — host ecosystem report (Pterodactyl / container awareness)
 *
 * Logs once at boot which host capabilities each optional feature depends on,
 * so a degraded environment is visible immediately instead of surfacing as a
 * user-facing "timeout" later. Read-only: nothing here changes behaviour.
 */
import { existsSync, statfsSync } from "fs";
import { logger } from "./logger.js";

function hasBinary(name) {
  for (const dir of String(process.env.PATH || "").split(":")) {
    if (!dir) continue;
    try {
      if (existsSync(`${dir}/${name}`)) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

/** The capability report. Cheap, synchronous, safe to call at boot. */
export function collectEcosystem() {
  return {
    pingBinary: hasBinary("ping"),
    dfBinary: hasBinary("df"),
    statfs: typeof statfsSync === "function",
  };
}

/** Log the report in one compact line. */
export function reportEcosystem() {
  const eco = collectEcosystem();
  const parts = [
    `ping: ${eco.pingBinary ? "icmp+tcp" : "tcp (fallback)"}`,
    `disk: ${eco.dfBinary ? "df" : eco.statfs ? "statfs (fallback)" : "unavailable"}`,
  ];
  logger.info(`ecosystem: ${parts.join(", ")}`);
  return eco;
}
