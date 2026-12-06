// ===== roulette-games.js：6つの遊び =====
// ① ルーレット ② スロット ③ カード ④ ガラポン ⑤ おみくじ ⑥ チンチロ。
// 遊びごとに「関数1つ＋ボタンの設定」でできています。新しい遊びはここに足します。

// ---------- ① ルーレット（賞金表は core の items） ----------
const segAt=r=>Math.floor((((270-r)%360)+360)%360/A);
function spin(){
  if(busy)return; lock(true); audio();
  const i=pick(), big=n=>yenOf(items[n])>=3000&&items[n].w===0;               // 見せかけの大賞のマス
  const nb=[[(i+N-1)%N,-1],[(i+1)%N,1]].filter(([n])=>big(n)), pk=nb.length?R(nb):null;   // 隣が大賞なら「惜しい」にできる
  const near=!secret&&!!pk&&yenOf(items[i])<3000&&Math.random()<.6;
  let off=(Math.random()-.5)*A*.7; if(near) off=pk[1]*A*.43;                   // マスの端＝大賞ギリギリ
  const target=270-(i+.5)*A-off, cur=((rot%360)+360)%360;
  const delta=(((target-cur)%360)+360)%360+360*6, start=rot, dur=near?9500:6000, C=near?30:0, T1=near?.72:1, t0=performance.now();
  let last=segAt(rot); stage.classList.add("spin"); $("res").textContent="";
  (function f(now){
    const p=Math.min((now-t0)/dur,1), e1=1-Math.pow(1-Math.min(p/T1,1),4), e2=C&&p>=T1?1-Math.pow(1-(p-T1)/(1-T1),2):0; rot=start+(delta-C)*e1+C*e2; cv.style.transform=`rotate(${rot}deg)`;
    const s=segAt(rot); if(s!==last){ last=s; beep(1500,.03,"sine",.04); $("ptr").style.transform="rotate(-20deg)"; setTimeout(()=>$("ptr").style.transform="",80); }
    if(p<1) requestAnimationFrame(f);
    else { stage.classList.remove("spin"); if(!award(items[i],near,near?items[pk[0]].t+"の隣！":"",()=>{lock(false);spin();})) lock(false); }
  })(t0);
}
$("go").onclick=spin;

// ---------- ② スロット（賞金表 GAMES.slot：k=絵柄の組み合わせ） ----------
function slot(){
  if(busy)return; lock(true); audio(); $("res").textContent="";
  const tb=GAMES.slot.table, i=pick(tb), it=tb[i], S=TH[theme].sym, top=S[0], rest=S.slice(1);
  let out, near=false;
  if(/^t\d$/.test(it.k)) out=Array(3).fill(S[+it.k[1]]);                      // 同じ絵柄3つ（t0=トップ … t4）
  else if(it.k==="again") out=["↻","↻","↻"];
  else if(it.k==="pair"){ near=!secret&&Math.random()<.45;                     // 2つ同じ。惜しいときはトップの絵柄
    const a=near?top:R(rest), b=R(S.filter(x=>x!==a)); out=near?[top,top,b]:shuf([a,a,b]); }
  else out=shuf(rest).slice(0,3);                                              // ばらばら
  const rs=[...document.querySelectorAll(".reel")], sb=[...document.querySelectorAll(".sb")]; let left=3;
  const iv=rs.map(r=>setInterval(()=>r.textContent=R(S),70));                   // 全部回しておく
  const auto=setTimeout(()=>sb.forEach((b,k)=>setTimeout(()=>{ if(!b.disabled) b.click(); },k*700)),12000);   // 押し忘れても12秒で止まる
  sb.forEach((b,k)=>{ b.disabled=false; b.onclick=()=>{                         // 押したリールだけ止まる（順番は自由）
    clearInterval(iv[k]); rs[k].textContent=out[k]; b.disabled=true; beep(520+k*160,.25,"sine",.09); left--;
    rs.forEach(r=>r.classList.remove("reach"));
    const shown=rs.filter((r,x)=>sb[x].disabled).map(r=>r.textContent);
    if(left===1&&shown[0]===shown[1]){ rs.find((r,x)=>!sb[x].disabled).classList.add("reach"); show("リーチ！"); beep(880,.4,"triangle",.1); }
    if(left===0) clearTimeout(auto), setTimeout(()=>{ if(!award(it,near,"あと1つで"+jp(tb).t+"！",()=>{lock(false);slot();})) lock(false); },450);
  }; });
}
$("slotgo").onclick=slot;

// ---------- ③ カード（賞金表 GAMES.card。選んでいないカードに大賞） ----------
const cards=[...document.querySelectorAll(".card")]; let cardDone=false;
function resetCards(){ cards.forEach(c=>{ c.classList.remove("flip"); c.querySelector(".front").textContent=""; });
  cardDone=false; $("hint").textContent="1枚えらんでください"; }
function setFront(c,t){ const f=c.querySelector(".front"); f.textContent=t; f.classList.toggle("gold",t===jp(GAMES.card.table).t); }
cards.forEach((c,k)=>c.onclick=()=>{
  if(busy) return; if(cardDone){ resetCards(); return; }
  lock(true); audio();
  const tb=GAMES.card.table, i=pick(tb), it=tb[i], big=jp(tb), others=[0,1,2].filter(x=>x!==k), jpc=R(others);
  setFront(c,it.t);
  others.forEach(x=>setFront(cards[x], x===jpc&&it!==big?big.t:R(tb.filter(p=>p!==big&&p!==it)).t));   // 選ばなかった1枚に大賞（大賞を引いたときは出さない）
  c.classList.add("flip"); beep(700,.3);
  setTimeout(()=>{
    if(award(it,false,"",()=>{resetCards();lock(false);})) return;
    setTimeout(()=>{ others.forEach(x=>cards[x].classList.add("flip")); beep(500,.4);
      $("hint").textContent=secret?"タップでもう一度":"別のカードなら…　タップでもう一度"; cardDone=true; lock(false); },1100);
  },900);
});

// ---------- ④ ガラポン（賞金表 GAMES.gara。玉の色は金額ごと） ----------
const GC={"10000円":"#f1c40f","7777円":"#ff2d55","5000円":"#9b59b6","3000円":"#2ec4b6","1000円":"#3a86ff","100円":"#ff5d8f","0円":"#bdbdbd","もう一回":"#ff9f1c"};
function fitBall(b){ let s=8.5; b.style.fontSize=s+"px"; while(b.scrollWidth>b.clientWidth&&s>4){ s-=.5; b.style.fontSize=s+"px"; } }   // 文字が玉に収まるまで小さくする
const ballColor=t=>GC[t]||`hsl(${(parseInt(t)||0)%360},70%,60%)`;              // 表にない金額は自動で色をつける
function gara(){
  if(busy)return; lock(true); audio(); $("res").textContent="";
  const tb=GAMES.gara.table, i=pick(tb), it=tb[i], big=jp(tb), near=!secret&&it!==big&&it.t!=="もう一回"&&Math.random()<.4, dr=$("drum"), ball=$("ball");
  ball.className="ball"; dr.classList.add("turn");
  const rt=setInterval(()=>beep(300+Math.random()*500,.05,"square",.04),90);                 // ガラガラ音
  setTimeout(()=>{ clearInterval(rt); dr.classList.remove("turn");
    const out=()=>{ ball.style.background=ballColor(it.t); ball.textContent=""; ball.className="ball drop"; suzu();
      setTimeout(()=>{ ball.textContent=it.t; fitBall(ball); if(!award(it,near,"金色の玉が出かけた！",()=>{lock(false);gara();})) lock(false); },900); };
    if(near){ ball.style.background=ballColor(big.t); ball.className="ball tease"; beep(880,.4,"triangle",.1); setTimeout(out,1500); } else out();   // 金の玉が出かけて戻る
  },2200);
}
$("garago").onclick=gara;

// ---------- ⑤ おみくじ（賞金表 GAMES.kuji：f=運勢 m=一言） ----------
function kuji(){
  if(busy)return; lock(true); audio(); $("res").textContent=""; $("kslip").classList.remove("on");
  const tb=GAMES.kuji.table, i=pick(tb), it=tb[i], big=jp(tb), box=$("kbox");
  const near=!secret&&yenOf(it)>0&&yenOf(it)<1000&&Math.random()<.45;
  box.classList.add("shake"); const rt=setInterval(()=>beep(200+Math.random()*200,.05,"square",.05),110);   // カラカラ音
  setTimeout(()=>{ clearInterval(rt); box.classList.remove("shake"); $("kstick").classList.add("out"); suzu();
    setTimeout(()=>{
      $("kslip").innerHTML=`<div class="fo">${it.f}</div><div class="fy">${it.t==="もう一回"?"":it.t}</div><small>${it.m}</small>`;
      $("kslip").classList.add("on"); $("kstick").classList.remove("out");
      if(!award(it,near,"あと一歩で"+big.f+"（"+big.t+"）！",()=>{lock(false);kuji();})) lock(false); },900);
  },1700);
}
$("kujigo").onclick=kuji;

// ---------- ⑥ チンチロ風（賞金表 GAMES.dice：role=役。3つのサイコロをどんぶりに振る） ----------
const ROLE={pinzoro:["1・1・1","ピンゾロ"],zorome:["同じ目が3つ（2〜6）","ゾロ目"],shigoro:["4・5・6","シゴロ"],me6:["2つ同じ＋残りが6","残りの1つが「目」"],
  me45:["2つ同じ＋残りが4か5",""],me123:["2つ同じ＋残りが1〜3",""],hifumi:["1・2・3","ヒフミ"],menashi:["どれにもならない","目なし"]};
const PIPS=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
const DS=[...document.querySelectorAll("#bowl .d")]; DS.forEach(d=>{ for(let k=0;k<9;k++) d.appendChild(document.createElement("i")); });
function showFace(d,f){ [...d.children].forEach((e,k)=>e.classList.toggle("on",PIPS[f-1].includes(k))); d.classList.toggle("one",f===1); }
DS.forEach(d=>showFace(d,rnd(6)));
function roll3(role,near){   // 役 role に合う3つの目と役の名前をつくる
  let v, name, e, p;
  if(role==="pinzoro"){ v=[1,1,1]; name="ピンゾロ！"; }
  else if(role==="zorome"){ e=1+rnd(5); v=[e,e,e]; name="ゾロ目！"; }
  else if(role==="shigoro"){ v=shuf([4,5,6]); name="シゴロ！"; }
  else if(role==="hifumi"){ v=shuf([1,2,3]); name="ヒフミ…"; }
  else if(role==="menashi"){ do{ v=[rnd(6),rnd(6),rnd(6)]; }while(new Set(v).size<3||["1,2,3","4,5,6"].includes(v.slice().sort().join())); name="目なし"; }
  else { e = role==="me6"?6 : role==="me45"?3+rnd(2) : near?1+rnd(2):rnd(3);   // 2つ同じ＋残りの1つが「目」
    do{ p=near?1:rnd(6); }while(p===e); v=near?[p,p,e]:shuf([p,p,e]); name="目 "+e; }
  return {v,name};
}
function dice(){
  if(busy)return; lock(true); audio(); $("res").textContent="";
  const tb=GAMES.dice.table, i=pick(tb), it=tb[i], near=!secret&&["me45","me123"].includes(it.role)&&Math.random()<.5, {v,name}=roll3(it.role,near);
  const iv=DS.map(d=>{ d.classList.add("roll"); return setInterval(()=>{ showFace(d,rnd(6)); beep(1800+Math.random()*1200,.03,"sine",.05); },90); });   // チリンチリン
  const stopAt=near?[900,1400,3200]:[1000,1600,2200];                    // 惜しいときは3つ目をじらす
  DS.forEach((d,k)=>setTimeout(()=>{ clearInterval(iv[k]); d.classList.remove("roll"); showFace(d,v[k]); suzu(); },stopAt[k]));
  setTimeout(()=>{ show(name); setTimeout(()=>{ if(!award(it,near,"1が2つ並んだのに…あと1つでピンゾロ（"+jp(tb).t+"）！",()=>{lock(false);dice();})) lock(false); },800); },stopAt[2]+350);
}
$("dicego").onclick=dice;
