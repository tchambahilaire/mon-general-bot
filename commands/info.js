module.exports = {
    name: 'info',
    description: "Alias de la commande about.",
    run: async (ctx) => {
        const about = require('./about');
        return about.run(ctx);
    }
};
