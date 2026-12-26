module.exports = {
    name: 'antibad',
    description: 'Filtre les gros mots (groupe).',
    adminOnly: true,
    run: async ({ sock, msg, args, replyWithTag, antibadGroups, groupBadwords, DEFAULT_BADWORDS, saveSettings }) => {
        const jid = msg.key.remoteJid;
        if (!jid.endsWith('@g.us')) return replyWithTag(sock, jid, msg, '❌ Groupe uniquement.');
        const sub = (args[0] || '').toLowerCase();
        const rest = args.slice(1).join(' ').trim();

        if (!groupBadwords[jid]) groupBadwords[jid] = [];

        if (sub === 'on') { antibadGroups.add(jid); saveSettings(); return replyWithTag(sock, jid, msg, '✅ Antibad activé.'); }
        if (sub === 'off') { antibadGroups.delete(jid); saveSettings(); return replyWithTag(sock, jid, msg, '✅ Antibad désactivé.'); }
        if (sub === 'add') {
            if (!rest) return replyWithTag(sock, jid, msg, 'Usage: !antibad add mot');
            const word = rest.toLowerCase();
            if (!groupBadwords[jid].includes(word)) groupBadwords[jid].push(word);
            saveSettings();
            return replyWithTag(sock, jid, msg, `✅ Mot ajouté: ${word}`);
        }
        if (sub === 'del' || sub === 'remove') {
            if (!rest) return replyWithTag(sock, jid, msg, 'Usage: !antibad del mot');
            const word = rest.toLowerCase();
            groupBadwords[jid] = (groupBadwords[jid] || []).filter(w => w !== word);
            saveSettings();
            return replyWithTag(sock, jid, msg, `✅ Mot retiré: ${word}`);
        }
        if (sub === 'list') {
            const words = (groupBadwords[jid] && groupBadwords[jid].length) ? groupBadwords[jid] : DEFAULT_BADWORDS;
            const src = (groupBadwords[jid] && groupBadwords[jid].length) ? 'personnalisée' : 'par défaut';
            return replyWithTag(sock, jid, msg, `Antibad: *${antibadGroups.has(jid) ? 'ON' : 'OFF'}*\nListe (${src}):\n- ${words.join('\n- ')}`);
        }
        if (sub === 'reset') { groupBadwords[jid] = []; saveSettings(); return replyWithTag(sock, jid, msg, '✅ Liste personnalisée vidée (la liste par défaut sera utilisée).'); }

        return replyWithTag(sock, jid, msg,
`Antibad: *${antibadGroups.has(jid) ? 'ON' : 'OFF'}*
Utilisation:
!antibad on|off
!antibad add <mot>
!antibad del <mot>
!antibad list
!antibad reset`);
    }
};
