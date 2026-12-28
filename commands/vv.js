// commands/vv.js
const viewOnce = require('../src/lib/viewOnce');

module.exports = {
    name: 'vv',
    description: 'Révèle un média view-once (répondre au message).',
    run: async ({ sock, msg, replyWithTag, messageCache, antideletePool }) => {
        const jid = msg.key.remoteJid;
        const ctxInfo = msg.message?.extendedTextMessage?.contextInfo;
        const quoted = ctxInfo?.quotedMessage;
        if (!quoted) return replyWithTag(sock, jid, msg, '❌ Réponds à un message view-once avec !vv');

        try {
            const result = await viewOnce.extractViewOnceMedia({
                sock,
                quotedMessage: quoted,
                stanzaId: ctxInfo?.stanzaId,
                messageCache,
                antideletePool,
            });

            if (!result.ok) {
                if (result.code === 'NO_MEDIA') {
                    return replyWithTag(sock, jid, msg, '❌ Média view-once introuvable (ou non reçu en direct par le bot).');
                }
                return replyWithTag(sock, jid, msg, '❌ Impossible de récupérer ce média (clé manquante/session désynchronisée).');
            }

            const payload = viewOnce.buildMediaPayload({ media: result.media, buffer: result.buffer });
            await sock.sendMessage(jid, payload, { quoted: msg });
        } catch (e) {
            console.error('[vv]', e.message);
            await replyWithTag(sock, jid, msg, '❌ Impossible de récupérer ce média (clé manquante/session désynchronisée).');
        }
    }
};
