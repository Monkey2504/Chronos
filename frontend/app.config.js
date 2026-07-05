// Dynamic Expo config layered on top of app.json.
//
// Its only job: let a build inject a web base path (for GitHub Pages, where the
// site is served from /<repo>/ rather than /). Set EXPO_BASE_URL=/cerbere and
// every asset/route is prefixed correctly. Unset → served from root (Vercel).
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_BASE_URL;
  return {
    ...config,
    experiments: {
      ...(config.experiments || {}),
      ...(baseUrl ? { baseUrl } : {}),
    },
  };
};
