

let handler = async (m, { text, command, usedPrefix }) => {
    if (!text) throw `Use example ${usedPrefix}${command} i'm alien?`
    const jawaban = [
        'Mungkin suatu hari',
        'Tidak juga',
        'Tidak keduanya',
        'Kurasa tidak',
        'Ya',
        'Coba tanya lagi',
        'Tidak ada'
    ]
    m.reply(`"${jawaban[Math.floor(Math.random() * jawaban.length)]}."`)
}
handler.help = ['kerang', 'kerangajaib'].map(v => v + ' <teks>')
handler.tags = ['fun']

handler.command = /^(kulit)?kerang(ajaib)?$/i

export default handler
