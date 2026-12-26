// commands/help.js
const log = require('../logger')(module);

module.exports = {
    name: 'help',
    description: "Affiche le menu des commandes.",
    run: async ({ sock, msg, commands, replyWithTag }) => {
        if (!sock.user) return;

        const BOT_NAME = process.env.BOT_NAME || "Mon General Bot";
        const PREFIX = process.env.BOT_PREFIX || "!";
        const sender = msg.pushName || "Utilisateur";
        const remoteJid = msg.key.remoteJid;

        log(`Commande HELP reçue de ${remoteJid}`);

        const categories = {
            "🤖 AI & DATA": ["ai", "aichat", "imagine", "resume", "aisay", "llama", "transcript", "transcribe", "translate"],
            "📥 DOWNLOADERS": ["play", "video", "dl", "tiktok", "ig", "fb", "statusdown", "statusall", "spotify"],
            "🛠️ UTILS": ["about", "ping", "sticker", "say", "extract", "audio", "chipmunks", "pp", "menu", "info", "runtime", "owner", "vv", "toimg", "tomp3", "afk", "settings"],
            "🎮 JEUX": ["coinflip", "guess", "motgame", "listgame", "av"],
            "👥 GROUPE": ["tagall", "hidetag", "add", "kick", "promote", "demote", "group", "delete", "antilink", "antidelete", "antibad", "welcome", "warn", "resetwarn"],
            "👑 ADMIN": ["admin", "stats", "logout", "session", "readreceipts", "mode", "ban", "unban", "enable", "disable", "addprem", "delprem", "listprem", "broadcast"]
        };

        // Add any loaded commands not listed
        const listed = new Set(Object.values(categories).flat());
        const others = [];
        for (const [name] of commands) {
            if (!listed.has(name)) others.push(name);
        }
        if (others.length) categories["🧩 AUTRES"] = others.sort();

        let menuText = `╭───≼ 🤖 *${BOT_NAME}* ≽───╮\n`;
        menuText += `│  Salut *${sender}* 👋\n`;
        menuText += `│  Préfixe : *${PREFIX}*\n`;
        menuText += `│  Commandes : *${commands.size}*\n`;
        menuText += `╰──────────────────╯\n\n`;

        for (const [cat, list] of Object.entries(categories)) {
            menuText += `*${cat}*\n`;
            menuText += `${list.map(c => `• ${PREFIX}${c}`).join('\n')}\n\n`;
        }
        menuText += `> ${BOT_NAME} | 2026`;

        await replyWithTag(sock, remoteJid, msg, menuText.trim());
    }
};
