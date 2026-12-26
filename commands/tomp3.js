const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

module.exports = {
    name: 'tomp3',
    description: 'Convertit une vidéo en audio MP3 (répondre à une vidéo).',
    run: async ({ sock, msg, replyWithTag }) => {
        const jid = msg.key.remoteJid;
        const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const video = quoted?.videoMessage;
        if (!video) return replyWithTag(sock, jid, msg, '❌ Réponds à une vidéo avec !tomp3');
        const tmp = path.join('/tmp', `tomp3_${Date.now()}`);
        const inPath = tmp + '.mp4';
        const outPath = tmp + '.mp3';
        try {
            const buffer = await downloadMediaMessage({ message: { videoMessage: video } }, 'buffer', {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage });
            fs.writeFileSync(inPath, buffer);
            await new Promise((resolve, reject) => {
                exec(`ffmpeg -y -i "${inPath}" -vn -ab 128k -ar 44100 "${outPath}"`, (err) => err ? reject(err) : resolve());
            });
            await sock.sendMessage(jid, { audio: fs.readFileSync(outPath), mimetype: 'audio/mpeg' }, { quoted: msg });
        } catch (e) {
            console.error('[tomp3]', e.message);
            await replyWithTag(sock, jid, msg, '❌ Conversion impossible (ffmpeg requis).');
        } finally {
            try { fs.unlinkSync(inPath); } catch {}
            try { fs.unlinkSync(outPath); } catch {}
        }
    }
};
