// commands/extract.js
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

module.exports = {
    name: 'extract',
    description: 'Extrait un média View Once de manière anonyme.',
    run: async ({ sock, msg, replyWithTag, messageCache, antideletePool }) => {
        try {
            const remoteJid = msg.key.remoteJid;
            const ctxInfo = msg.message?.extendedTextMessage?.contextInfo;
            const quotedMsg = ctxInfo?.quotedMessage;

            if (!quotedMsg) {
                return replyWithTag(sock, remoteJid, msg, "❌ Répondez à un message View Once (photo/vidéo) avec !extract");
            }

            const unwrap = (m) => {
                let c = m || {};
                if (c.ephemeralMessage?.message) c = c.ephemeralMessage.message;
                if (c.viewOnceMessage?.message) c = c.viewOnceMessage.message;
                if (c.viewOnceMessageV2?.message) c = c.viewOnceMessageV2.message;
                if (c.viewOnceMessageV2Extension?.message) c = c.viewOnceMessageV2Extension.message;
                return c;
            };

            let content = unwrap(quotedMsg);
            let mediaType = content.imageMessage ? 'image' : content.videoMessage ? 'video' : content.audioMessage ? 'audio' : null;
            let mediaData = mediaType ? content[`${mediaType}Message`] : null;

            // Fallback: use cached original message (quoted stub often misses mediaKey)
            const stanzaId = ctxInfo?.stanzaId;
            if ((!mediaData || !mediaData.mediaKey) && stanzaId) {
                const cached = messageCache?.get(stanzaId) || antideletePool?.get(stanzaId);
                const cachedMsg = cached?.message ? unwrap(cached.message) : null;
                if (cachedMsg) {
                    const cType = cachedMsg.imageMessage ? 'image' : cachedMsg.videoMessage ? 'video' : cachedMsg.audioMessage ? 'audio' : null;
                    const cData = cType ? cachedMsg[`${cType}Message`] : null;
                    if (cType && cData?.mediaKey) {
                        content = cachedMsg;
                        mediaType = cType;
                        mediaData = cData;
                        console.log(`[EXTRACT] Using cached media for ${stanzaId}`);
                    }
                }
            }

            if (!mediaType) {
                return replyWithTag(sock, remoteJid, msg, "❌ Ce message ne contient pas de média supporté (ou le bot ne l'a pas reçu en direct).");
            }

            if (!mediaData || !mediaData.mediaKey) {
                console.error(`[EXTRACT] Media key missing. Message might be undecryptable.`);
                return replyWithTag(sock, remoteJid, msg, "❌ Impossible de lire le média (clé manquante).\n\nCauses possibles:\n• Le bot n'était pas en ligne quand le message est arrivé\n• Session désynchronisée\n\n💡 Essaie: répondre juste après réception, ou !logout puis rescanner le QR.");
            }

            console.log(`[EXTRACT] Unpacking ${mediaType} for extraction...`);
            const stream = await downloadContentFromMessage(mediaData, mediaType);
            let buffer = Buffer.from([]);
            for await (const chunk of stream) {
                buffer = Buffer.concat([buffer, chunk]);
            }

            const caption = "🔓 *ViewOnce Extracted*";
            const options = { quoted: msg, jpegThumbnail: null };

            if (mediaType === 'image') {
                await sock.sendMessage(remoteJid, { image: buffer, caption }, options);
            } else if (mediaType === 'video') {
                await sock.sendMessage(remoteJid, { video: buffer, caption }, options);
            } else if (mediaType === 'audio') {
                await sock.sendMessage(remoteJid, { audio: buffer, mimetype: 'audio/mp4', ptt: true }, options);
            }

        } catch (err) {
            console.error('[EXTRACT] Erreur :', err.message);
            await replyWithTag(sock, msg.key.remoteJid, msg, "❌ Échec de l'extraction. Le média n'est peut-être plus déchiffrable (clé/session).");
        }
    }
};