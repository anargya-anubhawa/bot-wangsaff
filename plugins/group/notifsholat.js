/**
 * VEA — /notifsholat (alias /notifsolat)
 *
 * Per-group toggle for the prayer-time reminder (`lib/prayer.js`), plus owner
 * controls for the master switch and the city the schedule is fetched for.
 *
 *   .notifsholat                     → status (grup, lokasi, jadwal hari ini)
 *   .notifsholat on|off              → toggle for THIS group (admin / owner)
 *   .notifsholat kota <nama>         → owner: choose the city (myquran search)
 *
 * The reminder itself is sent by the scheduler tick (`lib/scheduler.js`), which
 * calls `checkPrayerReminders()` every 30 s. There is NO global/master switch:
 * a group receives a reminder purely when its own `notifSholat` flag is true
 * (manual per-group opt-in only).
 */
import { getDatabase } from '../../src/lib/VEA-database.js'
import {
    PRAYERS,
    findCity,
    getPrayerCity,
    getTodaySchedule,
    prayerTime,
    setPrayerCity,
} from '../../lib/prayer.js'

const pluginConfig = {
    name: 'notifsholat',
    alias: ['notifsolat'],
    category: 'group',
    description: 'Pengingat waktu sholat untuk grup ini (toggle per grup; owner: kota)',
    usage: '.notifsholat [on|off|kota <nama>]',
    examples: ['.notifsholat', '.notifsholat on', '.notifsholat kota bandung'],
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
            `> Aktifkan per grup: \`${m.prefix}notifsholat on\` (admin grup)`
        );
    }

    /* ── `.notifsholat global …` — removed: enablement is per-group only ── */
    if (sub === 'global') {
        return m.reply(
            `ℹ️ Saklar global pengingat sholat sudah dihapus — sekarang murni per grup.\n\n` +
            `> Aktifkan di grup ini: \`${m.prefix}notifsholat on\` (admin grup)\n` +
            `> Nonaktifkan: \`${m.prefix}notifsholat off\``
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
            return m.reply(
                `✅ *ɴᴏᴛɪꜰ sʜᴏʟᴀᴛ ᴅɪᴀᴋᴛɪꜰᴋᴀɴ*\n\n> Grup ini akan menerima pengingat waktu sholat\n> Lokasi: ${kota.nama}`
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
        `Status Grup: *${statusGrup}*\n` +
        `Lokasi: *${kota.nama}*\n\n` +
        `${renderSchedule(schedule)}\n\n` +
        `*PENGATURAN GRUP (admin):*\n` +
        `• *${m.prefix}notifsholat on* — Aktifkan notif di grup ini\n` +
        `• *${m.prefix}notifsholat off* — Nonaktifkan notif di grup ini\n\n` +
        `*PENGATURAN OWNER:*\n` +
        `• *${m.prefix}notifsholat kota <nama>* — ganti kota\n\n` +
        `*CARA KERJA:*\n` +
        `1. Mengirim jadwal sholat saat masuk waktu (dari myquran.com)\n` +
        `2. Hanya grup yang mengaktifkan notif ini yang menerima pesan.\n` +
        `3. Jika grup terganggu, admin dapat mematikan khusus untuk grup ini.`
    );
}

export { pluginConfig as config, handler }
