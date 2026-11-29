export const ORIGIN = 'https://www.selfpublishbot.de';
export const REDIRECT_URI = 'selfpublishbot://oauth';
export const DISCOVERY = {
  authorizationEndpoint: `${ORIGIN}/oauth/authorize`,
  tokenEndpoint: `${ORIGIN}/api/oauth/token`,
};
export const RESOURCE = `${ORIGIN}/mcp`;
export const LINKS = {
  datenschutz: `${ORIGIN}/datenschutz`,
  agb: `${ORIGIN}/agb`,
  impressum: `${ORIGIN}/impressum`,
  connector: `${ORIGIN}/connector`,
  preise: `${ORIGIN}/preise`,
  regal: `${ORIGIN}/#buecher`,
  hoerbuecher: `${ORIGIN}/#hoerbuecher`,
  support: 'mailto:marcel@offmarketpool.com?subject=Selfpublishbot-App',
};
