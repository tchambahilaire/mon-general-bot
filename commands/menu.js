module.exports = {
    name: 'menu',
    description: "Alias de la commande help.",
    run: async (ctx) => {
        const help = require('./help');
        return help.run(ctx);
    }
};
