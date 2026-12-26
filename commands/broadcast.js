module.exports = {
    name: 'broadcast',
    aliases: ['bc'],
    description: 'Diffuse un message à tous les chats (owner).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag }) => {
        const jid = msg.key.remoteJid;
        const text = args.join(' ').trim();
        if (!text) return replyWithTag(sock, jid, msg, 'Usage: !broadcast <message>');
        const chats = Object.keys(await sock.groupFetchAllParticipating().catch(()=>({})));
        // also send to owner? keep to groups to avoid spam
        let sent = 0;
        for (const g of chats) {
            try { await sock.sendMessage(g, { text: `📢 *Broadcast*\n\n${text}` }); sent++; } catch {}
        }
        await replyWithTag(sock, jid, msg, `✅ Broadcast envoyé à ${sent} groupe(s).`);
    }
};
