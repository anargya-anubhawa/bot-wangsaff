/**
 * VEA — hook untuk "pending input" (menu interaktif → user mengetik jawaban).
 *
 * Core `messageHandler` memanggil `runPendingConsumers(m, ctx)` untuk pesan
 * non-command yang bukan flow-action. Plugin mendaftarkan consumer yang
 * mengembalikan `true` bila pesan itu miliknya (mis. menu umbrella yang
 * menunggu `<target> <jumlah>`).
 */
const consumers = new Set();

/**
 * @param {(m:object, ctx:object) => Promise<boolean>} fn
 */
export function registerPendingConsumer(fn) {
  if (typeof fn !== "function") return false;
  consumers.add(fn);
  return true;
}

/** @returns {number} jumlah consumer terdaftar (untuk debugging/test). */
export function pendingConsumerCount() {
  return consumers.size;
}

/**
 * @returns {Promise<boolean>} true bila salah satu consumer menangani pesan.
 */
export async function runPendingConsumers(m, ctx) {
  for (const fn of consumers) {
    try {
      if (await fn(m, ctx)) return true;
    } catch {
      /* consumer tidak boleh mematikan pipeline */
    }
  }
  return false;
}
