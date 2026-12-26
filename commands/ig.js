module.exports = {
    name: 'ig',
    description: 'Télécharge un média Instagram (alias de !dl).',
    run: async (ctx) => {
        const dl = require('./dl');
        return dl.run(ctx);
    }
};
