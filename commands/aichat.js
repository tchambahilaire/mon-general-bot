module.exports = {
    name: 'aichat',
    description: 'Active/désactive le chat IA sans commande (DM ou groupe).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag, aiChatGroups, aiChatDM, setAiChatDM, saveSettings }) => {
        const jid = msg.key.remoteJid;
        const sub = (args[0] || '').toLowerCase();
        const isGroup = jid.endsWith('@g.us');

        if (isGroup) {
            if (sub === 'on') { aiChatGroups.add(jid); saveSettings(); return replyWithTag(sock, jid, msg, '✅ AI chat activé pour ce groupe (le bot répondra aux messages).'); }
            if (sub === 'off') { aiChatGroups.delete(jid); saveSettings(); return replyWithTag(sock, jid, msg, '✅ AI chat désactivé pour ce groupe (mention/réponse au bot uniquement).'); }
            return replyWithTag(sock, jid, msg, `AI chat (groupe): *${aiChatGroups.has(jid) ? 'ON' : 'OFF'}*\nUtilisation: !aichat on|off`);
        }

        // DM / private
        if (sub === 'on') { setAiChatDM(true); saveSettings(); return replyWithTag(sock, jid, msg, '✅ AI chat DM activé (le bot répond aux messages privés).'); }
        if (sub === 'off') { setAiChatDM(false); saveSettings(); return replyWithTag(sock, jid, msg, '✅ AI chat DM désactivé.'); }
        return replyWithTag(sock, jid, msg, `AI chat (DM): *${aiChatDM ? 'ON' : 'OFF'}*\nUtilisation: !aichat on|off`);
    }
};
