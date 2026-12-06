// ===== roulette-extra.js：おまけと起動 =====
// 画像で保存、あたり表の開閉、確定演出（cutin）、あたり表の中身（renderPay）、合言葉、いちばん最後の起動処理。
// 読み込み順は core → games → extra です（HTMLの下のほうを参照）。

function saveImg(){
  if(!last) return; const c=document.createElement("canvas"); c.width=600; c.height=800; const g=c.getContext("2d");
  const gr=g.createLinearGradient(0,0,0,800); gr.addColorStop(0,"#fbf0d8"); gr.addColorStop(1,"#f3d9a6"); g.fillStyle=gr; g.fillRect(0,0,600,800);
  g.lineWidth=14; g.strokeStyle="#b3202a"; g.strokeRect(24,24,552,752); g.lineWidth=4; g.strokeStyle="#3a2a20"; g.strokeRect(40,40,520,720);
  const F="'Yomogi','Hiragino Maru Gothic ProN',sans-serif"; g.textAlign="center";
  g.fillStyle="#b3202a"; g.font="44px "+F; g.fillText("あけまして おめでとう",300,130);
  g.fillStyle="#3a2a20"; g.font="34px "+F; g.fillText(last.mn+" の けっか",300,230);
  g.fillStyle="#b3202a"; g.font="bold 120px "+F; g.fillText(last.t,300,420);
  g.fillStyle="#3a2a20"; g.font="32px "+F; g.fillText(`合計 ${total}円（${spins}回）`,300,520);
  g.font="26px "+F; g.fillText(new Date().toLocaleDateString("ja-JP"),300,700); g.fillText("お年玉ひろば",300,740);
  c.toBlob(async b=>{ const f=new File([b],"otoshidama.png",{type:"image/png"});             // スマホなら共有画面、だめなら保存
    if(navigator.canShare&&navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f]}); return; }catch(e){} }
    const a=document.createElement("a"); a.href=URL.createObjectURL(b); a.download="otoshidama.png"; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); });
}
$("save").onclick=saveImg;
$("paybtn").onclick=()=>$("pay").classList.toggle("on");
$("pay").onclick=()=>$("pay").classList.remove("on");

// ---------- 確定演出（ゲームやガチャでおなじみの流れ：警告 → 覚醒 → SSR確定） ----------
function cutin(){
  const d=document.createElement("div"); d.id="ci";
  d.innerHTML='<div class="dim"></div><div class="band b1">WARNING!!</div><div class="band b2">覚醒</div><div class="band b3">SSR 確定！</div>';
  document.body.appendChild(d); setTimeout(()=>d.remove(),3300);
  setTimeout(()=>{ don(); don(.12); },100); setTimeout(()=>{ don(); suzu(.1); },1100); setTimeout(()=>{ chime(); suzu(.4); },2000);
}

// ---------- あたり表（モードとテーマに合わせて表示） ----------
function renderPay(){
  const S=TH[theme].sym, G=GAMES[mode], tb=G.table, lv=`<br><small>むずかしさ：${G.level}</small>`; let h;
  const real=tb.filter(x=>x.t!=="もう一回"), amounts=[...new Set(real.map(x=>x.t))].sort((a,b)=>parseInt(b)-parseInt(a));
  if(mode==="slot"){
    const label=k=>/^t\d$/.test(k)?`${S[+k[1]]} ${S[+k[1]]} ${S[+k[1]]}`:k==="pair"?"同じ絵柄が2つ":k==="again"?"↻ ↻ ↻":"ばらばら";
    h=`<b>あたり表</b>${lv}<table>${tb.map(x=>`<tr><td>${label(x.k)}</td><td>${x.t}</td></tr>`).join("")}</table>`; }
  else if(mode==="dice")
    h=`<b>チンチロの役と金額</b>${lv}<table>${tb.map(x=>`<tr><td>${ROLE[x.role][0]}${ROLE[x.role][1]?`<br><small>${ROLE[x.role][1]}</small>`:""}</td><td>${x.t}</td></tr>`).join("")}</table>`;
  else if(mode==="kuji") h=`<b>運勢と金額</b>${lv}<br>${real.map(x=>`${x.f} ${x.t}`).join(" ＞ ")}<br><small>「もう一回」が出たら、ひき直し</small>`;
  else if(mode==="gara") h=`<b>玉の色と金額</b>${lv}<br>${tb.map(x=>`<span class="dot" style="background:${ballColor(x.t)}"></span>${x.t}`).join("　")}<br><small>出てきた玉の金額がもらえる</small>`;
  else if(mode==="card") h=`<b>あたり表</b>${lv}<br>3枚から1枚えらぶ。めくった金額がもらえる<br>${amounts.join(" ＞ ")}<br><small>「もう一回」が出たら、えらび直し</small>`;
  else h=`<b>あたり表</b>${lv}<br>${amounts.join(" ＞ ")}<br><small>針が止まったマスの金額。「もう一回」は自動でもう一度回る</small>`;
  $("pay").innerHTML=h;
}

// ---------- 隠しコマンド：タイトルを1.5秒以内に3回タップ ----------
let taps=[], mod="normal";
$("ttl").onclick=()=>{ const n=Date.now(); taps=taps.filter(t=>n-t<1500); taps.push(n);       // タイトル3回タップで合言葉の入力欄
  if(taps.length>=3){ taps=[]; $("pw").hidden=false; $("pwin").value=""; $("pwin").focus(); } };
const WORDS={"かくてい":"sure","ちょいあま":"sweet","ふつう":"normal"};
let fest=null;   // お祭りの提灯とタイマー（確定モードのあいだだけ動く）
function festival(on){
  if(fest){ fest.timers.forEach(clearInterval); fest.el.remove(); fest=null; }
  if(!on) return;
  const el=document.createElement("div"); el.id="fest";
  el.innerHTML=Array.from({length:9},(_,k)=>`<div class="lantern" style="left:${5+k*11.2}%;top:${k%2?-12:-34}px;animation-delay:-${(k*.37).toFixed(2)}s"><span>${R(["祭","福","吉","祝"])}</span></div>`).join("");
  document.body.appendChild(el);
  fest={el,timers:[ setInterval(()=>fireworks(1),1100),                 // 花火を打ち続ける
                    setInterval(()=>fuku(5),1300),                      // 「福」「寿」が降り続ける
                    setInterval(()=>{ beep(120,.3,"sine",.12); setTimeout(()=>fest&&beep(120,.25,"sine",.1),300); setTimeout(()=>fest&&beep(170,.2,"sine",.1),600); },1200) ]};   // 太鼓のリズム（お祭りが終わっていたら鳴らさない）
}
function setMod(m){ audio(); mod=m; secret=(m==="sure"); document.body.classList.toggle("kakutei",secret);
  show({sure:"確定モード",sweet:"ちょいあまモード",normal:"ふつうにもどしました"}[m]);
  festival(secret);
  if(secret){ cutin(); fireworks(3); }                                    // 斜めの文字は、確定にした最初の1回だけ
  if(navigator.vibrate) navigator.vibrate(60); }
$("pwok").onclick=()=>{ const w=WORDS[$("pwin").value.trim()]; $("pw").hidden=true; if(w) setMod(w); else show("あいことばがちがいます"); };
$("pwin").onkeydown=e=>{ if(e.key==="Enter") $("pwok").click(); };
$("pwx").onclick=()=>{ $("pw").hidden=true; };

// 開き直しても続きから：お年玉帳の記録（確定モード以外）を数え直す
function loadStats(){ try{ const h=JSON.parse(localStorage.getItem("otoshidama")||"[]").filter(x=>!x.s);
  spins=h.length; total=h.reduce((a,x)=>a+yenOf(x),0); if(spins) $("st").textContent=`回数 ${spins}回　合計 ${total}円`; }catch(err){} }
loadStats();
const q=new URLSearchParams(location.search);   // home.html から ?m=wheel などで来る
setTheme(q.get("th")||"wa"); if(q.get("m")) setMode(q.get("m"));

