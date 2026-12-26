module.exports = {
    name: 'tiktok',
    description: 'Télécharge une vidéo TikTok (alias de !dl).',
    run: async (ctx) => {
        const dl = require('./dl');
        return dl.run(ctx);
    }
};
