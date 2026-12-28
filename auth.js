// auth.js — Verrouillage de l'interface web (QR / pairing / dashboard / WebSocket)
const crypto = require('crypto');

const COOKIE_NAME = 'mgb_auth';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12h
const MAX_FAILED_LOGINS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 min

function normalizeIp(ip) {
    if (!ip) return '';
    return ip.replace(/^::ffff:/, '').trim();
}

function clientIp(req) {
    if (process.env.TRUST_PROXY === 'true' && req.headers['x-forwarded-for']) {
        return normalizeIp(String(req.headers['x-forwarded-for']).split(',')[0]);
    }
    return normalizeIp(req.ip || req.socket?.remoteAddress || '');
}

function ipAllowed(ip) {
    const raw = process.env.ALLOWED_IPS || '';
    if (!raw.trim()) return true;
    return raw.split(',').map(s => s.trim()).filter(Boolean).some(entry => {
        if (entry === ip) return true;
        // CIDR IPv4 simple (ex: 192.168.1.0/24)
        if (entry.includes('/')) {
            const [base, bitsStr] = entry.split('/');
            const bits = Number(bitsStr);
            if (!Number.isInteger(bits) || bits < 0 || bits > 32) return false;
            const toInt = (v) => v.split('.').reduce((acc, o) => (acc << 8) + (Number(o) & 255), 0) >>> 0;
            if (!/^\d+\.\d+\.\d+\.\d+$/.test(base) || !/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return false;
            const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
            return (toInt(ip) & mask) === (toInt(base) & mask);
        }
        return false;
    });
}

function getPassword() {
    return process.env.WEB_PASSWORD || '';
}

function getSecret() {
    return process.env.WEB_SESSION_SECRET || getPassword();
}

// Comparaison à temps constant pour éviter les fuites par timing
function safeEqual(a, b) {
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function makeToken(expiresAt) {
    const payload = `${expiresAt}`;
    const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
    return `${payload}.${sig}`;
}

function verifyToken(token) {
    if (typeof token !== 'string') return false;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return false;
    const expiresAt = Number(payload);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;
    return safeEqual(sig, crypto.createHmac('sha256', getSecret()).update(payload).digest('hex'));
}

function parseCookies(req) {
    const raw = req.headers.cookie || '';
    const out = {};
    for (const part of raw.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
    return out;
}

function isConfigured() {
    return !!getPassword() && getPassword().length >= 12;
}

function setAuthCookie(req, res) {
    const token = makeToken(Date.now() + SESSION_TTL_MS);
    const secure = req.secure || process.env.FORCE_SECURE_COOKIES === 'true' ||
        (process.env.RENDER_URL || '').startsWith('https://');
    const attrs = [
        `${COOKIE_NAME}=${encodeURIComponent(token)}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Strict',
        'Max-Age=' + Math.floor(SESSION_TTL_MS / 1000),
    ];
    if (secure) attrs.push('Secure');
    res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearAuthCookie(res) {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}

const failedAttempts = new Map(); // ip -> { count, firstAt }

function tooManyAttempts(ip) {
    const entry = failedAttempts.get(ip);
    if (!entry) return false;
    if (Date.now() - entry.firstAt > LOGIN_WINDOW_MS) {
        failedAttempts.delete(ip);
        return false;
    }
    return entry.count >= MAX_FAILED_LOGINS;
}

function recordFailure(ip) {
    const entry = failedAttempts.get(ip);
    if (!entry || Date.now() - entry.firstAt > LOGIN_WINDOW_MS) {
        failedAttempts.set(ip, { count: 1, firstAt: Date.now() });
    } else {
        entry.count += 1;
    }
}

function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Powered-By', '');
    next();
}

function loginForm(error = '') {
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Accès privé — Bot</title>
    <style>body{font-family:system-ui,Arial;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
    .card{background:#111827;border:1px solid #24324a;border-radius:16px;padding:28px;width:min(340px,90vw);box-shadow:0 20px 50px #0006}
    h1{margin:0 0 6px;font-size:20px;color:#7dd3fc}p{color:#94a3b8;font-size:14px;margin:0 0 20px}
    input{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #334155;background:#0b1220;color:#fff;font-size:16px}
    button{width:100%;margin-top:14px;padding:12px;border:0;border-radius:10px;background:#25D366;color:#052e16;font-weight:700;font-size:15px;cursor:pointer}
    .err{color:#f87171;font-size:13px;margin-top:12px}</style></head><body>
    <form class="card" method="POST" action="/login">
      <h1>🔒 Accès privé</h1>
      <p>Réservé au propriétaire du bot.</p>
      <input type="password" name="password" placeholder="Mot de passe" autofocus required autocomplete="current-password">
      <button type="submit">Se connecter</button>
      ${error ? `<div class="err">${error}</div>` : ''}
    </form></body></html>`;
}

function createWebAuth(app) {
    if (!isConfigured()) {
        console.error('❌ [SÉCURITÉ] WEB_PASSWORD absent ou trop court (<12 caractères) : /qr, /pair et /code sont BLOQUÉS.');
        console.error('   Ajoute WEB_PASSWORD dans .env puis redémarre le bot.');
    } else {
        console.log('🔐 [SÉCURITÉ] Interface web protégée par mot de passe.');
    }
    if (process.env.ALLOWED_IPS) {
        console.log(`🔐 [SÉCURITÉ] IP autorisées : ${process.env.ALLOWED_IPS}`);
    }

    function passIpAndConfig(req, res) {
        const ip = clientIp(req);
        if (!ipAllowed(ip)) {
            res.status(403).send('Accès refusé : IP non autorisée.');
            return false;
        }
        if (!isConfigured()) {
            res.status(403).send('Accès refusé : WEB_PASSWORD non configuré dans .env.');
            return false;
        }
        return true;
    }

    function loginRouter() {
        const router = require('express').Router();
        router.use(securityHeaders);

        router.get('/', (req, res) => {
            res.type('html').send(loginForm());
        });

        router.post('/', (req, res) => {
            const ip = clientIp(req);
            if (!ipAllowed(ip)) return res.status(403).send('Accès refusé : IP non autorisée.');
            if (!isConfigured()) return res.status(403).send('WEB_PASSWORD non configuré.');
            if (tooManyAttempts(ip)) {
                return res.status(429).type('html').send(loginForm('Trop de tentatives. Réessaie dans 15 minutes.'));
            }
            const password = req.body?.password || '';
            const ok = safeEqual(crypto.createHash('sha256').update(password).digest('hex'),
                                 crypto.createHash('sha256').update(getPassword()).digest('hex'));
            if (!ok) {
                recordFailure(ip);
                console.warn(`⚠️ [SÉCURITÉ] Tentative de connexion refusée depuis ${ip}`);
                return res.status(401).type('html').send(loginForm('Mot de passe incorrect.'));
            }
            failedAttempts.delete(ip);
            setAuthCookie(req, res);
            console.log(`✅ [SÉCURITÉ] Connexion autorisée depuis ${ip}`);
            return res.redirect(302, '/');
        });

        router.get('/logout', (req, res) => {
            clearAuthCookie(res);
            res.redirect(302, '/login');
        });

        return router;
    }

    function requireWebAuth(req, res, next) {
        if (!passIpAndConfig(req, res)) return;
        const token = parseCookies(req)[COOKIE_NAME];
        if (verifyToken(token)) return next();
        if (req.path.startsWith('/code')) {
            return res.status(401).json({ error: 'Authentification requise.' });
        }
        return res.redirect(302, '/login');
    }

    function isAuthorizedUpgrade(req) {
        if (!isConfigured()) return false;
        const ip = clientIp(req);
        if (!ipAllowed(ip)) return false;
        return verifyToken(parseCookies(req)[COOKIE_NAME]);
    }

    app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
    app.use('/login', loginRouter());
    app.get('/logout', (req, res) => {
        clearAuthCookie(res);
        res.redirect(302, '/login');
    });
    app.use(securityHeaders);

    return { requireWebAuth, isAuthorizedUpgrade, securityHeaders };
}

module.exports = { createWebAuth, isConfigured };
