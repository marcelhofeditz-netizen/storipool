(function(){
var M=SPB.M,P=SPB.P,cover=SPB.cover,esc=SPB.esc,hpIcon=SPB.hpIcon,A=SPBApp,MG=SPBMagic;
function lblHtml(b){return b.labels?'<p class="zk-l">'+b.labels.map(function(l){return '<span class="lbl'+(l.indexOf('Eigene Worte')>=0?' lbl-ok':l.indexOf('Arbeitsfassung')>=0?' lbl-af':'')+'">'+esc(l)+'</span>';}).join('')+'</p>':'';}
var mine=[
 {id:'rueckkehr',labels:['Autobiografisch','Eigene Geschichte – noch in der KI-Arbeitsfassung'],img:'/covers/die-rueckkehr.jpg',age:12,title:'Die Rückkehr',sub:'Ein Jahr allein mit den Maschinen',author:'Dr. Marcel Hofeditz',genre:'Sachbuch · Hörbuch',cat:'sachbuch',motif:'pier',pal:P.rueckkehr,font:'serif',pos:'top',audio:true,
  blurb:['Ein Immobilienmakler aus Hamburg baut 2026 mit KI eine ganze Firma – allein. Eine Plattform, auf der Immobilien in ganz Europa gehandelt werden, eine eigene Steuersoftware, eine Belegschaft, die nicht schläft. Kein Ratgeber, sondern ein ehrliches Logbuch aus dem Jahr, in dem die KI an unseren Küchentischen angekommen ist.','Über Stolz und Angst in derselben Sekunde, über Nächte mit vier Stunden Schlaf – und über die Frage, die sich gerade alle stellen: Und ich?'],
  summary:['Die Firma, wie wir sie kennen, ist eine Ausnahme der letzten 200 Jahre. KI macht Koordination fast kostenlos – die Arbeit kehrt zum Einzelnen zurück.','Erzählt in fünf Akten: Der Bruch, die neue Firma, der Preis, die Gesellschaft, die Zukunft.','Mit Nachtnotizen, Stimmen aus dem Jahr (Übersetzerin, Sachbearbeiter, Lehrerin …) und einem Brief an den Leser von 2036.','Theorie mit Herz: Coase trifft Kahneman – warum die Ökonomie zur Ein-Mann-Firma zieht und die Psychologie dagegenhält.'],
  lese:'lp-rueckkehr',hoer:{src:'die-rueckkehr-prolog.mp3',title:'Prolog – Eine Nacht in der leeren Firma',len:'ca. 4 Min.'}},
 {id:'ganze',labels:['Autobiografischer Roman','Eigene Geschichte – noch in der KI-Arbeitsfassung'],img:'/covers/das-ganze.jpg',age:16,title:'Das Ganze',sub:'Roman',author:'Marcel Hofeditz',genre:'Roman · Hörbuch',cat:'roman',motif:'pier',whale:true,pal:P.ganze,font:'serif',pos:'top',audio:true,
  blurb:['Ein Moby Dick der Gegenwart. Erzählt von einem Fremden, der gerade seinen Job verloren hat – und der einem Mann namens Marcel begegnet, der nachts am Ende eines Stegs sitzt und mit Maschinen eine ganze Welt baut.','Dieselbe Geschichte wie „Die Rückkehr“ – nur als Fiktion. Größer, dunkler, freier. Über Besessenheit, Einsamkeit und die Jagd nach dem einen großen Ganzen.'],
  summary:['Der Erzähler: ein entlassener Angestellter, Ismael unserer Zeit.','Die Hauptfigur: Marcel, ein Getriebener zwischen Genie und Rausch.','Fast jeder Mensch aus seinem Leben taucht auf – verfremdet, aber erkennbar.','Das Gegenstück zum Sachbuch „Die Rückkehr“: Was dort erzählt wird, wird hier erfunden.'],
  lese:null,hoer:{src:'/api/hoerbuch/probe?buch=das-ganze&v=2',title:'Der Anfang',len:'ca. 5 Min.'}},
 {id:'linie',labels:['Roman','Eigene Geschichte – noch in der KI-Arbeitsfassung'],img:'/covers/die-linie.jpg?v=2',age:12,title:'Die Linie',sub:'Roman',author:'Marcel Hofeditz',genre:'Roman · Hörbuch',cat:'roman',motif:'linie',pal:P.linie||P.rueckkehr,font:'serif',pos:'top',audio:true,kauf:'hoerbuch-die-linie',
  blurb:['Hamburg und ein Fluss in Südamerika, 1907. Ein Kaufmann fährt für drei Wochen zu seinen Kindern – und bleibt ein halbes Jahr.'],
  summary:['Hamburg und ein Fluss in Südamerika, 1907.','Ein Kaufmann fährt für drei Wochen zu seinen Kindern – und bleibt ein halbes Jahr.','23 Kapitel, als Hörbuch in der Vorab-Fassung.'],
  lese:null,hoer:{src:'/api/hoerbuch/probe?buch=die-linie&v=2',title:'Erstes Kapitel – Ankunft',len:'ca. 5 Min.'}},
 {id:'immobilienkauf',labels:['Sachbuch','Eigene Worte · KI als Hilfsmittel','Verlagsfassung bei Econ'],nachweis:'Nachweis in der Autorenwerkstatt läuft – das Häkchen wird bestätigt, sobald alle Abschnitte freigegeben sind.',img:'/covers/psychologie-beim-immobilienkauf.jpg',age:0,title:'Psychologie beim Immobilienkauf',sub:'Was Makler wissen, aber Käufer nicht',author:'Dr. Marcel Hofeditz',genre:'Sachbuch · erscheint bei Econ',cat:'sachbuch',motif:'pier',pal:P.rueckkehr,font:'serif',pos:'top',audio:false,econ:true,
  blurb:['Warum zahlen kluge Menschen beim Immobilienkauf zu viel? Ein Immobilienmakler zeigt mit Verhaltensökonomie, welche Denkfallen Käufer teuer zu stehen kommen – und wie man sie erkennt, bevor man unterschreibt.','Das erste Buch aus der Autorenwerkstatt des Selfpublishbots, das den Weg zu einem großen Verlag gefunden hat: komplett von Menschenhand geschrieben – und jetzt bei Econ.'],
  summary:['Was Makler wissen, aber Käufer nicht.','Verhaltensökonomie für die größte Kaufentscheidung im Leben.','Entstanden in der Autorenwerkstatt des Selfpublishbots, komplett von Menschenhand geschrieben.','Erscheint bei Econ.'],
  lese:null,hoer:null}
];

/* ---------- Dialog ---------- */
var dlg=document.getElementById('dlg'),audio=null;
document.getElementById('dClose').onclick=function(){dlg.close();};
dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close();});
dlg.addEventListener('close',function(){if(audio){audio.pause();}});
function openBook(b){
 document.getElementById('dCover').innerHTML=cover(b,true);
 document.getElementById('dKind').textContent=b.genre+(b.audio&&!b.blurb?' · mit Hörbuch':'');
 document.getElementById('dTitle').textContent=b.title;
 document.getElementById('dSub').textContent=b.sub&&b.sub!=='Roman'?b.sub:'';
 document.getElementById('dBy').innerHTML='von '+esc(b.author)+(b.age!=null?' &nbsp;'+MG.seal(b.age):'')+' <span class="rmeta" data-stat="'+esc(b.id)+'" style="display:inline-flex;margin-left:6px"></span>';if(window.renderStats)window.renderStats();
 var bl=document.getElementById('dBlurb');
 var tabs=document.getElementById('dTabs'),pane=document.getElementById('dPane');tabs.innerHTML='';pane.innerHTML='';
 if(!b.blurb){bl.innerHTML='<p class="blurb">Ein Beispiel aus dem Regal. So wird es aussehen, wenn hier echte Bücher stehen: Leseprobe, Hörprobe und das ganze Buch – geschrieben mit KI, aus dem Leben echter Menschen.</p><a class="btn btn-primary" href="#start">Eigenes Buch schreiben</a>';tabs.style.display='none';pane.style.display='none';}
 else{tabs.style.display='';pane.style.display='';bl.innerHTML=lblHtml(b)+b.blurb.map(function(p){return '<p class="blurb">'+esc(p)+'</p>';}).join('')+(b.nachweis?'<p class="blurb" style="font-size:13px;color:#1f7a4d">'+esc(b.nachweis)+'</p>':'')+(b.labels&&b.labels.join(' ').indexOf('Arbeitsfassung')>=0?'<p class="blurb" style="font-size:13px">Arbeitsfassung: eigene Geschichte und eigene Ideen, die Formulierungen sind teils von der KI unterstützt. Die Reinfassung in eigener Sprache folgt – dein Feedback hilft dabei.</p>':'');
  var T=b.econ?[['sum','Worum es geht'],['rate','Bewertungen']]:[['lese','Leseprobe'],['hoer','Hörprobe'],['sum','Worum es geht'],['rate','Bewertungen']];
  T.forEach(function(t,i){var btn=document.createElement('button');btn.type='button';btn.className='tab';btn.setAttribute('role','tab');btn.textContent=t[1];btn.onclick=function(){sel(t[0]);};btn.dataset.k=t[0];tabs.appendChild(btn);});
  function lock(){return '<div class="lock"><p><b>Das ganze Hörbuch</b> gibt es als Download – sofort nach der Zahlung.</p><a class="btn btn-primary" href="#hoerbuecher" data-kauf>Hörbuch kaufen · 12,99 €</a></div>';}
  function sel(k){Array.prototype.forEach.call(tabs.children,function(x){x.setAttribute('aria-selected',String(x.dataset.k===k));});if(audio){audio.pause();}
   if(k==='rate'){MG.ratingPane(pane,b.id,b.title,function(){window.renderStats();});return;}
   if(k==='lese'){pane.innerHTML=b.lese?document.getElementById(b.lese).innerHTML+lock():'<div class="lock"><p>Zu „'+esc(b.title)+'“ gibt es die Hörprobe und eine Zusammenfassung – die Leseprobe folgt.</p></div>'+lock();}
   else if(k==='hoer'){if(!b.hoer){pane.innerHTML='<div class="lock"><p>Die Hörprobe zu „'+esc(b.title)+'“ wird gerade eingesprochen.</p></div>'+lock();return;}
    pane.innerHTML='<div class="player"><div class="row2"><button class="play" type="button" id="pBtn" aria-label="Abspielen"></button><div class="ptxt"><b>'+esc(b.hoer.title)+'</b><span>Gelesen von einer KI-Stimme · '+esc(b.hoer.len)+'</span><div class="prog" id="pProg"><i id="pBar"></i></div></div></div></div>'+lock();
    audio=new Audio(b.hoer.src);audio.preload='metadata';var pb=document.getElementById('pBtn'),bar=document.getElementById('pBar'),prog=document.getElementById('pProg');
    var playI='<svg width="22" height="22" viewBox="0 0 24 24" fill="#15171C" aria-hidden="true"><path d="M7 4l14 8-14 8z"/></svg>',pauseI='<svg width="22" height="22" viewBox="0 0 24 24" fill="#15171C" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
    pb.innerHTML=playI;pb.onclick=function(){if(audio.paused){audio.play();}else{audio.pause();}};
    audio.onplay=function(){pb.innerHTML=pauseI;pb.setAttribute('aria-label','Pause');};audio.onpause=function(){pb.innerHTML=playI;pb.setAttribute('aria-label','Abspielen');};
    audio.ontimeupdate=function(){if(audio.duration)bar.style.width=(audio.currentTime/audio.duration*100)+'%';};
    prog.onclick=function(e){if(audio.duration){var r=prog.getBoundingClientRect();audio.currentTime=(e.clientX-r.left)/r.width*audio.duration;}};}
   else{pane.innerHTML='<div class="reading" style="font-family:inherit;font-size:16px"><ul class="summary">'+b.summary.map(function(s){return '<li>'+esc(s)+'</li>';}).join('')+'</ul></div>'+lock();}}
  sel(b.lese?'lese':'sum');}
 if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');dlg.querySelector('.dlg').scrollTop=0;}

window.openBook=openBook;
function openRate(b){openBook(b);var t=document.querySelector('#dTabs [data-k="rate"]');if(t)t.click();}
window.openRate=openRate;window.SPBBooks=mine;

/* ---------- Echte Bücher (direkt hörbar) ---------- */
var playI='<svg width="18" height="18" viewBox="0 0 24 24" fill="#15171C" aria-hidden="true"><path d="M7 4l14 8-14 8z"/></svg>',pauseI='<svg width="18" height="18" viewBox="0 0 24 24" fill="#15171C" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
var cardAudio=null,cardBtn=null;
var rb=document.getElementById('realBooks');
mine.forEach(function(b){var el=document.createElement('div');el.className='rcard';
 el.innerHTML='<div class="cv" role="button" tabindex="0" aria-label="'+esc(b.title)+' öffnen">'+cover(b,true)+'</div><div class="bd"><span class="tag" style="align-self:flex-start;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--mute2);font-weight:600">'+esc(b.genre)+'</span><h3 class="serif">'+esc(b.title)+'</h3>'+lblHtml(b)+'<p class="sub">'+esc(b.sub==='Roman'?'Roman von '+b.author:b.sub+' · '+b.author)+'</p>'+
 (b.hoer?'<div class="mini-play"><button type="button" aria-label="Hörprobe abspielen">'+playI+'</button><div class="t"><b>'+esc(b.hoer.title)+'</b>Hörprobe · '+esc(b.hoer.len)+'<div class="prog"><i></i></div></div></div>':'')+(b.econ?'<div class="soon"><b>Erscheint bei Econ</b> · entstanden in der Autorenwerkstatt, komplett von Menschenhand geschrieben</div>':'<div class="soon"><a href="#hoerbuecher" data-kauf="'+esc(b.kauf||('hoerbuch-'+(b.id==='ganze'?'das-ganze':'die-'+b.id)))+'">Hörbuch kaufen · 12,99 €</a></div>')+
 '<div class="rmeta">'+MG.seal(b.age)+'<span data-stat="'+esc(b.id)+'"></span></div>'+
 '<div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost" type="button" data-o>'+(b.lese?'Leseprobe lesen':'Worum es geht')+'</button><button class="btn btn-ghost" type="button" data-r>★ Bewerten</button></div></div>';
 var open=function(){if(cardAudio)cardAudio.pause();openBook(b);};
 el.querySelector('.cv').onclick=open;el.querySelector('.cv').onkeydown=function(e){if(e.key==='Enter')open();};el.querySelector('[data-o]').onclick=open;el.querySelector('[data-r]').onclick=function(){if(cardAudio)cardAudio.pause();openRate(b);};
 if(b.hoer){var btn=el.querySelector('.mini-play button'),bar=el.querySelector('.mini-play .prog i'),prog=el.querySelector('.mini-play .prog');
  btn.onclick=function(){if(cardBtn!==btn){if(cardAudio)cardAudio.pause();cardAudio=new Audio(b.hoer.src);cardBtn=btn;
    cardAudio.onplay=function(){btn.innerHTML=pauseI;};cardAudio.onpause=function(){btn.innerHTML=playI;};
    cardAudio.ontimeupdate=function(){if(cardAudio.duration)bar.style.width=(cardAudio.currentTime/cardAudio.duration*100)+'%';};}
   A.stopSpeak();if(cardAudio.paused)cardAudio.play();else cardAudio.pause();};
  prog.onclick=function(e){if(cardBtn===btn&&cardAudio.duration){var r=prog.getBoundingClientRect();cardAudio.currentTime=(e.clientX-r.left)/r.width*cardAudio.duration;}};}
 rb.appendChild(el);});

/* ---------- Hörbuch-Kauf ---------- */
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-kauf]');if(a&&dlg.open)dlg.close();});
(function(){var kf=document.getElementById('kaufForm');if(!kf||kf.dataset.lieferbar==='ja')return;
 var b=kf.querySelector('button[type=submit]');b.disabled=true;b.textContent='Download erscheint in Kürze';
 var n=document.createElement('p');n.className='note';n.style.cssText='text-align:center;margin-top:10px';n.textContent='Die Hörbücher werden gerade für den Download vorbereitet – die Hörprobe kannst du schon jetzt im Regal hören.';b.parentNode.after(n);
 kf.addEventListener('submit',function(e){e.preventDefault();});})();
(function(){var f=new URLSearchParams(location.search).get('fehler'),el=document.getElementById('kaufFehler');if(!f||!el)return;
 var T={zustimmung:'Bitte bestätige noch das Häkchen zum sofortigen Download.',produkt:'Bitte wähle ein Hörbuch aus.',rate:'Zu viele Versuche – bitte in ein paar Minuten noch einmal.',allgemein:'Das hat nicht geklappt – bitte noch einmal versuchen.'};
 el.textContent=T[f]||T.allgemein;el.hidden=false;})();

/* ---------- Autoren ---------- */
var au=document.getElementById('authors')||document.createElement('div');
var a1=document.createElement('div');a1.className='au';
a1.innerHTML='<div class="av">MH</div><div><h3>Dr. Marcel Hofeditz</h3><p class="r">Hamburg · 4 Bücher · Hörbuch</p><p>Immobilienunternehmer und Gründer von Offmarketpool. Hat 2026 mit KI eine ganze Firma allein gebaut – und darüber ein Sachbuch und zwei Romane geschrieben. Sein Sachbuch „Psychologie beim Immobilienkauf“ erscheint bei Econ.</p><div class="bk" id="auBooks"></div></div>';
au.appendChild(a1);
mine.forEach(function(b){var s=document.createElement('button');s.type='button';s.style.cssText='background:none;border:0;padding:0;cursor:pointer';s.setAttribute('aria-label',b.title+' öffnen');s.innerHTML=cover(b,true);s.onclick=function(){openBook(b);};a1.querySelector('#auBooks').appendChild(s);});
var a2=document.createElement('div');a2.className='au you2';
a2.innerHTML='<div class="av">+</div><div><h3>Dein Name hier</h3><p class="r">Werde Autor:in</p><p>Jeder Mensch hat ein Buch in sich. Erzähl es dem Bot in einem Satz – und steh bald selbst in diesem Regal.</p><div class="row" style="justify-content:flex-start;margin-top:14px"><a class="btn btn-primary" href="#bot">Jetzt starten</a></div></div>';
au.appendChild(a2);

/* ---------- Steps ---------- */
var steps=[
['Die Tür öffnen','Füge den Selfpublishbot in Claude oder ChatGPT hinzu. Ein Klick, dann kennt deine KI den Weg in die Bibliothek.','Verbinde dich mit dem Selfpublishbot.','Verbunden. Sollen wir dein Buch beginnen?'],
['Deine Geschichte zusammenfassen lassen','Die KI fasst zusammen, was du bisher mit ihr erlebt und besprochen hast. Daraus entsteht der rote Faden.','Fasse zusammen, was du über mein Leben weißt.','Ich sehe drei große Linien: dein Neustart, die Gründung und die Familie. Womit fangen wir an?'],
['Roman oder Sachbuch wählen','Erzählt als Roman, ehrlich als Lebensgeschichte oder als Sachbuch mit deinen Lehren. Der Bot schlägt Aufbau und Kapitel vor.','Mach einen Roman daraus.','Hier ist ein Entwurf mit 12 Kapiteln. Kapitel 1 beginnt an dem Abend, an dem alles kippt.'],
['Überarbeiten und Cover gestalten','Kapitel für Kapitel fragt der Bot nach, kürzt und schärft. Die KI entwirft dein Cover, du wählst aus.','Kapitel 3 ist zu lang. Und zeig mir Cover-Ideen.','Gekürzt. Hier sind vier Cover-Entwürfe.'],
['Veröffentlichen','Ein Satz, und dein Buch steht im Regal – zum Lesen und als Hörbuch. Privat, für Freunde oder für alle.','Veröffentliche es öffentlich.','Fertig. Dein Buch steht jetzt im Regal.']];
var sEl=document.getElementById('steps');
if(sEl)steps.forEach(function(s,i){var d=document.createElement('div');d.className='step';d.innerHTML='<div class="l"><span class="num">'+(i+1)+'</span><div><h3>'+esc(s[0])+'</h3><p>'+esc(s[1])+'</p></div></div><div class="chat"><div class="you">'+esc(s[2])+'</div><div class="ai">'+esc(s[3])+'</div></div>';sEl.appendChild(d);});

/* ---------- Der Buch-Bot ---------- */
var ideas=['Ein Mann verliert mit 50 seinen Job und segelt allein nach Portugal.','Meine Oma hat den Krieg überlebt und nie darüber geredet.','Eine KI verliebt sich in die Frau, die sie abschalten soll.','Wie ich ohne Team mit KI eine Firma gebaut habe.','Eine Kommissarin in Kiel jagt den Mörder ihres Vaters.'];
var ask=document.getElementById('ask'),form=document.getElementById('askForm'),btn=document.getElementById('askBtn'),st=document.getElementById('botStatus');
var b3d=document.getElementById('b3d'),front=document.getElementById('bFront'),back=document.getElementById('bBack'),spine=document.getElementById('bSpine');
var scene=document.getElementById('scene'),spread=document.getElementById('spread'),ctrl=document.getElementById('ctrl'),writeOn=document.getElementById('writeOn');
var ideasEl=document.getElementById('ideas');
ideas.forEach(function(t){var b=document.createElement('button');b.type='button';b.className='idea';b.textContent=t;b.onclick=function(){ask.value=t;run();};ideasEl.appendChild(b);});
var blank={title:'Dein Buch',author:'Dein Name',motif:'pier',pal:P.rueckkehr,font:'serif',pos:'top'};
front.innerHTML=cover(blank,true);
var cur=null,timers=[],busy=false;
function clearT(){timers.forEach(clearTimeout);timers=[];}
function later(f,ms){timers.push(setTimeout(f,ms));}
function B3(x){}
/* Bernd spricht im Hero (Selfpublishbot-Maskottchen); das 3D-Zauberbuch erzählt weiter unten (#zauberbuch). */
var bernd=document.getElementById('bernd');function talk(on){if(bernd)bernd.classList.toggle('speaking',!!on);}
function view(v){B3(v==='back'?'back':v==='open'?'front':'front');scene.style.display=v==='open'?'none':'';spread.classList.toggle('on',v==='open');
 b3d.classList.remove('idle','think','back','front');if(v==='back')b3d.classList.add('back');else if(v==='front')b3d.classList.add('front');
 Array.prototype.forEach.call(ctrl.querySelectorAll('[data-v]'),function(c){c.setAttribute('aria-pressed',String(c.dataset.v===v));});}
Array.prototype.forEach.call(ctrl.querySelectorAll('[data-v]'),function(c){c.onclick=function(){clearT();view(c.dataset.v);if(c.dataset.v==='open')typeOut(true);};});
function paras(t){return String(t||'').split(/\n\s*\n/).filter(Boolean);}
var typed=false;
function typeOut(instant){var el=document.getElementById('page1');var ps=paras(cur.firstPage);
 if(instant||typed){el.innerHTML=ps.map(function(p){return '<p>'+esc(p)+'</p>';}).join('');return;}
 typed=true;el.innerHTML='';var full=ps.join('\n\n'),i=0;
 (function step(){if(!cur)return;i=Math.min(full.length,i+3);var shown=full.slice(0,i).split('\n\n');
  el.innerHTML=shown.map(function(p,k){return '<p>'+esc(p)+(k===shown.length-1&&i<full.length?'<span class="caret"></span>':'')+'</p>';}).join('');
  if(i<full.length)timers.push(setTimeout(step,18));})();}
var stages=['Die Bibliothek lauscht deinem Satz …','Die Feder sucht den Titel …','Der Einband wird gemalt …','Der Klappentext schreibt sich von selbst …','Die erste Seite entsteht …','Die Bibliothek prüft das Siegel …'];
function run(cb){var t=ask.value.trim();if(busy)return;if(t.length<8){st.textContent='Erzähl mir ein bisschen mehr – ein ganzer Satz reicht.';ask.focus();return;}
 busy=true;btn.disabled=true;document.querySelector('.hero2 .stage').classList.add('hasbook');clearT();A.stopSpeak();typed=false;view('front');b3d.classList.add('think');B3('think');scene.style.display='';spread.classList.remove('on');
 ctrl.hidden=true;writeOn.hidden=true;if(window.innerWidth<860)document.querySelector('.hero2 .stage').scrollIntoView({behavior:'smooth',block:'center'});var si=0;st.textContent=stages[0];var iv=setInterval(function(){si=Math.min(stages.length-1,si+1);st.textContent=stages[si];},1300);
 A.callBot('book',t).then(function(d){clearInterval(iv);busy=false;btn.disabled=false;
  var sealEl=document.getElementById('botSeal');
  if(d.freigabe==='abgelehnt'){b3d.classList.remove('think');view('front');sealEl.hidden=false;sealEl.innerHTML='<span>Diese Geschichte kann die Bibliothek nicht binden. '+esc(d.ablehnGrund||'Sie verstößt gegen die Bibliotheksordnung.')+' <a href="/bibliotheksordnung.html">Ordnung lesen</a></span>';st.textContent='Die Feder bleibt liegen.';return;}
  cur={title:d.title||'Ohne Titel',subtitle:d.subtitle||'',genre:d.genre||'Roman',author:'Dein Name',motif:SPB.M[d.motif]?d.motif:'moonsea',pal:P[d.palette]||P.night,font:/thriller|krimi|sci|sachbuch|ratgeber/i.test(d.genre||'')?'caps':'serif',pos:'top',blurb:d.blurb||'',chapters:(d.chapters||[]).slice(0,10),firstPage:d.firstPage||''};
  front.innerHTML=cover(cur,true);spine.textContent=cur.title;if(cb)setTimeout(function(){cb(cur);},0);
  document.querySelector('.hero2 .stage').classList.add('hasbook');
  setTimeout(function(){if(reading||!cur||conv)return;talk(true);A.speak('Fertig! Dein Buch heißt: '+cur.title+'.',function(){talk(false);});},600);
  back.innerHTML='<h4>'+esc(cur.title)+'</h4>'+paras(cur.blurb).map(function(p){return '<p>'+esc(p)+'</p>';}).join('')+'<div class="bc"><span>'+esc(cur.genre)+' · Selfpublishbot</span><i></i></div>';
  document.getElementById('toc').innerHTML=cur.chapters.map(function(c){return '<li>'+esc(c)+'</li>';}).join('');
  st.textContent='✦ „'+cur.title+'“ – '+cur.genre+(cur.subtitle?' · '+cur.subtitle:'');
  var age=[0,6,12,16,18].indexOf(+d.alter)>=0?+d.alter:null;sealEl.hidden=age===null;
  if(age!==null)sealEl.innerHTML=MG.seal(age)+'<span>Siegel der Bibliothek: ab '+age+(d.alterGrund?' – '+esc(d.alterGrund):'')+'</span>';
  view('front');ctrl.hidden=false;writeOn.hidden=false;MG.sparkle(document.getElementById('scene'),34);
  if(window.innerWidth<860)document.querySelector('.hero2 .stage').scrollIntoView({behavior:'smooth',block:'center'});
  later(function(){view('back');},2600);
  later(function(){view('open');typeOut(false);},7600);});}
form.onsubmit=function(e){e.preventDefault();run();};
ask.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();run();}});
function backCanvas(b){var W=1024,H=1024,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');
 x.fillStyle='#EADCBC';x.fillRect(0,0,W,H);x.fillStyle='#2A2622';x.textBaseline='top';
 x.font='600 60px Georgia,serif';var y=90;wrapT(x,b.title.toUpperCase(),110,W-220).forEach(function(l){x.fillText(l,110,y);y+=80;});y+=34;
 x.font='40px Georgia,serif';paras(b.blurb).forEach(function(p){wrapT(x,p,110,W-220).forEach(function(l){if(y<H-200)x.fillText(l,110,y);y+=62;});y+=30;});
 x.font='32px Helvetica,Arial,sans-serif';x.fillStyle='#6B645B';x.fillText(b.genre+' · Selfpublishbot',110,H-110);
 x.fillStyle='#2A2622';for(var i=0,bx=W-330;i<46;i++){var bw=(i*7%5===0)?6:3;x.fillRect(bx,H-170,bw,100);bx+=bw+((i*3)%4)+2;}return c;}
function wrapT(x,t,_,max){var w=String(t).split(/\s+/),l=[],cur2='';w.forEach(function(s){var tt=cur2?cur2+' '+s:s;if(x.measureText(tt).width>max&&cur2){l.push(cur2);cur2=s;}else cur2=tt;});if(cur2)l.push(cur2);return l;}
var reading=false,rb2=document.getElementById('readBtn');
rb2.onclick=function(){if(!cur)return;if(reading){A.stopSpeak();talk(false);reading=false;rb2.textContent='▶ Vorlesen';return;}
 if(cardAudio)cardAudio.pause();clearT();view('open');typeOut(true);reading=true;rb2.textContent='■ Stopp';talk(true);
 A.speak(cur.title+'. '+(cur.subtitle?cur.subtitle+'. ':'')+'Kapitel eins. '+paras(cur.firstPage).join(' '),function(){reading=false;rb2.textContent='▶ Vorlesen';talk(false);});};
})();

/* ---------- Sterne, Bestenliste, Siegel ---------- */
(function(){
var MG=SPBMagic,esc=SPB.esc,cover=SPB.cover;
var mine=window.SPBBooks,openRate=window.openRate;var books={};mine.forEach(function(b){books[b.id]=b;});
window.renderStats=function(){MG.getStats(true).then(function(rows){
 rows.forEach(function(r){Array.prototype.forEach.call(document.querySelectorAll('[data-stat="'+r.book_id+'"]'),function(el){
  el.innerHTML=r.votes?MG.stars(+r.avg_stars)+' <b style="color:var(--parch)">'+MG.fmt(+r.avg_stars)+'</b> <span>('+r.votes+' '+(r.votes===1?'Stimme':'Stimmen')+')</span>':'<span>Noch keine Sterne – sei die erste Stimme</span>';});});
 renderRank(rows);});};
var filter='alle',lastRows=[];
var tabsEl=document.getElementById('rankTabs');
[['alle','Alle Bücher'],['roman','Romane'],['sachbuch','Sachbücher']].forEach(function(f){var b=document.createElement('button');b.type='button';b.className='chip';b.textContent=f[1];b.setAttribute('aria-pressed',String(f[0]===filter));
 b.onclick=function(){filter=f[0];Array.prototype.forEach.call(tabsEl.children,function(x){x.setAttribute('aria-pressed',String(x===b));});renderRank(lastRows);};tabsEl.appendChild(b);});
function renderRank(rows){lastRows=rows;var el=document.getElementById('rank');
 var list=rows.filter(function(r){return filter==='alle'||(r.genre||'').toLowerCase().indexOf(filter)>=0;});
 if(!list.length){el.innerHTML='<p class="note" style="text-align:center">In dieser Abteilung steht noch kein Buch.</p>';return;}
 el.innerHTML='';list.forEach(function(r,i){var b=books[r.book_id]||{title:r.title,author:r.author,motif:'pier',pal:SPB.P.rueckkehr,font:'serif',pos:'top'};
  var it=document.createElement('button');it.type='button';it.className='ritem';
  it.innerHTML='<span class="pl'+(i===0?' p1':'')+'">'+(i+1)+'</span><span class="cv">'+cover(b,true)+'</span><span class="tx"><h3>'+esc(r.title)+'</h3><p class="by">von '+esc(r.author)+' · '+esc(r.genre||'')+'</p><span class="rmeta">'+
   (r.votes?MG.stars(+r.avg_stars)+' <b style="color:var(--parch)">'+MG.fmt(+r.avg_stars)+'</b> ('+r.votes+')':'<span>Noch ohne Sterne</span>')+'</span></span>'+MG.seal(r.age_rating);
  it.onclick=function(){if(books[r.book_id])openRate(books[r.book_id]);};el.appendChild(it);});}
var S=[[0,'Für alle','Märchen, Bilderbücher, Geschichten ohne Ängste.'],[6,'Ab 6','Spannung und leichte Konflikte, kindgerecht aufgelöst.'],[12,'Ab 12','Ernste Themen, Abenteuer, Streit und Verlust.'],[16,'Ab 16','Gewalt, Rausch und seelische Abgründe – nicht reißerisch.'],[18,'Ab 18','Harte Gewalt, explizite Szenen unter Erwachsenen. Nur nach Altersprüfung.']];
var sr=document.getElementById('sealRow');if(sr)sr.innerHTML=S.map(function(s){return '<div class="it">'+MG.seal(s[0],true)+'<b>'+s[1]+'</b><span>'+s[2]+'</span></div>';}).join('');
renderStats();

/* ---------- Mit dem Buch sprechen (ElevenLabs-Agent über /api/voice; Rückfall: Spracherkennung + Satz) ---------- */
window.conv=null;var connecting=false,voiceOff=false,ELmod=null,saidByUser=[],built=false;
var micBtn=document.getElementById('micBtn'),micLabel=document.getElementById('micLabel'),vHint={set textContent(v){st.textContent=v;}};
function lvl(){if(conv){try{return Math.min(1,conv.getOutputVolume()*2.2);}catch(e){return 0;}}return A.level?A.level():0;}
(function bob(){if(bernd&&bernd.classList.contains('speaking')){var v=lvl();bernd.style.setProperty('--lv',(v||0.35*Math.abs(Math.sin(Date.now()/120))).toFixed(3));}requestAnimationFrame(bob);})();
function micUi(){micBtn.setAttribute('aria-pressed',String(!!conv));micBtn.classList.toggle('live',!!conv);micBtn.classList.toggle('wait',connecting);micLabel.textContent=connecting?'Bernd setzt die Brille auf …':conv?'Ich höre zu – tippen zum Beenden':'Drück aufs Mikro und erzähl';}
function loadEL(){return ELmod||(ELmod=import('https://esm.sh/@elevenlabs/client@1.36.1'));}
function bauen(satz){return new Promise(function(res){ask.value=satz;built=true;run(function(c){res('Das Buch steht auf dem Pergament. Titel: '+c.title+'. Genre: '+c.genre+'. Klappentext: '+String(c.blurb).slice(0,280));});if(!busy)res('Das hat nicht geklappt.');setTimeout(function(){res('Die Bibliothek konnte dieses Buch nicht binden – frag nach einer anderen Geschichte.');},25000);});}
async function startVoice(){
 if(conv||connecting)return true;if(voiceOff)return false;connecting=true;micUi();A.stopSpeak();saidByUser=[];built=false;
 try{var mod=loadEL();var r=await fetch('/api/voice');if(!r.ok)throw new Error('voice '+r.status);var d=await r.json();var m=await mod;
  var how=d.token?{conversationToken:d.token,connectionType:'webrtc'}:{signedUrl:d.signedUrl,connectionType:'websocket'};
  conv=await m.Conversation.startSession(Object.assign(how,{
   clientTools:{buch_erstellen:function(p){return bauen(String((p&&p.satz)||saidByUser.join(' ')).slice(0,400));}},
   onDisconnect:function(){conv=null;connecting=false;talk(false);micUi();if(!built&&saidByUser.join(' ').length>20){ask.value=saidByUser.join(' ').slice(0,400);run();}},
   onModeChange:function(x){var sp=!!(x&&x.mode==='speaking');talk(sp);},
   onMessage:function(x){if(!x||!x.message)return;var msg=x.message.replace(/\[[^\]]{1,30}\]\s*/g,'');if(x.source==='user'){saidByUser.push(msg);vHint.textContent='Du: '+msg;}else{st.textContent=msg;}},
   onError:function(e){console.error('voice',e);}}));
  connecting=false;micUi();vHint.textContent='Ich höre zu …';return true;
 }catch(e){console.error(e);voiceOff=true;conv=null;connecting=false;micUi();return false;}}
function stopVoice(){if(!conv)return;var c=conv;conv=null;micUi();c.endSession().catch(function(){});}
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function listenOnce(){if(!SR){vHint.textContent='Dein Browser kann leider nicht zuhören – schreib deine Geschichte einfach auf.';if(af.hidden)tt.click();return;}
 var rec=new SR();rec.lang='de-DE';rec.interimResults=true;var txt='';vHint.textContent='Ich höre zu … erzähl mir deine Geschichte in einem Satz.';micLabel.textContent='Ich höre zu …';micBtn.classList.add('live');
 rec.onresult=function(e){txt='';for(var i=0;i<e.results.length;i++)txt+=e.results[i][0].transcript;ask.value=txt;};
 rec.onend=function(){micBtn.classList.remove('live');micUi();if(txt.trim().length>8){vHint.textContent='Verstanden.';run();}else vHint.textContent='Ich habe nichts gehört – versuch es nochmal.';};
 rec.onerror=function(ev){micUi();if(ev.error==='not-allowed')vHint.textContent='Bitte erlaube das Mikrofon – oder schreib einfach ins Feld.';};
 try{rec.start();}catch(e){micUi();}}
micBtn.onclick=function(){if(conv){stopVoice();return;}if(connecting)return;startVoice().then(function(ok){if(!ok)listenOnce();});};

var tt=document.getElementById('typeToggle'),af=document.getElementById('askForm'),ide=document.getElementById('ideas');
tt.onclick=function(){var open=af.hidden;af.hidden=!open;ide.hidden=!open;tt.textContent=open?'lieber sprechen':'oder lieber tippen';if(open)ask.focus();};

/* ---------- Das Zauberbuch erzählt (#zauberbuch): das alte Buch liest den Prolog von „Die Rückkehr“ ---------- */
var zb=document.getElementById('zbPlay'),zbA=null;
if(zb)zb.onclick=function(){var B=window.Book3D||{};
 if(zbA&&!zbA.paused){zbA.pause();B.talking&&B.talking(false);zb.textContent='▶ Das Zauberbuch erzählen lassen';return;}
 A.stopSpeak();if(cardAudio)cardAudio.pause();zbA=zbA||new Audio('/die-rueckkehr-prolog.mp3');
 zbA.onended=function(){B.talking&&B.talking(false);zb.textContent='▶ Noch einmal erzählen';};
 zbA.play().then(function(){B.talking&&B.talking(true);zb.textContent='■ Pause';}).catch(function(){zb.textContent='Hörprobe gerade nicht verfügbar';});};
})();
