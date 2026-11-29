// Nur serverseitig: Konto vollständig löschen (Web-App und App).
// Bücher, Kapitel, Rohtexte und Prüfungen hängen per on delete cascade am Nutzer bzw. am Buch.
import { createServiceClient } from './supabase';

export async function kontoLoeschen(userId: string): Promise<void> {
  const db = createServiceClient();
  await db.from('api_tokens').update({ revoked_at: new Date().toISOString() }).eq('user_id', userId);
  await db.from('spb_instagram').delete().eq('user_id', userId);
  // Druck-PDFs im Speicher entfernen (Ordner je Nutzer)
  try {
    const { data: ordner } = await db.storage.from('druck').list(userId, { limit: 1000 });
    for (const o of ordner ?? []) {
      const { data: dateien } = await db.storage.from('druck').list(`${userId}/${o.name}`, { limit: 100 });
      if (dateien?.length) await db.storage.from('druck').remove(dateien.map((d) => `${userId}/${o.name}/${d.name}`));
    }
  } catch { /* Löschen des Kontos nicht blockieren */ }
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) throw new Error('Konto konnte nicht gelöscht werden.');
}
