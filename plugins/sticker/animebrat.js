import config from '../../config.js'
import { f } from '../../src/lib/VEA-http.js'
import te from '../../src/lib/VEA-error.js'
const pluginConfig = {
    name: 'animebrat',
    alias: [],
    category: 'sticker',
    description: 'Membuat sticker brat',
    usage: '.animebrat <text>',
    example: '.animebrat Hai semua',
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
        return m.reply(`🖼️ *ʙʀᴀᴛ ᴀɴɪᴍᴇ sᴛɪᴄᴋᴇʀ*\n\n> Masukkan teks\n\n\`Contoh: ${m.prefix}animebrat Hai semua\``)
    }

    m.react('🕕')

    try {
        const url = `https://api.nexray.eu.cc/maker/bratanime?text=${encodeURIComponent(text)}`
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
