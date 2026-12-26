module.exports = {
    name: "hidetag",
    description: "Envoie un message en mentionnant tous les membres (sans liste visible).",
    adminOnly: true,
    run: async ({ sock, msg, args }) => {
        const from = msg.key.remoteJid;
        if (!from.endsWith("@g.us")) {
            return sock.sendMessage(from, { text: "❌ Cette commande ne fonctionne que dans un groupe." }, { quoted: msg });
        }
        try {
            const meta = await sock.groupMetadata(from);
            const participants = meta.participants.map(p => p.id).filter(Boolean);
            const text = args.join(' ').trim() || '📢 Message du groupe';
            await sock.sendMessage(from, { text, mentions: participants }, { quoted: msg });
        } catch (e) {
            console.error('[HIDETAG]', e.message);
            await sock.sendMessage(from, { text: "❌ Impossible d'envoyer le hidetag." }, { quoted: msg });
        }
    }
};
