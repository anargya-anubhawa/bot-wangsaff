// Umbrella (RAT) config — versi bot VEA (single instance)
// Dipakai oleh rat.cjs & server.cjs dengan bentuk yang sama seperti config.js
// di repo asal (serverConfigs[v1].*), hanya saja path-nya mengarah ke folder
// home bot.
const path = require('path');
const fs = require('fs');

const BASE_DIR = path.resolve(__dirname, '..', '..'); // root bot
const STATE_DIR = path.join(BASE_DIR, 'storage', 'umbrella');

let secrets = { API_KEY: '', BODY_KEY: '' };
try {
    const secretPath = path.join(STATE_DIR, '.secret.json');
    if (fs.existsSync(secretPath)) {
        secrets = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
    }
} catch (e) {
    console.error('[UMBRELLA] Failed to load .secret.json:', e.message);
}

let tunnel = {
    mode: 'local',
    hostname: null,
    token: null,
    tokenV1: null,
    tokenV2: null,
    http2: false
};
try {
    const tunnelPath = path.join(STATE_DIR, '.tunnel.json');
    if (fs.existsSync(tunnelPath)) {
        const parsed = JSON.parse(fs.readFileSync(tunnelPath, 'utf8'));
        if (parsed && typeof parsed === 'object') tunnel = { ...tunnel, ...parsed };
    }
} catch (e) {
    console.error('[UMBRELLA] Failed to load .tunnel.json:', e.message);
}

if (process.env.UMBRELLA_TUNNEL_MODE) tunnel.mode = process.env.UMBRELLA_TUNNEL_MODE;
if (process.env.UMBRELLA_TUNNEL_HOSTNAME) tunnel.hostname = process.env.UMBRELLA_TUNNEL_HOSTNAME;
if (process.env.UMBRELLA_TUNNEL_TOKEN) tunnel.token = process.env.UMBRELLA_TUNNEL_TOKEN;

if (!['local', 'quick', 'named'].includes(tunnel.mode)) {
    console.error(`[UMBRELLA] TUNNEL_MODE '${tunnel.mode}' tidak dikenal, fallback ke 'local'`);
    tunnel.mode = 'local';
}
if (tunnel.mode === 'named' && !tunnel.token && !tunnel.tokenV1 && !tunnel.tokenV2) {
    console.error('[UMBRELLA] mode named butuh token tunnel. Fallback ke \'local\'.');
    tunnel.mode = 'local';
}

const RAT_PORT = Number(process.env.UMBRELLA_RAT_PORT) || 3199;

const configs = {
    v1: {
        port: Number(process.env.UMBRELLA_API_PORT) || 3399,
        authDir: path.join(STATE_DIR, 'auth'),
        dbFile: path.join(STATE_DIR, 'sender-db.json'),
        ratPort: RAT_PORT,
        ratDir: path.join(STATE_DIR, 'rat'),
        ratSession: path.join(STATE_DIR, 'rat', 'sessions.json'),
        ratCaptureDir: path.join(STATE_DIR, 'rat', 'captures'),
        label: 'VEA - Umbrella'
    }
};

for (const key of Object.keys(configs)) {
    configs[key].secrets = secrets;
    configs[key].tunnel = tunnel;
    configs[key].tunnelToken = key === 'v1'
        ? (tunnel.tokenV1 || tunnel.token || null)
        : (tunnel.tokenV2 || tunnel.token || null);
}

module.exports = configs;
module.exports.__tunnel = tunnel;
