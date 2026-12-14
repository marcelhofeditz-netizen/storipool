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
    '.spc-log{display:flex;flex-direction:column;gap:18px;padding:16px 18px;overflow-y:auto;' + (APP ? 'flex:1;' : 'max-height:460px;min-height:220px;') + '}' +
    '.spc-m{max-width:88%;padding:11px 14px;font-size:15px;line-height:1.5;word-wrap:break-word}.spc-m p{margin:0 0 8px}.spc-m p:last-child{margin:0}.spc-m ul{margin:4px 0 8px;padding-left:18px}' +
    '.spc-m table{border-collapse:collapse;margin:6px 0;font-size:14px;width:100%}.spc-m td,.spc-m th{border-bottom:1px solid #eeeeee;padding:4px 6px;text-align:left}.spc-m td:last-child,.spc-m th:last-child{text-align:right}' +
    '.spc-m a{color:' + GRUEN + ';text-decoration:underline}' +
    '.spc-u{align-self:flex-end;max-width:85%;background:#f2f2f7;color:#0a0a0a;border-radius:18px;white-space:pre-wrap}' +
    '.spc-a{align-self:stretch;max-width:100%!important;background:transparent;border:0;padding:0!important}' +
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
    '.spc-typing{align-self:flex-start;display:flex;gap:5px;padding:6px 0;background:transparent}.spc-typing i{width:6px;height:6px;border-radius:50%;background:' + GRUEN + ';animation:spcb 1s infinite}.spc-typing i:nth-child(2){animation-delay:.15s}.spc-typing i:nth-child(3){animation-delay:.3s}' +
    '@keyframes spcb{0%,80%,100%{opacity:.25}40%{opacity:1}}';
  css += '.spc-m ol{margin:4px 0 10px;padding-left:22px}.spc-m li{margin:3px 0}.spc-m h4{margin:12px 0 6px;font-size:16px;font-weight:700;letter-spacing:0;text-transform:none}.spc-m h4:first-child{margin-top:0}.spc-m code{font:14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:#f2f2f7;padding:1px 5px;border-radius:5px}.spc-m pre{margin:8px 0;padding:12px;background:#f2f2f7;border-radius:10px;overflow-x:auto;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}.spc-m .tab{overflow-x:auto;margin:8px 0}.spc-m .tab table{min-width:100%;width:auto;margin:0;font-variant-numeric:tabular-nums}.spc-m .tab th{font-weight:600;white-space:nowrap;padding:7px 10px;border-bottom:2px solid #e5e5ea;text-align:left!important}.spc-m .tab td{padding:7px 10px;vertical-align:top;text-align:left!important;white-space:normal!important}.spc-m .tab td.z,.spc-m .tab th.z{text-align:right!important;white-space:nowrap!important}.spc-a{font-size:16px;line-height:1.6}.spc-st{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:14px;color:#6e6e73}.spc-st i{width:12px;height:12px;border:2px solid #e5e5ea;border-top-color:#0a0a0a;border-radius:50%;animation:spcdreh .8s linear infinite}.spc-akt{display:flex;gap:2px;margin-top:6px;margin-left:-6px}.spc-akt button{display:inline-flex;align-items:center;height:30px;padding:0 7px;border:0;border-radius:8px;background:transparent;color:#6e6e73;cursor:pointer}.spc-akt button:hover{background:#f2f2f7;color:#0a0a0a}.spc-akt button.an{color:#0a0a0a}.spc-akt svg{width:16px;height:16px}.spc-wrap{position:relative;display:flex;flex-direction:column}.spc-runter{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:36px;height:36px;border-radius:50%;border:1px solid #e5e5ea;background:#fff;color:#0a0a0a;box-shadow:0 2px 8px #0000002e;cursor:pointer;display:none;align-items:center;justify-content:center;padding:0}.spc-runter.an{display:inline-flex}.spc-runter svg{width:18px;height:18px}@keyframes spcdreh{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.spc-st i{animation:none}}';
  // Ältere Seiten färben die Antworten noch mit !important als Blase – hier setzt sich der Claude-Look durch
  css += '.spc.spc2 .spc-a,.spc.spc2 .spc-typing{background:transparent!important;border-radius:0!important;padding:0!important}';
  css += '.spc-log>*{flex-shrink:0}'; // lange Verläufe: Nachrichten nie zusammenstauchen
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var state = { verlauf: [], anzeige: [], angemeldet: false, email: null, aktiv: true, busy: false, live: null, ctrl: null };
  function laden() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.ts && Date.now() - s.ts < TTL && Array.isArray(s.verlauf) && Array.isArray(s.anzeige)) { state.verlauf = s.verlauf; state.anzeige = s.anzeige; }
      else localStorage.removeItem(KEY);
    } catch (e) { /* privat-modus */ }
  }
  function speichern() {
    var anzeige = state.anzeige.filter(function (m) { return !m.live || m.text; }).map(function (m) { return m.live ? { rolle: m.rolle, text: m.text } : m; });
    try { localStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), verlauf: state.verlauf.map(ohneAnhang), anzeige: anzeige })); } catch (e) { /* voll */ }
  }

  // ---------- Markdown (klein, sicher) ----------
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\[([^\]]+)\]\(((?:https:\/\/|\/)[^\s)]+)\)/g, function (_, t, u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>'; });
    s = s.replace(/(^|[\s(])(https:\/\/[^\s<)]+)/g, function (_, p, u) { return p + '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>'; });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\s][^*]*[^*\s]|[^*\s])\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    return s;
  }
  // Zahlen in Tabellen rechtsbündig (Beträge, Prozente, m²) – liest sich wie eine Rechnung
  function istZahl(c) { return /^[-+−]?[\d.,\s]+(?:\s?(?:€|%|m²|m2|Jahre?|Monate?|EUR|T€|Mio\.?))?$/.test(c.replace(/\*\*/g, '').trim()) && /\d/.test(c); }
  var RE_TAB = /^\s*\|.*\|\s*$/, RE_UL = /^\s*[-*•]\s+/, RE_OL = /^\s*\d+[.)]\s+/, RE_H = /^\s*#{1,6}\s+/;
  function md(text) {
    var lines = String(text || '').split('\n'), out = [], i = 0;
    while (i < lines.length) {
      var l = lines[i];
      if (/^\s*```/.test(l)) {
        var code = []; i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { code.push(lines[i]); i++; }
        i++; out.push('<pre>' + esc(code.join('\n')) + '</pre>'); continue;
      }
      if (RE_TAB.test(l)) {
        var rows = [];
        while (i < lines.length && RE_TAB.test(lines[i])) { rows.push(lines[i]); i++; }
        var html = '<div class="tab"><table>';
        rows.forEach(function (r, ri) {
          if (/^\s*\|[\s:|-]+\|\s*$/.test(r)) return;
          var cells = r.trim().replace(/^\||\|$/g, '').split('|');
          var tag = ri === 0 ? 'th' : 'td';
          html += '<tr>' + cells.map(function (c) { var z = ri > 0 && istZahl(c) ? ' class="z"' : ''; return '<' + tag + z + '>' + inline(c.trim()) + '</' + tag + '>'; }).join('') + '</tr>';
        });
        out.push(html + '</table></div>'); continue;
      }
      if (RE_H.test(l)) { out.push('<h4>' + inline(l.replace(RE_H, '')) + '</h4>'); i++; continue; }
      if (RE_UL.test(l)) {
        var items = [];
        while (i < lines.length && RE_UL.test(lines[i])) { items.push('<li>' + inline(lines[i].replace(RE_UL, '')) + '</li>'); i++; }
        out.push('<ul>' + items.join('') + '</ul>'); continue;
      }
      if (RE_OL.test(l)) {
        var start = parseInt(l, 10) || 1, ol = [];
        while (i < lines.length && RE_OL.test(lines[i])) { ol.push('<li>' + inline(lines[i].replace(RE_OL, '')) + '</li>'); i++; }
        out.push('<ol' + (start > 1 ? ' start="' + start + '"' : '') + '>' + ol.join('') + '</ol>'); continue;
      }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(l) || /^\s*$/.test(l)) { i++; continue; }
      var para = [];
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !RE_TAB.test(lines[i]) && !RE_UL.test(lines[i]) && !RE_OL.test(lines[i]) && !RE_H.test(lines[i]) && !/^\s*```/.test(lines[i])) { para.push(inline(lines[i])); i++; }
      out.push('<p>' + para.join('<br>') + '</p>');
    }
    return out.join('');
  }


  root.innerHTML = '' +
    '<div class="spc spc2" role="region" aria-label="Selfpublishbot KI-Chat">' +
      '<div class="spc-head"><p class="spc-title">Dein Buch im KI-Chat</p><span class="spc-status" aria-live="polite"><b></b>Ohne Anmeldung</span></div>' +
      '<div class="spc-beta"><b>BETA</b>Ohne Anmeldung kannst du deine Idee besprechen. Damit Kapitel und Herkunftssiegel gespeichert werden, melde dich an – die Rechte bleiben bei dir.</div>' +
      '<div class="spc-wrap"><div class="spc-log" aria-live="polite"></div><button class="spc-runter" type="button" aria-label="Zum Ende des Chats" title="Zum Ende"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12l7 7 7-7"/></svg></button></div>' +
      '<div class="spc-chips"></div>' +
      '<form class="spc-in"><div class="spc-zeile"><textarea rows="2" placeholder="Erzähl oder schreib hier …" aria-label="Nachricht an den Selfpublishbot" maxlength="8000"></textarea><button class="spc-mic" type="button" title="Sprechen" aria-label="Sprechen statt tippen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button></div><div class="spc-hinweis" hidden></div><div class="spc-aktionen"><button class="spc-foto" type="button" title="Eigene Fotos hinzufügen" aria-label="Eigene Fotos hinzufügen">Fotos</button><input class="spc-datei" type="file" accept="image/jpeg,image/png,image/heic,image/*" multiple hidden><button class="spc-foto spc-text" type="button" title="Text hochladen (Word, PDF, TXT)" aria-label="Text hochladen">Text</button><input class="spc-textdatei" type="file" accept=".docx,.pdf,.txt,.md" hidden><span class="spc-luecke"></span><button class="spc-send" type="submit">Senden</button></div></form>' +
      '<div class="spc-foot"><span>KI-Assistent. Ohne Anmeldung gehen Nachrichten nur zur Beantwortung an unseren KI-Dienstleister – wir speichern nichts. <a href="/datenschutz.html">Datenschutz</a></span><span><a class="spc-login" href="/login?next=/app">Anmelden</a> · <button type="button" class="spc-clear">Chat löschen</button></span></div>' +
    '</div>';
  var log = root.querySelector('.spc-log'), chips = root.querySelector('.spc-chips'), form = root.querySelector('.spc-in');
  var ta = root.querySelector('textarea'), send = root.querySelector('.spc-send'), status = root.querySelector('.spc-status');
  var runter = root.querySelector('.spc-runter');
  log.addEventListener('scroll', function () { pfeil(); }, { passive: true });
  runter.addEventListener('click', function () { try { log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' }); } catch (e) { log.scrollTop = log.scrollHeight; } });

  function zeichnen(nachUnten) {
    var oben = log.scrollTop;
    log.innerHTML = '';
    var alle = [{ rolle: 'a', text: BEGRUESSUNG, gruss: true }].concat(state.anzeige);
    var letzteA = -1; alle.forEach(function (m, i) { if (m.rolle === 'a' && !m.gruss) letzteA = i; });
    alle.forEach(function (m, i) {
      var d = document.createElement('div');
      d.className = 'spc-m ' + (m.rolle === 'u' ? 'spc-u' : m.rolle === 'f' ? 'spc-f' : 'spc-a');
      if (m.live) { d.setAttribute('data-live', '1'); liveInhalt(d, m); log.appendChild(d); return; }
      if (m.rolle === 'u') d.textContent = m.text; else d.innerHTML = md(m.text);
      (m.links || []).forEach(function (l) { var a = document.createElement('a'); a.className = 'spc-btn'; a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l.label; d.appendChild(a); });
      if (m.rolle === 'a' && !m.gruss && m.text) d.appendChild(aktionen(m, i === letzteA));
      log.appendChild(d);
    });
    if (state.busy && !state.live) { var t = document.createElement('div'); t.className = 'spc-typing'; t.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(t); }
    chips.innerHTML = '';
    if (!state.anzeige.length) CHIPS.forEach(function (c) { var b = document.createElement('button'); b.type = 'button'; b.className = 'spc-chip'; b.textContent = c; b.onclick = function () { senden(c); }; chips.appendChild(b); });
    sendKnopf();
    log.scrollTop = nachUnten ? log.scrollHeight : oben;
    pfeil();
  }
  // Während der Bot schreibt, wird „Senden“ zu „Stopp“
  function sendKnopf() {
    send.textContent = state.ctrl ? 'Stopp' : 'Senden';
    send.setAttribute('aria-label', state.ctrl ? 'Antwort stoppen' : 'Senden');
    send.disabled = (state.busy && !state.ctrl) || !state.aktiv;
    var foto = root.querySelector('.spc-foto'); if (foto) foto.disabled = state.busy || !state.aktiv;
  }
  var ICON = {
    senden: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    stopp: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>',
    kopieren: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    neu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></svg>',
    gut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v11H3V10z"/><path d="M7 10l4-8a3 3 0 0 1 3 3v4h6a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.6 21H7"/></svg>',
    schlecht: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V3h4v11z"/><path d="M17 14l-4 8a3 3 0 0 1-3-3v-4H4a2 2 0 0 1-2-2.3l1.4-8A2 2 0 0 1 5.4 3H17"/></svg>'
  };

  function knopf(icon, label, fn, an) {
    var b = document.createElement('button'); b.type = 'button'; b.innerHTML = ICON[icon]; b.title = label; b.setAttribute('aria-label', label);
    if (an) b.className = 'an';
    b.onclick = fn; return b;
  }
  // Kleine Knöpfe unter jeder fertigen Antwort wie bei Claude: Kopieren · Neu generieren (nur die letzte) · Daumen hoch/runter
  function aktionen(m, letzte) {
    var d = document.createElement('div'); d.className = 'spc-akt';
    var kop = knopf('kopieren', 'Kopieren', function () {
      var fertig = function () { kop.innerHTML = ICON.ok; setTimeout(function () { kop.innerHTML = ICON.kopieren; }, 1500); };
      try { navigator.clipboard.writeText(m.text).then(fertig, function () { /* nicht erlaubt */ }); } catch (e) { /* alt */ }
    });
    d.appendChild(kop);
    if (letzte && !state.busy) d.appendChild(knopf('neu', 'Neu generieren', neuGenerieren));
    ['gut', 'schlecht'].forEach(function (w) {
      if (m.bewertung && m.bewertung !== w) return;
      d.appendChild(knopf(w, w === 'gut' ? 'Gute Antwort' : 'Schlechte Antwort', function () {
        if (m.bewertung) return;
        m.bewertung = w; speichern(); zeichnen();
        try { fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bewertung: w, quelle: 'web' }) }); } catch (e) { /* egal */ }
      }, m.bewertung === w));
    });
    return d;
  }
  // Während des Tippens keine halben Markdown-Zeichen zeigen (z. B. „###“ vor der Überschrift, halbe Tabellenzeile)
  function anzeigeText(t) {
    var z = t.split('\n'), l = z[z.length - 1];
    if (/^\s*(#{1,6}|[-*•]|\d+[.)]|`{1,3}\w*)\s*$/.test(l) || (/^\s*\|/.test(l) && !/\|\s*$/.test(l))) z.pop();
    t = z.join('\n');
    if ((t.match(/\*\*/g) || []).length % 2) t = t.replace(/\*\*(?!.*\*\*)/, '');
    return t;
  }
  function liveInhalt(d, m) {
    var n = state.live && state.live.m === m ? state.live.n : m.text.length;
    d.innerHTML = md(n < m.text.length ? anzeigeText(m.text.slice(0, n)) : m.text);
    if (m.status) { var st = document.createElement('div'); st.className = 'spc-st'; st.innerHTML = '<i></i>'; st.appendChild(document.createTextNode(m.status)); d.appendChild(st); }
    else if (!n && state.busy) { var t = document.createElement('div'); t.className = 'spc-typing'; t.innerHTML = '<i></i><i></i><i></i>'; d.appendChild(t); }
  }
  // Antwort ruhig Wort für Wort zeigen wie bei Claude (Marcel 13.12.2026): ca. 12 Wörter/s, während der Text vom
  // Server hereinströmt. Läuft der Strom weit voraus, holt die Anzeige zügig auf. Mitscrollen nur, bis der Anfang
  // der Antwort oben steht – dann bleibt sie stehen und man liest in Ruhe.
  var TIPP_TAKT = 85;
  var reduziert = false; try { reduziert = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* egal */ }
  function tippTakt() {
    var lv = state.live; if (!lv) return;
    var m = lv.m, text = m.text;
    if (reduziert) lv.n = text.length;
    else if (lv.n < text.length) {
      var rest = text.slice(lv.n).split(/\s+/).length;
      var pro = rest > 40 ? Math.ceil(rest / 40) : 1;
      for (var i = 0; i < pro && lv.n < text.length; i++) { var x = text.slice(lv.n + 1).search(/\s/); lv.n = x < 0 ? (m.fertig ? text.length : lv.n) : lv.n + 1 + x; }
    }
    if (m.fertig && lv.n >= text.length) { liveEnde(); return; }
    var el = log.querySelector('[data-live]'); if (!el) return;
    var unten = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    liveInhalt(el, m);
    if (unten) {
      var anfang = log.scrollTop + el.getBoundingClientRect().top - log.getBoundingClientRect().top - 16;
      var ziel = Math.min(log.scrollHeight - log.clientHeight, anfang);
      if (ziel > log.scrollTop) log.scrollTop = ziel;
    }
    pfeil();
  }
  function liveStart() {
    var m = { rolle: 'a', text: '', live: true, status: '' };
    state.anzeige.push(m);
    state.live = { m: m, n: 0, t: setInterval(tippTakt, TIPP_TAKT) };
    return m;
  }
  function liveEnde() {
    var lv = state.live; if (!lv) return;
    clearInterval(lv.t); state.live = null;
    delete lv.m.live; delete lv.m.status; delete lv.m.fertig;
    var idx = state.anzeige.indexOf(lv.m);
    if (idx >= 0 && !lv.m.text && !(lv.m.ergebnisse || []).length) state.anzeige.splice(idx, 1);
    speichern(); zeichnen();
  }
  // „Nach unten“-Pfeil, sobald man hochgescrollt hat
  function pfeil() { if (runter) runter.classList.toggle('an', log.scrollHeight - log.scrollTop - log.clientHeight > 140); }
  // NDJSON-Strom lesen: ruft je Ereignis ereignis(e) auf; Rückgabe: Promise, true wenn ein 'ende'/'fehler' kam
  function stromLesen(r, ereignis) {
    var leser = r.body.getReader(), dec = new TextDecoder(), puffer = '', zuEnde = false;
    var zeile = function (z) {
      if (!z.trim()) return;
      var e; try { e = JSON.parse(z); } catch (x) { return; }
      if (e.t === 'ende' || e.t === 'fehler') zuEnde = true;
      ereignis(e);
    };
    var lesen = function () {
      return leser.read().then(function (x) {
        if (x.done) { zeile(puffer); return zuEnde; }
        puffer += dec.decode(x.value, { stream: true });
        var teile = puffer.split('\n'); puffer = teile.pop();
        teile.forEach(zeile);
        return lesen();
      });
    };
    return lesen();
  }
  function linkLabel(u) {
    if (/checkout\.stripe|billing\.stripe/.test(u)) return 'Bezahlen';
    if (/\/preise/.test(u)) return 'Preise';
    if (/\/login/.test(u)) return 'Anmelden';
    return 'Öffnen';
  }
  function fehler(text, login) {
    state.anzeige.push({ rolle: 'f', text: text || 'Da ist etwas schiefgelaufen.' });
    if (login) state.anzeige.push({ rolle: 'a', text: 'Melde dich kurz an – dein Chat bleibt erhalten.', links: [{ url: '/login?next=' + encodeURIComponent(APP ? '/app' : location.pathname + '#chat'), label: 'Anmelden' }] });
  }
  function fertig(m, j) {
    (j.neu || []).forEach(function (x) { state.verlauf.push(x); });
    var gesehen = 0;
    for (var i = state.verlauf.length - 1; i >= 0; i--) { var vm = state.verlauf[i]; if (vm.role === 'user' && Array.isArray(vm.content) && !vm.content.every(function (b) { return b.type === 'tool_result'; }) && ++gesehen > 2) state.verlauf[i] = ohneAnhang(vm); }
    var links = (j.links || []).map(function (u) { return { url: u, label: linkLabel(u) }; });
    if (j.login_noetig) links.push({ url: '/login?next=' + encodeURIComponent(APP ? '/app' : location.pathname + '#chat'), label: 'Anmelden' });
    m.text = j.antwort || 'Erledigt.'; m.links = links; m.status = ''; m.fertig = true;
  }
  function senden(text, anhang) {
    text = String(text || '').trim();
    if (anhang && !text) text = 'Hier ist mein Text – lies ihn bitte und sag mir, wie wir damit weitermachen.';
    if (!text || (state.busy && !state.fotos)) return;
    if (state.live) liveEnde();
    state.verlauf.push({ role: 'user', content: anhang ? [{ type: 'text', text: text }, anhang.block] : [{ type: 'text', text: text }] });
    state.anzeige.push({ rolle: 'u', text: anhang ? text + '\n📎 ' + anhang.name : text });
    anfragen();
  }
  // Letzte Antwort neu erzeugen: Antwort aus Verlauf und Anzeige nehmen, dieselbe Frage nochmal schicken
  function neuGenerieren() {
    if (state.busy) return;
    if (state.live) liveEnde();
    for (var i = state.verlauf.length - 1; i >= 0; i--) {
      var v = state.verlauf[i];
      if (v.role === 'user' && Array.isArray(v.content) && !v.content.every(function (b) { return b.type === 'tool_result'; })) { state.verlauf.length = i + 1; break; }
    }
    while (state.anzeige.length && state.anzeige[state.anzeige.length - 1].rolle !== 'u') state.anzeige.pop();
    anfragen();
  }
  function stoppen() { if (state.ctrl) state.ctrl.abort(); }
  function anfragen() {
    state.busy = true; state.fotos = false;
    var ctrl = null; try { ctrl = new AbortController(); } catch (e) { /* alt */ }
    state.ctrl = ctrl;
    var m = liveStart(); zeichnen(true); speichern();
    var verwerfen = function () { state.verlauf.pop(); var i = state.anzeige.indexOf(m); if (i >= 0) state.anzeige.splice(i, 1); m.fertig = true; m.text = ''; };
    fetch('/api/web/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ messages: state.verlauf, stream: true }), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        var typ = r.headers.get('content-type') || '';
        if (typ.indexOf('ndjson') < 0 || !r.body || !r.body.getReader) {
          return r.json().then(function (j) { if (!r.ok) { verwerfen(); fehler(j.error, j.login_noetig); } else fertig(m, j); });
        }
        var ergebnis = null;
        return stromLesen(r, function (e) {
          if (e.t === 'text') { m.text += e.x; m.status = ''; }
          else if (e.t === 'runde') { m.text = ''; if (state.live) state.live.n = 0; }
          else if (e.t === 'werkzeug') m.status = (e.titel || 'Werkzeug') + ' …';
          else if (e.t === 'ende' || e.t === 'fehler') ergebnis = e;
        }).then(function (zuEnde) {
          if (!zuEnde || !ergebnis) { verwerfen(); fehler('Die Verbindung wurde unterbrochen – bitte nochmal versuchen.'); }
          else if (ergebnis.t === 'fehler') { verwerfen(); fehler(ergebnis.error); }
          else fertig(m, ergebnis);
        });
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') {
          // Stopp: Gezeigtes behalten, im Verlauf als Antwort vermerken (sonst stünden zwei Fragen hintereinander)
          var gezeigt = state.live && state.live.m === m ? m.text.slice(0, state.live.n).trim() : m.text.trim();
          m.text = gezeigt; m.status = ''; m.fertig = true;
          state.verlauf.push({ role: 'assistant', content: [{ type: 'text', text: gezeigt ? gezeigt + ' [abgebrochen]' : '[Antwort abgebrochen]' }] });
        } else { verwerfen(); fehler('Keine Verbindung – bitte nochmal versuchen.'); }
      })
      .then(function () { state.busy = false; state.ctrl = null; sendKnopf(); if (m.fertig && (!state.live || state.live.m !== m)) zeichnen(); speichern(); });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); if (state.busy) { stoppen(); return; } var t = ta.value; ta.value = ''; ta.style.height = 'auto'; senden(t); });
  ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (state.busy) return; form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); } });
  ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; });
  root.querySelector('.spc-clear').addEventListener('click', function () { stoppen(); if (state.live) { clearInterval(state.live.t); state.live = null; } state.verlauf = []; state.anzeige = []; try { localStorage.removeItem(KEY); } catch (e) { /* egal */ } zeichnen(); });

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
    state.busy = true; state.fotos = true; state.anzeige.push({ rolle: 'u', text: files.length + ' Foto' + (files.length > 1 ? 's' : '') + ' hinzugefügt' }); zeichnen();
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
      state.busy = false; state.fotos = false; state.anzeige.pop();
      if (!momente.length) { state.anzeige.push({ rolle: 'f', text: 'Die Fotos ließen sich nicht lesen.' }); zeichnen(); return; }
      var zeilen = momente.map(function (m, i) { return (i + 1) + '. ' + (m.datum ? m.datum.split('-').reverse().join('.') : 'ohne Datum') + ' – ' + (m.szene || 'nicht erkennbar'); });
      senden('Ich habe ' + momente.length + ' eigene Fotos hinzugefügt. Hier sind sie als Momente (älteste zuerst, Beschreibung von der KI):\n' + zeilen.join('\n') + '\n\nBau daraus bitte einen Zeitstrahl, schlag Kapitel vor und frag mich zu den Momenten.');
    }).catch(function (e) { state.busy = false; state.fotos = false; state.anzeige.pop(); state.anzeige.push({ rolle: 'f', text: (e && e.message) || 'Fotos konnten nicht verarbeitet werden.' }); zeichnen(); });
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

  laden(); zeichnen(true);
  fetch('/api/web/chat', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    state.aktiv = j.aktiv !== false; state.angemeldet = !!j.angemeldet; state.email = j.email || null;
    status.innerHTML = '<b></b>' + (state.angemeldet ? 'Angemeldet' + (state.email ? ' · ' + esc(state.email) : '') : 'Ohne Anmeldung');
    if (state.angemeldet) { var l = root.querySelector('.spc-login'); if (l) { l.textContent = 'Konto'; l.href = '/app#konto'; } }
    if (!state.aktiv) { state.anzeige.push({ rolle: 'f', text: 'Der Chat ist gerade nicht verfügbar.' }); }
    zeichnen();
  }).catch(function () { /* offline */ });
})();
