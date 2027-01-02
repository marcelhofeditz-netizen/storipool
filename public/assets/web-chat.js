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
  var KEY_E = 'selfpublishbot-ergebnisse-v1';
  var KEY_G = 'selfpublishbot-gast-chat';
  var BUCH_ANLEGEN = 'Ich bin jetzt angemeldet. Leg mein Buch mit einem Arbeitstitel an und sichere, was ich dir bisher erzählt habe, in meinen eigenen Worten.';
  var TTL = (APP ? 30 : 7) * 24 * 60 * 60 * 1000;
  var GRUEN = '#E05BD0';
  var BEGRUESSUNG = 'Willkommen in der Bibliothek! Ich bin dein Selfpublishbot. Erzähl mir von deinem Buch – gern per Spracheingabe, ganz wie es dir einfällt. Worum soll es gehen?';
  var CHIPS = ['Ich will meine Lebensgeschichte aufschreiben', 'Ich habe eine Idee für einen Roman', 'Hilf mir mit einem Buchtitel', 'Was kostet ein Hörbuch?'];
  var MAX_B64 = 3000000, MAX_CSV = 19000;


  // Look wie Claude (Marcel 13.12.2026): hell und flach, Antworten als Text über die volle Breite, nur die eigene
  // Nachricht in einer hellen Blase, eine runde Eingabezeile. In der Web-App folgt die Farbe dem Gerät (hell/dunkel).
  var TXT = 'var(--ct)', GRAU = 'var(--cg)', LINIE = 'var(--cl)', FLAECHE = 'var(--cf)', HG = 'var(--cb)';
  var css = '' +
    '.fbc{--ct:#1d1d1f;--cg:#6e6e73;--cl:#e5e5ea;--cf:#f2f2f7;--cb:#fff;--cs:#0000001f}' +
    '@media (prefers-color-scheme:dark){.fbc.dunkel{--ct:#ececec;--cg:#a1a1a6;--cl:#3a3a3c;--cf:#2c2c2e;--cb:#1c1c1e;--cs:#00000080;color-scheme:dark}}' +
    '.fbc{position:relative;width:100%;margin-top:' + (APP ? '0' : '8px') + ';background:' + HG + ';border:1px solid ' + LINIE + ';border-radius:' + (APP ? '0' : '18px') + ';color:' + TXT + ';font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;text-align:left;display:flex;flex-direction:column;overflow:hidden;' + (APP ? 'flex:1;height:100%;border:0;' : '') + '}' +
    '.fbc-head{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 12px;border-bottom:1px solid ' + LINIE + '}' +
    '.fbc-title{margin:0;flex:1;min-width:0;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.fbc-status{font-size:12px;color:' + GRAU + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%}' +
    '.fbc-status b{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:' + GRUEN + ';vertical-align:middle}' +
    '.fbc-ik{flex:none;width:34px;height:34px;border:0;border-radius:10px;background:transparent;color:' + TXT + ';display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.fbc-ik:hover{background:' + FLAECHE + '}.fbc-ik svg{width:19px;height:19px}' +
    '.fbc-beta{padding:8px 18px;border-bottom:1px solid ' + LINIE + ';font-size:12px;line-height:1.45;color:' + GRAU + '}.fbc-beta b{display:inline-block;margin-right:8px;padding:1px 6px;border-radius:6px;background:' + FLAECHE + ';font-size:10px;font-weight:700;letter-spacing:.08em;color:' + TXT + '}' +
    '.fbc-wrap{position:relative;display:flex;flex-direction:column;' + (APP ? 'flex:1;min-height:0;' : '') + '}' +
    '.fbc-log{display:flex;flex-direction:column;gap:18px;padding:20px 18px;overflow-y:auto;scroll-behavior:auto;' + (APP ? 'flex:1;' : 'max-height:520px;min-height:240px;') + '}.fbc-log>*{flex-shrink:0}' +
    '.fbc-fig{display:block;width:88px;height:88px;margin:0 auto 12px}' +
    '.fbc-start{display:none;padding:28px 18px 8px;text-align:center}.fbc-start h2{margin:0 0 8px;font-size:26px;font-weight:600;letter-spacing:-.01em}.fbc-start p{margin:0 auto;max-width:560px;font-size:15px;line-height:1.55;color:' + GRAU + '}' +
    '.fbc.leer .fbc-wrap{display:none}.fbc.leer .fbc-start{display:block;order:1}.fbc.leer .fbc-anh{order:2}.fbc.leer .fbc-in{order:3;margin-top:14px}.fbc.leer .fbc-chips{order:4;justify-content:center;padding-top:6px}.fbc.leer .fbc-foot{order:5}' +
    (APP ? '.fbc.leer .fbc-start{margin-top:auto}.fbc.leer .fbc-chips{margin-bottom:auto}.fbc.leer .fbc-in{width:min(720px,calc(100% - 24px));align-self:center}' : '') +
    '.fbc-m{font-size:16px;line-height:1.6;word-wrap:break-word;overflow-wrap:anywhere}.fbc-m p{margin:0 0 10px}.fbc-m p:last-child{margin-bottom:0}' +
    '.fbc-m ul,.fbc-m ol{margin:4px 0 10px;padding-left:22px}.fbc-m li{margin:3px 0}.fbc-m h4{margin:14px 0 6px;font-size:16px;font-weight:700}.fbc-m h4:first-child{margin-top:0}' +
    '.fbc-m strong{font-weight:650}.fbc-m code{font:14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:' + FLAECHE + ';padding:1px 5px;border-radius:5px}' +
    '.fbc-code{position:relative;margin:8px 0}.fbc-m pre{margin:0;padding:12px;padding-right:44px;background:' + FLAECHE + ';border-radius:10px;overflow-x:auto;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}' +
    '.fbc-code .fbc-kop{position:absolute;top:6px;right:6px}' +
    '.fbc-kop{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:' + GRAU + ';font:12px Inter,-apple-system,sans-serif;cursor:pointer}.fbc-kop:hover{background:' + LINIE + ';color:' + TXT + '}.fbc-kop svg{width:14px;height:14px}' +
    // Eigener Name: „.tab“ gehört den Reitern in site.css, Tabellen waren dadurch grau, fett und 24 px schmaler
    '.fbc-m .fbc-tab{margin:8px 0;border:1px solid ' + LINIE + ';border-radius:12px;overflow:hidden}.fbc-tabkopf{display:flex;justify-content:flex-end;gap:2px;padding:3px 4px;background:' + FLAECHE + ';border-bottom:1px solid ' + LINIE + '}.fbc-tabin{overflow-x:auto}' +
    '.fbc-m table{border-collapse:collapse;font-size:14.5px;min-width:100%;font-variant-numeric:tabular-nums}.fbc-m th{font-weight:600;text-align:left;border-bottom:2px solid ' + LINIE + ';padding:7px 10px;white-space:nowrap}.fbc-m td{border-bottom:1px solid ' + LINIE + ';padding:7px 10px;text-align:left;vertical-align:top}' +
    // Spalte so breit wie das längste Wort: „anywhere“ zerlegte „Rückblick“ am Handy in „Rüc/kbli/ck“ (wie Finanzenbot)
    '.fbc-m th,.fbc-m td{overflow-wrap:break-word}.fbc-m td:last-child:not(.z),.fbc-m td:nth-child(n+3):not(.z){min-width:110px}@media(max-width:480px){.fbc-m table{font-size:14px}.fbc-m th{white-space:normal}.fbc-m th,.fbc-m td{padding:7px 5px}.fbc-m th:first-child,.fbc-m td:first-child{padding-left:10px}}' +
    '.fbc-m tr:last-child td{border-bottom:0}.fbc-m td.z,.fbc-m th.z{text-align:right;white-space:nowrap}' +
    '.fbc-m a{color:' + TXT + ';text-decoration:underline;text-decoration-color:' + GRUEN + ';text-underline-offset:2px}' +
    '.fbc-quellen{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.fbc-quelle{display:inline-flex;flex-direction:column;max-width:220px;padding:6px 10px;border:1px solid ' + LINIE + ';border-radius:10px;text-decoration:none!important;color:' + TXT + ';font-size:12px;line-height:1.3}.fbc-quelle:hover{background:' + FLAECHE + '}.fbc-quelle b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fbc-quelle span{color:' + GRAU + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.fbc-uz{align-self:flex-end;max-width:85%;display:flex;flex-direction:column;align-items:flex-end}' +
    '.fbc-u{background:' + FLAECHE + ';padding:10px 14px;border-radius:18px;white-space:pre-wrap}' +
    '.fbc-uakt{display:flex;gap:2px;margin-top:2px;opacity:0;transition:opacity .15s}.fbc-uz:hover .fbc-uakt,.fbc-uz:focus-within .fbc-uakt{opacity:1}@media (hover:none){.fbc-uakt{opacity:1}}' +
    '.fbc-edit{align-self:stretch;max-width:100%;border:1px solid ' + LINIE + ';border-radius:18px;padding:8px;background:' + FLAECHE + '}.fbc-edit textarea{width:100%;box-sizing:border-box;min-height:60px;resize:vertical;border:0;background:transparent;color:' + TXT + ';font:16px/1.5 Inter,-apple-system,sans-serif;padding:6px}.fbc-edit textarea:focus{outline:none}.fbc-edit div{display:flex;justify-content:flex-end;gap:8px}' +
    '.fbc-a{align-self:stretch;max-width:100%}' +
    '.fbc-f{align-self:stretch;display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;padding:10px 14px;border:1px solid #f1c4c4;border-radius:12px;background:#fdf3f3;font-size:14px;color:#b3261e}' +
    '@media (prefers-color-scheme:dark){.fbc.dunkel .fbc-f{background:#3a1d1d;border-color:#6b2b2b;color:#ffb4ab}}' +
    '.fbc-st{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:14px;color:' + GRAU + '}.fbc-st i{width:12px;height:12px;border:2px solid ' + LINIE + ';border-top-color:' + GRUEN + ';border-radius:50%;animation:fbcd .8s linear infinite}' +
    '.fbc-akt,.fbc-uakt{display:flex;gap:2px;margin-left:-6px}.fbc-akt{margin-top:6px}.fbc-akt button,.fbc-uakt button{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 7px;border:0;border-radius:8px;background:transparent;color:' + GRAU + ';font:13px Inter,-apple-system,sans-serif;cursor:pointer}.fbc-akt button:hover,.fbc-uakt button:hover{background:' + FLAECHE + ';color:' + TXT + '}.fbc-akt button.an{color:' + TXT + '}.fbc-akt svg,.fbc-uakt svg{width:16px;height:16px}' +
    '.fbc-chips{display:flex;flex-wrap:wrap;gap:8px;padding:0 18px 12px}' +
    '.fbc-chip{border:1px solid ' + LINIE + ';background:' + HG + ';color:' + TXT + ';font-size:14px;padding:8px 13px;cursor:pointer;border-radius:999px}.fbc-chip:hover{background:' + FLAECHE + '}' +
    '.fbc-runter{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:36px;height:36px;border-radius:50%;border:1px solid ' + LINIE + ';background:' + HG + ';color:' + TXT + ';box-shadow:0 2px 8px var(--cs);cursor:pointer;display:none;align-items:center;justify-content:center;padding:0}.fbc-runter.an{display:inline-flex}.fbc-runter svg{width:18px;height:18px}' +
    '.fbc-anh{display:flex;gap:8px;padding:0 14px}.fbc-anhk{position:relative;display:flex;align-items:center;gap:8px;max-width:260px;padding:6px 30px 6px 6px;border:1px solid ' + LINIE + ';border-radius:12px;background:' + HG + ';font-size:13px}.fbc-anhk img{width:40px;height:40px;object-fit:cover;border-radius:8px}.fbc-anhk i{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:8px;background:' + FLAECHE + ';font-style:normal;font-size:11px;font-weight:700}.fbc-anhk span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fbc-anhk button{position:absolute;top:4px;right:4px;width:22px;height:22px;border:0;border-radius:50%;background:' + FLAECHE + ';color:' + TXT + ';cursor:pointer;padding:0;font-size:14px;line-height:1}' +
    '.fbc-in{display:flex;align-items:flex-end;gap:6px;margin:4px 12px 10px;padding:6px;border:1px solid ' + LINIE + ';border-radius:24px;background:' + HG + ';box-shadow:0 1px 6px var(--cs)}' +
    '.fbc.zieh .fbc-in{border-color:' + GRUEN + ';box-shadow:0 0 0 3px ' + GRUEN + '33}' +
    '.fbc-in textarea{flex:1;min-height:40px;max-height:160px;resize:none;background:transparent;color:' + TXT + ';border:0;padding:9px 6px;font:16px/1.4 Inter,-apple-system,sans-serif}.fbc-in textarea:focus{outline:none}' +
    '.fbc-att,.fbc-mic,.fbc-send{flex:none;width:40px;height:40px;border-radius:50%;border:0;background:transparent;color:' + TXT + ';display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;font-size:22px}.fbc-att:hover,.fbc-mic:hover{background:' + FLAECHE + '}' +
    '.fbc-send{background:' + TXT + ';color:' + HG + '}.fbc-send:disabled{opacity:.3;cursor:default}.fbc-send svg{width:18px;height:18px}' +
    // Am Handy steht das Eingabefeld über den Knöpfen: Neben fünf Knöpfen blieben nur rund 60 px, etwa ein Wort je Zeile (Bot-Wache 29.12.2026)
    '@media (max-width:600px){.fbc-in{flex-wrap:wrap}.fbc-in textarea{order:-1;flex:1 0 100%}.fbc-in textarea+button{margin-left:auto}}' +
    // Website am Handy: Antwort und Eingabefeld passen zusammen auf den Bildschirm
    (APP ? '' : '@media (max-width:600px){.fbc-log{max-height:min(520px,max(280px,calc(100vh - 285px)));max-height:min(520px,max(280px,calc(100svh - 285px)))}}') +
    '.fbc-btn{display:inline-flex;align-items:center;min-height:36px;padding:0 14px;margin:8px 6px 0 0;border:1px solid ' + LINIE + ';border-radius:999px;background:' + HG + ';color:' + TXT + ';font:600 14px/1 Inter,-apple-system,sans-serif;text-decoration:none;cursor:pointer}.fbc-btn:hover{background:' + FLAECHE + '}.fbc-btn.voll{background:' + TXT + ';color:' + HG + ';border-color:' + TXT + '}' +
    '.fbc-f .fbc-btn{margin:0;min-height:32px}' +
    '.fbc-ws{margin-top:12px}.fbc-ws .fbc-btn{margin:0;min-height:44px;padding:0 18px;text-decoration:none!important}.fbc-ws small{display:block;margin-top:6px;font-size:13px;line-height:1.4;color:' + GRAU + '}' +
    '.fbc-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 14px;padding:0 18px 12px;font-size:11px;line-height:1.45;color:' + GRAU + '}' +
    '.fbc-foot a,.fbc-foot button{color:' + GRAU + ';background:none;border:0;padding:0;font:inherit;text-decoration:underline;cursor:pointer}' +
    '.fbc-typing{align-self:flex-start;display:flex;gap:5px;padding:6px 0}.fbc-typing i{width:7px;height:7px;border-radius:50%;background:' + GRAU + ';animation:fbcb 1s infinite}.fbc-typing i:nth-child(2){animation-delay:.15s}.fbc-typing i:nth-child(3){animation-delay:.3s}' +
    '.fbc-erg{margin-top:12px;padding:14px;border:1px solid ' + LINIE + ';border-radius:14px;background:' + HG + '}.fbc-erg h4{margin:0 0 4px;font-size:15px}.fbc-erg .ok{color:' + TXT + ';font-weight:600;font-size:13px;margin-bottom:6px}' +
    '.fbc-kz{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:8px 0}.fbc-kz div{font-size:12px;color:' + GRAU + '}.fbc-kz b{display:block;font-size:17px;color:' + TXT + ';font-variant-numeric:tabular-nums}' +
    // Chats: Liste schiebt sich über den Chat (wie die Seitenleiste bei Claude)
    '.fbc-seite{position:absolute;inset:0;z-index:5;display:none}.fbc-seite.an{display:block}.fbc-seite .bg{position:absolute;inset:0;background:#0000002e}' +
    '.fbc-seite .pan{position:absolute;top:0;bottom:0;left:0;width:min(320px,86%);background:' + HG + ';border-right:1px solid ' + LINIE + ';display:flex;flex-direction:column;box-shadow:4px 0 24px var(--cs)}' +
    '.fbc-seite .kopf{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 10px 16px;border-bottom:1px solid ' + LINIE + ';font-weight:600;font-size:14px}' +
    '.fbc-seite .neu{margin:10px 12px 6px;display:flex;align-items:center;gap:8px;justify-content:center;height:40px;border:1px solid ' + LINIE + ';border-radius:12px;background:' + HG + ';color:' + TXT + ';font:600 14px Inter,-apple-system,sans-serif;cursor:pointer}.fbc-seite .neu:hover{background:' + FLAECHE + '}.fbc-seite .neu svg{width:17px;height:17px}' +
    '.fbc-seite .lst{flex:1;overflow-y:auto;padding:4px 8px 12px}.fbc-seite .grp{padding:10px 8px 4px;font-size:11px;font-weight:600;color:' + GRAU + '}' +
    '.fbc-seite .ein{display:flex;align-items:center;gap:4px;border-radius:10px}.fbc-seite .ein:hover,.fbc-seite .ein.an{background:' + FLAECHE + '}.fbc-seite .ein button{border:0;background:transparent;color:' + TXT + ';cursor:pointer}.fbc-seite .ein .t{flex:1;min-width:0;text-align:left;padding:9px 8px;font:14px Inter,-apple-system,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fbc-seite .ein .x{width:30px;height:30px;border-radius:8px;color:' + GRAU + ';opacity:0}.fbc-seite .ein:hover .x,.fbc-seite .ein.an .x{opacity:1}@media (hover:none){.fbc-seite .ein .x{opacity:1}}.fbc-seite .ein .x svg{width:15px;height:15px}' +
    '.fbc-seite .leer{padding:16px;color:' + GRAU + ';font-size:13px}' +
    '.fbc-seite .such{margin:4px 12px 6px;height:36px;border:1px solid ' + LINIE + ';border-radius:10px;padding:0 10px;font:14px Inter,-apple-system,sans-serif;background:' + HG + ';color:' + TXT + ';outline:0}.fbc-seite .such:focus{border-color:' + GRAU + '}' +
    '.fbc-seite .ein .tr{display:block;font-size:12px;color:' + GRAU + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}' +
    '.fbc-vor{display:flex;flex-direction:column;align-items:flex-start;gap:6px;margin-top:12px}.fbc-vor button{border:1px solid ' + LINIE + ';background:' + HG + ';color:' + TXT + ';font:14px Inter,-apple-system,sans-serif;padding:7px 12px;border-radius:12px;cursor:pointer;text-align:left;display:inline-flex;align-items:center;gap:8px}.fbc-vor button:hover{background:' + FLAECHE + '}.fbc-vor button svg{width:15px;height:15px;color:' + GRAU + ';flex:none}' +
    '.fbc-menu{position:absolute;top:46px;right:8px;z-index:6;background:' + HG + ';border:1px solid ' + LINIE + ';border-radius:12px;box-shadow:0 8px 28px var(--cs);padding:6px;display:none;min-width:220px}.fbc-menu.an{display:block}.fbc-menu button{display:flex;width:100%;align-items:center;gap:10px;border:0;background:transparent;color:' + TXT + ';font:14px Inter,-apple-system,sans-serif;padding:9px 10px;border-radius:8px;cursor:pointer;text-align:left}.fbc-menu button:hover{background:' + FLAECHE + '}.fbc-menu svg{width:17px;height:17px}' +
    '.fbc-voice{flex:none;width:40px;height:40px;border-radius:50%;border:0;background:transparent;color:' + TXT + ';display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.fbc-voice:hover{background:' + FLAECHE + '}.fbc-voice svg{width:20px;height:20px}.fbc-voice.an{background:' + TXT + ';color:' + HG + '}' +
    '.fbc-sprache{display:none;align-items:center;gap:10px;justify-content:center;padding:8px 14px;font-size:14px;color:' + GRAU + '}.fbc-sprache.an{display:flex}.fbc-sprache i{width:10px;height:10px;border-radius:50%;background:' + TXT + ';animation:fbcp 1.2s ease-in-out infinite}.fbc-sprache button{border:1px solid ' + LINIE + ';background:' + HG + ';color:' + TXT + ';border-radius:999px;padding:5px 12px;font:13px Inter,-apple-system,sans-serif;cursor:pointer}@keyframes fbcp{50%{transform:scale(.55);opacity:.5}}' +
    '.fbc-mic .w{display:none;gap:3px;align-items:center;height:20px}.fbc-mic .w i{width:3px;height:6px;border-radius:2px;background:currentColor;animation:fbcw .9s ease-in-out infinite}.fbc-mic .w i:nth-child(2){animation-delay:.15s}.fbc-mic .w i:nth-child(3){animation-delay:.3s}.fbc-mic .w i:nth-child(4){animation-delay:.45s}' +
    '.fbc-mic.an{background:' + TXT + ';color:' + HG + '}.fbc-mic.an svg{display:none}.fbc-mic.an .w{display:inline-flex}' +
    '@keyframes fbcw{0%,100%{height:5px}50%{height:18px}}@keyframes fbcd{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.fbc-mic .w i,.fbc-st i{animation:none;height:12px}}' +
    '@keyframes fbcb{0%,80%,100%{opacity:.25}40%{opacity:1}}' +
    // Ältere Seiten überschreiben den Chat noch mit !important (Blasen, eckige Knöpfe) – hier setzt sich der neue Look durch
    '.fbc.fbc2{background:' + HG + '!important;color:' + TXT + '!important;border-color:' + LINIE + '!important;border-radius:' + (APP ? '0' : '18px') + '!important}' +
    '.fbc.fbc2 .fbc-head,.fbc.fbc2 .fbc-beta,.fbc.fbc2 .fbc-foot{border-color:' + LINIE + '!important}' +
    '.fbc.fbc2 .fbc-title{letter-spacing:0!important;text-transform:none!important}' +
    '.fbc.fbc2 .fbc-a{background:transparent!important;border:0!important;border-radius:0!important;padding:0!important;color:' + TXT + '!important}' +
    '.fbc.fbc2 .fbc-typing{background:transparent!important;border:0!important;padding:6px 0!important}' +
    '.fbc.fbc2 .fbc-u{background:' + FLAECHE + '!important;color:' + TXT + '!important;border-radius:18px!important;max-width:100%!important}' +
    '.fbc.fbc2 .fbc-in{border-color:' + LINIE + '!important;background:' + HG + '!important}' +
    '.fbc.fbc2 .fbc-in textarea,.fbc.fbc2 .fbc-edit textarea{background:transparent!important;border:0!important;border-radius:0!important;color:' + TXT + '!important}' +
    '.fbc.fbc2 .fbc-att,.fbc.fbc2 .fbc-mic{border:0!important;border-radius:50%!important;color:' + TXT + '!important;background:transparent}' +
    '.fbc.fbc2 .fbc-send{border:0!important;border-radius:50%!important;background:' + TXT + '!important;color:' + HG + '!important;font-size:22px!important}' +
    '.fbc.fbc2 .fbc-btn{border-radius:999px!important;border:1px solid ' + LINIE + '!important;color:' + TXT + '!important;letter-spacing:0!important;text-transform:none!important}.fbc.fbc2 .fbc-btn.voll{color:' + HG + '!important;background:' + TXT + '!important}' +
    '.fbc.fbc2 .fbc-chip{border-color:' + LINIE + '!important;background:' + HG + '!important;color:' + TXT + '!important}' +
    '.fbc.fbc2 .fbc-erg{background:' + HG + '!important;border-color:' + LINIE + '!important}.fbc.fbc2 .fbc-erg h4,.fbc.fbc2 .fbc-kz b{color:' + TXT + '!important}' +
    '.fbc.fbc2 .fbc-status,.fbc.fbc2 .fbc-foot,.fbc.fbc2 .fbc-foot a,.fbc.fbc2 .fbc-foot button{color:' + GRAU + '!important}' +
    '.fbc.fbc2 .fbc-beta{background:transparent!important;color:' + GRAU + '!important}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- Zustand: mehrere Chats, nur in diesem Browser (Marcel 13.12.2026) ----------
  var MAX_CHATS = 25;
  var state = { chats: [], chatId: null, verlauf: [], anzeige: [], angemeldet: false, email: null, aktiv: true, busy: false, live: null, ctrl: null, anhang: null, bearbeiten: -1, nochmal: null, sync: false, sprache: false };
  function neueId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function titelVon(anzeige) {
    var u = anzeige.filter(function (m) { return m.rolle === 'u'; })[0];
    var t = u ? String(u.text).replace(/\n📎[^\n]*$/, '').replace(/\s+/g, ' ').trim() : '';
    return (t || 'Neuer Chat').slice(0, 60);
  }
  function laden() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* privat-modus */ }
    var jetzt = Date.now();
    if (s && Array.isArray(s.chats)) state.chats = s.chats.filter(function (c) { return c && c.id && jetzt - (c.ts || 0) < TTL && Array.isArray(c.verlauf) && Array.isArray(c.anzeige); });
    else if (s && s.ts && jetzt - s.ts < TTL && Array.isArray(s.verlauf) && Array.isArray(s.anzeige) && s.anzeige.length) {
      // bisheriges Format (ein Chat) übernehmen
      state.chats = [{ id: neueId(), ts: s.ts, titel: titelVon(s.anzeige), verlauf: s.verlauf, anzeige: s.anzeige }];
      s.aktiv = state.chats[0].id; // bisherigen Chat gleich wieder zeigen
    }
    var aktiv = s && s.aktiv && state.chats.filter(function (c) { return c.id === s.aktiv; })[0];
    if (aktiv) chatLaden(aktiv); else { state.chatId = neueId(); state.verlauf = []; state.anzeige = []; }
  }
  function chatLaden(c) { state.chatId = c.id; state.verlauf = c.verlauf.slice(); state.anzeige = c.anzeige.slice(); state.bearbeiten = -1; state.nochmal = null; }
  function schreiben() {
    var daten = { ts: Date.now(), aktiv: state.chatId, chats: state.chats };
    for (var versuch = 0; versuch < 5; versuch++) {
      try { localStorage.setItem(KEY, JSON.stringify(daten)); return; } catch (e) {
        if (state.chats.length <= 1) return;
        state.chats = state.chats.slice(0, -1); daten.chats = state.chats; // Speicher voll: ältesten Chat weglassen
      }
    }
  }
  function speichern() {
    var anzeige = state.anzeige.filter(function (m) { return (!m.live || m.text) && m.rolle !== 'f'; }).map(function (m) { if (!m.live) return m; return { rolle: m.rolle, text: m.text }; });
    var andere = state.chats.filter(function (c) { return c.id !== state.chatId; });
    if (anzeige.length) {
      var alt = state.chats.filter(function (c) { return c.id === state.chatId; })[0];
      andere.unshift({ id: state.chatId, ts: Date.now(), titel: (alt && alt.titel) || titelVon(anzeige), verlauf: state.verlauf.map(ohneAnhang), anzeige: anzeige });
    }
    state.chats = andere.sort(function (a, b) { return b.ts - a.ts; }).slice(0, MAX_CHATS);
    schreiben();
    if (seite.classList.contains('an')) listeZeichnen();
    syncSpaeter(state.chatId);
  }

  // ---------- Markdown (klein, sicher) ----------
  var KOPIE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\[([^\]]+)\]\(((?:https:\/\/|\/)[^\s)]+)\)/g, function (_, t, u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>'; });
    // Satzzeichen hinter der Adresse gehören nicht zum Link: „…/geschenk.“ führte auf „Diese Seite gibt es nicht“
    s = s.replace(/(^|[\s(*])(https:\/\/[^\s<)*]+)/g, function (_, p, u) {
      var ende = (/(?:[.,;:!?]|&quot;|&#39;|&gt;|[“”])+$/.exec(u) || [''])[0]; u = u.slice(0, u.length - ende.length);
      return p + '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>' + ende;
    });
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
        i++; out.push('<div class="fbc-code"><button type="button" class="fbc-kop" data-kop="code" aria-label="Code kopieren" title="Kopieren">' + KOPIE + '</button><pre>' + esc(code.join('\n')) + '</pre></div>'); continue;
      }
      if (RE_TAB.test(l)) {
        var rows = [];
        while (i < lines.length && RE_TAB.test(lines[i])) { rows.push(lines[i]); i++; }
        var html = '<div class="fbc-tab"><div class="fbc-tabkopf"><button type="button" class="fbc-kop" data-kop="tab" title="Tabelle kopieren (für Excel)">' + KOPIE + 'Kopieren</button><button type="button" class="fbc-kop" data-kop="csv" title="Als CSV herunterladen">CSV</button></div><div class="fbc-tabin"><table>';
        rows.forEach(function (r, ri) {
          if (/^\s*\|[\s:|-]+\|\s*$/.test(r)) return;
          var cells = r.trim().replace(/^\||\|$/g, '').split('|');
          var tag = ri === 0 ? 'th' : 'td';
          html += '<tr>' + cells.map(function (c) { var z = ri > 0 && istZahl(c) ? ' class="z"' : ''; return '<' + tag + z + '>' + inline(c.trim()) + '</' + tag + '>'; }).join('') + '</tr>';
        });
        out.push(html + '</table></div></div>'); continue;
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
  // Quellen wie bei Claude: externe Links der Antwort als kleine Karten (ohne fremde Anfragen, nur Domain und Titel)
  function quellen(text) {
    var gesehen = {}, out = [], re = /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|(?:^|[\s(])(https:\/\/[^\s<)]+)/g, m;
    while ((m = re.exec(text)) && out.length < 6) {
      var url = (m[2] || m[3] || '').replace(/[.,;:!?*“”]+$/, ''), titel = m[1] || '';
      var host; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { continue; }
      if (host === location.hostname.replace(/^www\./, '') || gesehen[url]) continue;
      gesehen[url] = 1; out.push({ url: url, host: host, titel: titel });
    }
    return out;
  }

  var HALLO = (function () { var h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; })();
  var IK = {
    liste: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    neuchat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    zu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    muell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    teilen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 15h8M8 18h5"/></svg>',
    pfeilr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    stimme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>',
    laut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
  };
  root.innerHTML = '' +
    '<div class="fbc fbc2" role="region" aria-label="Selfpublishbot KI-Chat">' +
      '<div class="fbc-head"><button type="button" class="fbc-ik fbc-chats" aria-label="Deine Chats" title="Deine Chats">' + IK.liste + '</button><p class="fbc-title">Dein Buch im KI-Chat</p><span class="fbc-status" aria-live="polite"><b></b>Ohne Anmeldung</span><button type="button" class="fbc-ik fbc-teilen" aria-label="Chat teilen oder als PDF" title="Teilen oder als PDF">' + IK.teilen + '</button><button type="button" class="fbc-ik fbc-neu" aria-label="Neuer Chat" title="Neuer Chat">' + IK.neuchat + '</button></div>' +
      '<div class="fbc-menu" role="menu"><button type="button" class="m-text" role="menuitem">' + IK.teilen + 'Als Text teilen oder kopieren</button><button type="button" class="m-pdf" role="menuitem">' + IK.pdf + 'Als PDF speichern oder drucken</button></div>' +
      '<div class="fbc-beta"><b>BETA</b>Ohne Anmeldung kannst du deine Idee besprechen. Damit Kapitel und Herkunftssiegel gespeichert werden, melde dich an – die Rechte bleiben bei dir.</div>' +
      '<div class="fbc-start"><img class="fbc-fig" src="/assets/figur.svg" alt="" width="88" height="88"><h2></h2><p></p></div>' +
      '<div class="fbc-wrap"><div class="fbc-log" aria-live="polite"></div><button class="fbc-runter" type="button" aria-label="Zum Ende des Chats" title="Zum Ende"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12l7 7 7-7"/></svg></button></div>' +
      '<div class="fbc-chips"></div>' +
      '<div class="fbc-anh"></div>' +
      '<div class="fbc-sprache" aria-live="polite"><i></i><span>Sprachmodus</span><button type="button">Beenden</button></div>' +
      '<form class="fbc-in"><button class="fbc-att" type="button" title="Text hochladen (Word, PDF, TXT) oder Foto" aria-label="Text oder Foto hochladen">+</button><button class="fbc-att fbc-fotos" type="button" title="Eigene Fotos hinzufügen (Momente für dein Buch)" aria-label="Eigene Fotos hinzufügen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg></button><input class="fbc-fotodatei" type="file" accept="image/jpeg,image/png,image/heic,image/*" multiple hidden><input class="fbc-file" type="file" accept=".pdf,.csv,.txt,.xlsx,.xlsm,.docx,image/jpeg,image/png,image/webp" hidden><textarea rows="1" placeholder="Erzähl oder schreib hier …" aria-label="Nachricht an Selfpublishbot" maxlength="8000"></textarea><button class="fbc-mic" type="button" title="Sprechen statt tippen" aria-label="Sprechen statt tippen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 10.5a7 7 0 0 0 14 0"/><path d="M12 17.5V21"/></svg><span class="w"><i></i><i></i><i></i><i></i></span></button><button class="fbc-voice" type="button" title="Sprachmodus: sprechen und vorlesen lassen" aria-label="Sprachmodus">' + IK.stimme + '</button><button class="fbc-send" type="submit" aria-label="Senden" title="Senden"></button></form>' +
      '<div class="fbc-foot"><span>KI-Assistent, keine Rechtsberatung. Ohne Anmeldung gehen Nachrichten nur zur Beantwortung an unseren KI-Dienstleister – wir speichern nichts. Deine Chats bleiben in diesem Browser. <a href="/datenschutz.html">Datenschutz</a></span><span><a class="fbc-login" href="/login?next=/app">Anmelden</a> · <button type="button" class="fbc-clear">Chat löschen</button></span></div>' +
      '<div class="fbc-seite" aria-hidden="true"><div class="bg"></div><div class="pan" role="dialog" aria-label="Deine Chats"><div class="kopf">Deine Chats<button type="button" class="fbc-ik zu" aria-label="Schließen">' + IK.zu + '</button></div><button type="button" class="neu">' + IK.neuchat + 'Neuer Chat</button><input class="such" type="search" placeholder="Chats durchsuchen" aria-label="Chats durchsuchen"><div class="lst"></div></div></div>' +
    '</div>';
  var box = root.querySelector('.fbc');
  var log = root.querySelector('.fbc-log'), chips = root.querySelector('.fbc-chips'), form = root.querySelector('.fbc-in');
  var ta = form.querySelector('textarea'), send = root.querySelector('.fbc-send'), status = root.querySelector('.fbc-status');
  var runter = root.querySelector('.fbc-runter'), anhEl = root.querySelector('.fbc-anh'), seite = root.querySelector('.fbc-seite');
  root.querySelector('.fbc-start h2').textContent = HALLO;
  root.querySelector('.fbc-start p').textContent = BEGRUESSUNG;
  var ICON = {
    senden: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    stopp: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>',
    kopieren: KOPIE,
    laut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    neu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></svg>',
    bearbeiten: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    gut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v11H3V10z"/><path d="M7 10l4-8a3 3 0 0 1 3 3v4h6a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.6 21H7"/></svg>',
    schlecht: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V3h4v11z"/><path d="M17 14l-4 8a3 3 0 0 1-3-3v-4H4a2 2 0 0 1-2-2.3l1.4-8A2 2 0 0 1 5.4 3H17"/></svg>'
  };
  // Ergebnisse (App-Prinzip 12/2026): Karte im Chat, gespeichert im Browser für den Arbeitsbereich
  function ergebnisseLaden() { try { return JSON.parse(localStorage.getItem(KEY_E) || '[]') || []; } catch (e) { return []; } }
  function ergebnisseSpeichern(neu) {
    if (!neu || !neu.length) return;
    var alt = ergebnisseLaden(), gesehen = {}, out = [];
    neu.slice().reverse().concat(alt).forEach(function (e) { var k = e.art + '|' + String(e.titel).toLowerCase(); if (!gesehen[k]) { gesehen[k] = 1; out.push(e); } });
    try { localStorage.setItem(KEY_E, JSON.stringify(out.slice(0, 30))); } catch (e) { /* voll */ }
    try { window.dispatchEvent(new CustomEvent('selfpublishbot:ergebnis', { detail: neu })); } catch (e) { /* alt */ }
  }
  function ergebnisKarte(e) {
    var d = document.createElement('div'); d.className = 'fbc-erg';
    var h = document.createElement('h4'); h.textContent = e.titel; d.appendChild(h);
    if (e.erfolg) { var ok = document.createElement('div'); ok.className = 'ok'; ok.textContent = e.erfolg; d.appendChild(ok); }
    if (e.kennzahlen && e.kennzahlen.length) {
      var g = document.createElement('div'); g.className = 'fbc-kz';
      e.kennzahlen.slice(0, 4).forEach(function (k) { var c = document.createElement('div'); var b = document.createElement('b'); b.textContent = k.wert; c.appendChild(b); c.appendChild(document.createTextNode(k.label)); g.appendChild(c); });
      d.appendChild(g);
    }
    var an = document.createElement(APP ? 'button' : 'a'); an.className = 'fbc-btn'; an.textContent = 'Ansehen';
    if (APP) { an.type = 'button'; an.onclick = function () { window.dispatchEvent(new CustomEvent('selfpublishbot:ergebnis-oeffnen', { detail: e.art })); }; } else { an.href = '/app#ergebnisse'; }
    d.appendChild(an);
    (e.aktionen || []).forEach(function (a) {
      var b;
      if (a.frage) { b = document.createElement('button'); b.type = 'button'; b.onclick = function () { senden(a.frage); }; }
      else { b = document.createElement('a'); b.href = a.url; if (/^https:/.test(a.url)) { b.target = '_blank'; b.rel = 'noopener'; } }
      b.className = 'fbc-btn'; b.textContent = a.titel; d.appendChild(b);
    });
    return d;
  }
  function knopf(icon, label, fn, an) {
    var b = document.createElement('button'); b.type = 'button'; b.innerHTML = ICON[icon]; b.title = label; b.setAttribute('aria-label', label);
    if (an) b.className = 'an';
    b.onclick = fn; return b;
  }
  function kopieren(text, el, ok) {
    var fertig = function () { if (!el) return; var alt = el.innerHTML; el.innerHTML = ok || ICON.ok; setTimeout(function () { el.innerHTML = alt; }, 1500); };
    try { navigator.clipboard.writeText(text).then(fertig, function () { /* nicht erlaubt */ }); } catch (e) { /* alt */ }
  }
  // Kleine Knöpfe unter jeder fertigen Antwort: Kopieren · Neu generieren (nur die letzte) · Daumen hoch/runter
  function aktionen(m, letzte) {
    var d = document.createElement('div'); d.className = 'fbc-akt';
    var kop = knopf('kopieren', 'Kopieren', function () { kopieren(m.text, kop); });
    d.appendChild(kop);
    if (window.speechSynthesis) d.appendChild(knopf('laut', 'Vorlesen', function () { vorlesen(m.text); }));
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
  // Vorschlags-Zeile [[VORSCHLAEGE: …]] nie zeigen (wird am Ende zu Knöpfen)
  function ohneMarker(t) {
    var i = t.lastIndexOf('[['); if (i < 0) return t;
    var rest = t.slice(i).toUpperCase().replace('Ä', 'AE'), ziel = '[[VORSCHLAEGE:', n = Math.min(rest.length, ziel.length);
    return rest.slice(0, n) === ziel.slice(0, n) ? t.slice(0, i).replace(/\s+$/, '') : t;
  }
  function anzeigeText(t) {
    t = ohneMarker(t);
    var z = t.split('\n'), l = z[z.length - 1];
    if (/^\s*(#{1,6}|[-*•]|\d+[.)]|`{1,3}\w*)\s*$/.test(l) || (/^\s*\|/.test(l) && !/\|\s*$/.test(l))) z.pop();
    t = z.join('\n');
    if ((t.match(/\*\*/g) || []).length % 2) t = t.replace(/\*\*(?!.*\*\*)/, '');
    if ((t.match(/```/g) || []).length % 2) t += '\n```';
    return t;
  }
  function liveInhalt(d, m) {
    var n = state.live && state.live.m === m ? state.live.n : m.text.length;
    d.innerHTML = md(n < m.text.length ? anzeigeText(m.text.slice(0, n)) : ohneMarker(m.text));
    if (m.status) { var st = document.createElement('div'); st.className = 'fbc-st'; st.innerHTML = '<i></i>'; st.appendChild(document.createTextNode(m.status)); d.appendChild(st); }
    else if (!n && state.busy) { var t = document.createElement('div'); t.className = 'fbc-typing'; t.innerHTML = '<i></i><i></i><i></i>'; d.appendChild(t); }
  }
  // Eigene Nachricht mit Stift zum Bearbeiten (wie bei Claude); im Bearbeiten-Modus ein Textfeld mit Abbrechen/Senden
  function nutzerNachricht(m, i) {
    if (state.bearbeiten === i) {
      var e = document.createElement('div'); e.className = 'fbc-edit';
      var t = document.createElement('textarea'); t.value = String(m.text).replace(/\n📎[^\n]*$/, ''); t.setAttribute('aria-label', 'Nachricht bearbeiten');
      var leiste = document.createElement('div');
      var ab = document.createElement('button'); ab.type = 'button'; ab.className = 'fbc-btn'; ab.textContent = 'Abbrechen'; ab.onclick = function () { state.bearbeiten = -1; zeichnen(); };
      var los = document.createElement('button'); los.type = 'button'; los.className = 'fbc-btn voll'; los.textContent = 'Senden'; los.onclick = function () { bearbeitetSenden(i, t.value); };
      t.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); state.bearbeiten = -1; zeichnen(); ta.focus(); }
        else if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); bearbeitetSenden(i, t.value); }
      });
      leiste.appendChild(ab); leiste.appendChild(los); e.appendChild(t); e.appendChild(leiste);
      setTimeout(function () { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, 0);
      return e;
    }
    var z = document.createElement('div'); z.className = 'fbc-uz';
    var b = document.createElement('div'); b.className = 'fbc-m fbc-u'; b.textContent = m.text; z.appendChild(b);
    var a = document.createElement('div'); a.className = 'fbc-uakt';
    var kop = knopf('kopieren', 'Kopieren', function () { kopieren(String(m.text).replace(/\n📎[^\n]*$/, ''), kop); }); a.appendChild(kop);
    if (!state.busy) a.appendChild(knopf('bearbeiten', 'Bearbeiten', function () { state.bearbeiten = i; zeichnen(); }));
    z.appendChild(a);
    return z;
  }
  function fehlerZeile(m, letzte) {
    var d = document.createElement('div'); d.className = 'fbc-m fbc-f'; d.setAttribute('role', 'alert');
    var s = document.createElement('span'); s.textContent = m.text; d.appendChild(s);
    if (letzte && m.nochmal && state.nochmal && !state.busy) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'fbc-btn'; b.textContent = 'Nochmal versuchen';
      b.onclick = nochmalVersuchen; d.appendChild(b);
    }
    (m.links || []).forEach(function (l) { var a = document.createElement('a'); a.className = 'fbc-btn'; a.href = l.url; a.textContent = l.label; d.appendChild(a); });
    return d;
  }
  // Vom Gast-Chat zum gespeicherten Buch (Bot-Wache 29.12.2026): Gäste bekommen den Weg zum Speichern unter der Antwort,
  // nach der Anmeldung legt ein Tipp in /app das Buch an. Vorher stand der Chat dort ohne nächsten Schritt.
  function gastChat(id) {
    try { if (id === undefined) return localStorage.getItem(KEY_G); if (id) localStorage.setItem(KEY_G, id); else localStorage.removeItem(KEY_G); } catch (e) { /* privat-modus */ }
    return null;
  }
  function buchAnlegenOffen() { return APP && state.angemeldet && gastChat() === state.chatId; }
  // „nicht angemeldet“, „meldest dich … an“ oder der Knopfname selbst: Spricht Bernd davon, muss der Knopf schon unter der ersten Antwort stehen
  var VOM_ANMELDEN = /an(ge)?meld|\bmelde(st)? dich\b|Speichern und weiterschreiben/i;
  function weiterSpeichern(m) {
    if (!state.geprueft) return null;
    var gast = !state.angemeldet;
    var fragen = state.anzeige.filter(function (x) { return x.rolle === 'u'; }).length;
    if (gast ? !(fragen > 1 || VOM_ANMELDEN.test(m.text || '')) : !buchAnlegenOffen()) return null;
    var w = document.createElement('div'); w.className = 'fbc-ws';
    var k = document.createElement(gast ? 'a' : 'button'); k.className = 'fbc-btn voll';
    k.textContent = gast ? 'Speichern und weiterschreiben' : 'Buch anlegen und speichern';
    if (gast) { k.href = '/login?next=/app'; k.addEventListener('click', function () { zaehle('chat_speichern'); }); }
    else { k.type = 'button'; k.onclick = function () { zaehle('chat_buch_anlegen'); senden(BUCH_ANLEGEN); }; }
    var s = document.createElement('small'); s.textContent = gast ? 'Nur deine E-Mail, kein Passwort. Dein Chat bleibt erhalten.' : 'Bernd sichert, was du bisher erzählt hast.';
    w.appendChild(k); w.appendChild(s); return w;
  }
  // Nur der Name des Schritts, nie Inhalte
  function zaehle(name) { try { if (window.vlEvent) window.vlEvent(name); } catch (e) { /* egal */ } }
  function zeichnen(nachUnten) {
    var oben = log.scrollTop;
    log.innerHTML = '';
    box.classList.toggle('leer', !state.anzeige.length);
    var letzteA = -1; state.anzeige.forEach(function (m, i) { if (m.rolle === 'a') letzteA = i; });
    state.anzeige.forEach(function (m, i) {
      if (m.rolle === 'u') { log.appendChild(nutzerNachricht(m, i)); return; }
      if (m.rolle === 'f') { log.appendChild(fehlerZeile(m, i === state.anzeige.length - 1)); return; }
      var d = document.createElement('div');
      d.className = 'fbc-m fbc-a';
      if (m.live) { d.setAttribute('data-live', '1'); liveInhalt(d, m); log.appendChild(d); return; }
      d.innerHTML = md(m.text);
      var q = quellen(m.text);
      if (q.length) {
        var qw = document.createElement('div'); qw.className = 'fbc-quellen';
        q.forEach(function (x) { var a = document.createElement('a'); a.className = 'fbc-quelle'; a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; var b = document.createElement('b'); b.textContent = x.host; a.appendChild(b); if (x.titel) { var sp = document.createElement('span'); sp.textContent = x.titel; a.appendChild(sp); } qw.appendChild(a); });
        d.appendChild(qw);
      }
      var ws = i === letzteA && i === state.anzeige.length - 1 && !state.busy ? weiterSpeichern(m) : null, genannt = {};
      (m.links || []).forEach(function (l) {
        var name = linkName(l.url); // auch für ältere Chats, in denen noch „Öffnen“ gespeichert ist
        if (!name || genannt[name] || (name === 'Anmelden' && (ws || state.angemeldet))) return; // „Speichern und weiterschreiben“ führt schon zur Anmeldung
        genannt[name] = 1;
        var a = document.createElement('a'); a.className = 'fbc-btn'; a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = name; d.appendChild(a);
      });
      (m.ergebnisse || []).forEach(function (e) { d.appendChild(ergebnisKarte(e)); });
      if (m.text) d.appendChild(aktionen(m, i === letzteA));
      if (i === letzteA && i === state.anzeige.length - 1 && !state.busy && (m.vorschlaege || []).length) {
        var vw = document.createElement('div'); vw.className = 'fbc-vor';
        m.vorschlaege.forEach(function (v) { var b = document.createElement('button'); b.type = 'button'; b.innerHTML = IK.pfeilr; b.appendChild(document.createTextNode(v)); b.onclick = function () { senden(v); }; vw.appendChild(b); });
        d.appendChild(vw);
      }
      if (ws) d.appendChild(ws);
      log.appendChild(d);
    });
    chips.innerHTML = '';
    if (!state.anzeige.length) CHIPS.forEach(function (c) { var b = document.createElement('button'); b.type = 'button'; b.className = 'fbc-chip'; b.textContent = c; b.onclick = function () { senden(c); }; chips.appendChild(b); });
    anhangZeichnen();
    sendKnopf();
    log.scrollTop = nachUnten ? log.scrollHeight : oben;
    pfeil();
  }
  // Während der Bot schreibt, wird aus dem Pfeil ein Stopp-Knopf
  function sendKnopf() {
    send.innerHTML = state.busy ? ICON.stopp : ICON.senden;
    send.setAttribute('aria-label', state.busy ? 'Stopp' : 'Senden'); send.title = state.busy ? 'Stopp (Esc)' : 'Senden';
    send.disabled = !state.aktiv;
  }
  // „Nach unten“-Pfeil, sobald man hochgescrollt hat
  function pfeil() { runter.classList.toggle('an', log.scrollHeight - log.scrollTop - log.clientHeight > 140); }
  log.addEventListener('scroll', pfeil, { passive: true });
  runter.addEventListener('click', function () { try { log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' }); } catch (e) { log.scrollTop = log.scrollHeight; } });
  // Kopieren-Knöpfe an Code und Tabellen (Tabelle als Text für Excel oder als CSV-Datei)
  function tabellenZeilen(tab) {
    return Array.prototype.map.call(tab.querySelectorAll('tr'), function (tr) { return Array.prototype.map.call(tr.children, function (c) { return c.textContent.trim(); }); });
  }
  log.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-kop]') : null; if (!b) return;
    var art = b.getAttribute('data-kop');
    if (art === 'code') { kopieren(b.parentNode.querySelector('pre').textContent, b); return; }
    var zeilen = tabellenZeilen(b.closest('.fbc-tab').querySelector('table'));
    if (art === 'tab') { kopieren(zeilen.map(function (z) { return z.join('\t'); }).join('\n'), b, ICON.ok + 'Kopiert'); return; }
    var csv = zeilen.map(function (z) { return z.map(function (c) { return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n');
    var url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    var a = document.createElement('a'); a.href = url; a.download = 'tabelle.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
  // Jeder Knopf sagt, wohin er führt. Ohne passenden Namen gibt es keinen Knopf, der Link steht dann nur im Text (neue Ziele hier benennen).
  var LINK_NAMEN = [
    [/^\/preise(\.html)?$/, 'Preise ansehen'], [/^\/(geschenk|gutschein)(\.html)?$/, 'Gutschein ansehen'], [/^\/login$/, 'Anmelden'],
    [/^\/erzaehlen\/./, 'Erzähl-Link ansehen'], [/^\/api\/hoerbuch\/meins$/, 'Hörbuch öffnen'], [/^\/(connector(\.html)?|verbinden)$/, 'Mit Claude oder ChatGPT verbinden'],
    [/^\/app#buecher$/, 'Meine Bücher'], [/^\/app#werkstatt$/, 'Zur Autorenwerkstatt'], [/^\/app#konto$/, 'Konto öffnen'],
    [/^\/#hoerbuecher$/, 'Hörbücher ansehen'], [/^\/#tools$/, 'Kostenlose Werkzeuge'],
  ];
  function linkName(u) {
    var x; try { x = new URL(u, location.origin); } catch (e) { return null; }
    if (/^(checkout|billing)\.stripe\.com$/.test(x.hostname)) return 'Bezahlen';
    if (x.hostname === 'wa.me' || x.hostname === 'api.whatsapp.com') return 'Per WhatsApp schicken';
    if (x.origin !== location.origin && !/^(www\.)?selfpublishbot\.(de|com)$/.test(x.hostname)) return null;
    var ziel = x.pathname + (x.pathname === '/app' || x.pathname === '/' ? x.hash : '');
    for (var i = 0; i < LINK_NAMEN.length; i++) if (LINK_NAMEN[i][0].test(ziel)) return LINK_NAMEN[i][1];
    return null;
  }
  // Anhänge: die der letzten 2 Nutzer-Nachrichten bleiben im Speicher (Rückfragen wie „Ok, leg an“ brauchen die
  // Unterlage noch), ältere werden durch einen Hinweis ersetzt. Im Browser-Speicher landen nie Anhänge.
  function istAnhang(b) { return b && (b.type === 'image' || b.type === 'document' || b.type === 'datei' || (b.type === 'text' && b.text && b.text.indexOf('Unterlage (') === 0 && b.text.length > 300)); }
  function ohneAnhang(m) {
    if (m.role !== 'user' || !Array.isArray(m.content) || !m.content.some(istAnhang)) return m;
    return { role: m.role, content: m.content.map(function (b) { return istAnhang(b) ? { type: 'text', text: '[Unterlage wurde bereits gelesen]' } : b; }) };
  }
  function entlasten() {
    var gesehen = 0;
    for (var i = state.verlauf.length - 1; i >= 0; i--) {
      var m = state.verlauf[i];
      if (m.role !== 'user' || !Array.isArray(m.content) || m.content.every(function (b) { return b.type === 'tool_result'; })) continue;
      if (++gesehen > 2) state.verlauf[i] = ohneAnhang(m);
    }
  }
  function istFrage(v) { return v.role === 'user' && Array.isArray(v.content) && !v.content.every(function (b) { return b.type === 'tool_result'; }); }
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
    if (state.sprache && lv.m.text) vorlesen(lv.m.text, hoeren);
  }
  // Fehler stehen im Chat (nicht als Popup) – mit „Nochmal versuchen“, wenn die Frage verloren ging
  function fehler(text, login, frage) {
    if (state.sprache) setTimeout(hoeren, 600);
    var links = login ? [{ url: '/login?next=' + encodeURIComponent('/app'), label: 'Anmelden' }] : [];
    state.nochmal = frage || null;
    state.anzeige.push({ rolle: 'f', text: text || 'Da ist etwas schiefgelaufen.', nochmal: !!frage && !login, links: links });
  }
  function nochmalVersuchen() {
    if (state.busy || !state.nochmal) return;
    while (state.anzeige.length && state.anzeige[state.anzeige.length - 1].rolle === 'f') state.anzeige.pop();
    state.verlauf.push(state.nochmal); state.nochmal = null;
    anfragen();
  }
  function fertig(m, j) {
    (j.neu || []).forEach(function (x) { state.verlauf.push(x); });
    entlasten();
    var links = (j.links || []).map(function (u) { return { url: u, label: linkName(u) }; });
    if (j.login_noetig) links.push({ url: '/login?next=' + encodeURIComponent('/app'), label: 'Anmelden' });
    var erg = Array.isArray(j.ergebnisse) ? j.ergebnisse : [];
    m.text = ohneMarker(j.antwort || 'Erledigt.'); m.links = links; m.ergebnisse = erg; m.status = ''; m.fertig = true;
    m.vorschlaege = Array.isArray(j.vorschlaege) ? j.vorschlaege.slice(0, 3) : [];
    ergebnisseSpeichern(erg);
    if (state.geprueft && !state.angemeldet) gastChat(state.chatId);
  }
  function senden(text, anhang) {
    text = String(text || '').trim();
    if (anhang === undefined && state.anhang) anhang = state.anhang;
    if ((!text && !anhang) || state.busy) return;
    if (state.live) liveEnde();
    if (buchAnlegenOffen()) gastChat(null);
    state.anhang = null; state.bearbeiten = -1;
    while (state.anzeige.length && state.anzeige[state.anzeige.length - 1].rolle === 'f') state.anzeige.pop();
    if (!text) text = 'Hier ist mein Text – lies ihn bitte und sag mir, wie wir damit weitermachen.';
    var erste = !APP && !state.verlauf.length;
    if (erste) zaehle('chat_frage'); // nur der Name: erste Frage auf der Website, nie der Inhalt
    var content = [{ type: 'text', text: text }];
    if (anhang) content.push(anhang.block);
    state.verlauf.push({ role: 'user', content: content });
    state.anzeige.push({ rolle: 'u', text: anhang ? text + '\n📎 ' + anhang.name : text });
    anfragen();
    // Der Chat steht unter Bild und Überschrift: für die Antwort nach oben holen, sonst liegen sie und das Eingabefeld unter dem Bildschirmrand (700 = Höhe mit voller Antwort)
    if (erste && box.getBoundingClientRect().top + 700 > window.innerHeight) (document.getElementById('chat') || root).scrollIntoView({ behavior: reduziert ? 'auto' : 'smooth', block: 'start' });
  }
  // Eigene Nachricht bearbeiten: alles ab dieser Nachricht verwerfen, geänderte Frage neu schicken (Anhang bleibt)
  function bearbeitetSenden(i, neuText) {
    neuText = String(neuText || '').trim();
    if (!neuText || state.busy) return;
    if (state.live) liveEnde();
    var k = state.anzeige.slice(0, i).filter(function (m) { return m.rolle === 'u'; }).length;
    var v = -1, n = -1;
    for (var x = 0; x < state.verlauf.length; x++) if (istFrage(state.verlauf[x]) && ++n === k) { v = x; break; }
    var alt = v >= 0 ? state.verlauf[v] : { role: 'user', content: [] };
    var anh = alt.content.filter(function (b) { return b.type !== 'text' || b.text.indexOf('[Unterlage') === 0; });
    var name = (/\n📎 ([^\n]*)$/.exec(state.anzeige[i].text) || [])[1];
    if (v >= 0) state.verlauf.length = v;
    state.anzeige.length = i; state.bearbeiten = -1;
    state.verlauf.push({ role: 'user', content: [{ type: 'text', text: neuText }].concat(anh) });
    state.anzeige.push({ rolle: 'u', text: name ? neuText + '\n📎 ' + name : neuText });
    anfragen();
  }
  // Letzte Antwort neu erzeugen: Antwort aus Verlauf und Anzeige nehmen, dieselbe Frage nochmal schicken
  function neuGenerieren() {
    if (state.busy) return;
    if (state.live) liveEnde();
    for (var i = state.verlauf.length - 1; i >= 0; i--) {
      if (istFrage(state.verlauf[i])) { state.verlauf.length = i + 1; break; }
    }
    while (state.anzeige.length && state.anzeige[state.anzeige.length - 1].rolle !== 'u') state.anzeige.pop();
    anfragen();
  }
  function stoppen() { if (state.ctrl) state.ctrl.abort(); }
  function anfragen() {
    state.busy = true;
    var m = liveStart(); zeichnen(true); speichern();
    var ctrl = null; try { ctrl = new AbortController(); } catch (e) { /* alt */ }
    state.ctrl = ctrl;
    var ende = function () { state.busy = false; state.ctrl = null; sendKnopf(); };
    var verwerfen = function () { var f = state.verlauf.pop(); var i = state.anzeige.indexOf(m); if (i >= 0) state.anzeige.splice(i, 1); m.fertig = true; m.text = ''; return f; };
    fetch('/api/web/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ messages: state.verlauf, stream: true }), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        var typ = r.headers.get('content-type') || '';
        if (typ.indexOf('ndjson') < 0 || !r.body || !r.body.getReader) {
          return r.json().then(function (j) {
            if (!r.ok) { var f = verwerfen(); fehler(j.error, j.login_noetig, r.status >= 500 || r.status === 429 ? f : null); } else fertig(m, j);
          });
        }
        // Strom lesen: eine JSON-Zeile je Ereignis
        var leser = r.body.getReader(), dec = new TextDecoder(), puffer = '', zuEnde = false;
        var zeileVerarbeiten = function (z) {
          if (!z.trim()) return;
          var e; try { e = JSON.parse(z); } catch (x) { return; }
          if (e.t === 'text') { m.text += e.x; m.status = ''; }
          else if (e.t === 'runde') { m.text = ''; state.live.n = 0; }
          else if (e.t === 'werkzeug') m.status = (e.titel || 'Werkzeug') + ' …';
          else if (e.t === 'ende') { zuEnde = true; fertig(m, e); }
          else if (e.t === 'fehler') { zuEnde = true; fehler(e.error, false, verwerfen()); }
        };
        var lesen = function () {
          return leser.read().then(function (x) {
            if (x.done) { zeileVerarbeiten(puffer); if (!zuEnde) fehler('Die Verbindung wurde unterbrochen.', false, verwerfen()); return; }
            puffer += dec.decode(x.value, { stream: true });
            var teile = puffer.split('\n'); puffer = teile.pop();
            teile.forEach(zeileVerarbeiten);
            return lesen();
          });
        };
        return lesen();
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') {
          // Stopp: Gezeigtes behalten, im Verlauf als Antwort vermerken (sonst stünden zwei Fragen hintereinander)
          var gezeigt = state.live && state.live.m === m ? m.text.slice(0, state.live.n).trim() : m.text.trim();
          m.text = gezeigt; m.status = ''; m.fertig = true;
          state.verlauf.push({ role: 'assistant', content: [{ type: 'text', text: gezeigt ? gezeigt + ' [abgebrochen]' : '[Antwort abgebrochen]' }] });
        } else if (!m.fertig) fehler('Keine Verbindung – bitte prüf dein Internet.', false, verwerfen());
      })
      .then(function () { ende(); if (m.fertig && (!state.live || state.live.m !== m)) zeichnen(true); speichern(); });
  }

  // ---------- Anhang: „+“, Einfügen (Strg+V) oder Hineinziehen – erst als Vorschau über dem Eingabefeld ----------
  function anhangZeichnen() {
    anhEl.innerHTML = '';
    var a = state.anhang; if (!a) return;
    var k = document.createElement('div'); k.className = 'fbc-anhk';
    if (a.vorschau) { var img = document.createElement('img'); img.src = a.vorschau; img.alt = ''; k.appendChild(img); }
    else { var i = document.createElement('i'); i.textContent = (/\.([a-z0-9]+)$/i.exec(a.name) || [, 'DOC'])[1].toUpperCase().slice(0, 4); k.appendChild(i); }
    var s = document.createElement('span'); s.textContent = a.name; k.appendChild(s);
    var x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Anhang entfernen'); x.textContent = '×'; x.onclick = function () { state.anhang = null; anhangZeichnen(); };
    k.appendChild(x); anhEl.appendChild(k);
  }
  function dateiFehler(t) { state.anzeige.push({ rolle: 'f', text: t }); zeichnen(true); }
  function dateiLesen(f) {
    if (!f || state.busy) return;
    var name = f.name || 'Unterlage';
    if (/^image\//.test(f.type) && !/\.[a-z0-9]+$/i.test(name)) name = 'Bild.' + (f.type.split('/')[1] || 'png');
    var istText = /\.(csv|txt)$/i.test(name) || /^text\//.test(f.type);
    var r = new FileReader();
    r.onerror = function () { dateiFehler('Datei konnte nicht gelesen werden.'); };
    if (istText) {
      r.onload = function () {
        var t = String(r.result || '');
        if (t.length > MAX_CSV) { t = t.slice(0, MAX_CSV); dateiFehler('Die Datei ist lang – ich werte die ersten Zeilen aus.'); }
        state.anhang = { name: name, block: { type: 'text', text: 'Unterlage (Text) ' + name + ':\n' + t } }; anhangZeichnen(); ta.focus();
      };
      r.readAsText(f);
      return;
    }
    var office = /\.(xlsx|xlsm)$/i.test(name) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : /\.docx$/i.test(name) ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : '';
    var typ = office || (f.type === 'application/pdf' || /\.pdf$/i.test(name) ? 'application/pdf' : f.type);
    if (/\.(xls|doc)$/i.test(name)) { dateiFehler('Alte Excel/Word-Dateien (.xls/.doc) bitte als .xlsx/.docx, PDF oder CSV speichern.'); return; }
    if (!office && ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].indexOf(typ) < 0) { dateiFehler('Bitte PDF, Foto, Excel (.xlsx), Word (.docx) oder CSV hochladen.'); return; }
    r.onload = function () {
      var url = String(r.result || ''), b64 = url.split(',')[1] || '';
      if (b64.length > MAX_B64) { dateiFehler('Die Datei ist zu groß (max. ca. 2 MB).'); return; }
      var block = office ? { type: 'datei', name: name, media_type: office, data: b64 } : typ === 'application/pdf' ? { type: 'document', source: { type: 'base64', media_type: typ, data: b64 } } : { type: 'image', source: { type: 'base64', media_type: typ, data: b64 } };
      state.anhang = { name: name, block: block, vorschau: /^image\//.test(typ) ? url : '' }; anhangZeichnen(); ta.focus();
    };
    r.readAsDataURL(f);
  }
  var file = root.querySelector('.fbc-file');
  root.querySelector('.fbc-att').addEventListener('click', function () { if (!state.busy) file.click(); });
  file.addEventListener('change', function () { var f = file.files && file.files[0]; file.value = ''; dateiLesen(f); });
  ta.addEventListener('paste', function (e) {
    var dt = e.clipboardData; if (!dt || !dt.files || !dt.files.length) return;
    e.preventDefault(); dateiLesen(dt.files[0]);
  });
  box.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { e.preventDefault(); box.classList.add('zieh'); } });
  box.addEventListener('dragleave', function (e) { if (!box.contains(e.relatedTarget)) box.classList.remove('zieh'); });
  box.addEventListener('drop', function (e) { box.classList.remove('zieh'); if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); dateiLesen(e.dataTransfer.files[0]); } });

  // ---------- Eigene Fotos → Momente (nur angemeldet; Bilder werden verkleinert, nur zur Beschreibung geschickt, nicht gespeichert) ----------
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
    if (!state.angemeldet) { state.anzeige.push({ rolle: 'a', text: 'Für Fotos melde dich bitte kurz an – dein Chat bleibt erhalten.', links: [{ url: '/login?next=' + encodeURIComponent('/app'), label: 'Anmelden' }] }); zeichnen(true); return; }
    files = Array.prototype.slice.call(files, 0, 30);
    if (!files.length) return;
    state.busy = true; state.anzeige.push({ rolle: 'u', text: files.length + ' Foto' + (files.length > 1 ? 's' : '') + ' hinzugefügt' }); zeichnen(true);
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
      if (!momente.length) { state.anzeige.push({ rolle: 'f', text: 'Die Fotos ließen sich nicht lesen.' }); zeichnen(true); return; }
      var zeilen = momente.map(function (m, i) { return (i + 1) + '. ' + (m.datum ? m.datum.split('-').reverse().join('.') : 'ohne Datum') + ' – ' + (m.szene || 'nicht erkennbar'); });
      senden('Ich habe ' + momente.length + ' eigene Fotos hinzugefügt. Hier sind sie als Momente (älteste zuerst, Beschreibung von der KI):\n' + zeilen.join('\n') + '\n\nBau daraus bitte einen Zeitstrahl, schlag Kapitel vor und frag mich zu den Momenten.');
    }).catch(function (e) { state.busy = false; state.anzeige.pop(); state.anzeige.push({ rolle: 'f', text: (e && e.message) || 'Fotos konnten nicht verarbeitet werden.' }); zeichnen(true); });
  }
  var fotoBtn = root.querySelector('.fbc-fotos'), fotoDatei = root.querySelector('.fbc-fotodatei');
  fotoBtn.addEventListener('click', function () { if (!state.busy) fotoDatei.click(); });
  fotoDatei.addEventListener('change', function () { fotosSenden(fotoDatei.files); fotoDatei.value = ''; });

  // Mikro (Marcel 06.12.2026): Spracherkennung von Handy/Browser – kostenlos, kein fremder Dienst; Text landet im Feld, gesendet wird erst nach Prüfen
  (function () {
    var mic = form.querySelector('.fbc-mic'), SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!mic) return;
    if (!SR) { mic.parentNode.removeChild(mic); return; }
    var rec = null, vorher = '';
    function aus() { rec = null; mic.classList.remove('an'); mic.setAttribute('aria-label', 'Sprechen statt tippen'); }
    mic.addEventListener('click', function () {
      if (rec) { rec.stop(); return; }
      try { rec = new SR(); } catch (e) { return; }
      rec.lang = 'de-DE'; rec.interimResults = true; rec.continuous = true;
      vorher = ta.value.trim();
      rec.onresult = function (e) {
        var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
        ta.value = (vorher ? vorher + ' ' : '') + t.trim();
        ta.dispatchEvent(new Event('input'));
      };
      rec.onend = aus;
      rec.onerror = function (e) { if (e && e.error === 'not-allowed') ta.placeholder = 'Bitte erlaube das Mikrofon im Browser.'; aus(); };
      mic.classList.add('an'); mic.setAttribute('aria-label', 'Zuhören beenden');
      try { rec.start(); } catch (e) { aus(); }
    });
    form.addEventListener('submit', function () { if (rec) rec.stop(); });
  })();
  form.addEventListener('submit', function (e) { e.preventDefault(); if (state.busy) { stoppen(); return; } var t = ta.value; ta.value = ''; ta.style.height = 'auto'; senden(t); });
  ta.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (state.busy) return; form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
    else if (e.key === 'Escape' && state.busy) { e.preventDefault(); stoppen(); }
    else if (e.key === 'ArrowUp' && !ta.value && !state.busy) {
      // Pfeil nach oben im leeren Feld: letzte eigene Nachricht bearbeiten (wie bei Claude)
      for (var i = state.anzeige.length - 1; i >= 0; i--) if (state.anzeige[i].rolle === 'u') { e.preventDefault(); state.bearbeiten = i; zeichnen(); break; }
    }
  });
  ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; });
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.busy && e.target !== ta) stoppen(); });

  // ---------- Chats: Liste, neuer Chat, wechseln, löschen ----------
  function gruppe(ts) {
    var h = new Date(); h.setHours(0, 0, 0, 0);
    var d = (h.getTime() - ts) / 864e5;
    return ts >= h.getTime() ? 'Heute' : d < 1 ? 'Gestern' : d < 7 ? 'Letzte 7 Tage' : 'Älter';
  }
  function listeZeichnen() {
    var lst = seite.querySelector('.lst'); lst.innerHTML = '';
    var q = (seite.querySelector('.such').value || '').trim().toLowerCase();
    if (!state.chats.length) { var l = document.createElement('div'); l.className = 'leer'; l.textContent = state.sync ? 'Noch keine Chats.' : 'Noch keine Chats. Deine Gespräche bleiben nur in diesem Browser.'; lst.appendChild(l); return; }
    var treffer = function (c) {
      if (!q) return '';
      if ((c.titel || '').toLowerCase().indexOf(q) >= 0) return ' ';
      for (var k = 0; k < c.anzeige.length; k++) { var t = String(c.anzeige[k].text || ''), p = t.toLowerCase().indexOf(q); if (p >= 0) return '…' + t.slice(Math.max(0, p - 20), p + 60).replace(/\s+/g, ' ') + '…'; }
      return null;
    };
    var liste = state.chats.filter(function (c) { return treffer(c) !== null; });
    if (!liste.length) { var k0 = document.createElement('div'); k0.className = 'leer'; k0.textContent = 'Nichts gefunden.'; lst.appendChild(k0); return; }
    var letzte = '';
    liste.forEach(function (c) {
      var g = gruppe(c.ts);
      if (g !== letzte) { var h = document.createElement('div'); h.className = 'grp'; h.textContent = g; lst.appendChild(h); letzte = g; }
      var e = document.createElement('div'); e.className = 'ein' + (c.id === state.chatId ? ' an' : '');
      var t = document.createElement('button'); t.type = 'button'; t.className = 't'; t.textContent = c.titel || 'Chat'; t.title = c.titel || '';
      var tr = treffer(c); if (tr && tr !== ' ') { var sp = document.createElement('span'); sp.className = 'tr'; sp.textContent = tr; t.appendChild(sp); }
      t.onclick = function () { chatWechseln(c.id); };
      var x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.innerHTML = IK.muell; x.setAttribute('aria-label', 'Chat löschen'); x.title = 'Löschen';
      x.onclick = function () { if (confirm('Diesen Chat löschen?')) chatLoeschen(c.id); };
      e.appendChild(t); e.appendChild(x); lst.appendChild(e);
    });
  }
  function seiteAuf(an) { seite.classList.toggle('an', an); seite.setAttribute('aria-hidden', an ? 'false' : 'true'); if (an) listeZeichnen(); }
  function vorWechsel() { stoppen(); if (state.live) { clearInterval(state.live.t); state.live.m.fertig = true; state.live = null; } state.busy = false; speichern(); }
  function neuerChat() { vorWechsel(); state.chatId = neueId(); state.verlauf = []; state.anzeige = []; state.anhang = null; state.bearbeiten = -1; state.nochmal = null; schreiben(); seiteAuf(false); zeichnen(true); ta.focus(); }
  function chatWechseln(id) {
    var c = state.chats.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    if (id !== state.chatId) { vorWechsel(); chatLaden(c); schreiben(); }
    seiteAuf(false); zeichnen(true);
  }
  function chatLoeschen(id) {
    if (id === state.chatId) { vorWechsel(); state.chats = state.chats.filter(function (c) { return c.id !== id; }); state.chatId = neueId(); state.verlauf = []; state.anzeige = []; }
    else state.chats = state.chats.filter(function (c) { return c.id !== id; });
    schreiben(); listeZeichnen(); zeichnen(true);
    if (state.sync) fetch('/api/chats?id=' + encodeURIComponent(id), { method: 'DELETE', credentials: 'same-origin' }).catch(function () { /* später */ });
  }
  root.querySelector('.fbc-chats').addEventListener('click', function () { seiteAuf(!seite.classList.contains('an')); });
  root.querySelector('.fbc-neu').addEventListener('click', neuerChat);
  seite.querySelector('.neu').addEventListener('click', neuerChat);
  seite.querySelector('.zu').addEventListener('click', function () { seiteAuf(false); });
  seite.querySelector('.such').addEventListener('input', listeZeichnen);
  seite.querySelector('.bg').addEventListener('click', function () { seiteAuf(false); });
  seite.addEventListener('keydown', function (e) { if (e.key === 'Escape') seiteAuf(false); });
  root.querySelector('.fbc-clear').addEventListener('click', function () { if (state.anzeige.length && confirm('Diesen Chat löschen?')) chatLoeschen(state.chatId); });
  function frageVonAussen(t) {
    if (!t) return;
    if (state.busy) { ta.value = String(t); ta.dispatchEvent(new Event('input')); return; } // Bernd schreibt noch: Frage ins Feld statt verlieren
    senden(String(t));
  }
  window.addEventListener('selfpublishbot:frage', function (e) { frageVonAussen(e.detail); });
  // Vorausgefüllte Frage aus einem Link (#frage=…, z. B. von einem anderen Bot): nur ins Eingabefeld, senden tut der Nutzer selbst.
  try {
    var hf = /(?:^#|&)frage=([^&]*)/.exec(location.hash || '');
    if (hf) {
      ta.value = decodeURIComponent(hf[1].replace(/\+/g, ' ')).slice(0, 1600);
      ta.dispatchEvent(new Event('input'));
      history.replaceState(null, '', location.pathname + location.search);
      root.scrollIntoView({ behavior: 'smooth', block: 'start' }); ta.focus();
    }
  } catch (e) { /* ungültiger Link – einfach leer lassen */ }

  // ---------- Teilen und PDF (wie bei Claude) ----------
  var menu = root.querySelector('.fbc-menu');
  function chatAlsText() {
    var c = state.chats.filter(function (x) { return x.id === state.chatId; })[0];
    var kopf = (c && c.titel) || titelVon(state.anzeige);
    return kopf + '\n\n' + state.anzeige.filter(function (m) { return m.rolle !== 'f' && m.text; }).map(function (m) { return (m.rolle === 'u' ? 'Du: ' : 'Bernd: ') + String(m.text).replace(/\n📎[^\n]*$/, ''); }).join('\n\n') + '\n\n– Aus dem Chat mit Bernd (' + location.host.replace(/^www\./, '') + ')';
  }
  root.querySelector('.fbc-teilen').addEventListener('click', function (e) { e.stopPropagation(); if (!state.anzeige.length) return; menu.classList.toggle('an'); });
  document.addEventListener('click', function (e) { if (!menu.contains(e.target)) menu.classList.remove('an'); });
  menu.querySelector('.m-text').addEventListener('click', function () {
    menu.classList.remove('an');
    var t = chatAlsText();
    if (navigator.share) { navigator.share({ title: t.split('\n')[0], text: t }).catch(function () { /* abgebrochen */ }); return; }
    kopieren(t, root.querySelector('.fbc-teilen'));
  });
  menu.querySelector('.m-pdf').addEventListener('click', function () {
    menu.classList.remove('an');
    var c = state.chats.filter(function (x) { return x.id === state.chatId; })[0];
    var titel = (c && c.titel) || titelVon(state.anzeige);
    var html = state.anzeige.filter(function (m) { return m.rolle !== 'f' && m.text; }).map(function (m) {
      return m.rolle === 'u' ? '<div class="u">' + esc(String(m.text).replace(/\n📎[^\n]*$/, '')) + '</div>' : '<div class="a">' + md(m.text) + '</div>';
    }).join('');
    var w = window.open('', '_blank'); if (!w) return;
    w.document.write('<!doctype html><html lang="de"><head><meta charset="utf-8"><title>' + esc(titel) + '</title><style>body{font:15px/1.55 Inter,-apple-system,Helvetica,Arial,sans-serif;color:#111;max-width:720px;margin:32px auto;padding:0 20px}h1{font-size:20px;margin:0 0 4px}.k{color:#666;font-size:12px;margin-bottom:24px}.u{background:#f2f2f7;border-radius:14px;padding:10px 14px;margin:18px 0 10px auto;max-width:80%;white-space:pre-wrap;width:fit-content}.a{margin:6px 0 14px}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-bottom:1px solid #ddd;padding:5px 8px;text-align:left}td.z{text-align:right}pre{background:#f2f2f7;padding:10px;border-radius:8px;white-space:pre-wrap}button,.fbc-tabkopf{display:none!important}a{color:#111}@media print{body{margin:0}}</style></head><body><h1>' + esc(titel) + '</h1><div class="k">Chat mit Bernd · ' + new Date().toLocaleString('de-DE') + ' · ' + esc(location.host.replace(/^www\./, '')) + '</div>' + html + '</body></html>');
    w.document.close(); w.focus(); setTimeout(function () { try { w.print(); } catch (e) { /* egal */ } }, 300);
  });

  // ---------- Vorlesen und Sprachmodus (Stimme des Geräts – kostenlos, kein fremder Dienst) ----------
  function sprechbar(t) { return String(t).replace(/```[\s\S]*?```/g, ' ').replace(/\|[^\n]*\|/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[#*_`>•]/g, '').replace(/\s+/g, ' ').trim(); }
  function vorlesen(t, danach) {
    var ss = window.speechSynthesis; if (!ss) { if (danach) danach(); return; }
    ss.cancel();
    var u = new SpeechSynthesisUtterance(sprechbar(t).slice(0, 4000)); u.lang = 'de-DE'; u.rate = 1.05;
    var de = (ss.getVoices() || []).filter(function (v) { return /^de/i.test(v.lang); })[0]; if (de) u.voice = de;
    u.onend = function () { if (danach) danach(); }; u.onerror = u.onend;
    ss.speak(u);
  }
  var SR2 = window.SpeechRecognition || window.webkitSpeechRecognition, voice = form.querySelector('.fbc-voice'), sprZeile = root.querySelector('.fbc-sprache'), hoerer = null;
  function hoeren() {
    if (!state.sprache || !SR2 || state.busy) return;
    try { hoerer = new SR2(); } catch (e) { spracheAus(); return; }
    hoerer.lang = 'de-DE'; hoerer.interimResults = false; hoerer.continuous = false;
    sprZeile.querySelector('span').textContent = 'Ich höre zu …';
    hoerer.onresult = function (e) { var t = e.results[0] && e.results[0][0] ? e.results[0][0].transcript : ''; if (t.trim()) { sprZeile.querySelector('span').textContent = 'Ich denke nach …'; senden(t); } };
    hoerer.onend = function () { hoerer = null; if (state.sprache && !state.busy && !(window.speechSynthesis && window.speechSynthesis.speaking)) setTimeout(hoeren, 400); };
    hoerer.onerror = function (e) { if (e && e.error === 'not-allowed') spracheAus(); };
    try { hoerer.start(); } catch (e) { /* läuft schon */ }
  }
  function spracheAus() {
    state.sprache = false; voice.classList.remove('an'); sprZeile.classList.remove('an');
    if (hoerer) { try { hoerer.abort(); } catch (e) { /* egal */ } hoerer = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }
  if (!SR2 || !window.speechSynthesis) voice.parentNode.removeChild(voice);
  else voice.addEventListener('click', function () {
    if (state.sprache) { spracheAus(); return; }
    state.sprache = true; voice.classList.add('an'); sprZeile.classList.add('an'); hoeren();
  });
  sprZeile.querySelector('button').addEventListener('click', spracheAus);

  // ---------- Chats auf allen Geräten (nur wenn im Konto eingeschaltet) ----------
  var syncTimer = {};
  function syncSpaeter(id) {
    if (!state.sync || !id) return;
    clearTimeout(syncTimer[id]);
    syncTimer[id] = setTimeout(function () {
      var c = state.chats.filter(function (x) { return x.id === id; })[0]; if (!c) return;
      fetch('/api/chats', { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) }).catch(function () { /* später */ });
    }, 1500);
  }
  function syncStart() {
    fetch('/api/chats', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.sync) return;
      state.sync = true;
      var fs = root.querySelector('.fbc-foot span'); if (fs) fs.innerHTML = fs.innerHTML.replace('Deine Chats bleiben in diesem Browser.', 'Deine Chats werden mit deinen anderen Geräten abgeglichen (im Konto ausschaltbar).');
      var server = j.chats || [], lokal = {};
      state.chats.forEach(function (c) { lokal[c.id] = c; });
      var holen = server.filter(function (c) { return !lokal[c.id] || lokal[c.id].ts < c.ts; });
      var auf = state.chats.filter(function (c) { var s = server.filter(function (x) { return x.id === c.id; })[0]; return !s || s.ts < c.ts; });
      auf.forEach(function (c) { syncSpaeter(c.id); });
      return Promise.all(holen.slice(0, 30).map(function (c) {
        return fetch('/api/chats?id=' + encodeURIComponent(c.id), { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
          if (!x || !x.chat) return;
          state.chats = state.chats.filter(function (y) { return y.id !== x.chat.id; }).concat([x.chat]);
        });
      })).then(function () {
        state.chats.sort(function (a, b) { return b.ts - a.ts; });
        state.chats = state.chats.slice(0, MAX_CHATS);
        var aktiv = state.chats.filter(function (c) { return c.id === state.chatId; })[0];
        if (aktiv && !state.busy && aktiv.anzeige.length !== state.anzeige.length) { chatLaden(aktiv); zeichnen(true); }
        schreiben(); if (seite.classList.contains('an')) listeZeichnen();
      });
    }).catch(function () { /* offline */ });
  }

  laden(); zeichnen(true);
  fetch('/api/web/chat', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    state.aktiv = j.aktiv !== false; state.angemeldet = !!j.angemeldet; state.geprueft = true; state.email = j.email || null;
    status.innerHTML = '<b></b>' + (state.angemeldet ? 'Angemeldet' + (state.email ? ' · ' + esc(state.email) : '') : 'Ohne Anmeldung');
    if (state.angemeldet) { var l = root.querySelector('.fbc-login'); if (l) { l.textContent = 'Konto'; l.href = '/app#konto'; } syncStart(); }
    if (!state.aktiv) { state.anzeige.push({ rolle: 'f', text: 'Der Chat ist gerade nicht verfügbar.' }); }
    zeichnen(buchAnlegenOffen());
  }).catch(function () { /* offline */ });
  // Web-App: Frage, die schon vor dem Laden des Chats angetippt wurde („Weiterschreiben“), jetzt stellen
  window.selfpublishbotChat = true;
  if (APP && window.selfpublishbotFrage) { var wartend = String(window.selfpublishbotFrage); window.selfpublishbotFrage = null; frageVonAussen(wartend); }
})();
