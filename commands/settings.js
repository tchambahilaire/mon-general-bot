module.exports = {
    name: 'settings',
    description: 'Affiche les paramètres du bot (owner).',
    adminOnly: true,
    run: async ({ sock, msg, replyWithTag, botMode, bannedUsers, disabledCommands, antilinkGroups, antideleteGroups, welcomeGroups }) => {
        const jid = msg.key.remoteJid;
        const text = `⚙️ *Paramètres*\n\n` +
            `• Mode: *${botMode}*\n` +
            `• Bannis: *${bannedUsers.size}*\n` +
            `• Commandes désactivées: *${disabledCommands.size ? Array.from(disabledCommands).join(', ') : 'aucune'}*\n` +
            `• Antilink groupes: *${antilinkGroups.size}*\n` +
            `• Antidelete groupes: *${antideleteGroups.size}*\n` +
            `• Welcome groupes: *${welcomeGroups.size}*`;
        await replyWithTag(sock, jid, msg, text);
    }
};
