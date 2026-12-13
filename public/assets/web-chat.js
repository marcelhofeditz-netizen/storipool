/* Selfpublishbot – KI-Chat auf der Website (selfpublishbot.de) und in der Web-App.
 * Einbinden: <div data-spb-chat></div> + <script defer src="/assets/web-chat.js"></script>
 * Optional data-modus="app" (Vollbild in /app). Der Verlauf liegt nur in diesem Browser; der Server speichert nichts.
 */
(function () {
  'use strict';
  var root = document.querySelector('[data-spb-chat]');
  if (!root) return;
  var APP = root.getAttribute('data-modus') === 'app';
  var KEY = 'selfpublishbot-chat-v1';
  var TTL = (APP ? 30 : 7) * 24 * 60 * 60 * 1000;
  var GRUEN = '#0a0a0a';
  var BEGRUESSUNG = 'Willkommen in der Bibliothek! Ich bin dein Selfpublishbot. Erzähl mir von deinem Buch – gern per Spracheingabe, ganz wie es dir einfällt. Worum soll es gehen?';
  var CHIPS = ['Ich will meine Lebensgeschichte aufschreiben', 'Ich habe eine Idee für einen Roman', 'Hilf mir mit einem Buchtitel', 'Was kostet ein Hörbuch?'];

  var css = '' +
    '.spc{width:100%;max-width:' + (APP ? 'none' : '640px') + ';margin-top:' + (APP ? '0' : '8px') + ';background:#fff;border:1px solid #e5e5e5;color:#0a0a0a;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;text-align:left;display:flex;flex-direction:column;' + (APP ? 'flex:1;height:100%;border:0;' : '') + '}' +
    '.spc-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-bottom:1px solid #e5e5e5}' +
    '.spc-title{margin:0;font-size:11px;font-weight:700;letter-spacing:.2em;text-transform:uppercase}' +
    '.spc-status{font-size:11px;letter-spacing:.08em;color:#8a8a8a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.spc-status b{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:' + GRUEN + ';vertical-align:middle}' +
    '.spc-beta{padding:10px 18px;border-bottom:1px solid #e5e5e5;font-size:12px;line-height:1.45;color:#555;background:#f7f7f7}.spc-beta b{display:inline-block;margin-right:8px;padding:2px 6px;border:1px solid ' + GRUEN + ';font-size:10px;letter-spacing:.16em;color:' + GRUEN + '}' +
    '.spc-log{display:flex;flex-direction:column;gap:10px;padding:16px 18px;overflow-y:auto;' + (APP ? 'flex:1;' : 'max-height:460px;min-height:220px;') + '}' +
    '.spc-m{max-width:88%;padding:11px 14px;font-size:15px;line-height:1.5;word-wrap:break-word}.spc-m p{margin:0 0 8px}.spc-m p:last-child{margin:0}.spc-m ul{margin:4px 0 8px;padding-left:18px}' +
    '.spc-m table{border-collapse:collapse;margin:6px 0;font-size:14px;width:100%}.spc-m td,.spc-m th{border-bottom:1px solid #eeeeee;padding:4px 6px;text-align:left}.spc-m td:last-child,.spc-m th:last-child{text-align:right}' +
    '.spc-m a{color:' + GRUEN + ';text-decoration:underline}' +
    '.spc-u{align-self:flex-end;background:#0a0a0a;color:#fff}' +
    '.spc-a{align-self:flex-start;background:#f4f4f4;border:0}' +
    '.spc-f{align-self:center;font-size:13px;color:#c62828;background:none;padding:2px}' +
    '.spc-chips{display:flex;flex-wrap:wrap;gap:8px;padding:0 18px 12px}' +
    '.spc-chip{border:1px solid #e5e5e5;background:#fff;color:#555;font-size:13px;padding:8px 12px;cursor:pointer;border-radius:0}.spc-chip:hover{border-color:' + GRUEN + ';color:#0a0a0a}' +
    '.spc-in{display:flex;flex-direction:column;gap:8px;padding:12px 18px;border-top:1px solid #e5e5e5}' +
    '.spc-zeile{position:relative;display:flex;width:100%}' +
    '.spc-in textarea{flex:1;width:100%;box-sizing:border-box;min-height:52px;max-height:180px;resize:none;background:#fff;color:#0a0a0a;border:1px solid #0a0a0a;border-radius:14px;padding:13px 58px 13px 14px;font:16px/1.4 "Helvetica Neue",Helvetica,Arial,sans-serif}' +
    '.spc-mic{position:absolute;right:6px;bottom:6px;width:42px;height:42px;border-radius:50%;border:0;background:' + GRUEN + ';color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}.spc-mic.an{animation:spcpuls 1.2s infinite}.spc-mic:disabled{opacity:.4}' +
    '@keyframes spcpuls{0%{box-shadow:0 0 0 0 rgba(224,91,208,.55)}70%{box-shadow:0 0 0 12px rgba(224,91,208,0)}100%{box-shadow:0 0 0 0 rgba(224,91,208,0)}}' +
    '.spc-aktionen{display:flex;align-items:center;gap:8px;width:100%}.spc-aktionen .spc-luecke{flex:1}' +
    '.spc-hinweis{font-size:12px;color:#8a8a8a;min-height:0}' +
    '.spc-in textarea:focus{outline:none;border-color:' + GRUEN + '}' +
    '.spc-send{flex:none;height:44px;padding:0 18px;border:1px solid ' + GRUEN + ';background:' + GRUEN + ';color:#fff;font:700 11px/1 "Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}.spc-send:disabled{opacity:.4;cursor:default}' +
    '.spc-btn{display:inline-flex;align-items:center;min-height:38px;padding:0 14px;margin:6px 6px 0 0;border:1px solid ' + GRUEN + ';color:' + GRUEN + ';font:700 11px/1 "Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-decoration:none}' +
    '.spc-foto{flex:none;height:44px;padding:0 12px;border:1px solid #e5e5e5;background:#fff;color:#555;font:700 11px/1 "Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}.spc-foto:hover{border-color:' + GRUEN + ';color:#0a0a0a}.spc-foto:disabled{opacity:.4}' +
    '.spc-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 14px;padding:0 18px 14px;font-size:11px;line-height:1.45;color:#8a8a8a}' +
    '.spc-foot a,.spc-foot button{color:#8a8a8a;background:none;border:0;padding:0;font:inherit;text-decoration:underline;cursor:pointer}' +
    '.spc-typing{align-self:flex-start;display:flex;gap:5px;padding:12px 14px;background:#f4f4f4}.spc-typing i{width:6px;height:6px;border-radius:50%;background:' + GRUEN + ';animation:spcb 1s infinite}.spc-typing i:nth-child(2){animation-delay:.15s}.spc-typing i:nth-child(3){animation-delay:.3s}' +
    '@keyframes spcb{0%,80%,100%{opacity:.25}40%{opacity:1}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var state = { verlauf: [], anzeige: [], angemeldet: false, email: null, aktiv: true, busy: false };
  function laden() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.ts && Date.now() - s.ts < TTL && Array.isArray(s.verlauf) && Array.isArray(s.anzeige)) { state.verlauf = s.verlauf; state.anzeige = s.anzeige; }
      else localStorage.removeItem(KEY);
    } catch (e) { /* privat-modus */ }
  }
  function speichern() { try { localStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), verlauf: state.verlauf.map(ohneAnhang), anzeige: state.anzeige })); } catch (e) { /* voll */ } }

  // ---------- Markdown (klein, sicher) ----------
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inline(s) {
    s = esc(s);
    s = s.replace(/\[([^\]]+)\]\(((?:https:\/\/|\/)[^\s)]+)\)/g, function (_, t, u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>'; });
    s = s.replace(/(^|[\s(])(https:\/\/[^\s<)]+)/g, function (_, p, u) { return p + '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>'; });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return s;
  }
  function md(text) {
    var lines = String(text || '').split('\n'), out = [], i = 0;
    while (i < lines.length) {
      var l = lines[i];
      if (/^\s*\|.*\|\s*$/.test(l)) {
        var rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
        var html = '<table>';
        rows.forEach(function (r, ri) {
          if (/^\s*\|[\s:|-]+\|\s*$/.test(r)) return;
          var cells = r.trim().replace(/^\||\|$/g, '').split('|');
          var tag = ri === 0 ? 'th' : 'td';
          html += '<tr>' + cells.map(function (c) { return '<' + tag + '>' + inline(c.trim()) + '</' + tag + '>'; }).join('') + '</tr>';
        });
        out.push(html + '</table>'); continue;
      }
      if (/^\s*[-*•]\s+/.test(l)) {
        var items = [];
        while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) { items.push('<li>' + inline(lines[i].replace(/^\s*[-*•]\s+/, '')) + '</li>'); i++; }
        out.push('<ul>' + items.join('') + '</ul>'); continue;
      }
      if (/^\s*$/.test(l)) { i++; continue; }
      var para = [];
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^\s*\|.*\|\s*$/.test(lines[i]) && !/^\s*[-*•]\s+/.test(lines[i])) { para.push(inline(lines[i].replace(/^#+\s*/, ''))); i++; }
      out.push('<p>' + para.join('<br>') + '</p>');
    }
    return out.join('');
  }

  root.innerHTML = '' +
    '<div class="spc" role="region" aria-label="Selfpublishbot KI-Chat">' +
      '<div class="spc-head"><p class="spc-title">Dein Buch im KI-Chat</p><span class="spc-status" aria-live="polite"><b></b>Ohne Anmeldung</span></div>' +
      '<div class="spc-beta"><b>BETA</b>Ohne Anmeldung kannst du deine Idee besprechen. Damit Kapitel und Herkunftssiegel gespeichert werden, melde dich an – die Rechte bleiben bei dir.</div>' +
      '<div class="spc-log" aria-live="polite"></div>' +
      '<div class="spc-chips"></div>' +
      '<form class="spc-in"><div class="spc-zeile"><textarea rows="2" placeholder="Erzähl oder schreib hier …" aria-label="Nachricht an den Selfpublishbot" maxlength="8000"></textarea><button class="spc-mic" type="button" title="Sprechen" aria-label="Sprechen statt tippen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button></div><div class="spc-hinweis" hidden></div><div class="spc-aktionen"><button class="spc-foto" type="button" title="Eigene Fotos hinzufügen" aria-label="Eigene Fotos hinzufügen">Fotos</button><input class="spc-datei" type="file" accept="image/jpeg,image/png,image/heic,image/*" multiple hidden><button class="spc-foto spc-text" type="button" title="Text hochladen (Word, PDF, TXT)" aria-label="Text hochladen">Text</button><input class="spc-textdatei" type="file" accept=".docx,.pdf,.txt,.md" hidden><span class="spc-luecke"></span><button class="spc-send" type="submit">Senden</button></div></form>' +
      '<div class="spc-foot"><span>KI-Assistent. Ohne Anmeldung gehen Nachrichten nur zur Beantwortung an unseren KI-Dienstleister – wir speichern nichts. <a href="/datenschutz.html">Datenschutz</a></span><span><a class="spc-login" href="/login?next=/app">Anmelden</a> · <button type="button" class="spc-clear">Chat löschen</button></span></div>' +
    '</div>';
  var log = root.querySelector('.spc-log'), chips = root.querySelector('.spc-chips'), form = root.querySelector('.spc-in');
  var ta = root.querySelector('textarea'), send = root.querySelector('.spc-send'), status = root.querySelector('.spc-status');

  function zeichnen() {
    log.innerHTML = '';
    var alle = [{ rolle: 'a', text: BEGRUESSUNG }].concat(state.anzeige);
    alle.forEach(function (m) {
      var d = document.createElement('div');
      d.className = 'spc-m ' + (m.rolle === 'u' ? 'spc-u' : m.rolle === 'f' ? 'spc-f' : 'spc-a');
      if (m.rolle === 'u') d.textContent = m.text;
      else if (state.tipp && state.tipp.m === m) { d.innerHTML = md(m.text.slice(0, state.tipp.n)); d.setAttribute('data-tippt', '1'); }
      else d.innerHTML = md(m.text);
      (m.links || []).forEach(function (l) { var a = document.createElement('a'); a.className = 'spc-btn'; a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l.label; d.appendChild(a); });
      log.appendChild(d);
    });
    if (state.busy) { var t = document.createElement('div'); t.className = 'spc-typing'; t.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(t); }
    chips.innerHTML = '';
    if (!state.anzeige.length) CHIPS.forEach(function (c) { var b = document.createElement('button'); b.type = 'button'; b.className = 'spc-chip'; b.textContent = c; b.onclick = function () { senden(c); }; chips.appendChild(b); });
    send.disabled = state.busy || !state.aktiv; if (root.querySelector('.spc-foto')) root.querySelector('.spc-foto').disabled = state.busy || !state.aktiv;
    if (!state.tipp) log.scrollTop = log.scrollHeight;
  }
  // Antwort ruhig Wort für Wort „tippen“ wie bei Claude (Marcel 13.12.2026): ca. 12 Wörter/s, gleichmäßig;
  // erst sehr lange Antworten (> ~40 s) werden schneller. Mitscrollen nur, bis der Anfang der Antwort oben steht.
  var TIPP_TAKT = 85, TIPP_MAX_MS = 40000;
  function tippenFertig() { if (!state.tipp) return; clearInterval(state.tipp.t); state.tipp = null; zeichnen(); }
  function losTippen(m) {
    tippenFertig();
    var reduziert = false; try { reduziert = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* egal */ }
    var text = String(m.text || ''); var woerter = text.split(/\s+/).length;
    if (reduziert || woerter < 4) return;
    var proTakt = Math.max(1, Math.ceil(woerter / (TIPP_MAX_MS / TIPP_TAKT)));
    state.tipp = { m: m, n: 0, t: 0 };
    state.tipp.t = setInterval(function () {
      var tp = state.tipp; if (!tp) return;
      var n = tp.n;
      for (var i = 0; i < proTakt && n < text.length; i++) { var x = text.slice(n + 1).search(/\s/); n = x < 0 ? text.length : n + 1 + x; }
      tp.n = n;
      if (n >= text.length) { tippenFertig(); return; }
      var el = log.querySelector('[data-tippt]'); if (!el) return;
      var unten = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
      el.innerHTML = md(text.slice(0, n));
      if (unten) {
        var anfang = log.scrollTop + el.getBoundingClientRect().top - log.getBoundingClientRect().top - 16;
        var ziel = Math.min(log.scrollHeight - log.clientHeight, anfang);
        if (ziel > log.scrollTop) log.scrollTop = ziel;
      }
    }, TIPP_TAKT);
  }
  function linkLabel(u) {
    if (/checkout\.stripe|billing\.stripe/.test(u)) return 'Bezahlen';
    if (/\/preise/.test(u)) return 'Preise';
    if (/\/login/.test(u)) return 'Anmelden';
    return 'Öffnen';
  }
  function senden(text, anhang) {
    tippenFertig();
    text = String(text || '').trim();
    if (anhang && !text) text = 'Hier ist mein Text – lies ihn bitte und sag mir, wie wir damit weitermachen.';
    if (!text || state.busy) return;
    state.verlauf.push({ role: 'user', content: anhang ? [{ type: 'text', text: text }, anhang.block] : [{ type: 'text', text: text }] });
    state.anzeige.push({ rolle: 'u', text: anhang ? text + '\n📎 ' + anhang.name : text });
    state.busy = true; zeichnen(); speichern();
    fetch('/api/web/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ messages: state.verlauf }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        state.busy = false;
        if (!x.ok) {
          state.verlauf.pop();
          state.anzeige.push({ rolle: 'f', text: x.j.error || 'Da ist etwas schiefgelaufen.' });
          if (x.j.login_noetig) state.anzeige.push({ rolle: 'a', text: 'Melde dich kurz an – dein Chat bleibt erhalten.', links: [{ url: '/login?next=' + encodeURIComponent(APP ? '/app' : location.pathname + '#chat'), label: 'Anmelden' }] });
        } else {
          (x.j.neu || []).forEach(function (m) { state.verlauf.push(m); });
          var gesehen = 0;
          for (var i = state.verlauf.length - 1; i >= 0; i--) { var vm = state.verlauf[i]; if (vm.role === 'user' && Array.isArray(vm.content) && !vm.content.every(function (b) { return b.type === 'tool_result'; }) && ++gesehen > 2) state.verlauf[i] = ohneAnhang(vm); }
          var links = (x.j.links || []).map(function (u) { return { url: u, label: linkLabel(u) }; });
          if (x.j.login_noetig) links.push({ url: '/login?next=' + encodeURIComponent(APP ? '/app' : location.pathname + '#chat'), label: 'Anmelden' });
          var neuM = { rolle: 'a', text: x.j.antwort || 'Erledigt.', links: links };
          state.anzeige.push(neuM); losTippen(neuM);
        }
        zeichnen(); speichern();
      })
      .catch(function () { state.busy = false; state.verlauf.pop(); state.anzeige.push({ rolle: 'f', text: 'Keine Verbindung – bitte nochmal versuchen.' }); zeichnen(); });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); var t = ta.value; ta.value = ''; senden(t); });
  ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); } });
  ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; });
  root.querySelector('.spc-clear').addEventListener('click', function () { if (state.tipp) { clearInterval(state.tipp.t); state.tipp = null; } state.verlauf = []; state.anzeige = []; try { localStorage.removeItem(KEY); } catch (e) { /* egal */ } zeichnen(); });

  // ---------- Eigene Fotos → Momente (nur angemeldet; Bilder werden verkleinert, nur zur Beschreibung geschickt, nicht gespeichert) ----------
  var fotoBtn = root.querySelector('.spc-foto'), datei = root.querySelector('.spc-datei');
  function exifDatum(buf) {
    var s = ''; var b = new Uint8Array(buf, 0, Math.min(buf.byteLength, 131072));
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    var m = s.match(/(19\d{2}|20\d{2}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}/);
    return m ? m[1] + '-' + m[2] + '-' + m[3] : null;
  }
  function verkleinern(file) {
    return file.arrayBuffer().then(function (buf) {
      var datum = exifDatum(buf);
      return createImageBitmap(new Blob([buf], { type: file.type || 'image/jpeg' })).then(function (img) {
        var f = Math.min(1, 1024 / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var q = 0.72, d = c.toDataURL('image/jpeg', q);
        while (d.length > 380000 && q > 0.35) { q -= 0.12; d = c.toDataURL('image/jpeg', q); }
        return { daten: d.split(',')[1], datum: datum, t: datum ? Date.parse(datum) : file.lastModified };
      });
    }).catch(function () { return null; });
  }
  function fotosSenden(files) {
    if (!state.angemeldet) { state.anzeige.push({ rolle: 'a', text: 'Für Fotos melde dich bitte kurz an – dein Chat bleibt erhalten.', links: [{ url: '/login?next=' + encodeURIComponent(APP ? '/app' : location.pathname + '#chat'), label: 'Anmelden' }] }); zeichnen(); return; }
    files = Array.prototype.slice.call(files, 0, 30);
    if (!files.length) return;
    state.busy = true; state.anzeige.push({ rolle: 'u', text: files.length + ' Foto' + (files.length > 1 ? 's' : '') + ' hinzugefügt' }); zeichnen();
    Promise.all(files.map(verkleinern)).then(function (bilder) {
      bilder = bilder.filter(Boolean).sort(function (a, b) { return a.t - b.t; });
      var pakete = []; for (var i = 0; i < bilder.length; i += 10) pakete.push(bilder.slice(i, i + 10));
      var momente = [];
      return pakete.reduce(function (p, paket) {
        return p.then(function () {
          return fetch('/api/fotos', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ bilder: paket.map(function (b) { return { daten: b.daten, datum: b.datum }; }) }) })
            .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Fehler'); momente = momente.concat(j.momente || []); }); });
        });
      }, Promise.resolve()).then(function () { return momente; });
    }).then(function (momente) {
      state.busy = false; state.anzeige.pop();
      if (!momente.length) { state.anzeige.push({ rolle: 'f', text: 'Die Fotos ließen sich nicht lesen.' }); zeichnen(); return; }
      var zeilen = momente.map(function (m, i) { return (i + 1) + '. ' + (m.datum ? m.datum.split('-').reverse().join('.') : 'ohne Datum') + ' – ' + (m.szene || 'nicht erkennbar'); });
      senden('Ich habe ' + momente.length + ' eigene Fotos hinzugefügt. Hier sind sie als Momente (älteste zuerst, Beschreibung von der KI):\n' + zeilen.join('\n') + '\n\nBau daraus bitte einen Zeitstrahl, schlag Kapitel vor und frag mich zu den Momenten.');
    }).catch(function (e) { state.busy = false; state.anzeige.pop(); state.anzeige.push({ rolle: 'f', text: (e && e.message) || 'Fotos konnten nicht verarbeitet werden.' }); zeichnen(); });
  }
  fotoBtn.addEventListener('click', function () { datei.click(); });
  // Eigener Text (Word, PDF, TXT) direkt in den Chat – der Server macht aus Word/TXT Text, PDF liest die KI; nichts wird gespeichert
  function istAnhang(b) { return b && (b.type === 'document' || b.type === 'datei' || (b.type === 'text' && b.text && b.text.indexOf('Unterlage (') === 0 && b.text.length > 300)); }
  function ohneAnhang(m) {
    if (m.role !== 'user' || !Array.isArray(m.content) || !m.content.some(istAnhang)) return m;
    return { role: m.role, content: m.content.map(function (b) { return istAnhang(b) ? { type: 'text', text: '[Text wurde bereits gelesen]' } : b; }) };
  }
  var textBtn = root.querySelector('.spc-text'), textDatei = root.querySelector('.spc-textdatei');
  textBtn.addEventListener('click', function () { if (!state.busy) textDatei.click(); });
  textDatei.addEventListener('change', function () {
    var f = textDatei.files && textDatei.files[0]; textDatei.value = '';
    if (!f) return;
    if (/\.doc$/i.test(f.name)) { state.anzeige.push({ rolle: 'f', text: 'Alte Word-Dateien (.doc) bitte als .docx oder PDF speichern.' }); zeichnen(); return; }
    var typ = /\.docx$/i.test(f.name) ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : /\.pdf$/i.test(f.name) ? 'application/pdf' : /\.(txt|md)$/i.test(f.name) ? 'text/plain' : '';
    if (!typ) { state.anzeige.push({ rolle: 'f', text: 'Bitte Word (.docx), PDF oder TXT hochladen.' }); zeichnen(); return; }
    var r = new FileReader();
    r.onerror = function () { state.anzeige.push({ rolle: 'f', text: 'Die Datei konnte nicht gelesen werden.' }); zeichnen(); };
    r.onload = function () {
      var b64 = String(r.result || '').split(',')[1] || '';
      if (!b64 || b64.length > 3000000) { state.anzeige.push({ rolle: 'f', text: 'Die Datei ist zu groß (max. ca. 2 MB) – lade sie in Teilen hoch.' }); zeichnen(); return; }
      var block = typ === 'application/pdf' ? { type: 'document', source: { type: 'base64', media_type: typ, data: b64 } } : { type: 'datei', name: f.name, media_type: typ, data: b64 };
      senden(ta.value, { name: f.name, block: block }); ta.value = '';
    };
    r.readAsDataURL(f);
  });
  datei.addEventListener('change', function () { fotosSenden(datei.files); datei.value = ''; });
  // ---------- Mikrofon: Diktat über die Spracherkennung des Browsers ins Textfeld ----------
  (function () {
    var mb = root.querySelector('.spc-mic'), hin = root.querySelector('.spc-hinweis');
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, basis = '';
    function zeige(t) { hin.textContent = t || ''; hin.hidden = !t; }
    mb.addEventListener('click', function () {
      if (!SR) { zeige('Dein Browser kann hier nicht zuhören – nutze die Diktier-Taste deiner Tastatur (Mikrofon-Symbol).'); ta.focus(); return; }
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = 'de-DE'; rec.continuous = true; rec.interimResults = true;
      basis = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
      rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; ta.value = basis + t; };
      rec.onerror = function (e) { zeige(e && e.error === 'not-allowed' ? 'Bitte erlaube den Zugriff aufs Mikrofon.' : 'Das Zuhören hat nicht geklappt – versuch es noch einmal.'); };
      rec.onend = function () { rec = null; mb.classList.remove('an'); mb.setAttribute('aria-label', 'Sprechen statt tippen'); if (!hin.textContent || /Ich höre zu/.test(hin.textContent)) zeige(ta.value.trim() ? 'Fertig? Dann auf „Senden“ tippen.' : ''); };
      try { rec.start(); mb.classList.add('an'); mb.setAttribute('aria-label', 'Zuhören beenden'); zeige('Ich höre zu … tippe noch einmal aufs Mikrofon, wenn du fertig bist.'); } catch (_) { rec = null; }
    });
    form.addEventListener('submit', function () { if (rec) rec.stop(); zeige(''); });
  })();

  window.addEventListener('selfpublishbot:frage', function (e) { if (e.detail) senden(String(e.detail)); });

  laden(); zeichnen();
  fetch('/api/web/chat', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    state.aktiv = j.aktiv !== false; state.angemeldet = !!j.angemeldet; state.email = j.email || null;
    status.innerHTML = '<b></b>' + (state.angemeldet ? 'Angemeldet' + (state.email ? ' · ' + esc(state.email) : '') : 'Ohne Anmeldung');
    if (state.angemeldet) { var l = root.querySelector('.spc-login'); if (l) { l.textContent = 'Konto'; l.href = '/app#konto'; } }
    if (!state.aktiv) { state.anzeige.push({ rolle: 'f', text: 'Der Chat ist gerade nicht verfügbar.' }); }
    zeichnen();
  }).catch(function () { /* offline */ });
})();
