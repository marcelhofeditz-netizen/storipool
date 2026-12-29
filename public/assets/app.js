/* Selfpublishbot – gemeinsame Helfer: KI-Aufruf, Vorlesen, Kopieren */
(function(w){
var MOT=['moonsea','city','rain','mountains','forest','planet','sunstripes','bloom','castle','dunes','house','lighthouse','road','birds','wave','keyhole','eye','balloon'];
var PAL=['night','noir','crimson','alpine','fog','cosmos','retro','blush','royal','sahara','mint','dusk','northsea','highway','sky','ocean','lilac','sunrise','forestN'];
function hash(s){var h=7;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;}
function pick(a,h,o){return a[(h+(o||0))%a.length];}

/* Cover-Motive gehen auch ohne KI. Texte nie: Bis 29.12.2026 kamen bei einem KI-Ausfall feste Vorlagen,
   die wie echte Vorschläge aussahen – jetzt kommt ein ehrlicher Fehler (tools.js zeigt den Ausweg). */
function coverOhneKi(t){var h=hash(t),it=[];for(var j=0;j<6;j++)it.push({motif:pick(MOT,h,j*5),palette:pick(PAL,h,j*7)});return{items:it};}

function callBot(mode,text){
 return fetch('/api/bot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:mode,text:text})})
  .then(function(r){return r.json().then(function(j){if(!r.ok||!j.ok)throw new Error(j.error||'fehler');return j.data;});})
  .catch(function(e){if(mode==='cover')return coverOhneKi(text);throw e;});}

var voice=null;
function pickVoice(){if(!w.speechSynthesis)return null;var v=speechSynthesis.getVoices().filter(function(x){return /^de/i.test(x.lang);});
 var best=v.filter(function(x){return /natural|neural|premium|enhanced|google/i.test(x.name);})[0];return best||v[0]||null;}
if(w.speechSynthesis){speechSynthesis.onvoiceschanged=function(){voice=pickVoice();};voice=pickVoice();}
function browserSpeak(text,onend,rate){if(!w.speechSynthesis){if(onend)setTimeout(onend,Math.min(9000,1500+text.length*45));return;}speechSynthesis.cancel();
 if(!voice)voice=pickVoice();var u=new SpeechSynthesisUtterance(text);u.lang='de-DE';if(voice)u.voice=voice;u.rate=rate||.96;u.onend=u.onerror=onend||null;speechSynthesis.speak(u);}
/* Stimme von Bernd: ElevenLabs über /api/speak, sonst Browser-Stimme. level() liefert die Lautstärke für Bernds Animation. */
var player=null,actx=null,anl=null,abuf=null,elOff=false,speakId=0;
function tap(){if(anl||!(w.AudioContext||w.webkitAudioContext))return;try{actx=new(w.AudioContext||w.webkitAudioContext)();var src=actx.createMediaElementSource(player);anl=actx.createAnalyser();anl.fftSize=256;src.connect(anl);anl.connect(actx.destination);abuf=new Uint8Array(anl.fftSize);}catch(e){anl=null;}}
function level(){if(!anl||!player||player.paused)return 0;if(actx.state==='suspended')actx.resume();anl.getByteTimeDomainData(abuf);var q=0;for(var i=0;i<abuf.length;i++){var v=(abuf[i]-128)/128;q+=v*v;}return Math.min(1,Math.sqrt(q/abuf.length)*4);}
function speak(text,onend,rate){stopSpeak();var id=++speakId;
 if(rate||elOff){browserSpeak(text,onend,rate);return;}
 if(!player){player=new Audio();player.playsInline=true;}
 fetch('/api/speak',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:text})})
  .then(function(r){if(r.status===503)elOff=true;if(!r.ok)throw 0;return r.json();})
  .then(function(d){if(id!==speakId)return;if(!d.audio)throw 0;tap();player.onended=function(){if(onend)onend();};player.src='data:audio/mpeg;base64,'+d.audio;return player.play();})
  .catch(function(){if(id===speakId)browserSpeak(text,onend,rate);});}
function stopSpeak(){speakId++;if(player)try{player.pause();}catch(e){}if(w.speechSynthesis)speechSynthesis.cancel();}

function copyBtn(el,text){var b=document.createElement('button');b.type='button';b.className='copy';b.textContent='Kopieren';
 b.onclick=function(){(navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(function(){b.textContent='Kopiert';setTimeout(function(){b.textContent='Kopieren';},1500);}).catch(function(){});};el.appendChild(b);}

w.SPBApp={callBot:callBot,speak:speak,stopSpeak:stopSpeak,level:level,copyBtn:copyBtn};
})(window);
