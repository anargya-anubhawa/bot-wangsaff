// Umbrella sent-log — mencatat pesan bug/virtex yang dikirim supaya bisa
// di-`unsend` (revoke) lewat ID-nya.
//
// File: storage/umbrella/sent-log.json
// Isi : Array<{ id, jid, mode, label, ts }>  — dibatasi 500 entri terakhir.
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..', '..');       // root bot
const DIR = path.join(ROOT, 'storage', 'umbrella');
const FILE = path.join(DIR, 'sent-log.json');
const MAX = 500;

function ensureDir() {
    try { fs.mkdirSync(DIR, { recursive: true }); } catch {}
}

function load() {
    try {
        const raw = fs.readFileSync(FILE, 'utf8');
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function save(list) {
    ensureDir();
    try {
        fs.writeFileSync(FILE, JSON.stringify(list.slice(-MAX), null, 2));
        return true;
    } catch {
        return false;
    }
}

/** Tambah entri { id, jid, mode, label?, ts? }. */
function record(entry) {
    const id = String(entry?.id || '').trim();
    if (!id) return false;
    const list = load();
    // replace duplicates
    const filtered = list.filter((e) => e.id !== id);
    filtered.push({
        id,
        jid: entry.jid || '',
        mode: entry.mode || '',
        label: entry.label || '',
        ts: entry.ts || Date.now(),
    });
    return save(filtered);
}

/** Cari entri berdasarkan id (case-insensitive). */
function find(id) {
    const needle = String(id || '').trim().toUpperCase();
    if (!needle) return null;
    return load().find((e) => String(e.id || '').toUpperCase() === needle) || null;
}

/** Daftar entri terbaru, opsional difilter by jid. */
function list(jid = null, limit = 20) {
    let items = load();
    if (jid) items = items.filter((e) => e.jid === jid);
    return items.slice(-limit).reverse();
}

/** Hapus entri berdasarkan id. */
function forget(id) {
    const needle = String(id || '').trim().toUpperCase();
    if (!needle) return false;
    const before = load();
    const after = before.filter((e) => String(e.id || '').toUpperCase() !== needle);
    if (after.length === before.length) return false;
    save(after);
    return true;
}

/** Kosongkan log (opsional per jid). */
function clear(jid = null) {
    if (!jid) return save([]);
    const kept = load().filter((e) => e.jid !== jid);
    return save(kept);
}

module.exports = { record, find, list, forget, clear, FILE };
