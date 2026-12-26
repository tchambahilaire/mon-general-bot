module.exports = {
    name: 'resetwarn',
    description: 'Réinitialise les warns d’un utilisateur (groupe).',
    run: async ({ sock, msg, args, replyWithTag, warnLimits, saveSettings }) => {
        const jid = msg.key.remoteJid;
        if (!jid.endsWith('@g.us')) return replyWithTag(sock, jid, msg, '❌ Commande utilisable en groupe uniquement.');
        const target = msg.message?.extendedTextMessage?.contextInfo?.participant || (args[0] ? args[0].replace(/\D/g,'') + '@s.whatsapp.net' : null);
        if (!target) return replyWithTag(sock, jid, msg, 'Utilisation: répondre à un message ou !resetwarn <numero>');
        const clean = target.split(':')[0].split('@')[0];
        if (warnLimits[jid]) warnLimits[jid][clean] = 0;
        saveSettings();
        await sock.sendMessage(jid, { text: `✅ Warns réinitialisés pour @${clean}.`, mentions: [clean + '@s.whatsapp.net'] }, { quoted: msg });
    }
};
