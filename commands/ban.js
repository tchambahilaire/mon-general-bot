module.exports = {
    name: 'ban',
    description: 'Bannit un utilisateur des commandes (owner).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag, bannedUsers, saveSettings }) => {
        const jid = msg.key.remoteJid;
        const target = msg.message?.extendedTextMessage?.contextInfo?.participant || (args[0] ? args[0].replace(/\D/g,'') + '@s.whatsapp.net' : null);
        if (!target) return replyWithTag(sock, jid, msg, 'Utilisation: répondre à un message ou !ban <numero>');
        const clean = target.split(':')[0].split('@')[0];
        bannedUsers.add(clean);
        saveSettings();
        await sock.sendMessage(jid, { text: `✅ @${clean} banni des commandes.`, mentions: [clean + '@s.whatsapp.net'] }, { quoted: msg });
    }
};
