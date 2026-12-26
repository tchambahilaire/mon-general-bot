module.exports = {
    name: 'afk',
    description: 'Marque ton statut AFK.',
    run: async ({ sock, msg, args, replyWithTag, afkUsers, saveSettings }) => {
        const jid = msg.key.remoteJid;
        const sender = (msg.key.participant || msg.key.remoteJid || '').split(':')[0].split('@')[0];
        const reason = args.join(' ').trim() || 'AFK';
        afkUsers[sender] = { reason, since: Date.now() };
        saveSettings();
        await replyWithTag(sock, jid, msg, `💤 ${msg.pushName || sender} est maintenant AFK: ${reason}`);
    }
};
