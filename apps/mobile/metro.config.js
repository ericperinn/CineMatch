const { getDefaultConfig } = require('expo/metro-config');

// expo/metro-config detects npm workspaces and configures watchFolders and
// nodeModulesPaths for the monorepo on its own.
module.exports = getDefaultConfig(__dirname);
