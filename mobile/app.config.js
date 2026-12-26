// google-services.json bersifat opsional: hanya perlu untuk push notification saat aplikasi tertutup.
const fs = require('fs');

module.exports = ({ config }) =>
  fs.existsSync(__dirname + '/google-services.json')
    ? { ...config, android: { ...config.android, googleServicesFile: './google-services.json' } }
    : config;
