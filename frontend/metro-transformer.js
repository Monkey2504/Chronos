// Custom Metro Babel transformer that neutralises `import.meta` in EVERY module
// before Babel parses it. Metro bundles web as a classic script, where
// `import.meta` is a hard syntax error → blank app. Reown AppKit, wagmi v3,
// valtio and zustand all ship `import.meta.env` (Vite-style), and @wagmi/core is
// ESM-only so it can't be aliased to a CJS build — a source-level replacement is
// the only universal fix. We swap it for a self-contained shim (no runtime
// global, no init-order issues).
const upstream = require("@expo/metro-config/build/babel-transformer");

const SHIM =
  '({env:{MODE:"production",DEV:false,PROD:true},' +
  'url:(typeof location!=="undefined"?location.href:"https://localhost/")})';

function transform(props) {
  if (props && typeof props.src === "string" && props.src.indexOf("import.meta") !== -1) {
    props = { ...props, src: props.src.split("import.meta").join(SHIM) };
  }
  return upstream.transform(props);
}

const getCacheKey = upstream.getCacheKey
  ? (props) => upstream.getCacheKey(props) + "-importmeta-shim-v1"
  : undefined;

module.exports = {
  ...upstream,
  transform,
  ...(getCacheKey ? { getCacheKey } : {}),
};
