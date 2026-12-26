module.exports = {
    name: 'enable',
    description: 'Réactive une commande (owner).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag, disabledCommands, saveSettings }) => {
        const jid = msg.key.remoteJid;
        const name = (args[0] || '').toLowerCase().replace(/^\!/, '');
        if (!name) return replyWithTag(sock, jid, msg, 'Utilisation: !enable <commande>');
        disabledCommands.delete(name);
        saveSettings();
        await replyWithTag(sock, jid, msg, `✅ Commande réactivée: *${name}*`);
    }
};
