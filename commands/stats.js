const { getTotalUsers, getTotalCommands } = require('../database');

module.exports = {
    name: 'stats',
    description: "Affiche les statistiques d'utilisation du bot.",
    adminOnly: true,
    run: async ({ sock, msg, replyWithTag }) => {
        const from = msg.key.remoteJid;
        try {
            const [users, commands] = await Promise.all([getTotalUsers(), getTotalCommands()]);
            const botName = process.env.BOT_NAME || 'Mon General Bot';
            await replyWithTag(sock, from, msg,
                `📊 *Stats ${botName}*\n\n` +
                `👥 Utilisateurs enregistrés: *${users}*\n` +
                `🧰 Commandes exécutées: *${commands}*`
            );
        } catch (e) {
            await replyWithTag(sock, from, msg, `❌ Impossible de lire les stats: ${e.message}`);
        }
    }
};
