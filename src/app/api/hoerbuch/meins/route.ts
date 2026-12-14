import { createServiceClient } from '@/lib/supabase';
import { downloadSeite } from '@/lib/pakete/hoerbuch-erzeugen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Download-Seite für ein automatisch erzeugtes Hörbuch (Link aus der Fertig-Mail, frische Links bei jedem Öffnen). */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const d = await downloadSeite(createServiceClient(), u.searchParams.get('a') ?? '', u.searchParams.get('t') ?? '');
  if (!d) return new Response('Link ungültig', { status: 404 });
  const zeilen = d.kapitel.map((k) => `<li><div class="t">${esc(k.titel || `Kapitel ${k.nr}`)}</div>${k.url ? `<audio controls preload="none" src="${esc(k.url)}"></audio><a href="${esc(k.url)}">MP3 herunterladen</a>` : ''}</li>`).join('');
  const stand = d.status === 'fertig' ? '' : `<p class="hinweis">Dein Hörbuch wird gerade gesprochen: ${d.kapitel.length} von ${d.gesamt} Kapiteln fertig. Wir schicken dir eine Mail, sobald alles da ist.</p>`;
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(d.titel)} – Hörbuch</title>
<style>body{font-family:Georgia,serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1d1a16;background:#faf7f2}h1{font-size:1.6rem}ul{list-style:none;padding:0}li{padding:1rem 0;border-bottom:1px solid #e5ded3}.t{font-weight:bold;margin-bottom:.5rem}audio{width:100%;margin-bottom:.4rem}a{color:#8a5a2b}.hinweis{background:#f1e8d8;padding:.8rem;border-radius:6px}small{color:#6b6257}</style></head>
<body><h1>${esc(d.titel)}</h1>${stand}${d.hoerprobe ? `<p class="hinweis">Hörprobe zum Teilen (nur die ersten Minuten): <a href="${esc(d.hoerprobe)}">${esc(d.hoerprobe)}</a></p>` : ''}<ul>${zeilen}</ul><p><small>Gesprochen mit einer KI-Stimme · Links gelten eine Stunde, diese Seite erzeugt sie bei jedem Öffnen neu · Selfpublishbot, Dr. Hofeditz Real Estate GmbH</small></p></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
