module.exports = {
    name: "tagall",
    description: "Mentionne tous les membres du groupe (admin).",
    adminOnly: true,
    run: async ({ sock, msg, args }) => {
        const from = msg.key.remoteJid;
        if (!from.endsWith("@g.us")) {
            return sock.sendMessage(from, { text: "❌ Cette commande ne fonctionne que dans un groupe." }, { quoted: msg });
        }

        try {
            const groupMetadata = await sock.groupMetadata(from);
            const participants = groupMetadata.participants.map(p => p.id).filter(Boolean);
            if (participants.length === 0) {
                return sock.sendMessage(from, { text: "❌ Aucun membre trouvé." }, { quoted: msg });
            }

            const message = args.join(' ').trim();
            const text = message ? message : "📢 Mention à tous les membres.";
            await sock.sendMessage(from, { text, mentions: participants }, { quoted: msg });
        } catch (err) {
            console.error("[TAGALL] Erreur :", err);
            await sock.sendMessage(from, { text: "❌ Impossible de mentionner les membres." }, { quoted: msg });
        }
    }
};
