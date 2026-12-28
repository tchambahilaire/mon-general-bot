// commands/extract.js
const viewOnce = require('../src/lib/viewOnce');

module.exports = {
    name: 'extract',
    description: 'Extrait un média View Once de manière anonyme.',
    run: async ({ sock, msg, replyWithTag, messageCache, antideletePool }) => {
        const remoteJid = msg.key.remoteJid;
        const ctxInfo = msg.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = ctxInfo?.quotedMessage;

        if (!quotedMsg) {
            return replyWithTag(sock, remoteJid, msg, "❌ Répondez à un message View Once (photo/vidéo) avec !extract");
        }

        try {
            const result = await viewOnce.extractViewOnceMedia({
                sock,
                quotedMessage: quotedMsg,
                stanzaId: ctxInfo?.stanzaId,
                messageCache,
                antideletePool,
            });

            if (!result.ok) {
                if (result.code === 'NO_MEDIA') {
                    return replyWithTag(sock, remoteJid, msg, "❌ Ce message ne contient pas de média supporté (ou le bot ne l'a pas reçu en direct).");
                }
                console.error(`[EXTRACT] Media key missing for ${ctxInfo?.stanzaId}`);
                return replyWithTag(sock, remoteJid, msg, "❌ Impossible de lire le média (clé manquante).\n\nCauses possibles:\n• Le bot n'était pas en ligne quand le message est arrivé\n• Session désynchronisée\n\n💡 Essaie: répondre juste après réception, ou !logout puis rescanner le QR.");
            }

            console.log(`[EXTRACT] Unpacking ${result.media.type} for extraction...`);
            const payload = viewOnce.buildMediaPayload({
                media: result.media,
                buffer: result.buffer,
                caption: result.media.data?.caption || "🔓 *ViewOnce Extracted*",
            });
            await sock.sendMessage(remoteJid, payload, { quoted: msg });
        } catch (err) {
            console.error('[EXTRACT] Erreur :', err.message);
            await replyWithTag(sock, remoteJid, msg, "❌ Échec de l'extraction. Le média n'est peut-être plus déchiffrable (clé/session).");
        }
    }
};
