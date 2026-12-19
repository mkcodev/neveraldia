module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Lets `import sql from './0000_x.sql'` resolve to the file contents (Drizzle migrations).
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
