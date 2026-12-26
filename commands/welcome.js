module.exports = {
    name: 'welcome',
    description: 'Configure le message de bienvenue (groupe).',
    run: async ({ sock, msg, args, replyWithTag, welcomeGroups, saveSettings, groupWelcomeMessages, groupGoodbyeMessages }) => {
        const jid = msg.key.remoteJid;
        if (!jid.endsWith('@g.us')) return replyWithTag(sock, jid, msg, '❌ Groupe uniquement.');

        const sub = (args[0] || '').toLowerCase();
        const rest = args.slice(1).join(' ').trim();

        if (sub === 'on') {
            welcomeGroups.add(jid);
            saveSettings();
            return replyWithTag(sock, jid, msg, '✅ Welcome activé.');
        }
        if (sub === 'off') {
            welcomeGroups.delete(jid);
            saveSettings();
            return replyWithTag(sock, jid, msg, '✅ Welcome désactivé.');
        }
        if (sub === 'set' || sub === 'message') {
            if (!rest) return replyWithTag(sock, jid, msg, 'Usage: !welcome set Bienvenue @user dans le groupe !');
            groupWelcomeMessages[jid] = rest;
            welcomeGroups.add(jid);
            saveSettings();
            return replyWithTag(sock, jid, msg, `✅ Message de bienvenue enregistré.\nAperçu: ${rest}`);
        }
        if (sub === 'setbye' || sub === 'bye') {
            if (!rest) return replyWithTag(sock, jid, msg, 'Usage: !welcome bye Au revoir @user');
            groupGoodbyeMessages[jid] = rest;
            saveSettings();
            return replyWithTag(sock, jid, msg, `✅ Message d'au revoir enregistré.\nAperçu: ${rest}`);
        }
        if (sub === 'reset') {
            delete groupWelcomeMessages[jid];
            delete groupGoodbyeMessages[jid];
            saveSettings();
            return replyWithTag(sock, jid, msg, '✅ Messages welcome/bye réinitialisés.');
        }

        const status = welcomeGroups.has(jid) ? 'ON' : 'OFF';
        const w = groupWelcomeMessages[jid] || '(par défaut)';
        const b = groupGoodbyeMessages[jid] || '(par défaut)';
        return replyWithTag(sock, jid, msg,
`Welcome: *${status}*
Bienvenue: ${w}
Au revoir: ${b}

Utilisation:
!welcome on|off
!welcome set <message> (utilise @user)
!welcome bye <message>
!welcome reset`);
    }
};
