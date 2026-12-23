const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Les voix sont livrées en paquets .pack (plusieurs mp3 à la suite), un par unité et par langue.
config.resolver.assetExts.push('pack');
module.exports = config;
