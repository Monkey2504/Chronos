// metro.config.js
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

// 1) Neutralise `import.meta` across the web bundle (see metro-transformer.js).
//    Wraps Expo's own Babel transformer, so all default behaviour is preserved.
config.transformer.babelTransformerPath = require.resolve("./metro-transformer.js");

// 2) wagmi v3's optional connectors lazily `await import('accounts')` (the Tempo
//    wallet SDK we don't use). Metro eagerly resolves dynamic imports and fails
//    on these optional deps, so we resolve them to an empty stub.
const STUB = path.resolve(__dirname, "src/empty-module.js");
const STUBBED = new Set(["accounts"]);

const previousResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (STUBBED.has(moduleName)) {
    return { type: "sourceFile", filePath: STUB };
  }
  const next = previousResolveRequest || context.resolveRequest;
  return next(context, moduleName, platform);
};

module.exports = config;
