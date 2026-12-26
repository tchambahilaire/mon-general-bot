module.exports = {
    name: 'mode',
    description: 'Change le mode du bot: public/private (owner).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag, botMode, setBotMode, saveSettings }) => {
        const jid = msg.key.remoteJid;
        const v = (args[0] || '').toLowerCase();
        if (!['public', 'private'].includes(v)) {
            return replyWithTag(sock, jid, msg, `Mode actuel: *${botMode}*\nUtilisation: !mode public|private`);
        }
        setBotMode(v);
        saveSettings();
        await replyWithTag(sock, jid, msg, `✅ Mode du bot: *${v}*`);
    }
};
