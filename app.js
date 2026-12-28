{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const nf=(n,d=0)=>(+n||0).toLocaleString('it-IT',{maximumFractionDigits:d,useGrouping:'always'});
const PAL={pomodoro:'#d8402b',zucca:'#ee8a2c',limone:'#f3cf45',lattuga:'#9cc15a',spinaci:'#3f7d43',melanzana:'#5a2a55',mirtillo:'#47508f',pane:'#d9a866',crosta:'#a9693a',cioccolato:'#5b3524',latte:'#e6dac3',salmone:'#f08f74',carne:'#a5483f',fragola:'#e2526f',oliva:'#8f8f35'};
const col=c=>PAL[c]||PAL.pane;
const MEALS=['colazione','pranzo','cena','spuntino'],MN={colazione:'Colazione',pranzo:'Pranzo',cena:'Cena',spuntino:'Spuntini'};
// valori per 100 g di ogni ingrediente
const N=['kcal','p','c','f','fi','z','s','sale'],NN={kcal:'Calorie',p:'Proteine',c:'Carboidrati',f:'Grassi',fi:'Fibre',z:'Zuccheri',s:'Saturi',sale:'Sale'};
const DEF={kcal:2000,p:75,c:260,f:70,fi:25,z:75,s:22,sale:5};
const pad=n=>String(n).padStart(2,'0'),key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dt=k=>{const[a,b,c]=k.split('-');return new Date(+a,b-1,+c,12)},add=(k,n)=>{const d=dt(k);d.setDate(d.getDate()+n);return key(d)},today=()=>key(new Date());
const monday=k=>add(k,-((dt(k).getDay()+6)%7));
const mealNow=()=>{const h=new Date().getHours()+new Date().getMinutes()/60;return h<10.5?'colazione':h<12?'spuntino':h<15.5?'pranzo':h<18.75?'spuntino':'cena'};
const uid=()=>'v'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* --- archivio: tutto sul telefono --- */
const mem={};let prof=null,day=today(),lastToday=day,items=new Map();
const loaded=true,late=false;
const read=()=>{let L={};try{L=JSON.parse(localStorage.strati||'{}')}catch{}items=new Map(Object.entries(L.items||{}));prof=L.prof||null};read();
// seconda copia in IndexedDB: se il telefono svuota una delle due memorie, resta l'altra
const idb=new Promise((ok,no)=>{const r=indexedDB.open('strati',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});idb.catch(()=>{});
const kv=async(k,v)=>{const d=await idb;return new Promise((ok,no)=>{const t=d.transaction('kv',v===undefined?'readonly':'readwrite'),s=t.objectStore('kv'),r=v===undefined?s.get(k):v===null?s.delete(k):s.put(v,k);t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})};
const scrivi=async(k,v)=>{let a=true;try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{a=false}const b=await kv(k,v).then(()=>true,()=>false);if(!a&&!b)throw{code:'memoria'}};
const save_=()=>{draw();scrivi('strati',JSON.stringify({items:Object.fromEntries(items),prof})).catch(()=>toast('Non sono riuscito a salvare. Controlla lo spazio sul telefono.'))};
const store={put(i,o){items.set(i,o);save_()},del(i){items.delete(i);save_()},prof(p){prof=p;save_()}},ready=(async()=>{
  // recupera dalla seconda copia ciò che manca nella prima
  const manca=k=>{try{return localStorage.getItem(k)===null}catch{return true}};
  try{
    for(const k of['stratiChiave','stratiGemini','stratiModello']){const v=await kv(k);if(manca(k)){if(v){mem[k]=v;scrivi(k,v).catch(()=>{})}}else if(!v)await kv(k,localStorage.getItem(k))}
    const v=await kv('strati');
    if(manca('strati')){if(v){const L=JSON.parse(v);items=new Map([...Object.entries(L.items||{}),...items]);prof=prof||L.prof||null;save_()}}else if(!v)await kv('strati',localStorage.strati);
  }catch{}
  draw();
})();
addEventListener('storage',e=>{if(e.key==='strati'){read();draw()}});
navigator.storage?.persist?.().catch(()=>{});
// chiave e modello stanno a parte: non finiscono mai nel backup
const leggi=k=>{try{return localStorage.getItem(k)||mem[k]||''}catch{return mem[k]||''}};
const cfg={get m(){return leggi('stratiModello')||(leggi('stratiChiave')?'claude-opus-5-6':'gemini-helium')},get k(){return leggi(posto(cfg.m))},get ai(){return chi(cfg.m)}};
const chi=m=>m.startsWith('gemini')?'Gemini':'Claude',posto=m=>chi(m)==='Gemini'?'stratiGemini':'stratiChiave';

const put=async(i,o)=>{await ready;return store.put(i,o)},del=async i=>{await ready;return store.del(i)};

/* --- conti --- */
const goal=()=>({...DEF,...(prof?.g||{})});
const zero=()=>Object.fromEntries(N.map(k=>[k,0]));
const sumV=vs=>vs.reduce((t,v)=>{for(const k of N)t[k]+=(v[k]||0)*v.g/100;return t},zero());
const of=d=>[...items].filter(([,o])=>o.d===d&&o.voci).sort((a,b)=>a[1].t-b[1].t);
const layers=d=>of(d).flatMap(([i,o])=>o.voci.map((v,j)=>({id:i+j,k:v.kcal*v.g/100,c:col(v.col)}))).filter(l=>l.k>0);
const mini=vs=>{const t=sumV(vs).kcal||1;return vs.map(v=>`<u style="height:${v.kcal*v.g/t}%;background:${col(v.col)}"></u>`).join('')};

/* --- disegno --- */
let seen=new Set(),seenDay='';
const wob=(n,s)=>Math.sin(n*12.9898+s*78.233)*1.1;
function drawStack(){
  const g=goal().kcal,ls=layers(day),tot=ls.reduce((a,l)=>a+l.k,0),max=Math.max(g*1.12,tot*1.04);
  const first=seenDay!==day;let y=100,out=[];
  ls.forEach((l,n)=>{y-=l.k/max*100;const e=[0,1,2,3,4].map(i=>[i*25,y+wob(n+1,i)*Math.min(1,l.k/max*25)]);
    let p=`M0 ${e[0][1]}`;for(let i=1;i<5;i++)p+=`C${e[i-1][0]+12} ${e[i-1][1]} ${e[i][0]-12} ${e[i][1]} ${e[i][0]} ${e[i][1]}`;
    out.unshift(`<path class="${!first&&!seen.has(l.id)?'new':''}" d="${p}V101H0z" fill="${l.c}"/>`)});
  seen=new Set(ls.map(l=>l.id));if(loaded)seenDay=day;
  $('stack').innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none">${out.join('')}</svg><div id="goal" style="top:${100-g/max*100}%"><span>${nf(g)}</span></div>`;
  $('stack').setAttribute('aria-label',`${nf(tot)} kcal su ${nf(g)}`);
}
function draw(){
  const T=today(),g=goal(),es=of(day),t=sumV(es.flatMap(([,o])=>o.voci)),D=dt(day);
  $('ttl').textContent=day===T?'Oggi':day===add(T,-1)?'Ieri':D.toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short'});
  const m=monday(day),days=[0,1,2,3,4,5,6].map(i=>add(m,i));
  $('week').innerHTML=`<button class="ar" data-w="-7" aria-label="Settimana prima">‹</button>`+days.map(k=>{const ls=layers(k);const s=Math.max(g.kcal,ls.reduce((a,l)=>a+l.k,0));
    return`<button class="day" data-d="${k}" ${k===day?'aria-current="date"':''} ${k>T?'disabled':''} aria-label="${dt(k).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'})}"><i>${ls.map(l=>`<u style="height:${l.k/s*100}%;background:${l.c}"></u>`).join('')}</i><b>${dt(k).getDate()}</b></button>`}).join('')+`<button class="ar" data-w="7" aria-label="Settimana dopo" ${add(m,7)>T?'disabled':''}>›</button>`;
  const r=g.kcal-t.kcal;
  $('fig').innerHTML=`<div class="big">${nf(t.kcal)}</div><p id="left">kcal, ${r>=0?`ne restano ${nf(r)}`:`${nf(-r)} oltre l’obiettivo`}</p>`+['p','c','f','fi'].map(k=>`<div class="mac"><p><span>${NN[k]}</span><span class="num">${nf(t[k])} <small>/ ${nf(g[k])} g</small></span></p><div class="bar"><i style="transform:scaleX(${Math.min(1,t[k]/(g[k]||1))})"></i></div></div>`).join('');
  drawStack();
  $('lim').innerHTML=['z','s','sale'].map(k=>`<div class="${t[k]>g[k]?'over':''}">${NN[k]}<b>${nf(t[k],1)} g</b>max ${nf(g[k],1)} g</div>`).join('');
  const w=items.get('acqua-'+day)?.ml||0;$('wt').innerHTML=`Acqua <b class="num">${nf(w/1000,2)} l</b>`;$('wm').disabled=!w;
  let h=pend.filter(p=>p.d===day).map(pendHTML).join('');
  if(!loaded)h+=`<p class="empty">${late?'Il diario non è raggiungibile in questo momento. Controlla la connessione, continuo a provare.':'Apro il diario…'}</p>`;
  else if(!es.length&&!h)h+=!cfg.k&&day===T?`<p class="empty">Per stimare i piatti, Strati usa ${cfg.ai} con una tua chiave.<br><button class="link" data-set>Collega ${cfg.ai}</button></p>`:day===T?`<p class="empty">Ancora niente. Scrivi, detta o fotografa quello che mangi.<button class="link" data-ex="Cappuccino e cornetto alla crema">Prova con «cappuccino e cornetto alla crema»</button></p>`:`<p class="empty">Nessun pasto segnato in questo giorno.</p>`;
  for(const me of MEALS){const x=es.filter(([,o])=>o.m===me);if(!x.length)continue;
    h+=`<h2>${MN[me]}<span>${nf(sumV(x.flatMap(([,o])=>o.voci)).kcal)}</span></h2>`+x.map(([i,o])=>{const s=sumV(o.voci);
      return`<button class="row" data-open="${esc(i)}"><span class="mini">${mini(o.voci)}</span><span><strong>${esc(o.nome)}</strong><small>${nf(s.p)} proteine, ${nf(s.c)} carboidrati, ${nf(s.f)} grassi</small></span><span class="num">${nf(s.kcal)}</span></button>`+(o.dubbio?`<div class="ask"><p>${esc(o.dubbio.q)}</p><div class="opts">${o.dubbio.o.map((a,n)=>`<button data-ans="${esc(i)}" data-n="${n}">${esc(a.t)}</button>`).join('')}<button class="plain" data-ans="${esc(i)}" data-n="-1">Va bene così</button></div></div>`:'')}).join('')}
  $('list').innerHTML=h;
  const full=days.filter(k=>k<=T&&of(k).length);
  $('avg').textContent=(full.length>1?(a=>`Media della settimana su ${full.length} giorni segnati: ${nf(a.kcal/full.length)} kcal, ${nf(a.p/full.length)} g di proteine, ${nf(a.fi/full.length)} g di fibre.`)(sumV(full.flatMap(k=>of(k).flatMap(([,o])=>o.voci)))):'');
  if(vista==='voto')drawVoto();
  const me=mealNow(),fr={};for(const[i,o]of items)if(o.voci&&o.m===me&&o.d!==day){const k=o.nome.toLowerCase();fr[k]={n:(fr[k]?.n||0)+1,i,o,t:Math.max(o.t,fr[k]?.t||0)}}
  const had=new Set(es.map(([,o])=>o.nome.toLowerCase()));
  $('usual').innerHTML=Object.entries(fr).filter(([k,x])=>x.n>1&&!had.has(k)).sort((a,b)=>b[1].n-a[1].n||b[1].t-a[1].t).slice(0,5).map(([,x])=>`<button data-again="${esc(x.i)}">+ ${esc(x.o.nome)}</button>`).join('');
}
/* --- voto: 10 punti, calcolati qui con regole fisse --- */
const REG=[['kcal',3,'limone'],['p',2,'salmone'],['fi',2,'spinaci'],['z',1,'fragola'],['s',1,'latte'],['sale',1,'mirtillo']];
const fra=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a))); // 0 in a, 1 in b
function voto(d){
  const es=of(d);if(!es.length)return null;
  const vs=es.flatMap(([,o])=>o.voci),t=sumV(vs),g=goal(),q=t.kcal/g.kcal,corso=d===today()&&q<.85;
  // a giornata aperta si guarda la qualità di quanto mangiato finora, senza giudicare le calorie
  if(!corso&&q<.5)return{poco:true,t,g};
  const f=corso?Math.max(.25,q):1,righe=[];
  for(const[k,max,c]of REG){
    if(k==='kcal'){if(!corso)righe.push({k,max,c,v:max*(q<1?fra(q,.6,.9):1-fra(q,1.1,1.5)),m:g.kcal});continue}
    const su=k==='p'||k==='fi',m=g[k]*(su?f:corso?Math.max(.5,f):1);
    righe.push({k,max,c,m,su,v:max*(su?fra(t[k]/m,.2,.95):1-fra(t[k]/m,1,1.8))});
  }
  const tot=righe.reduce((a,r)=>a+r.max,0);
  return{corso,t,g,q,vs,righe,n:Math.round(righe.reduce((a,r)=>a+r.v,0)/tot*100)/10};
}
const parola=n=>n>=8.5?'Ottima giornata':n>=7?'Buona giornata':n>=5.5?'Discreta, con margine':'C’è da sistemare qualcosa';
function consigliBase(V){
  const chi=k=>{const v=[...V.vs].sort((a,b)=>b[k]*b.g-a[k]*a.g)[0];return`${v.n} (${nf(v[k]*v.g/100,1)} g)`},o=V.corso?'Nei prossimi pasti':'La prossima volta';
  const T={
    kcal:()=>V.q<1?['Hai mangiato meno del previsto',`Mancano ${nf(V.g.kcal-V.t.kcal)} kcal al tuo obiettivo. Uno spuntino con frutta secca o yogurt aiuta, se avevi fame. Se invece hai dimenticato qualcosa, aggiungilo.`]:['Un po’ sopra l’obiettivo','Non serve saltare pasti per recuperare: domani torna alle porzioni solite. Conta la media della settimana.'],
    p:()=>['Più proteine',`${o} aggiungi una porzione di legumi, pesce, uova, carne magra o yogurt greco.`],
    fi:()=>['Più fibre',`${o} metti una porzione di verdura, un frutto intero o legumi, e scegli pane o pasta integrale.`],
    z:()=>['Zuccheri alti',`Arrivano soprattutto da: ${chi('z')}. Riduci un po’ quella porzione, o alternala con frutta intera.`],
    s:()=>['Grassi saturi alti',`Arrivano soprattutto da: ${chi('s')}. Alternalo con olio d’oliva, pesce o frutta secca.`],
    sale:()=>['Sale alto',`Arriva soprattutto da: ${chi('sale')}. ${o} insaporisci con spezie, limone o erbe e limita salumi e formaggi stagionati.`]};
  return V.righe.filter(r=>r.v<r.max*.8).sort((a,b)=>(b.max-b.v)-(a.max-a.v)).slice(0,3).map(r=>T[r.k]());
}
const firma=d=>of(d).map(([i,o])=>i+Math.round(sumV(o.voci).kcal)).join();
let vista='diario',chiedo='',chiedoErr='';
function drawVoto(){
  const V=voto(day),el=$('voto');
  if(!V){el.innerHTML=`<section><p class="empty">Il voto compare appena segni il primo pasto${day===today()?'':' di questo giorno'}.</p></section>`;return}
  let h='';
  if(V.poco)h=`<section><p class="empty">Per questo giorno hai segnato solo ${nf(V.t.kcal)} kcal, troppo poche per dare un voto sensato. Se hai dimenticato qualche pasto, aggiungilo.</p></section>`;
  else{
    const tips=consigliBase(V),S=items.get('voto-'+day),vecchio=S&&S.firma!==firma(day);
    h=`<div id="vh"><div class="big">${nf(V.n,1)}<small>/10</small></div><p>${V.corso?'Finora':parola(V.n)}<span>${V.corso?'Provvisorio: valuta cosa hai mangiato, non quanto ti manca.':'Calcolato sui tuoi obiettivi.'}</span></p></div>`+
    V.righe.map(r=>`<div class="pt" style="height:${34+r.max*10}px"><i style="background:${col(r.c)};transform:scaleX(${r.v/r.max})"></i><span>${NN[r.k]} ${nf(V.t[r.k],['z','s','sale'].includes(r.k)?1:0)} ${r.k==='kcal'?`su ${nf(r.m)}`:`g, ${r.su?'almeno':'max'} ${nf(r.m,r.k==='sale'?1:0)}`}</span><span><b>${nf(r.v,1)}</b> su ${r.max}</span></div>`).join('')+
    `<section><h2>Come migliorare</h2>${tips.length?tips.map(([a,b])=>`<p class="tip"><b>${esc(a)}</b>${esc(b)}</p>`).join(''):`<p class="tip">${V.corso?'Per ora va tutto bene. Continua così.':'Niente da correggere: tutti i valori sono dove dovrebbero.'}</p>`}
    <h2>Idee sui tuoi piatti</h2>${S?`<p class="tip">${esc(S.bene)}</p>`+S.consigli.map(c=>`<p class="tip"><b>${esc(c.titolo)}</b>${esc(c.testo)}</p>`).join('')+(vecchio?'<p class="note">Da allora hai cambiato il diario.</p>':''):''}
    ${chiedo===day?'<p class="note work">Guardo cosa hai mangiato</p>':(!S||vecchio)?`${S?'':`<p class="note">${cfg.ai} guarda i pasti di questo giorno e propone cambi concreti. ${cfg.ai==='Gemini'?'Conta come una richiesta del tuo limite giornaliero.':'Usa un po’ del tuo credito.'}</p>`}${chiedoErr?`<p class="note">${esc(chiedoErr)}</p>`:''}<button class="go" data-idee>${S?'Aggiorna le idee':'Chiedi a '+cfg.ai}</button>`:''}</section>`;
  }
  const m=monday(day),ds=[0,1,2,3,4,5,6].map(i=>add(m,i)),vv=ds.map(k=>k>today()?null:voto(k)),ok=vv.filter(v=>v&&!v.poco&&!v.corso);
  h+=`<section><h2>Settimana${ok.length>1?`<span>media ${nf(ok.reduce((a,v)=>a+v.n,0)/ok.length,1)}</span>`:''}</h2><div id="vw">${ds.map((k,i)=>`<div><b>${vv[i]&&!vv[i].poco?nf(vv[i].n,1):'–'}</b>${dt(k).toLocaleDateString('it-IT',{weekday:'short'})}</div>`).join('')}</div><p class="note">Il voto è un’indicazione basata su stime, non un giudizio medico.</p></section>`;
  el.innerHTML=h;
}
async function idee(){
  const d=day,V=voto(d);if(!V||V.poco||chiedo)return;chiedo=d;chiedoErr='';draw();const f=firma(d);
  try{
    if(!cfg.k)throw{code:'none'};
    const r=await window.Strati.consigli(cfg.k,cfg.m,`Sei un consulente di buon senso in un diario alimentare italiano. Guarda i pasti del giorno e proponi miglioramenti concreti.
Pasti: ${JSON.stringify(of(d).map(([,o])=>({pasto:o.m,nome:o.nome,ingredienti:o.voci.map(v=>`${v.n} ${v.g} g`)})))}
Totali: ${JSON.stringify(Object.fromEntries(N.map(k=>[k,Math.round(V.t[k]*10)/10])))}. Obiettivi (zuccheri z, saturi s e sale sono massimi): ${JSON.stringify(V.g)}.
${V.corso?'La giornata è ancora in corso: consiglia anche cosa mangiare nei prossimi pasti.':'La giornata è finita: consiglia cosa cambiare la prossima volta.'}
Scrivi in italiano semplice, dando del tu, senza emoji.
- "bene": una frase su una cosa riuscita, vera e specifica.
- "consigli": da 2 a 3. "titolo" di poche parole; "testo" di una o due frasi, legato ai piatti elencati, con sostituzioni o quantità precise.
- Parti da ciò che pesa di più. Non inventare cibi che non ci sono.
- Tono gentile: niente colpe, digiuni, pasti saltati o cibi vietati. Se le calorie sono sotto l'obiettivo non proporre di mangiare meno. Niente diagnosi o integratori.`);
    const c=(Array.isArray(r?.consigli)?r.consigli:[]).slice(0,3).map(x=>({titolo:String(x.titolo||'').slice(0,80),testo:String(x.testo||'').slice(0,400)})).filter(x=>x.testo);
    if(!c.length)throw{};store.put('voto-'+d,{d,firma:f,bene:String(r.bene||'').slice(0,300),consigli:c});
  }catch(e){chiedoErr=ERR[e?.code]||'Le idee non sono arrivate. Riprova.'}
  chiedo='';draw();
}
const mostra=v=>{vista=v;$('diario').hidden=v!=='diario';$('voto').hidden=v!=='voto';$('tD').setAttribute('aria-selected',v==='diario');$('tV').setAttribute('aria-selected',v==='voto');draw()};
$('tD').onclick=()=>mostra('diario');$('tV').onclick=()=>mostra('voto');
const go=d=>{chiedoErr='';day=d>today()?today():d;draw();document.querySelector('main').scrollTop=0};

/* --- stime --- */
let pend=[];
// tabella ufficiale: l'AI sceglie la riga, i valori li mette l'app
const TB=window.TAB||[],TI=new Map(TB.map((r,i)=>[r[0],i+1])),TN=new Map(TB.map(r=>[r[1].toLowerCase(),r])),TK=['kcal','p','c','f','fi','z','s','sale'];
const daTab=(v,r)=>{TK.forEach((k,i)=>{if(r[i+2]!=null)v[k]=r[i+2]});v.t=r[0];delete v.et;return v};
// l'origine di un valore si conserva quando la voce viene importata o ricreata uguale
const origine=(v,s)=>{if(!s)return v;if(TI.has(s.t)){v.t=s.t;delete v.et}else if(s.et===true||s.et==='mano')v.et=s.et;else if(s.et==='web'){v.et='web';v.sito=String(s.sito||'').slice(0,60);if(/^https:\/\//.test(s.url))v.url=String(s.url).slice(0,1500)}return v};
// ciò che manca in tabella si cerca su internet; se non si trova nulla di credibile resta la stima
async function cercaWeb(id){
  const o=items.get(id),da=(o?.voci||[]).map((v,i)=>({i,v})).filter(x=>!x.v.t&&!x.v.et&&x.v.g>0).slice(0,5);if(!da.length)return;
  const no='Non ho trovato valori sicuri: resta la stima.';toast('Cerco i valori su internet');
  let r;try{r=await trova(`Cerca su internet i valori nutrizionali per 100 g (o 100 ml) di questi alimenti: ${JSON.stringify(da.map(x=>({i:x.i,alimento:x.v.n})))}
Preferisci il sito del produttore, poi banche dati nutrizionali. Usa solo numeri letti davvero in una pagina trovata; se non li trovi, "trovato" è false. Non inventare.
Rispondi solo con JSON: {"alimenti":[{"i":0,"trovato":true,"kcal":0,"p":0,"c":0,"f":0,"fi":null,"z":null,"s":null,"sale":null,"url":"https://pagina-usata"}]}
p proteine, c carboidrati, f grassi, fi fibre, z zuccheri, s grassi saturi, sale: grammi per 100 g. null se la pagina non lo riporta.`)}catch(e){return toast(e?.code==='offline'?ERR.offline:e?.code==='quota'?'Il piano gratuito di Gemini non ha permesso la ricerca: resta la stima.':no)}
  const O=items.get(id);if(!O)return;const c=structuredClone(O);let n=0;
  for(const x of Array.isArray(r?.alimenti)?r.alimenti:[]){
    const q=da.find(y=>y.i===x?.i),v=c.voci[x?.i],ok=['kcal','p','c','f'].every(k=>typeof x?.[k]==='number'&&x[k]>=0&&x[k]<=(k==='kcal'?900:100));
    if(!q||x.trovato!==true||!ok||!v||v.n!==q.v.n||v.t||v.et||!/^https:\/\//.test(x.url))continue;
    const e=4*x.p+4*x.c+9*x.f;if(e>x.kcal*1.3+25||x.p+x.c+x.f>102)continue; // numeri che non tornano tra loro
    for(const k of N)if(typeof x[k]==='number'&&x[k]>=0&&x[k]<=(k==='kcal'?900:100))v[k]=x[k];
    let sito=x.sito;if(!sito)try{sito=new URL(x.url).hostname.replace(/^www\./,'')}catch{continue}
    v.z=Math.min(v.z,v.c);v.s=Math.min(v.s,v.f);v.et='web';v.url=String(x.url).slice(0,1500);v.sito=String(sito).slice(0,60);n++;
  }
  if(!n)return toast(no);const giu=cur===id&&dlg.open&&$('fix')&&!dlg.contains(document.activeElement?.closest('input,select'));
  items.set(id,c);put(id,c);draw();if(giu)sheet(id);toast(n===1?'Valori trovati su internet':`Valori di ${n} alimenti trovati su internet`);
}
// abbinamento fatto sul telefono, senza AI: stesso alimento, stesso stato e calorie vicine alla stima; nel dubbio nessuna riga
const VUOTE=new Set('di d da del della dello dei degli al allo alla alle ai all in con e ed o a il la lo i gli le un una'.split(' ')),STATO=new Set(['crud','cott','bollit','griglia','forn','arrost','vapor','padell','fresc','secc','medi','semplic','bianc','stagionat','sgocciolat','grattugiat','semol']),COTTO=new Set(['cott','bollit','griglia','forn','arrost','vapor','padell','brasat','fritt']);
const SIN=[[/\b(spaghetti|penne|fusilli|rigatoni|linguine|bucatini|farfalle|maccheroni|mezze maniche|paccheri|orecchiette|pasta(?! (di|fresca|secca|integrale|senza|ripiena|all|al|e)\b))\b/,'pasta di semola'],[/\bparmigiano\b(?! reggiano)/,'parmigiano reggiano'],[/\bgrana\b(?! padano)/,'grana padano'],[/\b(olio( extra ?vergine| evo)?( d.? ?oliva)?)$/,'olio extravergine d oliva'],[/\buov[oa]\b(?! (soda|sodo))/,'uovo intero'],[/\buova sode\b/,'uovo sodo'],[/^zucchero$/,'zucchero bianco'],[/^mozzarella$/,'mozzarella vaccina'],[/^caffe$/,'caffe espresso'],[/^pane$/,'pane bianco baguette']];
const pezzi=t=>{t=t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9%]+/g,' ').trim();for(const[a,b]of SIN)if(a.test(t)){t=t.replace(a,b);break}return[...new Set(t.split(' ').filter(x=>x&&!VUOTE.has(x)).map(x=>x.length>3?x.replace(/(ch|gh)[ei]$/,m=>m[0]).replace(/i?[aeio]$/,''):x))]};
const TP=TB.map(r=>pezzi(r[1]));
function riga(n,kcal){
  const v=pezzi(n);if(!v.length)return null;let best=null,min=9;
  const cotto=l=>l.some(x=>COTTO.has(x)),crudo=l=>l.includes('crud');
  TB.forEach((r,i)=>{const t=TP[i];if(!t.includes(v[0])||!v.includes(t[0])||cotto(v)&&!cotto(t)||['forn','padell','fritt'].some(x=>v.includes(x)&&!t.includes(x))||crudo(v)&&cotto(t))return;
    if(Math.abs(r[2]-kcal)>Math.max(12,Math.min(r[2],kcal)*.2))return;
    const di=v.filter(x=>!t.includes(x));if(di.some(x=>!STATO.has(x)))return; // una parola in più indica un altro alimento
    const e=[...t.filter(x=>!v.includes(x)),...di],forti=e.filter(x=>!STATO.has(x)).length;if(forti>1)return;
    const p=forti+(e.length-forti)*.2+Math.abs(r[2]-kcal)/1000;if(p<min){min=p;best=r}});
  return best;
}
const perAI=o=>o.voci.map(({t,url,sito,...v})=>({...v,et:!!v.et}));
const fonte=v=>v.t?'tabella Ciqual':v.et==='web'?'da '+(v.sito||'internet'):v.et==='mano'?'inserito a mano':v.et?'dall’etichetta':'stima dell’AI';
const FORMATO=`Rispondi solo con JSON, in questa forma:
{"pasti":[{"giorno":0,"pasto":"colazione|pranzo|cena|spuntino","nome":"Pasta al pomodoro","voci":[{"n":"Spaghetti cotti","et":false,"g":200,"kcal":150,"p":5.3,"c":30,"f":0.9,"fi":1.8,"z":0.6,"s":0.2,"sale":0.01,"col":"limone"}],"dubbio":{"q":"Quanto olio c'era?","o":[{"t":"Un filo","voce":2,"g":5},{"t":"Un cucchiaio","voce":2,"g":10}]}}],"acqua_ml":0,"errore":""}
Regole:
- "voci" sono i singoli ingredienti, compresi quelli nascosti (olio, burro, zucchero, salse, formaggio grattugiato). "g" sono i grammi mangiati (per i liquidi, ml).
- kcal, p (proteine), c (carboidrati senza fibre), f (grassi), fi (fibre), z (zuccheri), s (grassi saturi) e sale sono SEMPRE per 100 g della voce, nello stato indicato (cotto o crudo), con valori realistici. Se la persona dice i grammi di pasta o riso senza precisare, sono a crudo.
- Se manca la quantità usa una porzione italiana normale. Non stimare al ribasso: i condimenti contano.
- "et": true solo se i valori sono letti da un'etichetta in foto o detti dalla persona; in quel caso i valori sono quelli. Altrimenti false.
- "col" è il colore dell'ingrediente, scelto tra: ${Object.keys(PAL).join(', ')}.
- "nome" breve, in italiano, senza quantità. Un pasto per ogni momento della giornata citato; cibi mangiati insieme stanno nello stesso pasto.
- "giorno": 0 per il giorno di riferimento, -1 per il giorno prima, e così via. Mai positivo.
- "dubbio" solo se una quantità incerta sposta di oltre 60 kcal: una domanda breve, 2 o 3 risposte con l'indice della voce (da 0) e i suoi grammi. Altrimenti null.
- "acqua_ml": acqua bevuta, se citata. L'acqua non va tra le voci.
- Se non c'è nulla da mangiare o bere, "pasti" vuoto ed "errore" con una frase breve.`;
const num=(x,max)=>Math.min(max,Math.max(0,Number(x)||0));
function clean(m,base){
  const voci=(Array.isArray(m?.voci)?m.voci:[]).slice(0,30).map(v=>{const o={n:String(v.n||'Ingrediente').slice(0,80),g:Math.round(num(v.g,5000)*10)/10,col:PAL[v.col]?v.col:'pane'};for(const k of N)o[k]=num(v[k],k==='kcal'?900:100);o.z=Math.min(o.z,o.c);o.s=Math.min(o.s,o.f);
    const r=v.et?null:riga(o.n,o.kcal);if(r)daTab(o,r);else if(v.et===true)o.et=true;
    return o});
  if(!voci.length)return null;
  const q=m.dubbio,o=(Array.isArray(q?.o)?q.o:[]).filter(a=>voci[a?.voce]&&a.t).slice(0,3).map(a=>({t:String(a.t).slice(0,40),voce:+a.voce,g:num(a.g,5000)}));
  const n=Math.max(-30,Math.min(0,Math.round(+m.giorno||0)));
  return{d:add(base,n),m:MEALS.includes(m.pasto)?m.pasto:mealNow(),t:Date.now(),nome:String(m.nome||voci[0].n).slice(0,90),voci,dubbio:q?.q&&o.length>1?{q:String(q.q).slice(0,140),o}:null};
}
const ERR={memoria:'Il telefono non mi lascia salvare la chiave. Se sei in navigazione privata, apri Strati dalla sua icona.',none:'Prima collega la tua chiave: tocca «Impostazioni» in alto.',quota:'Hai finito le richieste gratuite di Gemini per ora. Riprova tra un minuto; se non va, il limite giornaliero riparte domattina.',paese:'Google non offre Gemini gratis per questa chiave nel tuo paese.',chiave:'La chiave non è valida o è stata revocata. Controllala nelle impostazioni.',credito:'Questa chiave Claude non ha credito API, che è separato dall’abbonamento. Nelle impostazioni puoi passare a Gemini.',rate_limited:'Troppe richieste, o limite di spesa raggiunto. Riprova tra un po’.',pieno:'Claude è sovraccarico in questo momento. Riprova tra poco.',modello:'La tua chiave non può usare questo modello. Scegline un altro nelle impostazioni.',offline:'Non c’è connessione. Riprova quando torna.'};
async function ask(prompt,{images,signal}={}){if(!cfg.k)throw{code:'none'};return window.Strati.stima(cfg.k,cfg.m,prompt,{images,signal,colori:Object.keys(PAL)})}
const trova=async prompt=>{if(!cfg.k)throw{};return window.Strati.cerca(cfg.k,cfg.m,prompt)};
async function run(p){
  p.err=null;p.ctl=new AbortController();draw();
  try{
    const now=new Date(),oggi=p.d===today();
    const r=await ask(`Sei il motore di un diario alimentare italiano. Stima ingredienti, grammi e valori nutrizionali di ciò che la persona ha mangiato.
Giorno di riferimento: ${dt(p.d).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'})}${oggi?`, sono le ${pad(now.getHours())}:${pad(now.getMinutes())}. Se non dice il momento, deducilo dall'ora`:' (giorno passato)'}.
${p.img?'La foto mostra il piatto o l\'etichetta di un prodotto. Ricava le quantità da piatto, posate e mani come riferimento di scala. ':''}${p.txt?`Parole della persona (forse dettate, con errori di trascrizione): ${JSON.stringify(p.txt.slice(0,3000))}`:''}
${FORMATO}`,{signal:p.ctl.signal,cache:false,...(p.img?{images:p.img}:{})});
    if(p.ctl.signal.aborted)return;
    const out=(Array.isArray(r?.pasti)?r.pasti:[]).slice(0,12).map(m=>clean(m,p.d)).filter(Boolean),w=num(r?.acqua_ml,6000);
    if(!out.length&&!w){p.err=String(r?.errore||'Non ho capito cosa hai mangiato. Prova con altre parole.').slice(0,200);return draw()}
    drop(p);
    out.forEach((o,n)=>{o.t+=n;if(p.img)o.foto=true;put(uid(),o)});if(w)water(w,p.d);
    toast(out.length?`Segnato: ${out.length===1?out[0].nome:out.length+' pasti'}, ${nf(sumV(out.flatMap(o=>o.voci)).kcal)} kcal`:'Acqua segnata');
  }catch(e){if(e?.code==='cancelled')return;p.err=ERR[e?.code]||'La stima non è arrivata. Riprova.';draw()}
}
const drop=p=>{p.ctl?.abort();pend=pend.filter(x=>x!==p);if(p.url)URL.revokeObjectURL(p.url);draw()};
const pendHTML=p=>`<div class="pend ${p.url?'':'t'}">${p.url?`<img src="${p.url}" alt="La tua foto">`:''}<div>${p.txt?`<p>${esc(p.txt)}</p>`:''}${p.err?`<small>${esc(p.err)}</small><div><button class="link" data-retry="${p.id}">Riprova</button><button class="link" data-drop="${p.id}">Togli</button></div>`:`<small class="work">${p.url?'Guardo cosa c’è nel piatto':'Faccio i conti'}</small><button class="link" data-drop="${p.id}">Annulla</button>`}</div></div>`;
function submit(txt,img){const p={id:uid(),d:day,txt,img,url:img?URL.createObjectURL(img):null};pend.unshift(p);mostra('diario');run(p);const m=document.querySelector('main');m.scrollTo({top:Math.max(0,$('list').offsetTop-m.offsetTop-m.clientHeight*.55),behavior:'smooth'})}
async function shrink(f){
  const u=URL.createObjectURL(f);
  try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return await new Promise((a,b)=>c.toBlob(x=>x?a(x):b(),'image/jpeg',.86))}finally{URL.revokeObjectURL(u)}
}
const water=(ml,d=day)=>{const i='acqua-'+d,v=Math.max(0,(items.get(i)?.ml||0)+ml);put(i,{d,ml:v})};

/* --- composizione: testo, foto, voce --- */
const say=t=>{$('say').textContent=t||'';$('say').hidden=!t};
const sync=()=>{const h=!!$('txt').value.trim()&&!rec;$('send').hidden=!h;$('mic').hidden=h};
// nell'app Claude le pagine non ricevono il microfono: lì si usa la dettatura della tastiera
const iosApp=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!/Safari\//.test(navigator.userAgent)&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches;
let rec=null,noVoice=iosApp;try{noVoice||=localStorage.stratiTastiera==='1'}catch{}
$('txt').oninput=()=>{say();sync()};
$('comp').onsubmit=e=>{e.preventDefault();if(rec)return rec.stop();const v=$('txt').value.trim();if(!v)return;$('txt').value='';$('txt').blur();say();sync();submit(v)};
$('pic').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const v=$('txt').value.trim();try{const b=await shrink(f);$('txt').value='';sync();submit(v,b)}catch{toast('Non riesco ad aprire questa foto. Provane un’altra.')}};
const keyb=()=>{noVoice=true;$('txt').focus();say('Tocca il microfono in basso sulla tastiera e parla. Poi premi la freccia per inviare.')};
// il permesso appena concesso ricarica la pagina: ricordo il rifiuto solo se la pagina resta aperta
const noMic=()=>{keyb();say('Qui il microfono non è disponibile. Tocca il campo e usa il microfono in basso sulla tastiera.');setTimeout(()=>{try{localStorage.stratiTastiera='1'}catch{}},5000)};
$('mic').onclick=()=>{
  if(rec)return rec.stop();
  const R=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!R||noVoice)return keyb();
  let heard='',bad='',quiet;const r=rec=new R();r.lang='it-IT';r.interimResults=true;r.continuous=true;
  const hush=ms=>{clearTimeout(quiet);quiet=setTimeout(()=>{r.stop();quiet=setTimeout(()=>{if(rec===r){bad=bad||'service';r.onend()}},1500)},ms)};
  r.onresult=e=>{heard=[...e.results].map(x=>x[0].transcript.trim()).join(' ');$('txt').value=heard;hush(2600)};
  r.onerror=e=>{bad=e.error};
  r.onend=()=>{if(rec!==r)return;clearTimeout(quiet);rec=null;$('mic').classList.remove('on');$('mic').setAttribute('aria-label','Detta');say();
    if(heard.trim()){$('txt').value='';submit(heard.trim())}else if(/not-allowed|service|capture|language/.test(bad))noMic();else say('Non ho sentito niente. Tocca il microfono e riprova.');sync()};
  try{r.start();$('mic').classList.add('on');$('mic').setAttribute('aria-label','Ho finito');say('Ti ascolto. Tocca di nuovo quando hai finito.');hush(9000)}catch{rec=null;noMic()}
};

/* --- avviso con annulla --- */
let tt;function toast(t,l,f){const e=$('toast');e.children[0].textContent=t;const b=e.children[1];b.hidden=!l;b.textContent=l||'';b.onclick=()=>{e.classList.remove('on');f?.()};e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),l?6000:3200)}

/* --- scheda del pasto --- */
const dlg=$('dlg'),open=()=>{if(!dlg.open)dlg.showModal()};let cur=null;
const save=o=>{items.set(cur,o);put(cur,o);draw();sheet(cur)};
function sheet(i){
  const o=items.get(i);if(!o)return dlg.close();cur=i;const s=sumV(o.voci);
  dlg.innerHTML=`<div class="dh"><h2>${esc(o.nome)}</h2><button class="link" data-x>Chiudi</button></div>
  <div class="tot">${N.map(k=>`<div>${NN[k]}<b>${nf(s[k],k==='kcal'?0:1)}${k==='kcal'?'':' g'}</b></div>`).join('')}</div>
  ${o.voci.map((v,n)=>`<div class="ing"><u style="background:${col(v.col)}"></u><button class="nm" data-ed="${n}">${esc(v.n)}<small>${nf(v.kcal*v.g/100)} kcal, ${fonte(v)}</small></button><div class="step"><button data-st="${n}" data-by="-1" aria-label="Meno ${esc(v.n)}">−</button><input id="g${n}" data-g="${n}" inputmode="decimal" value="${nf(v.g,1).replace(/\./g,'')}" aria-label="Grammi di ${esc(v.n)}"><button data-st="${n}" data-by="1" aria-label="Più ${esc(v.n)}">+</button></div></div>`).join('')}
  <p class="note">Quantità in grammi. Tocca un nome per cambiarne i valori o scegliere un altro alimento dalla tabella.${o.foto?' Stima da foto: olio e condimenti sono la parte più incerta.':''}</p>
  <form id="fixf"><input id="fix" placeholder="Correggi a parole: era senza burro" aria-label="Correggi a parole" enterkeyhint="send"><p class="note" id="fixs" role="status" hidden></p></form>
  <div class="f" style="margin-top:12px"><label>Pasto<select id="mm">${MEALS.map(m=>`<option value="${m}" ${m===o.m?'selected':''}>${MN[m]}</option>`).join('')}</select></label><label>Giorno<input type="date" id="md" value="${o.d}" max="${today()}"></label></div>
  <div class="acts"><button class="link" data-new>Aggiungi ingrediente</button>${o.voci.some(v=>!v.t&&!v.et)?'<button class="link" data-web>Cerca stime su internet</button>':''}<button class="link" data-rep>Ripeti oggi</button><button class="link" data-del>Elimina</button></div>`;
  open();
}
function editV(n){
  const o=cur&&items.get(cur),v=o?.voci[n]||{n:'',g:100};
  dlg.innerHTML=`<div class="dh"><h2>${o?.voci[n]?'Modifica valori':'A mano'}</h2><button class="link" data-x>Chiudi</button></div><form id="vf" class="f"><label class="w">Nome<input id="vn" list="tl" value="${esc(v.n)}" required maxlength="80" autocomplete="off" placeholder="Scrivi e scegli dalla tabella"><datalist id="tl">${TB.map(r=>`<option value="${esc(r[1])}">`).join('')}</datalist></label><label class="w">Grammi mangiati<input id="vg" inputmode="decimal" value="${String(v.g).replace('.',',')}" required></label><p class="note w" style="margin:0"><span id="vs"></span> <a id="vl" target="_blank" rel="noopener noreferrer" hidden></a></p>${N.map(k=>`<label>${NN[k]}${k==='kcal'?' (kcal)':' (g)'}<input id="v${k}" inputmode="decimal" value="${v[k]!=null?String(v[k]).replace('.',','):''}"></label>`).join('')}<button class="go w">Salva</button></form>${o?.voci.length>1&&o.voci[n]?`<button class="link" data-rm="${n}">Togli questo ingrediente</button>`:''}`;
  open();
  let T=v.t,et=v.et;const leggo=()=>Object.fromEntries(N.map(k=>[k,pn($('v'+k).value,k==='kcal'?900:100)]));let base=leggo();
  const dico=()=>{const r=T&&TB[TI.get(T)-1],m=r?N.filter(k=>r[TK.indexOf(k)+2]==null).map(k=>NN[k].toLowerCase()):[];$('vl').hidden=!!r||!$('vn').value.trim();$('vl').textContent=et==='web'&&v.url?'Apri la pagina usata':'Cerca i valori su Google';$('vl').href=et==='web'&&v.url?v.url:'https://www.google.com/search?q='+encodeURIComponent($('vn').value.trim()+' valori nutrizionali 100 g');$('vs').textContent='Valori per 100 g'+(r?`, dalla tabella Ciqual: ${r[1]}.${m.length?` Non presenti in tabella: ${m.join(', ')}.`:''}`:et==='web'?', trovati su internet.':n!=null&&v.n&&!et?', stimati dall’AI.':', come sull’etichetta.')};dico();
  $('vn').oninput=()=>{const r=TN.get($('vn').value.trim().toLowerCase());if(!r)return dico();TK.forEach((k,i)=>{$('v'+k).value=r[i+2]==null?'':String(r[i+2]).replace('.',',')});T=r[0];et=undefined;base=leggo();dico()};
  $('vf').onsubmit=e=>{e.preventDefault();const w={n:$('vn').value.trim(),g:pn($('vg').value,5000),col:v.col||'pane',...leggo()};if(N.some(k=>w[k]!==base[k])||n==null&&!T)w.et='mano';else if(T)w.t=T;else if(et)origine(w,v);
    if(o){const c=structuredClone(o);n==null?c.voci.push(w):c.voci[n]=w;c.dubbio=null;save(c)}else{put(uid(),{d:day,m:mealNow(),t:Date.now(),nome:w.n,voci:[w],dubbio:null});dlg.close()}};
}
const pn=(s,m)=>num(String(s).replace(',','.'),m);
const again=o=>{const i=uid(),c=structuredClone(o);Object.assign(c,{d:today(),t:Date.now(),m:mealNow(),dubbio:null});put(i,c);toast(`Segnato: ${c.nome}`,'Annulla',()=>del(i))};

/* --- obiettivi --- */
const GF=['kcal','p','c','f','fi','z','s','sale'];
function calc(u){
  const bmr=10*u.peso+6.25*u.alt-5*u.eta+(u.sesso==='m'?5:-161),tdee=bmr*u.att;let k=tdee*(u.fine==='meno'?.85:u.fine==='piu'?1.1:1);
  k=Math.round(Math.max(k,u.sesso==='m'?1500:1200)/10)*10;const p=Math.round(u.peso*(u.fine==='pari'?1.2:1.6)),f=Math.round(k*.3/9);
  return{kcal:k,p,f,c:Math.max(0,Math.round((k-p*4-f*9)/4)),fi:25,z:Math.round(k*.15/4),s:Math.round(k*.1/9),sale:5};
}
function goalsSheet(){
  const g=goal(),u=prof?.u||{},sel=(i,l,o,v)=>`<label class="${o.length>2?'w':''}">${l}<select id="${i}">${o.map(([a,b])=>`<option value="${a}" ${String(v)===String(a)?'selected':''}>${b}</option>`).join('')}</select></label>`,inp=(i,l,v)=>`<label>${l}<input id="${i}" inputmode="decimal" value="${v??''}"></label>`;
  dlg.innerHTML=`<div class="dh"><h2>Obiettivi</h2><button class="link" data-x>Chiudi</button></div>
  <form id="cf" class="f">${sel('us','Sesso',[['m','Uomo'],['f','Donna']],u.sesso)}${inp('ue','Età',u.eta)}${inp('ua','Altezza (cm)',u.alt)}${inp('up','Peso (kg)',u.peso)}
  ${sel('ut','Movimento',[[1.2,'Quasi sempre seduto'],[1.375,'1-3 allenamenti a settimana'],[1.55,'3-5 allenamenti'],[1.725,'Tutti i giorni']],u.att)}${sel('uf','Vorrei',[['pari','Mantenere il peso'],['meno','Dimagrire piano'],['piu','Mettere massa']],u.fine)}<button class="go w" style="margin:0">Calcola</button><p class="note w" id="cn" role="status" style="margin:0">${prof?'':'Finché non li calcoli, uso valori medi da 2.000 kcal.'}</p></form>
  <form id="gf" class="f" style="margin-top:22px">${GF.map(k=>inp('o'+k,NN[k]+(k==='kcal'?' (kcal)':['z','s','sale'].includes(k)?' max (g)':' (g)'),String(g[k]).replace('.',','))).join('')}<button class="go w" style="margin:0">Salva obiettivi</button></form>
  <div class="acts"><button class="link" data-man>Inserisci un alimento a mano</button></div>
  <p class="note">Formula di Mifflin-St Jeor per l’energia; fibre, zuccheri, saturi e sale seguono i riferimenti italiani per adulti (LARN). Le stime dei piatti sono approssimate e non sostituiscono un medico o un dietista. Le foto servono solo alla stima e non vengono salvate nel diario.</p>`;
  open();let U=prof?.u||null;
  $('cf').onsubmit=e=>{e.preventDefault();const x={sesso:$('us').value,eta:pn($('ue').value,120),alt:pn($('ua').value,250),peso:pn($('up').value,400),att:+$('ut').value,fine:$('uf').value};
    if(x.eta<18){$('cn').textContent=x.eta?'Il calcolo vale dai 18 anni in su. Prima, chiedi al pediatra o al medico.':'Mi serve l’età.';return}
    if(x.alt<120||x.peso<30){$('cn').textContent='Controlla altezza in centimetri e peso in chili.';return}
    if(x.fine==='meno'&&x.peso/(x.alt/100)**2<18.5){$('cn').textContent='Con questo peso e questa altezza non propongo un calo. Parlane con il tuo medico.';return}
    U=x;const c=calc(x);for(const k of GF)$('o'+k).value=String(c[k]).replace('.',',');$('cn').textContent=`${nf(c.kcal)} kcal al giorno. Ritocca i numeri se vuoi, poi salva.`};
  $('gf').onsubmit=e=>{e.preventDefault();const g={};for(const k of GF)g[k]=pn($('o'+k).value,k==='kcal'?9000:1500)||DEF[k];const p={g,u:U};prof=p;ready.then(()=>store.prof(p));dlg.close();draw();toast('Obiettivi salvati')};
}
/* --- impostazioni: chiave, modello, backup --- */
const day_=/^\d{4}-\d\d-\d\d$/;
function merge(txt){
  const L=JSON.parse(txt);if(!L||typeof L.items!=='object'||!L.items)throw 0;let n=0;
  for(const[i,o]of Object.entries(L.items)){if(!o||!day_.test(o.d))continue;
    if(i.startsWith('acqua-')){items.set('acqua-'+o.d,{d:o.d,ml:num(o.ml,20000)});continue}
    const c=clean({voci:o.voci,nome:o.nome,pasto:o.m,dubbio:o.dubbio},o.d);if(!c)continue;c.t=num(o.t,9e15);c.voci.forEach((v,j)=>origine(v,o.voci[j]));if(o.foto)c.foto=true;items.set(i.slice(0,60),c);n++}
  const g=L.prof?.g;if(g&&!prof){const u=L.prof.u;prof={g:Object.fromEntries(GF.map(k=>[k,num(g[k],9000)||DEF[k]])),u:u?{sesso:u.sesso==='f'?'f':'m',eta:num(u.eta,120),alt:num(u.alt,250),peso:num(u.peso,400),att:num(u.att,2)||1.2,fine:['meno','piu'].includes(u.fine)?u.fine:'pari'}:null}}
  save_();return n;
}
function setSheet(M=cfg.m){
  const G=chi(M)==='Gemini',K=leggi(posto(M));
  cur=null;
  dlg.innerHTML=`<div class="dh"><h2>Impostazioni</h2><button class="link" data-x>Chiudi</button></div>
  <h3>Chi stima i piatti</h3>
  <form id="kf" class="f"><label class="w">Servizio<select id="am"><option value="gemini-helium">Gemini, gratis con limiti</option><option value="claude-opus-5-6">Claude Opus 5.6, a pagamento</option><option value="claude-sonnet-5-6">Claude Sonnet 5.6, a pagamento</option></select></label>
  ${K?`<p class="ok w"><b>Chiave ${chi(M)} collegata</b>Finisce con ${esc(K.slice(-4))}. Non devi reinserirla.</p>`:G?`<ol class="w"><li>Apri <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> ed entra con il tuo account Google.</li><li>Crea una chiave e copiala con il pulsante.</li><li>Incollala qui. Non attivare la fatturazione.</li></ol>`:`<ol class="w"><li>Entra su <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">platform.claude.com</a> e aggiungi credito. L’abbonamento a Claude non vale qui.</li><li>Imposta un limite di spesa mensile basso.</li><li>Crea una chiave solo per Strati e incollala qui.</li></ol>`}
  <label class="w">${K?'Cambia chiave':'Chiave '+chi(M)}<input id="ak" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${K?'Lascia vuoto per tenere questa':G?'Incolla la chiave di Google':'sk-ant-…'}"></label>
  <button class="go w" style="margin:0">Salva e prova</button><p class="note w" id="kn" role="status" style="margin:0">La chiave resta su questo telefono e viene mandata solo a ${G?'Google':'Anthropic'}, insieme a foto e testi da stimare.${G?' Con il piano gratuito Google può usarli per migliorare i suoi prodotti: evita foto con persone o documenti.':''}</p></form>
  ${K?`<button class="link" data-kdel="${posto(M)}">Togli la chiave da questo telefono</button>`:''}
  <h3>Valori nutrizionali</h3><p class="note" style="margin:0">Dalla <a href="https://doi.org/10.5281/zenodo.17550133" target="_blank" rel="noopener">tabella Ciqual 2025</a> di Anses, l’agenzia francese per la sicurezza alimentare, licenza CC BY 4.0. Nomi tradotti e selezione di Strati. Il resto è una stima dell’AI, che puoi cercare su internet dal pasto: lo leggi sotto ogni ingrediente.</p>
  <h3>Diario</h3><p class="note" style="margin:0">Il diario sta solo su questo telefono. Se elimini l’app dalla schermata Home lo perdi, quindi salva una copia ogni tanto.</p>
  <button class="go" data-exp>Salva una copia</button>
  <form id="bf" style="margin-top:18px"><label class="note">Importa: incolla qui il diario copiato<textarea id="kb"></textarea></label><button class="go" style="margin-top:8px">Importa</button></form>
  <label class="note" style="display:block">Oppure scegli il file di una copia<input type="file" id="bi" accept=".json,application/json" style="display:block;margin-top:8px;font-size:16px"></label><p class="note" id="bn" role="status"></p><p class="note" id="st"></p>`;
  (async()=>{const app=navigator.standalone||matchMedia("(display-mode: standalone)").matches,p=await navigator.storage?.persisted?.().catch(()=>null);if($("st"))$("st").textContent=`Versione 7, aperta ${app?"come app":"nel browser"}, memoria ${p?"protetta":"non protetta"}, ${[...items.values()].filter(o=>o.voci).length} pasti salvati.${window.Strati?.tempo?` Ultima risposta di Gemini: ${Strati.tempo.s} s${Strati.tempo.riserva?", modello di riserva":""}.`:""}${app?"":" Quello che salvi qui non compare nell’app sulla schermata Home."}`})();
  $('am').value=M;if(!$('am').value)$('am').selectedIndex=0;$('am').onchange=e=>setSheet(e.target.value);open();
  $('kf').onsubmit=async e=>{e.preventDefault();const m=$('am').value,k=$('ak').value.trim()||leggi(posto(m)),t=$('kn'),b=e.target.querySelector('button');if(!k)return t.textContent='Incolla la chiave.';if(G===k.startsWith('sk-'))return t.textContent=G?'Questa non è una chiave di Google. Copiala da Google AI Studio.':'Questa non è una chiave di Claude: deve iniziare con sk-ant-.';
    b.disabled=true;t.textContent='Provo la chiave';try{await window.Strati.prova(k,m);mem[posto(m)]=k;mem.stratiModello=m;await scrivi(posto(m),k);await scrivi('stratiModello',m);dlg.close();draw();toast(chi(m)+' è collegato')}catch(x){t.textContent=ERR[x?.code]||'Non sono riuscito a provarla. Riprova.'}b.disabled=false};
  const imp=x=>{try{const n=merge(x);$('bn').textContent=n===1?'Importato 1 pasto.':`Importati ${n} pasti.`;$('kb').value=''}catch{$('bn').textContent='Non riconosco questa copia del diario.'}};
  $('bf').onsubmit=e=>{e.preventDefault();if($('kb').value.trim())imp($('kb').value)};
  $('bi').onchange=async e=>{const f=e.target.files[0];if(f)imp(await f.text())};
}
async function backup(){
  const f=new File([JSON.stringify({items:Object.fromEntries(items),prof})],`strati-${today()}.json`,{type:'application/json'});
  if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
$('set').onclick=()=>setSheet();$('goals').onclick=goalsSheet;$('wp').onclick=()=>water(250);$('wm').onclick=()=>water(-250);

/* --- tocchi --- */
document.addEventListener('click',e=>{
  if(e.target===dlg)return dlg.close();
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.d)go(d.d);else if(d.w)go(add(day,+d.w));else if(d.open)sheet(d.open);
  else if(d.ex){$('txt').value='';submit(d.ex)}
  else if(d.again)again(items.get(d.again));
  else if(d.retry)run(pend.find(p=>p.id===d.retry));else if(d.drop)drop(pend.find(p=>p.id===d.drop));
  else if(d.ans){const c=structuredClone(items.get(d.ans)),a=c.dubbio?.o[d.n];if(a)c.voci[a.voce].g=a.g;c.dubbio=null;items.set(d.ans,c);put(d.ans,c);draw()}
  else if('x'in d)dlg.close();
  else if('idee'in d)idee();else if('set'in d)setSheet();else if('exp'in d)backup();
  else if('kdel'in d){delete mem[d.kdel];scrivi(d.kdel,null).catch(()=>{});dlg.close();draw();toast('Chiave tolta')}
  else if('man'in d){cur=null;editV()}
  else if(cur&&items.has(cur)){const o=items.get(cur),c=structuredClone(o);
    if(d.st){const v=c.voci[d.st],s=v.g>=50?10:v.g>=15?5:1;v.g=Math.max(0,Math.round(v.g+s*d.by));c.dubbio=null;save(c)}
    else if(d.ed)editV(+d.ed);else if('new'in d)editV(null);else if('web'in d)cercaWeb(cur);
    else if(d.rm){c.voci.splice(+d.rm,1);c.dubbio=null;save(c)}
    else if('rep'in d){dlg.close();again(o)}
    else if('del'in d){const i=cur;dlg.close();del(i);toast(`Eliminato: ${o.nome}`,'Annulla',()=>put(i,o))}}
});
dlg.addEventListener('change',e=>{const o=cur&&items.get(cur);if(!o)return;const c=structuredClone(o);
  if(e.target.dataset.g){c.voci[e.target.dataset.g].g=pn(e.target.value,5000);c.dubbio=null;save(c)}
  else if(e.target.id==='mm'){c.m=e.target.value;save(c)}else if(e.target.id==='md'&&e.target.value&&e.target.value<=today()){c.d=e.target.value;save(c)}});
dlg.addEventListener('submit',async e=>{if(e.target.id!=='fixf')return;e.preventDefault();const t=$('fix').value.trim(),i=cur,s=$('fixs');if(!t||$('fix').disabled)return;
  const o=items.get(i),say=x=>{if(s.isConnected){s.textContent=x;s.hidden=!x;s.classList.toggle('work',x==='Rifaccio i conti')}};$('fix').disabled=true;say('Rifaccio i conti');
  try{const r=await ask(`Correggi questa voce di un diario alimentare italiano.\nVoce attuale: ${JSON.stringify({pasto:o.m,nome:o.nome,voci:perAI(o)})}\nCorrezione della persona: ${JSON.stringify(t.slice(0,1000))}\nRestituisci un solo pasto, completo e corretto. Lascia invariato ciò che la correzione non tocca. "dubbio" null.\n${FORMATO}`,{cache:false});
    const n=clean(r?.pasti?.[0],o.d);if(!n)throw{};n.voci.forEach(v=>{const s=o.voci.find(x=>x.n===v.n);if(s&&!v.t&&Math.abs(s.kcal-v.kcal)<1)origine(v,s)});const now=items.get(i);if(!now)return;const c={...now,nome:n.nome,voci:n.voci,m:n.m,dubbio:null};items.set(i,c);put(i,c);draw();if(dlg.open&&cur===i&&s.isConnected)sheet(i);toast('Corretto','Annulla',()=>put(i,o))}
  catch(x){say(ERR[x?.code]||'Non sono riuscito a correggere. Riprova.');if(s.isConnected)$('fix').disabled=false}});
dlg.addEventListener('close',()=>{cur=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;const T=today();if(T!==lastToday){if(day===lastToday)day=T;lastToday=T}draw()});

sync();draw();
if('serviceWorker'in navigator){
  // quando arriva una versione nuova si ricarica da sola, ma mai mentre stai facendo qualcosa
  let nuova=false;const prima=!!navigator.serviceWorker.controller,cambia=()=>{if(nuova&&!dlg.open&&!pend.length&&!rec&&!chiedo&&!$('txt').value)location.reload()};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(prima){nuova=true;cambia()}});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden){cambia();r.update().catch(()=>{})}})).catch(()=>{});
}
}
