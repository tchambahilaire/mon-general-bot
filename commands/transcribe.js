module.exports = {
    name: 'transcribe',
    description: 'Transcrit un audio en texte (alias de !transcript).',
    run: async (ctx) => {
        const cmd = require('./transcript');
        return cmd.run(ctx);
    }
};
