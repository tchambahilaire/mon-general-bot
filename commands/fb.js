module.exports = {
    name: 'fb',
    description: 'Télécharge une vidéo Facebook (alias de !dl).',
    run: async (ctx) => {
        const dl = require('./dl');
        return dl.run(ctx);
    }
};
