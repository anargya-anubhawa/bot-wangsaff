import { addExifToWebp } from '../../src/lib/VEA-exif.js'
import config from '../../config.js'
import { f } from '../../src/lib/VEA-http.js'
import te from '../../src/lib/VEA-error.js'
const pluginConfig = {
    name: 'attp',
    alias: ['attp2', 'attp3'],
    category: 'sticker',
    description: 'Membuat sticker animated text',
    usage: '.attp <teks>',
    example: '.attp Hello World',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 1,
    isEnabled: true
}
async function handler(m, { sock }) {
    let text = m.text?.trim()
    if (!text && m.quoted?.text) {
        text = m.quoted.text.trim()
    }
    if (!text) {
        return m.reply(
            `🎨 *ᴀɴɪᴍᴀᴛᴇᴅ ᴛᴇxᴛ sᴛɪᴄᴋᴇʀ*\n\n` +
            `> Masukkan teks untuk sticker\n\n` +
            `> Contoh: \`${m.prefix}attp Hello World\``
        )
    }
    if (text.length > 100) {
        return m.reply(`❌ Teks terlalu panjang! Maksimal 100 karakter.`)
    }
    m.react('🕕')
    try {
        /* The GIF from the maker API has to become an animated WEBP first —
         * a raw GIF buffer is not a sticker and would fail to render. */
        const url = `https://api.nexray.eu.cc/maker/attp?text=${encodeURIComponent(text)}`
        const buffer = await f(url, 'buffer')
        if (!buffer) throw new Error('Gagal mengunduh sticker dari server')
        const getSharp = async () => (await import('sharp')).default
        const webp = await (await getSharp())(buffer, { animated: true })
            .resize(512, 512, {
                fit: 'contain',
                background: { r: 0, g: 0, b: 0, alpha: 0 }
            })
            .webp({ quality: 80 })
            .toBuffer()
        let finalSticker = webp
        try {
            finalSticker = await addExifToWebp(webp, {
                packname: config.sticker.packname,
                author: config.sticker.author
            })
        } catch (e) {
            console.log('Exif error:', e)
        }
        await sock.sendMessage(m.chat, { sticker: finalSticker }, { quoted: m })
        m.react('✅')
    } catch (err) {
        m.react('☢')
        m.reply(te(m.prefix, m.command, m.pushName))
    }
}
export { pluginConfig as config, handler }
