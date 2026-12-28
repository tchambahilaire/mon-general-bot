const viewOnce = require('../lib/viewOnce');

module.exports = async (reaction, sock, store) => {
    try {
        const { key } = reaction;

        if (!store?.loadMessage) {
            console.log("Store not available for Once View extraction");
            return;
        }

        const msg = await store.loadMessage(key.remoteJid, key.id);
        if (!msg || !viewOnce.isViewOnceMessage(msg.message)) return;

        console.log("ViewOnce message detected, extracting...");
        const result = await viewOnce.extractViewOnceMedia({
            sock,
            quotedMessage: msg.message,
            stanzaId: key.id,
            storeMessage: msg,
            strictViewOnce: true,
        });

        if (!result.ok) {
            console.log(`[OnceView] Extraction impossible (${result.code})`);
            return;
        }

        const reactor = reaction.participant || reaction.key.participant || key.remoteJid;
        const caption = `ViewOnce Extracted 🔓 (From: ${msg.pushName || 'Inconnu'})`;
        await sock.sendMessage(reactor, viewOnce.buildMediaPayload({ media: result.media, buffer: result.buffer, caption }));
        console.log("ViewOnce extracted and sent.");
    } catch (err) {
        console.error("Erreur in OnceView extraction:", err);
    }
};
