// Setzt nach `eas init` die Adresse für direkte App-Updates (expo-updates) aus der Projekt-ID.
// Läuft in app-build.yml und app-update.yml gleich, damit Build und Update denselben Fingerabdruck haben.
import fs from 'node:fs';
const f = 'app.json';
const a = JSON.parse(fs.readFileSync(f, 'utf8'));
const id = a.expo?.extra?.eas?.projectId;
if (!id) { console.error('Keine EAS-Projekt-ID in app.json – erst eas init.'); process.exit(1); }
a.expo.updates = { ...(a.expo.updates || {}), url: `https://u.expo.dev/${id}` };
fs.writeFileSync(f, JSON.stringify(a, null, 2) + '\n');
console.log('Update-Adresse gesetzt:', a.expo.updates.url);
