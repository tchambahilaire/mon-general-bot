// src/lib/viewOnce.js
// Extraction fiable des médias WhatsApp "à vue unique" (view-once).
// Gère les enveloppes Baileys, le fallback sur le cache quand le message cité
// est un stub sans mediaKey, et le re-upload média si le lien a expiré.
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

const VIEW_ONCE_WRAPPERS = ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension'];
const OTHER_WRAPPERS = ['ephemeralMessage', 'documentWithCaptionMessage', 'editedMessage'];
const MEDIA_FIELDS = {
    image: 'imageMessage',
    video: 'videoMessage',
    audio: 'audioMessage',
    document: 'documentMessage',
    sticker: 'stickerMessage',
};

/** Déballe récursivement les enveloppes (ephemeral, viewOnce, etc.). */
function unwrapMessage(message) {
    let content = message || {};
    for (let i = 0; i < 6; i++) {
        let inner = null;
        for (const key of [...VIEW_ONCE_WRAPPERS, ...OTHER_WRAPPERS]) {
            if (content?.[key]?.message) {
                inner = content[key].message;
                break;
            }
        }
        if (!inner) break;
        content = inner;
    }
    return content;
}

/** Vrai si le message est un view-once (enveloppe ou flag viewOnce sur le média). */
function isViewOnceMessage(message) {
    let content = message || {};
    let isVO = false;
    for (let i = 0; i < 6; i++) {
        let inner = null;
        for (const key of VIEW_ONCE_WRAPPERS) {
            if (content?.[key]?.message) {
                isVO = true;
                inner = content[key].message;
                break;
            }
        }
        if (!inner) {
            for (const key of OTHER_WRAPPERS) {
                if (content?.[key]?.message) {
                    inner = content[key].message;
                    break;
                }
            }
        }
        if (!inner) break;
        content = inner;
    }
    if (isVO) return true;
    const media = getMediaFromContent(content);
    return Boolean(media?.data?.viewOnce);
}

/** Retourne { type, data, content } du premier média trouvé. */
function getMediaFromContent(content) {
    const unwrapped = unwrapMessage(content);
    for (const [type, field] of Object.entries(MEDIA_FIELDS)) {
        if (unwrapped?.[field]) {
            return { type, data: unwrapped[field], content: unwrapped };
        }
    }
    return null;
}

function hasDownloadData(mediaData) {
    return Boolean(mediaData?.mediaKey && (mediaData?.directPath || mediaData?.url));
}

function getFromCaches(stanzaId, caches) {
    if (!stanzaId) return null;
    for (const cache of caches || []) {
        const cached = cache && typeof cache.get === 'function' ? cache.get(stanzaId) : null;
        if (cached) return cached;
    }
    return null;
}

/**
 * Résout le média à partir du message cité ET du cache (messageCache / antideletePool / store).
 * Priorité au message complet mis en cache : les stubs cités perdent souvent mediaKey/directPath.
 */
function resolveViewOnceMedia({ quotedMessage, stanzaId, messageCache, antideletePool, storeMessage } = {}) {
    const cached = getFromCaches(stanzaId, [messageCache, antideletePool]);
    const sources = [cached, storeMessage, quotedMessage].filter(Boolean);

    let fallbackMedia = null;
    let isViewOnce = false;

    for (const candidate of sources) {
        const candidateIsVO = isViewOnceMessage(candidate?.message || candidate);
        if (candidateIsVO) isViewOnce = true;
        const media = getMediaFromContent(candidate?.message || candidate);
        if (!media) continue;
        if (!fallbackMedia) fallbackMedia = media;
        if (hasDownloadData(media.data)) {
            return { media, isViewOnce, source: candidate };
        }
    }

    return { media: fallbackMedia, isViewOnce, source: cached || storeMessage || quotedMessage };
}

async function streamToBuffer(stream) {
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
}

function withTimeout(promise, ms = 12000) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Media re-upload timeout')), ms)),
    ]);
}

/** Télécharge le média ; si le lien est expiré, tente un refresh via sock.updateMediaMessage. */
async function downloadViewOnceMedia({ media, sock, fallbackMessage }) {
    if (!media || !hasDownloadData(media.data)) {
        const err = new Error('Clé média ou lien manquant');
        err.code = 'MEDIA_KEY_MISSING';
        throw err;
    }

    try {
        return await streamToBuffer(await downloadContentFromMessage(media.data, media.type));
    } catch (firstErr) {
        if (!sock?.updateMediaMessage || !fallbackMessage) throw firstErr;
        try {
            const synthetic = {
                key: fallbackMessage.key || {},
                message: unwrapMessage(fallbackMessage.message || fallbackMessage),
            };
            const updated = await withTimeout(sock.updateMediaMessage(synthetic));
            const refreshed = getMediaFromContent(updated?.message || updated);
            if (refreshed && hasDownloadData(refreshed.data)) {
                return await streamToBuffer(await downloadContentFromMessage(refreshed.data, refreshed.type));
            }
        } catch (_) {
            // On renvoie l'erreur d'origine, plus explicite
        }
        throw firstErr;
    }
}

/**
 * Résout + télécharge un média view-once.
 * Retourne { ok: true, buffer, media, isViewOnce, source } ou { ok: false, code }.
 */
async function extractViewOnceMedia({
    sock,
    quotedMessage,
    stanzaId,
    messageCache,
    antideletePool,
    storeMessage,
    strictViewOnce = false,
} = {}) {
    const resolved = resolveViewOnceMedia({ quotedMessage, stanzaId, messageCache, antideletePool, storeMessage });

    if (!resolved.media) return { ok: false, code: 'NO_MEDIA' };
    if (strictViewOnce && !resolved.isViewOnce) return { ok: false, code: 'NOT_VIEW_ONCE' };
    if (!hasDownloadData(resolved.media.data)) {
        return { ok: false, code: 'MEDIA_KEY_MISSING', media: resolved.media, isViewOnce: resolved.isViewOnce };
    }

    const buffer = await downloadViewOnceMedia({
        media: resolved.media,
        sock,
        fallbackMessage: resolved.source,
    });

    return { ok: true, buffer, media: resolved.media, isViewOnce: resolved.isViewOnce, source: resolved.source };
}

/** Construit le payload sendMessage adapté au type de média. */
function buildMediaPayload({ media, buffer, caption }) {
    const data = media.data || {};
    const text = caption !== undefined ? caption : (data.caption || '');
    if (media.type === 'image') return { image: buffer, caption: text };
    if (media.type === 'video') return { video: buffer, caption: text };
    if (media.type === 'audio') {
        return { audio: buffer, mimetype: data.mimetype || 'audio/mp4', ...(data.ptt ? { ptt: true } : {}) };
    }
    if (media.type === 'document') {
        return {
            document: buffer,
            mimetype: data.mimetype || 'application/octet-stream',
            fileName: data.fileName || 'document',
            caption: text,
        };
    }
    if (media.type === 'sticker') return { sticker: buffer };
    return null;
}

module.exports = {
    VIEW_ONCE_WRAPPERS,
    OTHER_WRAPPERS,
    MEDIA_FIELDS,
    unwrapMessage,
    isViewOnceMessage,
    getMediaFromContent,
    hasDownloadData,
    resolveViewOnceMedia,
    downloadViewOnceMedia,
    extractViewOnceMedia,
    buildMediaPayload,
};
