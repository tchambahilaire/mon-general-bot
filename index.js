// Mon General Bot - Core V2 (Clean Slate Refactor + WS Support)
const express = require('express');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers, makeCacheableSignalKeyStore, delay } = require('@whiskeysockets/baileys');
const QRCode = require("qrcode");
const pino = require("pino");
const fs = require("fs");
const path = require("path");
const https = require("https");
const chalk = require("chalk");
const figlet = require("figlet");
const WebSocket = require('ws');
const http = require('http');
const bodyParser = require("body-parser");
const os = require('os');
const axios = require('axios');
const cron = require('node-cron');
const googleTTS = require('google-tts-api');
require('dotenv').config();
const Groq = require("groq-sdk");
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const { convertToOpus } = require('./src/lib/audioHelper');
const viewOnce = require('./src/lib/viewOnce');


async function getAIResponse(prompt, systemPrompt = null) {
    if (!groq) return "❌ Erreur config: Clé API manquante sur le serveur.";

    if (!prompt || typeof prompt !== 'string') {
        return "Veuillez fournir une requête valide.";
    }

    try {
        const chatCompletion = await groq.chat.completions.create({
            "messages": [
                { "role": "system", "content": systemPrompt || "You are a helpful assistant." },
                { "role": "user", "content": prompt }
            ],
            "model": "groq/compound-mini",
            "temperature": 0.7,
            "max_tokens": 1024,
            "top_p": 1,
            "stream": false
        });

        return chatCompletion.choices[0].message.content.trim();
    } catch (error) {
        console.error(`[Groq Index Erreur] Detail:`, error.response?.data || error.message);
        if (error.status === 429) return "⏳ Limite de requêtes atteinte. Réessayez plus tard.";
        return "Désolé, j'ai une petite erreur de connexion. Je reviens vite !";
    }
}

// --- Configuration ---
const PORT = process.env.PORT || 10000;
const AUTH_FOLDER = path.join(__dirname, "session");
const PREFIX = process.env.BOT_PREFIX || "!";
const BOT_NAME = process.env.BOT_NAME || "Mon General Bot";
const OWNER_PN = (process.env.OWNER_NUMBER || "").replace(/[^0-9]/g, "");
const OWNER_LIDS = process.env.OWNER_IDS
    ? process.env.OWNER_IDS.split(",").map(id => id.trim().toLowerCase()).filter(Boolean)
    : [];
// Liste optionnelle de JIDs autorisés à interagir avec le bot (ex: 237xxxxxxx@s.whatsapp.net)
const ALLOWED_CHATS = process.env.ALLOWED_CHATS
    ? process.env.ALLOWED_CHATS.split(",").map(j => j.trim().toLowerCase()).filter(Boolean)
    : [];
const isOwner = (jid) => {
    if (typeof jid !== 'string') return false;
    const clean = jid.split(':')[0].split('@')[0].toLowerCase();
    return (OWNER_PN && clean === OWNER_PN) || OWNER_LIDS.includes(clean);
};
const isChatAllowed = (jid) => {
    if (!jid || ALLOWED_CHATS.length === 0) return true;
    return ALLOWED_CHATS.includes(jid.toLowerCase()) || ALLOWED_CHATS.includes(cleanJid(jid).toLowerCase());
};
const cleanJid = (jid) => jid ? jid.split(':')[0].split('@')[0] : "";
const startTime = new Date();
const botStartTime = Math.floor(Date.now() / 1000);

async function notifyOwner(text) {
    try {
        if (!OWNER_PN) return;
        const ownerJid = OWNER_PN + "@s.whatsapp.net";
        if (sock?.user) {
            await sock.sendMessage(ownerJid, { text: `🛡️ *LOGS SYSTÈME ${BOT_NAME.toUpperCase()}*\n━━━━━━━━━━━━━━\n${text}` });
        }
    } catch (e) {
        console.error("Owner Notification Failed:", e.message);
    }
}

async function syncSessionToRender() {
    const apiKey = process.env.RENDER_API_KEY;
    const serviceId = process.env.RENDER_SERVICE_ID;
    if (!apiKey || !serviceId) return;

    try {
        const credsPath = path.join(AUTH_FOLDER, 'creds.json');
        if (!fs.existsSync(credsPath)) return;

        const creds = fs.readFileSync(credsPath, 'utf-8');
        const sessionBase64 = Buffer.from(creds).toString('base64');

        if (process.env.SESSION_DATA === sessionBase64) return;

        console.log(chalk.blue("📤 [Render API] Sauvegarde automatique de la session..."));
        await axios.patch(`https://api.render.com/v1/services/${serviceId}/env-vars`,
            [{ key: "SESSION_DATA", value: sessionBase64 }],
            { headers: { Authorization: `Bearer ${apiKey}`, "Accept": "application/json", "Content-Type": "application/json" } }
        );
        console.log(chalk.green("✅ [Render API] Session sauvegardée ! Le bot va redémarrer pour appliquer la persistance."));
    } catch (error) {
        console.error(chalk.red("❌ [Render API] Échec de la sauvegarde:"), error.response?.data || error.message);
    }
}

let reconnectAttempts = 0;
let isStarting = false;
let latestQR = null;
let lastConnectedAt = 0;
let lastOwnerActionTime = 0;
let sock = null;

const processedMessages = new Set();
const messageCache = new Map();
const antideletePool = new Map(); // Global message pool for antidelete
let antilinkGroups = new Set(); // Groups with antilink ON
let antideleteGroups = new Set(); // Groups with antidelete ON
let welcomeGroups = new Set(); // Groups with welcome ON
let readReceiptsEnabled = false; // Global toggle for read receipts
let botMode = process.env.BOT_MODE || 'public'; // public | private
let bannedUsers = new Set();
let premiumUsers = new Set();
let disabledCommands = new Set();
let warnLimits = {}; // { jid: { user: count } }
let afkUsers = {}; // { jid: { reason, since } }
let groupWelcomeMessages = {}; // { jid: message }
let groupGoodbyeMessages = {}; // { jid: message }
let antibadGroups = new Set(); // groups with antibad ON
let groupBadwords = {}; // { jid: ["word", ...] }
const DEFAULT_BADWORDS = ['pute', 'connard', 'fdp', 'ntm', 'salope', 'enculé'];
let aiChatGroups = new Set(); // groups where AI chats without mention
let aiChatDM = true; // AI replies to normal DMs without command
const cooldowns = new Map(); // key -> timestamp
const COOLDOWN_MS = Number(process.env.COMMAND_COOLDOWN_MS || 2500);
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 10000);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 8);
const rateBuckets = new Map(); // sender -> { count, resetAt }

// --- Settings Persistence ---
const SETTINGS_FILE = path.join(__dirname, 'settings.json');
function saveSettings() {
    try {
        const data = {
            antilink: Array.from(antilinkGroups),
            antidelete: Array.from(antideleteGroups),
            welcome: Array.from(welcomeGroups),
            readReceiptsEnabled,
            botMode,
            bannedUsers: Array.from(bannedUsers),
            premiumUsers: Array.from(premiumUsers),
            disabledCommands: Array.from(disabledCommands),
            warnLimits,
            afkUsers,
            groupWelcomeMessages,
            groupGoodbyeMessages,
            antibad: Array.from(antibadGroups),
            groupBadwords,
            aiChatGroups: Array.from(aiChatGroups),
            aiChatDM,
        };
        fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2));
    } catch (e) {
        console.error("Failed to save settings:", e.message);
    }
}

function loadSettings() {
    try {
        if (fs.existsSync(SETTINGS_FILE)) {
            const data = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
            antilinkGroups = new Set(data.antilink || []);
            antideleteGroups = new Set(data.antidelete || []);
            welcomeGroups = new Set(data.welcome || []);
            readReceiptsEnabled = !!data.readReceiptsEnabled;
            botMode = data.botMode || botMode;
            bannedUsers = new Set(data.bannedUsers || []);
            premiumUsers = new Set(data.premiumUsers || []);
            disabledCommands = new Set(data.disabledCommands || []);
            warnLimits = data.warnLimits || {};
            afkUsers = data.afkUsers || {};
            groupWelcomeMessages = data.groupWelcomeMessages || {};
            groupGoodbyeMessages = data.groupGoodbyeMessages || {};
            antibadGroups = new Set(data.antibad || []);
            groupBadwords = data.groupBadwords || {};
            aiChatGroups = new Set(data.aiChatGroups || []);
            aiChatDM = data.aiChatDM !== undefined ? !!data.aiChatDM : true;
            console.log(chalk.green(`📑 Paramètres chargés: ${antilinkGroups.size} Antilink, ${antideleteGroups.size} Antidelete, mode=${botMode}`));
        }
    } catch (e) {
        console.error("Failed to load settings:", e.message);
    }
}
loadSettings();

// --- Helpers ---
const sleep = (ms) => new Promise(res => setTimeout(res, ms));

function header() {
    if (process.stdout.isTTY) console.clear();
    console.log(chalk.cyan(figlet.textSync(BOT_NAME, { horizontalLayout: 'full' })));
    console.log(chalk.gray('Core V2 | General WhatsApp Bot'));
    console.log(chalk.gray('────────────────────────────────────────────────────'));
}

// --- Command Loader ---
const commands = new Map();
const commandFolder = path.join(__dirname, 'commands');

function loadCommands() {
    if (!fs.existsSync(commandFolder)) {
        console.log(chalk.yellow("⚠️ Dossier commands introuvable."));
        return;
    }
    fs.readdirSync(commandFolder).filter(f => f.endsWith('.js')).forEach(file => {
        try {
            const command = require(path.join(commandFolder, file));
            if (command.name) {
                commands.set(command.name, command);
                if (Array.isArray(command.aliases)) {
                    for (const alias of command.aliases) commands.set(alias, command);
                }
                console.log(chalk.green(`✅ Commande chargée: ${command.name}`));
            }
        } catch (err) {
            console.error(chalk.red(`❌ Erreur chargement ${file}:`), err.message);
        }
    });
}

// --- Express App (Immediate Port Binding) ---
const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const { createWebAuth } = require('./auth');
const webAuth = createWebAuth(app);

const __path = process.cwd();

// Healthcheck public (nécessaire pour Render / Docker, aucune donnée sensible)
app.get('/health', (req, res) => {
    const mem = process.memoryUsage();
    res.status(200).json({
        ok: true,
        service: BOT_NAME,
        status: sock?.user ? 'connected' : 'offline',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        mode: botMode,
        commands: commands.size,
        memoryMB: {
            rss: Math.round(mem.rss / 1024 / 1024),
            heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
        },
    });
});

// --- Routes protégées (propriétaire uniquement) ---
app.use(webAuth.requireWebAuth);

app.use('/code', require('./pair'));

app.get('/', (req, res) => {
    res.sendFile(__path + '/index.html');
});

app.get('/qr', (req, res) => {
    res.sendFile(__path + '/qr.html');
});

app.get('/pair', (req, res) => {
    res.sendFile(__path + '/pair.html');
});

app.get('/dashboard', (req, res) => {
    const uptime = Math.floor(process.uptime());
    const h = Math.floor(uptime / 3600);
    const m = Math.floor((uptime % 3600) / 60);
    const s = uptime % 60;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${BOT_NAME} Dashboard</title>
    <style>body{font-family:system-ui,Arial;background:#0f172a;color:#e2e8f0;margin:0;padding:24px} .card{max-width:900px;margin:0 auto;background:#111827;border:1px solid #24324a;border-radius:16px;padding:24px} h1{margin:0 0 8px;color:#7dd3fc} .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-top:16px} .box{background:#0b1220;border:1px solid #22314a;border-radius:12px;padding:14px} .k{color:#94a3b8;font-size:12px} .v{font-size:22px;font-weight:700;margin-top:4px} code{color:#86efac}</style></head>
    <body><div class="card"><h1>${BOT_NAME}</h1><div>Dashboard local du bot</div>
    <div class="grid">
      <div class="box"><div class="k">Statut</div><div class="v">${sock?.user ? 'Connecté' : 'Hors ligne'}</div></div>
      <div class="box"><div class="k">Uptime</div><div class="v">${h}h ${m}m ${s}s</div></div>
      <div class="box"><div class="k">Mode</div><div class="v">${botMode}</div></div>
      <div class="box"><div class="k">Commandes</div><div class="v">${commands.size}</div></div>
      <div class="box"><div class="k">Bannis</div><div class="v">${bannedUsers.size}</div></div>
      <div class="box"><div class="k">Premium</div><div class="v">${premiumUsers.size}</div></div>
    </div>
    <p style="margin-top:18px;color:#94a3b8">Endpoints: <code>/health</code> <code>/ping</code> <code>/pair</code> <code>/qr</code></p>
    </div></body></html>`);
});

app.get('/ping', (req, res) => res.status(200).json({
    status: 'alive',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: BOT_NAME,
    connected: !!sock?.user,
}));

const server = http.createServer(app);
const wss = new WebSocket.Server({
    server,
    verifyClient: (info, done) => {
        if (webAuth.isAuthorizedUpgrade(info.req)) return done(true);
        console.warn(`⚠️ [WS] Connexion refusée depuis ${info.req.socket?.remoteAddress}`);
        return done(false, 401, 'Unauthorized');
    },
});

// Broadcast function for WS
const broadcast = (data) => {
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(data));
        }
    });
};

wss.on('connection', (ws) => {
    console.log('[WS] Client connected');
    // Send current status immediately
    if (latestQR) {
        QRCode.toDataURL(latestQR).then(url => {
            ws.send(JSON.stringify({ type: 'qr', qr: url }));
        });
    } else if (sock?.user) {
        ws.send(JSON.stringify({ type: 'connected', user: sock.user.id.split(':')[0] }));
    } else {
        ws.send(JSON.stringify({ type: 'status', message: 'Initialisation...' }));
    }
});

// --- Baileys Core ---
async function startBot() {
    if (global.isPairing) {
        console.log(chalk.yellow("⏸️ Appairage en cours: startBot suppressed."));
        return;
    }

    if (isStarting) return;
    isStarting = true;

    header();
    broadcast({ type: 'status', message: 'Démarrage du bot...' });

    // RENDER SETTLING DELAY (Crucial to avoid session conflicts during deployment handover)
    const isRender = process.env.RENDER || process.env.RENDER_URL;
    if (reconnectAttempts === 0 && isRender) {
        // We wait up to 60s to ensure the old instance is fully terminated by Render
        const jitter = Math.floor(Math.random() * 20000) + 30000; // 30-50s jitter
        console.log(chalk.yellow(`⏳ RENDER STABILISATION: Waiting ${Math.floor(jitter / 1000)}s to avoid conflicts...`));
        await sleep(jitter);
    }

    console.log(chalk.cyan("🚀 Connexion au socket WhatsApp..."));
    broadcast({ type: 'status', message: 'Connexion à WhatsApp...' });

    // Ensure session folder exists
    if (!fs.existsSync(AUTH_FOLDER)) fs.mkdirSync(AUTH_FOLDER, { recursive: true });

    // --- SESSION_DATA Support (for Permanent Render Connection) ---
    const credsPath = path.join(AUTH_FOLDER, 'creds.json');
    if (process.env.SESSION_DATA && !fs.existsSync(credsPath)) {
        console.log(chalk.blue("🔹 SESSION_DATA détectée. Restauration de la session..."));
        try {
            const sessionBuffer = Buffer.from(process.env.SESSION_DATA, 'base64').toString('utf-8');

            // Validate JSON before writing
            JSON.parse(sessionBuffer);

            fs.writeFileSync(credsPath, sessionBuffer);
            console.log(chalk.green("✅ Session (creds.json) restaurée avec succès depuis l'environnement."));
        } catch (e) {
            console.error(chalk.red("❌ Erreur lors de la restauration SESSION_DATA (vérifiez le format Base64):"), e.message);
        }
    }

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    const logger = pino({ level: 'info' });

    console.log(chalk.gray("🌐 Récupération de la version WhatsApp Web..."));
    const { getWaVersion } = require('./src/lib/waVersion');
    const version = await getWaVersion((m) => console.log(chalk.gray(m)));

    sock = makeWASocket({
        version,
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, logger),
        },
        logger,
        browser: ["Ubuntu", "Chrome", "20.0.04"],
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        generateHighQualityLinkPreview: true,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 0,
        keepAliveIntervalMs: 30000,
        syncFullHistory: false,
        shouldSyncHistoryMessage: () => false,
        shouldIgnoreJid: (jid) => jid?.includes('@newsletter') || jid === 'status@broadcast'
    });
    global.sock = sock;

    sock.ev.on("creds.update", async () => {
        await saveCreds();
        if (sock?.user) await syncSessionToRender();
    });

    let criticalErreurCount = 0;

    sock.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (connection) {
            console.log(chalk.blue(`📡 Status: ${connection}`));
        }

        if (qr) {
            // Safety: Only show QR if we are definitely NOT connected
            if (connection === 'open') {
                console.log(chalk.gray(`[QR] Blocked: Connection is already open.`));
                return;
            }
            latestQR = qr;
            console.log(chalk.yellow(`[QR] New code generated.`));
            try {
                const url = await QRCode.toDataURL(qr);
                broadcast({ type: 'qr', qr: url });
                broadcast({ type: 'status', message: 'Please scan the new QR Code' });
            } catch (e) {
                console.error('QR Encode Erreur', e);
            }
        }

        if (connection === "close") {
            const reason = lastDisconnect?.error?.output?.statusCode;
            const errorMsg = lastDisconnect?.error?.message || "";
            const isCritical = errorMsg.includes("PreKey") || errorMsg.includes("Bad MAC") || errorMsg.includes("Session error");

            console.log(chalk.red(`❌ Connexion fermée: ${reason || 'Unknown'}`));

            if (isCritical) {
                criticalErreurCount++;
                console.log(chalk.yellow(`🚨 Critical Session Erreur (${criticalErreurCount}/3): ${errorMsg}`));

                if (criticalErreurCount >= 3) {
                    console.log(chalk.red.bold("� TOTAL SESSION FAILURE. Purging session folder for a clean start..."));
                    fs.rmSync(AUTH_FOLDER, { recursive: true, force: true });
                    process.exit(1); // Render will restart the bot fresh
                }
            }

            broadcast({ type: 'status', message: `Disconnected: ${reason || 'Erreur'}` });
            isStarting = false;

            if (reason === DisconnectReason.loggedOut || reason === 401 || reason === 405) {
                console.log(chalk.red("🛑 Session WhatsApp invalide ou déconnectée (405/401). Nettoyage pour un nouvel appairage..."));
                try { sock.end(); } catch (_) {}
                fs.rmSync(AUTH_FOLDER, { recursive: true, force: true });
                if (process.env.SESSION_DATA) {
                    console.log(chalk.yellow("⚠️ SESSION_DATA est définie dans .env / Render : supprime-la ou régénère-la, sinon l'ancienne session sera restaurée."));
                }
                console.log(chalk.cyan("👉 Ouvre /qr (ou /pair) après le redémarrage et reconnecte ton WhatsApp."));
                process.exit(1);
            } else if (reason === DisconnectReason.connectionReplaced || reason === 440) {
                console.log(chalk.red("⚠️ Session Conflict (une autre instance utilise la même session). Restarting..."));
                try { sock.end(); } catch (_) {}
                process.exit(1);
            } else {
                if (global.isPairing) {
                    console.log(chalk.yellow("⏸️ Appairage en cours: Reconnect suppressed."));
                    return;
                }
                reconnectAttempts++;
                lastConnectedAt = 0;
                console.log(chalk.yellow(`🔄 Reconnexion (Attempt ${reconnectAttempts})...`));
                setTimeout(() => startBot(), 5000);
            }
        } else if (connection === "open") {
            latestQR = null;
            reconnectAttempts = 0;
            criticalErreurCount = 0; // Reset error counter on success
            isStarting = false;
            lastConnectedAt = Date.now();
            console.log(chalk.green.bold(`\n✅ ${BOT_NAME.toUpperCase()} ONLINE AND CONNECTED !`));
            console.log(chalk.cyan(`🤖 Bot Name: ${sock.user.name || BOT_NAME}`));
            console.log(chalk.cyan(`🆔 Bot JID : ${sock.user.id}`));
            if (sock.user.lid) console.log(chalk.cyan(`🆔 Bot LID : ${sock.user.lid}`));
            console.log(chalk.cyan(`👑 Owner   : ${OWNER_PN}`));
            console.log(chalk.cyan(`🔐 Mode    : ${botMode}${ALLOWED_CHATS.length ? ' | ALLOWED_CHATS actif' : ''}\n`));
            if (!OWNER_PN) console.error(chalk.red('⚠️ OWNER_NUMBER non configuré : aucune commande owner ne sera reconnue.'));

            const user = sock.user.id.split(':')[0];
            broadcast({ type: 'connected', user });

            const msgText = `*✅ 𝗦𝗲𝘀𝘀𝗶𝗼𝗻 𝗖𝗼𝗻𝗻𝗲𝗰𝘁𝗲𝗱!* \n\n🤖 *Bot:* ${BOT_NAME}\n📱 *User:* ${user}\n🔋 *Mode:* Core V2\n⏰ *Time:* ${new Date().toLocaleTimeString()}`;
            await sock.sendMessage(sock.user.id, { text: msgText });

            // Critical: Force an immediate sync on first successful connection to ensure SESSION_DATA is populated on Render
            await syncSessionToRender();
        }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
        if (type !== "notify") return;
        const msg = messages[0];

        // 2. Ignore messages sent before the bot was turned on
        if (msg.messageTimestamp < botStartTime) return;

        // --- ANTIDELETE (Upsert Detection) ---
        if (msg.message?.protocolMessage?.type === 0 || msg.message?.protocolMessage?.type === 5) {
            const jid = msg.key.remoteJid;
            const isGroup = jid.endsWith('@g.us');
            if (!isGroup || antideleteGroups.has(jid)) {
                const targetId = msg.message.protocolMessage.key?.id;
                if (!targetId) return;
                const archived = antideletePool.get(targetId);
                if (archived) {
                    const sender = archived.key.participant || archived.key.remoteJid;
                    if (archived.key.fromMe || isOwner(sender)) return; // Don't recover owner deletions

                    console.log(chalk.yellow(`[Antidelete] Detected delete (upsert) in ${jid}. Recovering msg ${targetId}`));
                    const senderText = `🗑️ *Message Supprimé détecté*\n👤 *Auteur:* @${sender.split('@')[0]}`;
                    if (isGroup) {
                        await sock.sendMessage(jid, { text: senderText, mentions: [sender] }, { quoted: archived });
                        await sock.sendMessage(jid, { forward: archived });
                    } else {
                        // Forward to Owner Private
                        const ownerJid = sock.user.id.split(':')[0] + "@s.whatsapp.net";
                        await sock.sendMessage(ownerJid, { text: `🚨 *Antidelete Privé* (de @${sender.split('@')[0]})\n` + senderText, mentions: [sender] });
                        await sock.sendMessage(ownerJid, { forward: archived });
                    }
                }
            }
        }

        // --- AUTO-VIEW & AUTO-LIKE STATUS ---
        if (msg.key.remoteJid === 'status@broadcast') {
            const statusOwner = msg.key.participant || msg.participant;
            console.log(chalk.gray(`[Status] Auto-viewing status from ${msg.pushName || statusOwner}`));

            // Mark as read
            await sock.readMessages([msg.key]);

            // Auto-like with heart reaction
            try {
                await sock.sendMessage('status@broadcast', {
                    react: {
                        text: '❤️',
                        key: msg.key
                    }
                });
                console.log(chalk.magenta(`[Status] ❤️ Liked status from ${msg.pushName || statusOwner}`));
            } catch (err) {
                console.error('[Status] Échec de react:', err.message);
            }

            return; // Don't process status as a normal message
        }

        if (!msg.message) return;
        // if (msg.key.fromMe) return; // Allow bot owner to use commands

        const msgId = msg.key.id;
        if (processedMessages.has(msgId)) return;
        processedMessages.add(msgId);
        if (processedMessages.size > 500) processedMessages.clear(); // Simple GC

        const remoteJid = msg.key.remoteJid;
        const msgSender = msg.key.participant || msg.participant || msg.key.remoteJid;
        const msgSenderClean = msgSender.split(':')[0].split('@')[0];
        const isFromOwner = msg.key.fromMe || isOwner(msgSender);

        // Filtre WhatsApp : si ALLOWED_CHATS est défini, ignorer tout autre chat/expéditeur
        if (!isChatAllowed(remoteJid) && !isChatAllowed(msgSender)) {
            return;
        }

        // Cache all messages (Antidelete + ViewOnce extraction) avant tout retour anticipé
        if (!msg.message.protocolMessage) {
            antideletePool.set(msgId, msg);
            if (antideletePool.size > 2000) {
                const firstKey = antideletePool.keys().next().value;
                antideletePool.delete(firstKey);
            }

            if (viewOnce.isViewOnceMessage(msg.message)) {
                console.log(chalk.cyan(`[Cache] Caching ViewOnce message: ${msgId}`));
                messageCache.set(msgId, msg);
                setTimeout(() => messageCache.delete(msgId), 24 * 60 * 60 * 1000); // 24h cache
            }
        }

        if (isFromOwner) {
            lastOwnerActionTime = Date.now();
        }

        // --- Standardized Context & Quoted Message Extraction ---
        // We look for contextInfo in multiple possible locations
        const firstType = Object.keys(msg.message || {})[0];
        const ctxInfo = msg.message?.[firstType]?.contextInfo ||
            msg.message?.extendedTextMessage?.contextInfo ||
            msg.message?.stickerMessage?.contextInfo ||
            msg.message?.imageMessage?.contextInfo ||
            msg.message?.videoMessage?.contextInfo;

        const quotedMsg = ctxInfo?.quotedMessage;

        // --- UNIVERSAL INCOGNITO EXTRACTION (VIEW ONCE) ---
        // Trigger: Owner REPLIES to a ViewOnce message (dot or emoji)
        const text = msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            msg.message?.imageMessage?.caption ||
            msg.message?.videoMessage?.caption || "";

        const isEmoji = /(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff])/.test(text);
        const isTrigger = text.trim().startsWith('.') || isEmoji;

        if (quotedMsg && isFromOwner && isTrigger) {
            try {
                const result = await viewOnce.extractViewOnceMedia({
                    sock,
                    quotedMessage: quotedMsg,
                    stanzaId: ctxInfo?.stanzaId,
                    messageCache,
                    antideletePool,
                    strictViewOnce: true,
                });

                if (result.ok) {
                    const sourceMsg = result.source?.message || result.source;
                    const pushNameStr = result.source?.pushName || sourceMsg?.pushName || msg.pushName || 'Inconnu';
                    console.log(chalk.green(`[ViewOnce] 🔓 Extraction triggered by Owner reply to ${ctxInfo?.stanzaId} (${result.media.type})`));

                    const myPrivateJid = sock.user.id.split(':')[0] + '@s.whatsapp.net';
                    const caption = `🔓 *ViewOnce Extracted*\n👤 *Source:* ${pushNameStr}\n📂 *Type:* ${result.media.type}`;
                    const payload = viewOnce.buildMediaPayload({ media: result.media, buffer: result.buffer, caption });
                    await sock.sendMessage(myPrivateJid, payload);

                    console.log(chalk.green(`[ViewOnce] ✅ Successfully sent to ${myPrivateJid}`));
                    await sock.sendMessage(remoteJid, { react: { text: "🔓", key: msg.key } });
                }
            } catch (err) {
                console.error(chalk.red("[ViewOnce Erreur]:"), err.message);
            }
        }


        console.log(`[MSG] jid=${remoteJid} sender=${msgSenderClean} fromMe=${msg.key.fromMe} owner=${isFromOwner} name=${msg.pushName || ''} text=${text.substring(0, 60)}`);

        // --- ANTILINK ENFORCEMENT ---
        if (antilinkGroups.has(remoteJid) && !isFromOwner) {
            const linkPattern = /chat.whatsapp.com\/[a-zA-Z0-9]/;
            if (linkPattern.test(text)) {
                console.log(`[Antilink] Link detected from ${msg.pushName}. Deleting...`);
                await sock.sendMessage(remoteJid, { delete: msg.key });
                const groupMetadata = await sock.groupMetadata(remoteJid);
                const botIsAdmin = groupMetadata.participants.find(p => cleanJid(p.id) === cleanJid(sock.user.id))?.admin;
                if (botIsAdmin) {
                    await sock.groupParticipantsUpdate(remoteJid, [msg.key.participant || remoteJid], "remove");
                }
                return; // Stop processing
            }
        }

        // --- ANTIBAD (BAD WORDS) ENFORCEMENT ---
        if (antibadGroups.has(remoteJid) && !isFromOwner && remoteJid.endsWith('@g.us')) {
            const lower = (text || '').toLowerCase();
            const words = (groupBadwords[remoteJid] && groupBadwords[remoteJid].length) ? groupBadwords[remoteJid] : DEFAULT_BADWORDS;
            const hit = words.find(w => w && lower.includes(String(w).toLowerCase()));
            if (hit) {
                console.log(`[Antibad] Bad word detected from ${msg.pushName} in ${remoteJid}: ${hit}`);
                try { await sock.sendMessage(remoteJid, { delete: msg.key }); } catch (_) {}
                try { await sock.sendMessage(remoteJid, { text: `⚠️ @${msgSenderClean}, langage interdit (${hit}).`, mentions: [msg.key.participant || remoteJid] }, { quoted: msg }); } catch (_) {}
                return;
            }
        }


        // --- MINI-GAME HANDLER (Passive) ---
        let gameHandled = false;
        for (const [name, cmd] of commands) {
            if (cmd.onMessage) {
                try {
                    const result = await cmd.onMessage(sock, msg, text);
                    if (result === true) {
                        gameHandled = true;
                        break;
                    }
                } catch (e) {
                    console.error(`[Game Erreur] ${name}:`, e.message);
                }
            }
        }
        if (gameHandled) return;

        // AI Auto-Reply (No Prefix) - natural chat
        const mentions = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const botId = sock.user.id.split(':')[0] + "@s.whatsapp.net";
        const botLid = sock.user?.lid ? sock.user.lid.split(':')[0] + "@lid" : null;

        if (!text.startsWith(PREFIX) && !msg.key.fromMe) {
            const lowerText = text.toLowerCase().trim();
            const isGroup = remoteJid.endsWith('@g.us');
            const botNameLower = BOT_NAME.toLowerCase();
            const isMentioned = (botNameLower && lowerText.includes(botNameLower)) || mentions.includes(botId) || (botLid && mentions.includes(botLid));
            const isReplyToBot = (() => {
                const ctx = msg.message?.extendedTextMessage?.contextInfo || msg.message?.imageMessage?.contextInfo || msg.message?.videoMessage?.contextInfo;
                const p = cleanJid(ctx?.participant);
                const myJid = cleanJid(sock.user?.id);
                const myLid = cleanJid(sock.user?.lid);
                const myPn = cleanJid(OWNER_PN);
                return p && (p === myJid || p === myLid || p === myPn);
            })();

            // DM: reply by default (aiChatDM). Group: reply if mentioned, replied-to, or aichat enabled for group.
            const shouldReply = text.trim().length > 0 && (
                isMentioned || isReplyToBot || (!isGroup && aiChatDM) || (isGroup && aiChatGroups.has(remoteJid))
            );

            if (shouldReply) {
                // Avoid interfering when owner is actively chatting (except explicit mention/reply-to-bot)
                const isOwnerOnline = (Date.now() - lastOwnerActionTime) < 2 * 60 * 1000;
                if (isOwnerOnline && !isMentioned && !isReplyToBot) {
                    console.log(`[AI] Trigger ignored: Owner is globally active (${Math.floor((Date.now() - lastOwnerActionTime) / 1000)}s ago).`);
                    return;
                }

                console.log(`[AI] Chat trigger from ${msg.pushName || msgSenderClean}: ${text.substring(0, 60)}`);
                try {
                    await sock.sendPresenceUpdate('composing', remoteJid);

                    const sysPrompt = isGroup
                        ? `Tu es ${BOT_NAME}, un assistant WhatsApp amical et naturel. Réponds de façon claire, utile et concise. Utilise la langue de l'utilisateur. Pas de blabla robotique.`
                        : `Tu es ${BOT_NAME}, l'assistant personnel WhatsApp du propriétaire. Tu peux discuter naturellement, aider, répondre aux questions, et être sympathique. Réponds dans la langue de l'utilisateur, de manière claire et concise.`;
                    const prompt = text;

                    const reply = await getAIResponse(prompt, sysPrompt);
                    await sock.sendMessage(remoteJid, { text: reply }, { quoted: msg });

                    if (readReceiptsEnabled) {
                        await sock.readMessages([msg.key]);
                    }
                } catch (err) {
                    console.error("[AI] Erreur :", err.message);
                    await sock.sendMessage(remoteJid, { text: "Désolé, j'ai eu un souci pour répondre. Réessaie." }, { quoted: msg });
                }
                return; // avoid duplicate handling by follow-up block
            }
        }

        // --- AI CONTEXT FOLLOW-UP (REPLY DETECTION) ---
        // If anyone replies to a message from the BOT, treat it as a continuation of the AI chat
        const msgCore = msg.message?.ephemeralMessage?.message || msg.message?.viewOnceMessage?.message || msg.message?.viewOnceMessageV2?.message || msg.message;
        const msgInside = msgCore?.extendedTextMessage || msgCore?.imageMessage || msgCore?.videoMessage || msgCore?.stickerMessage || msgCore?.audioMessage || msgCore?.documentMessage;
        const aiCtxInfo = msgInside?.contextInfo || msgCore?.contextInfo || msg.message?.extendedTextMessage?.contextInfo;


        const myJid = cleanJid(sock.user?.id);
        const myLid = cleanJid(sock.user?.lid);
        const myPn = cleanJid(OWNER_PN);
        const quotedParticipant = cleanJid(aiCtxInfo?.participant);

        const isReplyToBot = quotedParticipant !== "" && (quotedParticipant === myJid || quotedParticipant === myLid || quotedParticipant === myPn);

        if (isReplyToBot && !text.startsWith(PREFIX)) {
            const isOwnerOnline = (Date.now() - lastOwnerActionTime) < 2 * 60 * 1000;
            if (isOwnerOnline && !isFromOwner) {
                console.log(`[AI Follow-up] Ignored: Owner is active (${Math.floor((Date.now() - lastOwnerActionTime) / 1000)}s ago).`);
            } else {
                console.log(`[AI] Follow-up from ${msg.pushName}: Replying to ${quotedParticipant} (My IDs: JID=${myJid}, LID=${myLid}, PN=${myPn})`);
                try {
                    await sock.sendPresenceUpdate('composing', remoteJid);
                    const aiCommand = commands.get('ai');
                    if (aiCommand) {
                        const fakeArgs = text.split(" ");
                        const replyWithTag = async (s, j, m, t) => {
                            await s.sendMessage(j, { text: t, mentions: [m.key.participant || m.key.remoteJid] }, { quoted: m });
                        };
                        await aiCommand.run({ sock, msg, args: fakeArgs, replyWithTag });
                        return;
                    }
                } catch (e) {
                    console.error("[AI Follow-up] Erreur :", e);
                }
            }
        }


        // AFK: user returns
        if (afkUsers[msgSenderClean]) {
            delete afkUsers[msgSenderClean];
            saveSettings();
            await sock.sendMessage(remoteJid, { text: `✅ ${msg.pushName || msgSenderClean} n'est plus AFK.` }, { quoted: msg }).catch(() => {});
        }

        // Command Handling
        if (text.startsWith(PREFIX)) {
            const args = text.slice(PREFIX.length).trim().split(/ +/);
            const commandName = args.shift().toLowerCase();

            // Special Handle for internal state toggles
            if (commandName === 'readreceipts') {
                if (isFromOwner) {
                    const toggle = args[0]?.toLowerCase();
                    if (toggle === 'on') readReceiptsEnabled = true;
                    else if (toggle === 'off') readReceiptsEnabled = false;
                    else readReceiptsEnabled = !readReceiptsEnabled;
                    saveSettings();
                    await sock.sendMessage(remoteJid, { text: `✅ Read Receipts: *${readReceiptsEnabled ? 'ON' : 'OFF'}*` }, { quoted: msg });
                } else {
                    await sock.sendMessage(remoteJid, { text: "❌ Owner only." }, { quoted: msg });
                }
                return;
            }

            const command = commands.get(commandName);
            if (!command) {
                console.log(`[CMD] Inconnue: ${commandName} (from ${msgSenderClean}, jid=${remoteJid})`);
                // Suggestion (anti-spam: 15s par chat)
                const canSuggest = !bannedUsers.has(msgSenderClean) || isFromOwner;
                if (canSuggest && commandName && /^[a-z0-9_-]{2,20}$/i.test(commandName)) {
                    const k = `unknown:${remoteJid}`;
                    const now = Date.now();
                    const last = cooldowns.get(k) || 0;
                    if (now - last > 15000) {
                        cooldowns.set(k, now);
                        try { await sock.sendMessage(remoteJid, { text: `❌ Commande inconnue: *${PREFIX}${commandName}*\nTape *${PREFIX}menu* pour voir la liste.` }, { quoted: msg }); } catch (_) {}
                    }
                }
            }

            if (command) {
                // Tous les modes (public/private) permettent l'usage des commandes.
                // Les restrictions restent : ALLOWED_CHATS, bannissement, adminOnly, premiumOnly,
                // commandes désactivées/dangereuses et anti-spam.
                if (bannedUsers.has(msgSenderClean) && !isFromOwner) {
                    console.log(`[CMD] Ignored ${commandName}: sender banni (${msgSenderClean})`);
                    return;
                }

                // SECURITY: Only the bot owner can execute adminOnly commands
                if (command.adminOnly && !isFromOwner) {
                    console.log(`[CMD] Ignored ${commandName}: adminOnly (sender=${msgSenderClean}, fromMe=${msg.key.fromMe})`);
                    return await sock.sendMessage(remoteJid, { text: "❌ Cette commande est réservée au propriétaire du bot (Propriétaire uniquement)." }, { quoted: msg });
                }

                // Disabled commands (owner can still use)
                if (disabledCommands.has(commandName) && !isFromOwner) {
                    console.log(`[CMD] Ignored ${commandName}: commande désactivée`);
                    return await sock.sendMessage(remoteJid, { text: "⚠️ Cette commande est désactivée." }, { quoted: msg });
                }

                // SECURITY: Dangerous/system commands are disabled by default
                const dangerousCommands = new Set(['c', 'py', 'git', 'push']);
                const dangerousEnabled = process.env.ENABLE_DANGEROUS_COMMANDS === 'true';
                if ((command.dangerous || dangerousCommands.has(commandName)) && !dangerousEnabled) {
                    return await sock.sendMessage(remoteJid, { text: "⚠️ Cette commande est désactivée par sécurité.\nActivez-la uniquement si nécessaire avec `ENABLE_DANGEROUS_COMMANDS=true` dans le .env." }, { quoted: msg });
                }

                // Cooldown + rate limit (non-owner)
                if (!isFromOwner) {
                    const now = Date.now();

                    // Simple global rate limit per user
                    const bucket = rateBuckets.get(msgSenderClean) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
                    if (now > bucket.resetAt) {
                        bucket.count = 0;
                        bucket.resetAt = now + RATE_LIMIT_WINDOW_MS;
                    }
                    bucket.count += 1;
                    rateBuckets.set(msgSenderClean, bucket);
                    if (bucket.count > RATE_LIMIT_MAX) {
                        return await sock.sendMessage(remoteJid, { text: "⏳ Trop de commandes d'un coup. Réessaie dans quelques secondes." }, { quoted: msg });
                    }

                    const cdKey = `${msgSenderClean}:${commandName}`;
                    const last = cooldowns.get(cdKey) || 0;
                    if (now - last < COOLDOWN_MS) {
                        const wait = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
                        return await sock.sendMessage(remoteJid, { text: `⏳ Patiente ${wait}s avant de réutiliser *${PREFIX}${commandName}*.` }, { quoted: msg });
                    }
                    cooldowns.set(cdKey, now);

                    // Opportunistic cleanup to avoid memory growth
                    if (cooldowns.size > 2000) {
                        for (const [k, ts] of cooldowns) {
                            if (now - ts > 10 * 60 * 1000) cooldowns.delete(k);
                        }
                    }
                    if (rateBuckets.size > 2000) {
                        for (const [k, b] of rateBuckets) {
                            if (now > b.resetAt + 60 * 1000) rateBuckets.delete(k);
                        }
                    }
                }

                console.log(`[CMD] Executing ${commandName}...`);
                try {
                    // Inject replyWithTag helper
                    const replyWithTag = async (s, j, m, t) => {
                        await s.sendMessage(j, { text: t, mentions: [m.key.participant || m.key.remoteJid] }, { quoted: m });
                    };
                    // Premium-only commands
                    if (command.premiumOnly && !isFromOwner && !premiumUsers.has(msgSenderClean)) {
                        return await sock.sendMessage(remoteJid, { text: "💎 Cette commande est réservée aux utilisateurs premium." }, { quoted: msg });
                    }

                    // Provide state for commands
                    await command.run({ sock, msg, commands, replyWithTag, args, antilinkGroups, antideleteGroups, welcomeGroups, bannedUsers, premiumUsers, disabledCommands, warnLimits, afkUsers, botMode, saveSettings, setBotMode: (m) => { botMode = m; }, groupWelcomeMessages, groupGoodbyeMessages, antibadGroups, groupBadwords, DEFAULT_BADWORDS, aiChatGroups, aiChatDM, setAiChatDM: (v) => { aiChatDM = !!v; }, messageCache, antideletePool });
                    console.log(`[CMD] Done ${commandName}`);

                    // Auto-save settings if they might have changed
                    if (['antilink','antidelete','welcome','mode','ban','unban','enable','disable','warn','resetwarn','addprem','delprem','afk','antibad','setwelcome','hidetag','aichat'].includes(commandName)) {
                        saveSettings();
                    }

                    // Lightweight stats (non-blocking)
                    try {
                        const db = require('./database');
                        const senderName = msg.pushName || msgSenderClean;
                        db.getOrRegisterUser(msgSenderClean, senderName)
                            .then(() => db.incrementCommandCount(msgSenderClean))
                            .catch(() => {});
                    } catch (_) {}
                } catch (err) {
                    console.error(`Erreur ${commandName}:`, err?.stack || err);
                }
            }
        }
    });

    // --- ANTIDELETE (Update Detection) ---
    sock.ev.on("messages.update", async (updates) => {
        for (const update of updates) {
            // Certains messages view-once arrivent en stub puis sont complétés via messages.update
            const updatedMsg = update.update?.message;
            if (updatedMsg && viewOnce.isViewOnceMessage(updatedMsg)) {
                const media = viewOnce.getMediaFromContent(updatedMsg);
                if (media && viewOnce.hasDownloadData(media.data)) {
                    const existing = antideletePool.get(update.key.id);
                    const enriched = {
                        key: update.key,
                        message: updatedMsg,
                        pushName: existing?.pushName,
                    };
                    messageCache.set(update.key.id, enriched);
                    if (existing) existing.message = updatedMsg;
                    console.log(chalk.cyan(`[ViewOnce] Média complété par update: ${update.key.id}`));
                }
            }

            // Support for various Baileys deletion notification structures
            const proto = updatedMsg?.protocolMessage || update.update?.protocolMessage;

            if (proto?.type === 0 || proto?.type === 5) {
                const jid = update.key.remoteJid;
                const isGroup = jid.endsWith('@g.us');

                // Enforce group setting but allow private chats always
                if (isGroup && !antideleteGroups.has(jid)) continue;

                const targetId = proto.key?.id || update.key.id;
                const archived = antideletePool.get(targetId);

                if (archived) {
                    const sender = archived.key.participant || archived.key.remoteJid;
                    if (archived.key.fromMe || isOwner(sender)) continue; // Don't recover owner deletions

                    console.log(chalk.yellow(`[Antidelete] Detected delete in ${jid}. Recovering msg ${targetId}`));
                    const senderText = `🗑️ *Message Supprimé détecté*\n👤 *Auteur:* @${sender.split('@')[0]}`;

                    try {
                        if (isGroup) {
                            await sock.sendMessage(jid, { text: senderText, mentions: [sender] }, { quoted: archived });
                            await sock.sendMessage(jid, { forward: archived });
                        } else {
                            // Forward to Owner Private
                            const ownerJid = sock.user.id.split(':')[0] + "@s.whatsapp.net";
                            await sock.sendMessage(ownerJid, { text: `🚨 *Antidelete Privé* (de @${sender.split('@')[0]})\n` + senderText, mentions: [sender] });
                            await sock.sendMessage(ownerJid, { forward: archived });
                        }
                    } catch (err) {
                        console.error("[Antidelete] Recovery failed:", err.message);
                    }
                }
            }
        }
    });
    // Welcome / Goodbye
    sock.ev.on('group-participants.update', async (update) => {
        try {
            const jid = update.id;
            if (!welcomeGroups.has(jid)) return;
            for (const participant of (update.participants || [])) {
                const num = (participant || '').split(':')[0].split('@')[0];
                const mention = num + '@s.whatsapp.net';
                if (update.action === 'add') {
                    const tpl = groupWelcomeMessages[jid] || `👋 Bienvenue @${num} dans le groupe !`;
                    const text = tpl.includes('@user') ? tpl.replace(/@user/g, `@${num}`) : tpl.replace(`@${num}`, `@${num}`);
                    await sock.sendMessage(jid, { text: text.includes(`@${num}`) ? text : `${text}\n@${num}`, mentions: [mention] });
                } else if (update.action === 'remove') {
                    const tpl = groupGoodbyeMessages[jid] || `👋 Au revoir @${num}.`;
                    const text = tpl.includes('@user') ? tpl.replace(/@user/g, `@${num}`) : tpl;
                    await sock.sendMessage(jid, { text: text.includes(`@${num}`) ? text : `${text}\n@${num}`, mentions: [mention] });
                }
            }
        } catch (e) {
            console.error('[Welcome] Erreur :', e.message);
        }
    });

    // Reaction Handler for ViewOnce Extraction (Incognito)
    sock.ev.on("messages.reaction", async (reactions) => {
        for (const reaction of reactions) {
            const { key } = reaction;

            // SECURITY: Only extraction if the reactor is the Owner
            const reactor = reaction.key.fromMe ? sock.user.id : (reaction.key.participant || reaction.key.remoteJid);
            if (!reaction.key.fromMe && !isOwner(reactor)) continue;

            const archivedMsg = messageCache.get(key.id) || antideletePool.get(key.id);
            if (!archivedMsg || !viewOnce.isViewOnceMessage(archivedMsg.message)) continue;

            console.log(`[ViewOnce] Owner extraction trigger (Reaction) for ${key.id}`);
            try {
                const result = await viewOnce.extractViewOnceMedia({
                    sock,
                    quotedMessage: archivedMsg.message,
                    stanzaId: key.id,
                    messageCache,
                    antideletePool,
                    strictViewOnce: true,
                });

                if (!result.ok) {
                    console.error(`[Incognito Reaction] Extraction impossible (${result.code}) pour ${key.id}`);
                    continue;
                }

                const myJid = sock.user.id.split(':')[0] + '@s.whatsapp.net';
                const caption = `🔓 *ViewOnce Extracted* (From: ${archivedMsg.pushName || 'Inconnu'})`;
                await sock.sendMessage(myJid, viewOnce.buildMediaPayload({ media: result.media, buffer: result.buffer, caption }));

                // Feedback discret
                await sock.sendMessage(key.remoteJid, { react: { text: "🔓", key } });
            } catch (err) {
                console.error("[Incognito Reaction] Erreur :", err.message);
            }
        }
    });

    // --- AI CALL HANDLER (Smart Digital Secretary) ---
    sock.ev.on('call', async (callEvents) => {
        for (const call of callEvents) {
            // Check for missed, rejected or timeout statuses
            if (call.status === 'timeout' || call.status === 'reject') {
                const callerId = call.from;
                console.log(chalk.yellow(`[Call] Missed/Rejected call from ${callerId}`));

                try {
                    // 1. Generate professional excuse via AI (Llama 3 8B for speed)
                    let aiText = "Désolé, je ne peux pas répondre pour le moment. Je vous rappelle dès que possible.";

                    if (groq) {
                        try {
                            const chatCompletion = await groq.chat.completions.create({
                                messages: [
                                    {
                                        role: "system",
                                        content: `Tu es ${BOT_NAME}, l'assistant du propriétaire. Le propriétaire est occupé et ne peut pas répondre à l'appel. Dis-le brièvement et naturellement (ex: "Désolé il ne peut pas décrocher maintenant, il te rappelle dès que possible"). Pas de style robot.`
                                    }
                                ],
                                model: "llama-3.1-8b-instant",
                                max_tokens: 100,
                            });
                            aiText = chatCompletion.choices[0]?.message?.content || aiText;
                        } catch (aiErr) {
                            console.error('[Call AI Erreur]:', aiErr.message);
                        }
                    }

                    // 2. Convert to Voice Note (Google TTS)
                    const audioUrl = googleTTS.getAudioUrl(aiText, {
                        lang: 'fr',
                        slow: false,
                        host: 'https://translate.google.com',
                    });

                    // 3. Send Voice Note to Caller (converted to Opus for iOS support)
                    try {
                        const audioPath = await convertToOpus(audioUrl);
                        await sock.sendMessage(callerId, {
                            audio: { url: audioPath },
                            mimetype: 'audio/ogg; codecs=opus',
                            ptt: true
                        });
                        fs.unlinkSync(audioPath);
                    } catch (e) {
                        console.error('[Call Voice Erreur]', e.message);
                    }

                    // 4. Notify Owner
                    const ownerJid = (sock.user?.id || OWNER_PN + "@s.whatsapp.net").split(':')[0] + "@s.whatsapp.net";
                    await sock.sendMessage(ownerJid, {
                        text: `📞 *Appel Manqué (Auto-Reply)*\n━━━━━━━━━━━━━━\n👤 *De:* @${callerId.split('@')[0]}\n📝 *Assistant:* "${aiText.trim()}"`,
                        mentions: [callerId]
                    });

                    console.log(`✅ Appel manqué traité avec note vocale IA : "${aiText}"`);
                    await notifyOwner(`📞 Appel manqué de @${callerId.split('@')[0]} géré par l'IA.`);

                } catch (err) {
                    console.error("[Call Handler Erreur]:", err.message);
                }
            }
        }
    });
}

// --- Anti-Idle (Keep Alive) ---
// Self-ping every 5 minutes to keep the instance alive on Render Free Tier
cron.schedule('*/5 * * * *', async () => {
    try {
        const renderUrl = process.env.RENDER_URL;
        if (renderUrl) {
            const url = renderUrl.endsWith('/') ? renderUrl : `${renderUrl}/`;
            await axios.get(`${url}ping`);
            process.stdout.write(chalk.gray('🔄 Factory Keep-alive réussi\n'));
        }
    } catch (error) {
        console.error(chalk.red('❌ Factory Keep-alive échoué:'), error.message);
    }
});

loadCommands();
server.listen(PORT, () => {
    console.log(chalk.blue(`[Server] Port ${PORT} lié.`));
    startBot();
});

process.on('SIGTERM', async () => {
    console.log(chalk.red("\n🛑 SIGTERM reçu. Arrêt du bot..."));
    if (sock) {
        sock.end();
        console.log(chalk.gray("Socket fermé."));
    }
    process.exit(0);
});


process.on('uncaughtException', (error) => {
    const msg = error?.message || String(error);
    const ignorableErreurs = ['Connection Closed', 'Timed Out', 'conflict', 'Stream Errored', 'Bad MAC', 'No session found', 'No matching sessions', 'EPIPE', 'ECONNRESET', 'PreKeyError'];
    if (ignorableErreurs.some(e => msg.includes(e))) return;
    console.error('Exception non gérée :', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason) => {
    const msg = reason?.message || String(reason);
    const ignorableErreurs = ['Connection Closed', 'Timed Out', 'conflict', 'Stream Errored', 'Bad MAC', 'No session found', 'No matching sessions', 'EPIPE', 'ECONNRESET', 'PreKeyError'];
    if (ignorableErreurs.some(e => msg.includes(e))) return;
    console.error('Promesse rejetée non gérée :', reason);
});
