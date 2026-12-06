// ===== roulette-core.js：土台 =====
// 設定（金額・当たりやすさ items、テーマ TH）、状態、盤面の描画、音、紙吹雪、共通の結果表示 award()、上のメニュー切り替え。
// 金額や確率を変えたいときは、このファイルの先頭の items を直します。

const $ = id => document.getElementById(id), R = a => a[Math.random() * a.length | 0];
const items = [   // ルーレット用。t=表示, w=本当の当たりやすさ（0=見せかけだけで絶対に出ない）
  {t:"10000円", w:0},  {t:"1000円", w:1}, {t:"100円", w:33},  {t:"5000円", w:0},
  {t:"もう一回", w:33}, {t:"7777円", w:0}, {t:"100円", w:33}, {t:"3000円", w:0},
];
// ===== ゲームごとの賞金表（むずかしさに合わせて変える） =====
// 基本の金額は上の items と同じ。やさしい遊びは「0円」も入れて、あたりすぎないようにしてある。
// t=金額  w=本当の当たりやすさ（0=見せかけだけ）  k=スロットの絵柄の組み合わせ  role=チンチロの役  f/m=おみくじの運勢と一言
const GAMES = {
  wheel:{ level:"ふつう", table:items },
  slot:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,k:"t0"},{t:"7777円",w:0,k:"t1"},{t:"5000円",w:0,k:"t2"},{t:"3000円",w:0,k:"t3"},{t:"1000円",w:0,k:"t4"},
    {t:"100円",w:48,k:"pair"},{t:"0円",w:30,k:"none"},{t:"もう一回",w:10,k:"again"}]},
  card:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0},{t:"5000円",w:0},{t:"1000円",w:1},{t:"100円",w:50},{t:"0円",w:30},{t:"もう一回",w:10}]},
  gara:{ level:"ふつう", table:[
    {t:"10000円",w:0},{t:"7777円",w:0},{t:"5000円",w:0},{t:"3000円",w:0},{t:"1000円",w:1},{t:"100円",w:50},{t:"0円",w:20},{t:"もう一回",w:20}]},
  kuji:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,f:"超大吉",m:"…これは出ません（出たらすごい）"},
    {t:"7777円",w:0,f:"ラッキー吉",m:"7が並ぶ日。でも今日は並びません"},
    {t:"5000円",w:0,f:"大吉",m:"今日の運を使い切った。明日は気をつけよう"},
    {t:"3000円",w:0,f:"中吉",m:"ガチャを回さずに貯金すると吉"},
    {t:"1000円",w:1,f:"吉",m:"友達にジュースをおごれる日"},
    {t:"100円",w:50,f:"小吉",m:"自販機の下に小銭の予感"},
    {t:"0円",w:30,f:"凶",m:"財布を探せば出てくる。たぶん"},
    {t:"もう一回",w:10,f:"もう一回",m:"もう一度ひこう"}]},
  dice:{ level:"むずかしい（役をそろえる）", table:[
    {t:"10000円",w:0,role:"pinzoro"},{t:"7777円",w:0,role:"zorome"},{t:"5000円",w:0,role:"shigoro"},{t:"3000円",w:1,role:"me6"},
    {t:"1000円",w:3,role:"me45"},{t:"100円",w:30,role:"me123"},{t:"0円",w:35,role:"hifumi"},{t:"もう一回",w:30,role:"menashi"}]},
};
const yenOf=x=>parseInt(x.t)||0;                                             // 金額の数字
const jp=tb=>tb.reduce((a,x)=>yenOf(x)>yenOf(a)?x:a,tb[0]);                    // いちばん大きい賞金（見せかけの大当たり）
const rnd=n=>1+Math.random()*n|0, shuf=a=>{ const b=a.slice(); for(let i=b.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [b[i],b[j]]=[b[j],b[i]]; } return b; };
const N = items.length, A = 360 / N, rad = d => d * Math.PI / 180;
const TH = {
  casino:{title:"ロイヤル お小遣いカジノ", sym:["7","◆","♠","♥","♣"], conf:["#d9b86c","#f1dca0","#fff6dc","#b8923f"]},
  wa:{title:"お年玉 福引き大会", sym:["福","寿","鶴","松","梅"], conf:["#b3202a","#fff8ea","#d4a437","#1f3a5f"]},
};
let theme = "casino", mode = "wheel", rot = 0, busy = false, spins = 0, total = 0, secret = false;
const MN={wheel:"ルーレット",slot:"スロット",card:"カード",gara:"ガラポン",kuji:"おみくじ",dice:"チンチロ"}; let last=null;

// ---------- 見た目の切り替え ----------
function setTheme(t){ if(!TH[t]) t="wa"; theme=t; document.body.dataset.theme=t; $("ttl").textContent=TH[t].title;
  document.querySelectorAll("[data-th]").forEach(b=>b.classList.toggle("on",b.dataset.th===t)); if($("thseg")) $("thseg").style.setProperty("--i",t==="wa"?0:1); draw(); renderPay(); }
function setMode(m){ if(busy||!GAMES[m])return; mode=m;
  document.querySelectorAll("[data-m]").forEach(b=>b.classList.toggle("on",b.dataset.m===m));
  ["wheel","slot","card","gara","kuji","dice"].forEach(x=>$("p-"+x).hidden = x!==m); $("res").textContent=""; if(m==="card")resetCards(); { const k=["wheel","slot","card","gara","kuji","dice"].indexOf(m); $("seg").style.setProperty("--c",k%3); $("seg").style.setProperty("--r",k/3|0); } renderPay(); }
document.querySelectorAll("[data-th]").forEach(b=>b.onclick=()=>setTheme(b.dataset.th));
document.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>setMode(b.dataset.m));
function lock(b){ busy=b; document.querySelectorAll(".btn").forEach(x=>x.disabled=b); }   // 確定モードなら演出も流す

// ---------- 盤面 ----------
const stage=$("stage"), cv=$("wheel"), ctx=cv.getContext("2d");
for(let k=0;k<24;k++){ const b=document.createElement("span"); b.className="b";
  b.style.transform=`rotate(${k*15}deg) translateY(calc(var(--r) * -1))`; stage.appendChild(b); }
function colors(i){   // [塗り, 文字]
  const t=items[i].t;
  if(i===0) return ["#e3c777","#2a1c00"];
  if(theme==="casino"){ if(t==="0円") return ["#0f5a40","#f3ead7"]; return i%2?["#14141a","#ead9a8"]:["#7e1626","#f3ead7"]; }
  if(t==="もう一回") return ["#1f3a5f","#fff8ea"];
  return i%2?["#fbf3e2","#8a1520"]:["#b3202a","#fff8ea"];
}
function draw(){
  cv.width=cv.height=600;
  items.forEach((it,i)=>{ const [bg,fg]=colors(i);
    ctx.beginPath(); ctx.moveTo(300,300); ctx.arc(300,300,300,rad(i*A),rad((i+1)*A)); ctx.closePath();
    ctx.fillStyle=bg; ctx.fill(); ctx.lineWidth=theme==="wa"?5:3; ctx.strokeStyle=theme==="wa"?"#3a2a20":"#d9b86c"; ctx.stroke();
    ctx.save(); ctx.translate(300,300); ctx.rotate(rad((i+.5)*A)); ctx.textAlign="right"; ctx.textBaseline="middle";
    ctx.fillStyle=fg; ctx.font=(i===0?"bold 44px":"bold 38px")+(theme==="wa"?" 'Yomogi','Hiragino Maru Gothic ProN',sans-serif":" 'Shippori Mincho','Yu Mincho','Hiragino Mincho ProN',serif");
    ctx.fillText(it.t,275,0); ctx.restore(); });
}
document.fonts.ready.then(draw);

// ---------- 音（控えめなベル音） ----------
let ac;
function beep(f,d,type="sine",v=.07,when=0){ if(sound.muted||!ac)return;
  const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime+when; o.type=type; o.frequency.value=f;
  g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(.001,t+d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t+d); }
const audio=()=>{ ac=sound.getContext(); };
const koto=(f,w=0)=>{ beep(f,.9,"triangle",.1,w); beep(f*2,.4,"sine",.04,w); };           // 琴
const chime=n=>[587,784,880,1175,1568].slice(0,n||5).forEach((f,k)=>koto(f,k*.1));
const don=(w=0)=>{ beep(110,.45,"sine",.25,w); beep(68,.55,"sine",.2,w); };               // 太鼓
const suzu=(w=0)=>{ beep(3136,.5,"sine",.05,w); beep(4186,.35,"sine",.03,w+.02); };       // 鈴
const fanfare=()=>{ don(); chime(); suzu(.5); };
const sad=()=>{ beep(150,.6,"sine",.16); beep(98,.8,"sine",.14,.25); };
$("mute").onclick=e=>{ sound.muted=!sound.muted; e.currentTarget.classList.toggle("off",sound.muted); };

// ---------- 紙吹雪（金の細片） ----------
const cf=$("cf"), cx=cf.getContext("2d"); let ps=[], run=false;
const fit=()=>{ cf.width=innerWidth; cf.height=innerHeight; }; fit(); addEventListener("resize",fit);
function kick(){ if(!run){ run=true; loop(); } }
function confetti(n){ for(let k=0;k<n;k++) ps.push({x:innerWidth/2,y:innerHeight*.45,vx:(Math.random()-.5)*16,vy:-Math.random()*17-4,
    w:Math.random()*5+3,h:Math.random()*9+5,a:Math.random()*6,c:R(TH[theme].conf)}); kick(); }
function fireworks(n){ for(let b=0;b<n;b++) setTimeout(()=>{                    // 花火：円形に広がる光の粒
  const x=(.15+Math.random()*.7)*innerWidth, y=(.12+Math.random()*.28)*innerHeight, c=R(TH[theme].conf);
  beep(170+Math.random()*80,.3,"triangle",.1);
  for(let k=0;k<46;k++){ const a=k/46*6.283, v=3+Math.random()*4; ps.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,w:3,h:3,a:0,c,l:70}); }
  kick(); },b*380); }
function fuku(n){ for(let k=0;k<n;k++){ const e=document.createElement("span"), z=24+Math.random()*22;   // 「福」などの文字が降る
  e.className="p"; e.textContent=R(["福","寿","春","吉"]);
  e.style.cssText=`left:${Math.random()*92}vw;font-size:${z}px;color:${Math.random()<.5?"#d4a437":"#b3202a"};font-weight:800;animation-iteration-count:1;--dx:${Math.random()*60-30}px;animation-duration:${4+Math.random()*3}s;animation-delay:${Math.random()*1.5}s`;
  document.body.appendChild(e); setTimeout(()=>e.remove(),9500); } }
function loop(){ cx.clearRect(0,0,cf.width,cf.height); ps=ps.filter(p=>p.y<cf.height+20&&!(p.l<=0));
  ps.forEach(p=>{ const fw=p.l!==undefined; p.vy+=fw?.06:.3; p.x+=p.vx; p.y+=p.vy; p.vx*=fw?.97:.99; if(fw){ p.vy*=.97; p.l--; } p.a+=.15;
    cx.save(); cx.globalAlpha=fw?Math.max(p.l/70,0):1; cx.translate(p.x,p.y); cx.rotate(p.a); cx.fillStyle=p.c; cx.fillRect(-p.w/2,-p.h/2,p.w,p.h); cx.restore(); });
  if(ps.length) requestAnimationFrame(loop); else run=false; }

// ---------- 共通：抽選と結果表示 ----------
function pick(tb=items){   // 賞金表 tb から1つ選ぶ（戻り値は番号）
  const top=tb.indexOf(jp(tb));
  const ws=tb.map((x,k)=>secret&&k===top?1e6:mod==="sweet"&&yenOf(x)>=1000&&yenOf(x)<=5000?Math.max(x.w,4):x.w);   // 確定=最大賞金 / ちょいあま=1000〜5000円を出やすく
  let r=Math.random()*ws.reduce((a,b)=>a+b,0);
  for(let i=0;i<tb.length;i++) if((r-=ws[i])<0) return i; return 0; }
function show(m){ const r=$("res"); r.textContent=m; r.classList.remove("pop"); void r.offsetWidth; r.classList.add("pop"); }
function shake(el){ el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
function award(it,near,msg,again){   // it=賞金の1行。もう一回なら true を返す
  const yen=yenOf(it), pane=$("p-"+mode);
  if(it.t==="もう一回"){ show("もう一回"); chime(2); setTimeout(again,1300); return true; }
  if(!secret){ spins++; total+=yen; }          // 確定モードの結果は、回数にも合計にも入れない
  try{ const h=JSON.parse(localStorage.getItem("otoshidama")||"[]"); h.push({d:Date.now(),t:it.t,m:mode,s:secret?1:0});   // お年玉帳に記録
    localStorage.setItem("otoshidama",JSON.stringify(h.slice(-300))); }catch(e){}
  if(yen>=3000){ show(it.t+" 獲得"); fanfare(); confetti(260); fireworks(6); fuku(16); }
  else if(yen>=1000){ show(it.t+" 獲得"); fanfare(); confetti(140); fireworks(3); fuku(8); }
  else if(yen>=100){ show(it.t+" 獲得"); chime(3); confetti(50); fireworks(1); }
  else if(yen>0){ show(it.t); chime(2); }
  else { show("0円 … 残念"); sad(); shake(pane); }
  if(near){ show(it.t+" … 惜しい！"+msg); shake(pane); }
  $("st").textContent=secret?`確定モード中（記録は別あつかい）　合計 ${total}円`:`回数 ${spins}回　合計 ${total}円`; last={t:it.t,mn:MN[mode]}; $("save").hidden=false; return false;
}

