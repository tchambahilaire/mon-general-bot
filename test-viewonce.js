// Test unitaire hors ligne de l'extraction view-once (node test-viewonce.js)
const assert = require('assert');
const Module = require('module');

const baileysPath = require.resolve('@whiskeysockets/baileys');
const fakeBuffer = Buffer.from('media-decrypted');
let downloadCalls = [];

// Stub de downloadContentFromMessage pour éviter tout appel réseau
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === '@whiskeysockets/baileys') {
        return {
            downloadContentFromMessage: async (media, type) => {
                downloadCalls.push({ media, type });
                return (async function* () { yield fakeBuffer; })();
            },
        };
    }
    return originalLoad.apply(this, arguments);
};

const viewOnce = require('./src/lib/viewOnce');
Module._load = originalLoad;

async function main() {
    const fullMedia = {
        mediaKey: 'Y2xlZg==',
        directPath: '/v/t1/media.jpg',
        caption: 'photo secrète',
        mimetype: 'image/jpeg',
    };
    const fullVO = {
        key: { id: 'MSG_1', remoteJid: 'group@g.us' },
        pushName: 'Alice',
        message: { viewOnceMessageV2: { message: { imageMessage: { ...fullMedia } } } },
    };
    // Stub cité par WhatsApp : enveloppe viewOnce mais plus de clé média
    const quotedStub = {
        viewOnceMessageV2: { message: { imageMessage: { caption: 'photo secrète' } } },
    };
    const messageCache = new Map([[fullVO.key.id, fullVO]]);
    const antideletePool = new Map();

    assert.strictEqual(viewOnce.isViewOnceMessage(fullVO.message), true);
    assert.strictEqual(viewOnce.isViewOnceMessage(quotedStub), true);
    assert.strictEqual(viewOnce.isViewOnceMessage({ imageMessage: { ...fullMedia } }), false);
    assert.strictEqual(viewOnce.isViewOnceMessage({ imageMessage: { ...fullMedia, viewOnce: true } }), true);
    assert.strictEqual(viewOnce.isViewOnceMessage({ ephemeralMessage: { message: { viewOnceMessageV2: { message: { videoMessage: {} } } } } }), true);

    // Cas qui échouait : stub view-once sans mediaKey => fallback sur le cache complet
    const resolved = viewOnce.resolveViewOnceMedia({
        quotedMessage: quotedStub,
        stanzaId: fullVO.key.id,
        messageCache,
        antideletePool,
    });
    assert.strictEqual(resolved.media.type, 'image');
    assert.strictEqual(resolved.media.data.mediaKey, fullMedia.mediaKey);
    assert.strictEqual(resolved.isViewOnce, true);

    const result = await viewOnce.extractViewOnceMedia({
        sock: {},
        quotedMessage: quotedStub,
        stanzaId: fullVO.key.id,
        messageCache,
        antideletePool,
        strictViewOnce: true,
    });
    assert.strictEqual(result.ok, true);
    assert.deepStrictEqual(result.buffer, fakeBuffer);
    assert.strictEqual(downloadCalls[0].type, 'image');

    const payload = viewOnce.buildMediaPayload({ media: result.media, buffer: result.buffer, caption: '🔓' });
    assert.strictEqual(payload.caption, '🔓');
    assert.deepStrictEqual(payload.image, fakeBuffer);

    // Refus d'un média non view-once en mode strict
    const notVO = await viewOnce.extractViewOnceMedia({
        sock: {},
        quotedMessage: { imageMessage: { ...fullMedia } },
        strictViewOnce: true,
    });
    assert.strictEqual(notVO.ok, false);
    assert.strictEqual(notVO.code, 'NOT_VIEW_ONCE');

    // Clé manquante => code explicite
    const missing = await viewOnce.extractViewOnceMedia({ sock: {}, quotedMessage: quotedStub });
    assert.strictEqual(missing.ok, false);
    assert.strictEqual(missing.code, 'MEDIA_KEY_MISSING');

    // Audio / document : payloads adaptés
    assert.deepStrictEqual(viewOnce.buildMediaPayload({
        media: { type: 'audio', data: { mimetype: 'audio/ogg; codecs=opus', ptt: true } },
        buffer: fakeBuffer,
    }), { audio: fakeBuffer, mimetype: 'audio/ogg; codecs=opus', ptt: true });
    assert.deepStrictEqual(viewOnce.buildMediaPayload({
        media: { type: 'document', data: { mimetype: 'application/pdf', fileName: 'doc.pdf' } },
        buffer: fakeBuffer,
        caption: '',
    }), { document: fakeBuffer, mimetype: 'application/pdf', fileName: 'doc.pdf', caption: '' });

    console.log('✅ Tous les tests view-once passent.');
}

main().catch(err => {
    console.error('❌ Test view-once échoué:', err);
    process.exit(1);
});
