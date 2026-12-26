module.exports = {
    name: 'listprem',
    description: 'Liste les utilisateurs premium.',
    adminOnly: true,
    run: async ({ sock, msg, replyWithTag, premiumUsers }) => {
        const jid = msg.key.remoteJid;
        const list = Array.from(premiumUsers);
        if (!list.length) return replyWithTag(sock, jid, msg, 'Aucun utilisateur premium.');
        await sock.sendMessage(jid, { text: `💎 *Premium*\n\n${list.map((n,i)=>`${i+1}. @${n}`).join('\n')}`, mentions: list.map(n=>n+'@s.whatsapp.net') }, { quoted: msg });
    }
};
