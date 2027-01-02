const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The voices ship as .pack files (several mp3s back to back), one per unit and per language.
config.resolver.assetExts.push('pack');
module.exports = config;
