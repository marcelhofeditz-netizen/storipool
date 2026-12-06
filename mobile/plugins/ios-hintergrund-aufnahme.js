// Werkstatt: Aufnahmen laufen auf iOS auch bei gesperrtem Bildschirm weiter (UIBackgroundModes audio).
// Android bewusst ohne Vordergrunddienst (keine Play-Deklaration nötig); dort hält die App den Bildschirm wach.
const { withInfoPlist } = require('expo/config-plugins');

module.exports = function iosHintergrundAufnahme(config) {
  return withInfoPlist(config, (c) => {
    const modi = Array.isArray(c.modResults.UIBackgroundModes) ? c.modResults.UIBackgroundModes : [];
    if (!modi.includes('audio')) modi.push('audio');
    c.modResults.UIBackgroundModes = modi;
    return c;
  });
};
