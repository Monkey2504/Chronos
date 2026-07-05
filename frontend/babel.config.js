// Expo's default preset + a transform for `import.meta`, which some web3 deps
// (Reown AppKit / WalletConnect) ship and which Metro otherwise leaves in the
// classic web bundle → "Cannot use 'import.meta' outside a module" (blank app).
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: ["babel-plugin-transform-import-meta"],
  };
};
