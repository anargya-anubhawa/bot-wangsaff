const pluginConfig = {
    name: "autoGX",
    alias: [],
    category: "fun",
    description: "Auto respon jika ada yang menyebut GX",
    usage: ".autoGX on/off",
    example: ".autoGX on",
    cooldown: 3
}

// global agar tidak reset saat hot reload
if (!global.autoGX) global.autoGX = false

async function handler(m) {

    const text = (m.text || "").toLowerCase()
    const args = text.split(" ")[1]

    if (!args) {
        return m.reply(
`╭─〔 ❤️ GX AUTO RESPON 〕
│
│ 📌 Perintah:
│ • .autoGX on
│ • .autoGX off
│
│ GX akan otomatis
│ merespon jika namanya disebut.
│
╰────────────`
        )
    }

    if (args === "on") {
        global.autoGX = true

        return m.reply(
`╭─〔 ❤️ GX 〕
│
│ Ara ara~
│ Auto respon sekarang *AKTIF*
│
│ Panggil aku kapan saja
│ Darling~
│
╰────────────`
        )
    }

    if (args === "off") {
        global.autoGX = false

        return m.reply(
`╭─〔 GX 〕
│
│ Hmph!
│ Auto respon dimatikan.
│
│ Sampai jumpa Darling~
│
╰────────────`
        )
    }

}

async function before(m, { sock }) {

    if (!global.autoGX) return

    const text = (m.text || "").toLowerCase()

    const trigger = [

        "GX",
        "GX",
        "02",
        "GX",
        "zero2",
        "GX ai",
        "GX ai",
        "bot GX",
        "GX bot",
        "02 ai",
        "darling GX",
        "GXoo",
        "GXoo",
        "02 darling",
        "GX chan",
        "GX-chan"

    ]

    if (!trigger.some(v => text.includes(v))) return

    const name = m.pushName || "Darling"

    const respon = [

`╭─〔 ❤️ GX 〕
│
│ Ara ara~
│ ${name} memanggilku?
│
│ Ada yang bisa
│ GX bantu?
│
╰────────────`,

`╭─〔 GX 〕
│
│ Fufu~
│ Aku mendengar
│ namaku disebut.
│
│ Halo ${name}.
│
╰────────────`,

`╭─〔 GX 〕
│
│ Eh?
│ ${name} kangen aku ya?
│
│ Darling lucu~
│
╰────────────`,

`╭─〔 GX 〕
│
│ Ara ara~
│ Jangan panggil aku
│ sembarangan.
│
│ ...tapi kalau kamu
│ boleh ${name}.
│
╰────────────`,

`╭─〔 GX 〕
│
│ Hmph!
│ Siapa yang memanggil
│ GX?
│
│ Oh ternyata kamu~
│
╰────────────`,

`╭─〔 GX 〕
│
│ Darling ${name}~
│ Kamu memanggilku?
│
│ Aku datang ❤️
│
╰────────────`,

`╭─〔 GX 〕
│
│ Fufu~
│ Aku merasa
│ seseorang menyebutku.
│
│ Hai ${name}.
│
╰────────────`,

`╭─〔 GX 〕
│
│ Eh ${name}!
│ Kamu memanggil
│ GX?
│
│ Aku disini~
│
╰────────────`

]

    const random = respon[Math.floor(Math.random() * respon.length)]

    await sock.sendMessage(m.chat, { text: random }, { quoted: m })

}
export { pluginConfig as config, handler, before };