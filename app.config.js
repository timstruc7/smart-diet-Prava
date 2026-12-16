// Adds the web base path for GitHub Pages (set by the deploy workflow), e.g. "/smart-diet-Prava".
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...(config.experiments || {}), baseUrl: process.env.EXPO_BASE_URL || '' },
});
