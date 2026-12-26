// database.js
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./bot.db');
const log = require('./logger')(module); // Utilise le logger pour la cohérence

db.serialize(() => {
    log("Connexion à SQLite réussie.");
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT,
            firstSeen TEXT,
            commandCount INTEGER DEFAULT 0
        )
    `);
    db.run(`
        CREATE TABLE IF NOT EXISTS group_settings (
            jid TEXT PRIMARY KEY,
            welcome_enabled INTEGER DEFAULT 0,
            goodbye_enabled INTEGER DEFAULT 0,
            welcome_message TEXT,
            goodbye_message TEXT,
            antilink_enabled INTEGER DEFAULT 0,
            antidelete_enabled INTEGER DEFAULT 0,
            updated_at TEXT
        )
    `);
});

function getOrRegisterUser(userId, name) {
    return new Promise((resolve, reject) => {
        db.get("SELECT * FROM users WHERE id = ?", [userId], (err, row) => {
            if (err) return reject(err);
            if (row) {
                resolve(row);
            } else {
                const firstSeen = new Date().toISOString();
                db.run("INSERT INTO users (id, name, firstSeen) VALUES (?, ?, ?)", [userId, name, firstSeen], (err) => {
                    if (err) return reject(err);
                    log(`Nouvel utilisateur enregistré : ${name} (${userId})`);
                    resolve({ id: userId, name, firstSeen, commandCount: 0 });
                });
            }
        });
    });
}

function incrementCommandCount(userId) {
    return new Promise((resolve, reject) => {
        db.run("UPDATE users SET commandCount = commandCount + 1 WHERE id = ?", [userId], (err) => {
            if (err) return reject(err);
            resolve();
        });
    });
}

// --- LES FONCTIONS MANQUANTES SONT ICI ---

function getTotalUsers() {
    return new Promise((resolve, reject) => {
        db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
            if (err) return reject(err);
            resolve(row.count || 0);
        });
    });
}

function getTotalCommands() {
    return new Promise((resolve, reject) => {
        db.get("SELECT COALESCE(SUM(commandCount), 0) as total FROM users", (err, row) => {
            if (err) return reject(err);
            resolve(row.total || 0);
        });
    });
}


function getGroupSettings(jid) {
    return new Promise((resolve, reject) => {
        db.get("SELECT * FROM group_settings WHERE jid = ?", [jid], (err, row) => {
            if (err) return reject(err);
            resolve(row || null);
        });
    });
}

function upsertGroupSettings(jid, patch = {}) {
    return new Promise((resolve, reject) => {
        const now = new Date().toISOString();
        db.get("SELECT jid FROM group_settings WHERE jid = ?", [jid], (err, row) => {
            if (err) return reject(err);
            const defaults = {
                welcome_enabled: 0,
                goodbye_enabled: 0,
                welcome_message: null,
                goodbye_message: null,
                antilink_enabled: 0,
                antidelete_enabled: 0,
            };
            const current = { ...defaults, ...(row ? {} : {}) };
            // merge: read existing then write
            db.get("SELECT * FROM group_settings WHERE jid = ?", [jid], (err2, existing) => {
                if (err2) return reject(err2);
                const base = existing || { jid, ...defaults };
                const next = {
                    welcome_enabled: patch.welcome_enabled ?? base.welcome_enabled ?? 0,
                    goodbye_enabled: patch.goodbye_enabled ?? base.goodbye_enabled ?? 0,
                    welcome_message: patch.welcome_message ?? base.welcome_message ?? null,
                    goodbye_message: patch.goodbye_message ?? base.goodbye_message ?? null,
                    antilink_enabled: patch.antilink_enabled ?? base.antilink_enabled ?? 0,
                    antidelete_enabled: patch.antidelete_enabled ?? base.antidelete_enabled ?? 0,
                };
                const sql = `
                    INSERT INTO group_settings (jid, welcome_enabled, goodbye_enabled, welcome_message, goodbye_message, antilink_enabled, antidelete_enabled, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(jid) DO UPDATE SET
                        welcome_enabled=excluded.welcome_enabled,
                        goodbye_enabled=excluded.goodbye_enabled,
                        welcome_message=excluded.welcome_message,
                        goodbye_message=excluded.goodbye_message,
                        antilink_enabled=excluded.antilink_enabled,
                        antidelete_enabled=excluded.antidelete_enabled,
                        updated_at=excluded.updated_at
                `;
                db.run(sql, [jid, next.welcome_enabled ? 1 : 0, next.goodbye_enabled ? 1 : 0, next.welcome_message, next.goodbye_message, next.antilink_enabled ? 1 : 0, next.antidelete_enabled ? 1 : 0, now], function (err3) {
                    if (err3) return reject(err3);
                    resolve({ jid, ...next, updated_at: now });
                });
            });
        });
    });
}

function getBotStats() {
    return Promise.all([getTotalUsers(), getTotalCommands()]).then(([totalUsers, totalCommands]) => ({
        totalUsers,
        totalCommands,
    }));
}

// --- ON S'ASSURE QU'ELLES SONT BIEN EXPORTÉES ---
module.exports = {
    getOrRegisterUser,
    incrementCommandCount,
    getTotalUsers,     // <--- Ligne cruciale
    getTotalCommands,  // <--- Ligne cruciale
    getGroupSettings,
    upsertGroupSettings,
    getBotStats,
};