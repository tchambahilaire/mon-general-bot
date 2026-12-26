module.exports = {
    name: 'runtime',
    aliases: ['uptime'],
    description: 'Affiche le temps de fonctionnement du bot.',
    run: async ({ sock, msg, replyWithTag }) => {
        const jid = msg.key.remoteJid;
        const sec = Math.floor(process.uptime());
        const d = Math.floor(sec / 86400);
        const h = Math.floor((sec % 86400) / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        const parts = [];
        if (d) parts.push(`${d}j`);
        if (h) parts.push(`${h}h`);
        if (m) parts.push(`${m}m`);
        parts.push(`${s}s`);
        await replyWithTag(sock, jid, msg, `⏱️ Runtime: *${parts.join(' ')}*`);
    }
};
