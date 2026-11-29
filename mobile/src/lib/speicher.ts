// Der Chatverlauf bleibt auf dem Gerät (App-Ordner, vom System verschlüsselt; Android ohne Cloud-Backup).
// Bücher und Kapitel liegen im Konto auf dem Server (Frankfurt) und werden nur bei Bedarf geladen.
import { Directory, File, Paths } from 'expo-file-system';
import type { ChatMessage } from './types';

const ordner = () => {
  const d = new Directory(Paths.document, 'selfpublishbot');
  if (!d.exists) d.create({ intermediates: true });
  return d;
};

export function ladeVerlauf(): ChatMessage[] {
  try {
    const f = new File(ordner(), 'chat.json');
    return f.exists ? (JSON.parse(f.textSync()) as ChatMessage[]) : [];
  } catch { return []; }
}
export function speichereVerlauf(m: ChatMessage[]) {
  const f = new File(ordner(), 'chat.json');
  if (!f.exists) f.create();
  f.write(JSON.stringify(m));
}
export async function allesLoeschen() {
  try { ordner().delete(); } catch { /* leer */ }
}
