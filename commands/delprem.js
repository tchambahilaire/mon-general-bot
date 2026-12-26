module.exports = {
    name: 'delprem',
    description: 'Retire le premium (owner).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag, premiumUsers, saveSettings }) => {
        const jid = msg.key.remoteJid;
        const target = msg.message?.extendedTextMessage?.contextInfo?.participant || (args[0] ? args[0].replace(/\D/g,'') + '@s.whatsapp.net' : null);
        if (!target) return replyWithTag(sock, jid, msg, 'Usage: répondre à un message ou !delprem <numero>');
        const clean = target.split(':')[0].split('@')[0];
        premiumUsers.delete(clean);
        saveSettings();
        await sock.sendMessage(jid, { text: `✅ Premium retiré pour @${clean}.`, mentions: [clean + '@s.whatsapp.net'] }, { quoted: msg });
    }
};
