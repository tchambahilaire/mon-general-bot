// Résolution de la version WhatsApp Web (évite le 405 "client_too_old")
const { fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');

// Version minimale connue fonctionnelle (testée avec succès contre WhatsApp)
const MIN_GOOD_VERSION = [2, 3000, 1060740457];

function isNewerOrEqual(a, b) {
    for (let i = 0; i < 3; i++) {
        if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    }
    return true;
}

function parseVersion(str) {
    if (!str) return null;
    const parts = String(str).trim().split(/[.,]/).map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isInteger(n) || n < 0)) return null;
    return parts;
}

async function getWaVersion(log = console.log) {
    // 1) Surcharge explicite via .env (ex: WA_WEB_VERSION=2,3000,1060740457)
    const override = parseVersion(process.env.WA_WEB_VERSION);
    if (override) {
        log(`📦 Version WhatsApp forcée via WA_WEB_VERSION : ${override.join(',')}`);
        return override;
    }

    // 2) Tentative de récupération de la dernière version (avec timeout court)
    try {
        const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000));
        const result = await Promise.race([fetchLatestBaileysVersion(), timeoutPromise]);
        const version = result?.version;
        if (result?.isLatest !== false && version && isNewerOrEqual(version, MIN_GOOD_VERSION)) {
            log(`📦 Version Baileys (latest): ${version.join(',')}`);
            return version;
        }
        log(`⚠️ Version récupérée obsolète ou erronée (${version?.join(',') || 'inconnue'}) : utilisation du minimum connu bon.`);
    } catch (e) {
        log(`⚠️ Impossible de récupérer la version WhatsApp (${e.message}) : utilisation du minimum connu bon.`);
    }

    log(`📦 Version Baileys (fallback sûr): ${MIN_GOOD_VERSION.join(',')}`);
    return [...MIN_GOOD_VERSION];
}

module.exports = { getWaVersion, MIN_GOOD_VERSION };
