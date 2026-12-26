module.exports = {
    name: "ping",
    description: "Teste la réactivité du bot",
    run: async ({ sock, msg }) => {
        const jid = msg.key.remoteJid;
        const start = Date.now();
        console.log(`[PING] sending placeholder to ${jid}`);
        const sent = await sock.sendMessage(jid, { text: "⏳ Ping..." });
        console.log(`[PING] placeholder sent`);
        const latency = Date.now() - start;

        const uptimeSec = Math.floor(process.uptime());
        const h = Math.floor(uptimeSec / 3600);
        const m = Math.floor((uptimeSec % 3600) / 60);
        const s = uptimeSec % 60;
        const memMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
        const botName = process.env.BOT_NAME || "Mon General Bot";

        const text = `🏓 Pong !\n\n` +
            `🤖 *Bot:* ${botName}\n` +
            `⚡ *Latence:* ${latency}ms\n` +
            `⏱️ *Uptime:* ${h}h ${m}m ${s}s\n` +
            `💾 *RAM:* ${memMb} MB`;

        try {
            console.log(`[PING] editing message`);
            await sock.sendMessage(jid, { text, edit: sent.key });
            console.log(`[PING] edit sent`);
        } catch (e) {
            console.error(`[PING] edit failed, sending fallback:`, e?.message || e);
            await sock.sendMessage(jid, { text });
        }
    }
};