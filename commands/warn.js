module.exports = {
    name: 'warn',
    description: 'Avertit un utilisateur (groupe). 3 warns = kick.',
    run: async ({ sock, msg, args, replyWithTag, warnLimits, saveSettings }) => {
        const jid = msg.key.remoteJid;
        if (!jid.endsWith('@g.us')) return replyWithTag(sock, jid, msg, '❌ Commande utilisable en groupe uniquement.');
        const target = msg.message?.extendedTextMessage?.contextInfo?.participant || (args[0] ? args[0].replace(/\D/g,'') + '@s.whatsapp.net' : null);
        if (!target) return replyWithTag(sock, jid, msg, 'Utilisation: répondre à un message ou !warn <numero>');
        const clean = target.split(':')[0].split('@')[0];

        // permission: owner or group admin
        const sender = (msg.key.participant || msg.key.remoteJid || '').split(':')[0].split('@')[0];
        const owner = process.env.OWNER_NUMBER || '';
        let isAdmin = sender === owner || msg.key.fromMe;
        try {
            const meta = await sock.groupMetadata(jid);
            const p = meta.participants.find(x => (x.id||'').split(':')[0].split('@')[0] === sender);
            if (p && (p.admin === 'admin' || p.admin === 'superadmin')) isAdmin = true;
        } catch {}
        if (!isAdmin) return replyWithTag(sock, jid, msg, '❌ Admin/Owner uniquement.');

        warnLimits[jid] = warnLimits[jid] || {};
        warnLimits[jid][clean] = (warnLimits[jid][clean] || 0) + 1;
        const count = warnLimits[jid][clean];
        saveSettings();

        await sock.sendMessage(jid, { text: `⚠️ @${clean} averti (${count}/3).`, mentions: [clean + '@s.whatsapp.net'] }, { quoted: msg });
        if (count >= 3) {
            try {
                await sock.groupParticipantsUpdate(jid, [clean + '@s.whatsapp.net'], 'remove');
                warnLimits[jid][clean] = 0;
                saveSettings();
                await sock.sendMessage(jid, { text: `🚫 @${clean} expulsé après 3 avertissements.`, mentions: [clean + '@s.whatsapp.net'] });
            } catch (e) {
                await replyWithTag(sock, jid, msg, "❌ Impossible d'expulser (vérifie que le bot est admin).");
            }
        }
    }
};
