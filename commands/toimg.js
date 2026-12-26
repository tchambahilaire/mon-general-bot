const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const sharp = require('sharp');

module.exports = {
    name: 'toimg',
    description: 'Convertit un sticker en image (répondre au sticker).',
    run: async ({ sock, msg, replyWithTag }) => {
        const jid = msg.key.remoteJid;
        const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const sticker = quoted?.stickerMessage;
        if (!sticker) return replyWithTag(sock, jid, msg, '❌ Réponds à un sticker avec !toimg');
        try {
            const buffer = await downloadMediaMessage({ message: { stickerMessage: sticker } }, 'buffer', {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage });
            const img = await sharp(buffer).png().toBuffer();
            await sock.sendMessage(jid, { image: img, caption: '✅ Sticker converti en image.' }, { quoted: msg });
        } catch (e) {
            console.error('[toimg]', e.message);
            await replyWithTag(sock, jid, msg, '❌ Conversion impossible.');
        }
    }
};
