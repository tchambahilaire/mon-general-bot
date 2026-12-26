module.exports = {
    name: "about",
    description: "Affiche les informations du bot.",
    run: async ({ sock, msg }) => {
        const from = msg.key.remoteJid;
        const botName = process.env.BOT_NAME || "Mon General Bot";
        const prefix = process.env.BOT_PREFIX || "!";

        const text = `
🤖 *${botName}*
Version : 2.0.0
Description : Bot WhatsApp généraliste et modulaire basé sur Baileys
⚡ Fonctions : IA, téléchargements, stickers/audio, jeux, gestion de groupe, utilitaires admin

⚙️ Configuration :
- Préfixe : ${prefix}
- Aide : ${prefix}help

Personnalisez ce bot via les variables d'environnement (BOT_NAME, BOT_PREFIX, OWNER_NUMBER).
        `.trim();

        await sock.sendMessage(from, { text });
    }
};