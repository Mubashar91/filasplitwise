module.exports = {
  project: {
    ios: {},
    android: {},
  },
  assets: ['./src/assets/fonts/'],
  dependencies: {
    // Add any native module configurations here if needed
  },
  // This is needed to make sure node_modules are properly resolved
  resolver: {
    resolverMainFields: ['react-native', 'browser', 'main'],
  },
};
