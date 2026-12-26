const { downloadMediaMessage } = require('@whiskeysockets/baileys');

module.exports = {
    name: 'vv',
    description: 'Révèle un média view-once (répondre au message).',
    run: async ({ sock, msg, replyWithTag, messageCache, antideletePool }) => {
        const jid = msg.key.remoteJid;
        const ctxInfo = msg.message?.extendedTextMessage?.contextInfo;
        const quoted = ctxInfo?.quotedMessage;
        if (!quoted) return replyWithTag(sock, jid, msg, '❌ Réponds à un message view-once avec !vv');

        const unwrap = (m) => {
            let c = m || {};
            if (c.ephemeralMessage?.message) c = c.ephemeralMessage.message;
            if (c.viewOnceMessage?.message) c = c.viewOnceMessage.message;
            if (c.viewOnceMessageV2?.message) c = c.viewOnceMessageV2.message;
            if (c.viewOnceMessageV2Extension?.message) c = c.viewOnceMessageV2Extension.message;
            return c;
        };

        let inner = unwrap(quoted);
        let mediaMsg = inner.imageMessage ? { imageMessage: inner.imageMessage }
            : inner.videoMessage ? { videoMessage: inner.videoMessage }
            : inner.audioMessage ? { audioMessage: inner.audioMessage }
            : null;

        // Fallback to cache when quoted stub has no mediaKey
        const mediaKeyMissing = !mediaMsg || !Object.values(mediaMsg)[0]?.mediaKey;
        const stanzaId = ctxInfo?.stanzaId;
        if (mediaKeyMissing && stanzaId) {
            const cached = messageCache?.get(stanzaId) || antideletePool?.get(stanzaId);
            const cachedInner = cached?.message ? unwrap(cached.message) : null;
            if (cachedInner) {
                mediaMsg = cachedInner.imageMessage ? { imageMessage: cachedInner.imageMessage }
                    : cachedInner.videoMessage ? { videoMessage: cachedInner.videoMessage }
                    : cachedInner.audioMessage ? { audioMessage: cachedInner.audioMessage }
                    : mediaMsg;
            }
        }

        if (!mediaMsg) return replyWithTag(sock, jid, msg, '❌ Média view-once introuvable (ou non reçu en direct par le bot).');

        try {
            const buffer = await downloadMediaMessage({ message: mediaMsg }, 'buffer', {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage });
            if (mediaMsg.imageMessage) {
                await sock.sendMessage(jid, { image: buffer, caption: mediaMsg.imageMessage.caption || '' }, { quoted: msg });
            } else if (mediaMsg.videoMessage) {
                await sock.sendMessage(jid, { video: buffer, caption: mediaMsg.videoMessage.caption || '' }, { quoted: msg });
            } else {
                await sock.sendMessage(jid, { audio: buffer, mimetype: mediaMsg.audioMessage.mimetype || 'audio/mp4' }, { quoted: msg });
            }
        } catch (e) {
            console.error('[vv]', e.message);
            await replyWithTag(sock, jid, msg, '❌ Impossible de récupérer ce média (clé manquante/session désynchronisée).');
        }
    }
};
