// ===== home.js：ホーム画面 =====
// お年玉帳（ゲーム側が保存した記録を読む）と、帳面の開閉。背景の飾りは bg.js

const $=id=>document.getElementById(id), R=(a,b)=>a+Math.random()*(b-a);
// ---------- お年玉帳（ルーレット側が保存した記録を読む） ----------
const MN={wheel:"ルーレット",slot:"スロット",card:"カード",gara:"ガラポン",kuji:"おみくじ",dice:"チンチロ"};
const load=()=>{ try{ return JSON.parse(localStorage.getItem("otoshidama")||"[]"); }catch(e){ return []; } };
function render(){ const all=load(), d=all.filter(x=>!x.s), sure=all.length-d.length, yen=x=>parseInt(x.t)||0, sum=d.reduce((a,x)=>a+yen(x),0), day={};
  d.forEach(x=>{ const t=new Date(x.d), k=`${t.getMonth()+1}/${t.getDate()}`; day[k]=day[k]||{s:0,n:0}; day[k].s+=yen(x); day[k].n++; });   // 日ごとに集計（確定モードは除く）
  const ks=Object.keys(day).slice(-7), mx=Math.max(1,...ks.map(k=>day[k].s));
  $("sum").innerHTML = all.length ? `全${d.length}回　合計 <b>${sum}円</b>${sure?`<br><small>★確定モードの${sure}回分は、合計に入れていません</small>`:""}` : "まだ記録がありません。遊ぶとここに残ります。";
  $("chart").innerHTML = ks.map(k=>`<div class="bar"><span>${k}</span><i style="width:${Math.max(day[k].s/mx*100,2)}%"></i><em>${day[k].s}円（${day[k].n}回）</em></div>`).join("");
  $("list").innerHTML = all.slice(-12).reverse().map(x=>{ const t=new Date(x.d);
    return `<li>${t.getMonth()+1}/${t.getDate()} ${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}　${MN[x.m]||""}　${x.t}${x.s?"　★確定":""}</li>`; }).join("");
  $("book").textContent=`お年玉帳をひらく（${d.length}回）`; $("clr").textContent="ぜんぶ消す"; armed=false;
  $("clr").hidden=!all.length; }   // 記録がないときは「ぜんぶ消す」を隠す
let armed=false;
$("clr").onclick=()=>{ if(!armed){ armed=true; $("clr").textContent="ほんとに消す？"; return; }
  try{ localStorage.removeItem("otoshidama"); }catch(e){} render(); };
$("book").onclick=()=>{ render(); $("ov").classList.add("on"); };
$("cls").onclick=()=>$("ov").classList.remove("on");
render();
