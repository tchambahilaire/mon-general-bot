module.exports = {
    name: 'disable',
    description: 'Désactive une commande (owner).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag, disabledCommands, saveSettings }) => {
        const jid = msg.key.remoteJid;
        const name = (args[0] || '').toLowerCase().replace(/^\!/, '');
        if (!name) return replyWithTag(sock, jid, msg, 'Utilisation: !disable <commande>');
        if (['mode','enable','disable','owner'].includes(name)) return replyWithTag(sock, jid, msg, '❌ Cette commande ne peut pas être désactivée.');
        disabledCommands.add(name);
        saveSettings();
        await replyWithTag(sock, jid, msg, `✅ Commande désactivée: *${name}*`);
    }
};
