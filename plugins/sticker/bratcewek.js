import config from '../../config.js'
import { f } from '../../src/lib/VEA-http.js'
import te from '../../src/lib/VEA-error.js'
const pluginConfig = {
    name: 'bratcewek',
    alias: ['cewekbrat', 'bratperempuan', 'bratgirl'],
    category: 'sticker',
    description: 'Membuat sticker brat',
    usage: '.bratcewek <text>',
    example: '.bratcewek Hai semua',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock }) {
    const text = m.args.join(' ')
    if (!text) {
        return m.reply(`🖼️ *ʙʀᴀᴛ cᴇᴡᴇᴋ sᴛɪᴄᴋᴇʀ*\n\n> Masukkan teks\n\n\`Contoh: ${m.prefix}bratcewek Hai semua\``)
    }

    m.react('🕕')

    try {
        /* The dedicated `cewekbrat` endpoint is gone upstream; fall back to
         * the plain brat maker so the command still produces a sticker. */
        const url = `https://api.nexray.eu.cc/maker/brat?text=${encodeURIComponent(text)}`
        const buffer = await f(url, 'buffer')
        if (!buffer) throw new Error('Gagal mengunduh sticker dari server')
        await sock.sendImageAsSticker(m.chat, buffer, m, {
            packname: config.sticker.packname,
            author: config.sticker.author
        })
        m.react('✅')
    } catch (error) {
        m.react('☢')
        m.reply(te(m.prefix, m.command, m.pushName))
    }
}

export { pluginConfig as config, handler }
