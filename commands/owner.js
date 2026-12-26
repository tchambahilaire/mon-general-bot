module.exports = {
    name: 'owner',
    description: 'Affiche le contact du propriétaire.',
    run: async ({ sock, msg, replyWithTag }) => {
        const jid = msg.key.remoteJid;
        const owner = process.env.OWNER_NUMBER || 'Non configuré';
        const name = process.env.BOT_NAME || 'Mon General Bot';
        await replyWithTag(sock, jid, msg, `👑 *Propriétaire*\nBot: ${name}\nNuméro: ${owner}`);
    }
};
