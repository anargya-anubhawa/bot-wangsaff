/**
 * VEA — /notifsholat (alias /notifsolat)
 *
 * Per-group toggle for the prayer-time reminder (`lib/prayer.js`), plus owner
 * controls for the master switch and the city the schedule is fetched for.
 *
 *   .notifsholat                     → status (global, grup, lokasi, jadwal hari ini)
 *   .notifsholat on|off              → toggle for THIS group (admin / owner)
 *   .notifsholat kota <nama>         → owner: choose the city (myquran search)
 *   .notifsholat global on|off       → owner: master switch (`autoSholat`)
 *
 * The reminder itself is sent by the scheduler tick (`lib/scheduler.js`), which
 * calls `checkPrayerReminders()` every 30 s. A group only receives a reminder
 * when BOTH the global switch is on AND this group's `notifSholat` is true.
 */
import { getDatabase } from '../../src/lib/VEA-database.js'
import {
    PRAYERS,
    findCity,
    getPrayerCity,
    getTodaySchedule,
    isPrayerGlobalEnabled,
    prayerTime,
    setPrayerCity,
    setPrayerGlobalEnabled,
} from '../../lib/prayer.js'

const pluginConfig = {
    name: 'notifsholat',
    alias: ['notifsolat'],
    category: 'group',
    description: 'Pengingat waktu sholat untuk grup ini (toggle; owner: kota & global)',
    usage: '.notifsholat [on|off|kota <nama>|global on|off]',
    examples: ['.notifsholat', '.notifsholat on', '.notifsholat kota bandung', '.notifsholat global on'],
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    isAdmin: true,
    isBotAdmin: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
};

function renderSchedule(schedule) {
    if (!schedule) return '⚠️ _Jadwal hari ini belum bisa diambil._';
    const lines = [];
    lines.push(`> ${schedule.lokasi}${schedule.daerah ? `, ${schedule.daerah}` : ''}`);
    lines.push(`> ${schedule.tanggal || ''}`);
    for (const p of PRAYERS) {
        const t = prayerTime(schedule, p.key);
        if (t) lines.push(`> • ${p.label}: \`${t}\``);
    }
    return lines.join('\n');
}

async function handler(m, { db }) {
    const args = m.args || [];
    const sub = (args[0] || '').toLowerCase();
    const group = db.getGroup(m.chat) || {};
    const globalDb = getDatabase();
    const kota = getPrayerCity();
    const isGlobalActive = isPrayerGlobalEnabled();
    const statusGrup = group.notifSholat === true ? '✅ AKTIF' : '❌ NONAKTIF';

    /* ── owner: `.notifsholat kota <nama>` ── */
    if (sub === 'kota' || sub === 'city') {
        if (!m.isOwner) return m.reply('🔒 *Hanya owner* yang boleh mengatur kota.');
        const query = args.slice(1).join(' ').trim();
        if (!query) {
            return m.reply(
                `📍 *Kota Pengingat Sholat*\n\n> Sekarang: \`${kota.nama}\` (id ${kota.id})\n\n` +
                `> Ganti: \`${m.prefix}notifsholat kota <nama>\`\n> Contoh: \`${m.prefix}notifsholat kota bandung\``
            );
        }
        await m.react?.('🕕');
        const found = await findCity(query);
        if (!found) {
            await m.react?.('❌');
            return m.reply(`❌ Kota \`${query}\` tidak ditemukan.\n\n> Coba nama lain, mis. \`jakarta\`, \`bandung\`, \`surabaya\`.`);
        }
        setPrayerCity(found);
        const schedule = await getTodaySchedule({ force: true }).catch(() => null);
        await m.react?.('✅');
        return m.reply(
            `✅ *Kota Pengingat Sholat diset*\n\n> Lokasi: *${found.nama}*\n> ID: \`${found.id}\`\n\n` +
            (schedule ? `${renderSchedule(schedule)}\n\n` : '') +
            `> Aktifkan global: \`${m.prefix}notifsholat global on\``
        );
    }

    /* ── owner: `.notifsholat global on|off` ── */
    if (sub === 'global') {
        if (!m.isOwner) return m.reply('🔒 *Hanya owner* yang boleh mengubah status global.');
        const value = (args[1] || '').toLowerCase();
        if (value !== 'on' && value !== 'off') {
            return m.reply(
                `🌐 *Status Global Pengingat Sholat*: *${isGlobalActive ? '✅ AKTIF' : '❌ NONAKTIF'}*\n\n` +
                `> \`${m.prefix}notifsholat global on\` — aktifkan\n> \`${m.prefix}notifsholat global off\` — nonaktifkan`
            );
        }
        const enabled = value === 'on';
        setPrayerGlobalEnabled(enabled);
        return m.reply(
            enabled
                ? `✅ *Pengingat sholat global AKTIF*\n\n> Lokasi: *${kota.nama}*\n> Grup yang menerima: yang menerima \`${m.prefix}notifsholat on\``
                : `❌ *Pengingat sholat global DINONAKTIFKAN*\n\n> Tidak ada grup yang menerima adzan sampai diaktifkan lagi.`
        );
    }

    /* ── group toggle: admin / owner ── */
    if (sub === 'on' || sub === 'off') {
        if (!m.isAdmin && !m.isOwner) {
            return m.reply(`❌ Hanya admin grup yang bisa menggunakan fitur ini`);
        }
        if (sub === 'on') {
            group.notifSholat = true;
            db.setGroup(m.chat, group);
            let extra = '';
            if (!isGlobalActive) {
                /* Saklar global ikut dinyalakan: tanpa itu grup ini tidak akan
                   pernah menerima notif walau flag grup aktif — inilah sebab
                   lama "sudah di set tapi notif tidak masuk". */
                setPrayerGlobalEnabled(true);
                extra = `\n\n> 🌐 Status global sebelumnya NONAKTIF — sekarang ikut *diaktifkan*.`;
            }
            return m.reply(
                `✅ *ɴᴏᴛɪꜰ sʜᴏʟᴀᴛ ᴅɪᴀᴋᴛɪꜰᴋᴀɴ*\n\n> Grup ini akan menerima pengingat waktu sholat\n> Lokasi: ${kota.nama}${extra}`
            );
        }
        group.notifSholat = false;
        db.setGroup(m.chat, group);
        return m.reply(`❌ *ɴᴏᴛɪꜰ sʜᴏʟᴀᴛ ᴅɪɴᴏɴᴀᴋᴛɪꜰᴋᴀɴ*`);
    }

    /* ── status (default) ── */
    const schedule = await getTodaySchedule().catch(() => null);
    return m.reply(
        `🕌 *PENGINGAT WAKTU SHOLAT*\n\n` +
        `Status Global: *${isGlobalActive ? '✅ AKTIF' : '❌ NONAKTIF'}* (Dari Owner)\n` +
        `Status Grup: *${statusGrup}*\n` +
        `Lokasi: *${kota.nama}*\n\n` +
        `${renderSchedule(schedule)}\n\n` +
        `*PENGATURAN GRUP (admin):*\n` +
        `• *${m.prefix}notifsholat on* — Aktifkan notif di grup ini\n` +
        `• *${m.prefix}notifsholat off* — Nonaktifkan notif di grup ini\n\n` +
        `*PENGATURAN OWNER:*\n` +
        `• *${m.prefix}notifsholat kota <nama>* — ganti kota\n` +
        `• *${m.prefix}notifsholat global on|off* — saklar utama\n\n` +
        `*CARA KERJA:*\n` +
        `1. Mengirim jadwal sholat saat masuk waktu (dari myquran.com)\n` +
        `2. Jika Status Global NONAKTIF, grup tidak menerima meskipun Status Grup AKTIF.\n` +
        `3. Jika grup terganggu, admin dapat mematikan khusus untuk grup ini.`
    );
}

export { pluginConfig as config, handler }
