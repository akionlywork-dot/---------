// ===== collection.js：ホームのコレクション（お年玉図鑑・称号・おばあちゃんの資産図鑑・ほしい物の棚） =====
// 「お金を集めたくなる」ための、集める楽しさと目標。ホーム（index.html）の「コレクション」ボタンで開く
// ぜんぶ お年玉帳（確定モードの記録は入れない）と 財布（shop.js）から数えるので、新しく保存するものはない
// 読み込み：home.js のあと（prizes.js・shop.js を使う）。見た目は shop.css の⑥

// 称号：ok(c) が true になったらもらえる。c = {book:記録, years:何年分, sum:合計, wallet:財布の中身（shop.js）}
//   ざんねんな結果にも称号があるので、はずれても楽しい。足すときは1行ふやす
const BADGES = [
  { name:"はじめてのお年玉",   desc:"1年分あそんだ",                 ok: c => c.years >= 1 },
  { name:"お年玉10年生",       desc:"10年分あそんだ",                ok: c => c.years >= 10 },
  { name:"お年玉の半世紀",     desc:"50年分あそんだ",                ok: c => c.years >= 50 },
  { name:"お年玉の仙人",       desc:"100年分あそんだ",               ok: c => c.years >= 100 },
  { name:"千円デビュー",       desc:"1000円以上が出た",              ok: c => c.book.some(x => yenOf(x) >= 1000) },
  { name:"大当たり！",         desc:`${BIG_PRIZE_YEN}円以上が出た`,  ok: c => c.book.some(x => yenOf(x) >= BIG_PRIZE_YEN) },
  { name:"ラッキーセブン",     desc:"7777円が出た",                  ok: c => c.book.some(x => x.t === "7777円") },
  { name:"万札の人",           desc:"10000円が出た",                 ok: c => c.book.some(x => x.t === "10000円") },
  { name:"ざんねんの達人",     desc:"0円が3回つづいた",              ok: c => streak(c.book, x => x.t === "0円") >= 3 },
  { name:"合計1万円",          desc:"これまでの合計が10000円",       ok: c => c.sum >= 10000 },
  { name:"お年玉長者",         desc:"これまでの合計が10万円",        ok: c => c.sum >= 100000 },
  { name:"はじめてのお買い物", desc:"ショップで買い物をした",        ok: c => c.wallet.spent > 0 },
  { name:"親戚大集合",         desc:"どれかの遊びで親戚が4人そろった", ok: c => Object.values(c.wallet.own).some(o => (o.kin || 0) >= SHOP.kin.length) },
  { name:"遊びの達人",         desc:"5つの遊びであそんだ",           ok: c => new Set(c.book.map(x => x.m)).size >= 5 },
  { name:"ほしい物ハンター",   desc:"ほしい物を5つ買った",           ok: c => c.wallet.got.length >= 5 },
  { name:"おばあちゃん、ありがとう", desc:"おばあちゃんの所持品が出た（ひみつ）", ok: c => c.book.some(x => grandmaItem(x.t)) },
  { name:"遠い親戚からの手紙", desc:"遺産相続チャンスが起こった", secret:true, ok: c => c.book.some(x => inheritItem(x.t)) },
  { name:"経済的自立",         desc:"ほしい物の「経済的自立」を買った", ok: c => c.wallet.got.includes("jiritsu") },
];
// 条件に合う記録が、いちばん長く何回つづいたか
function streak(list, match){
  let best = 0, now = 0;
  list.forEach(x => { now = match(x) ? now + 1 : 0; best = Math.max(best, now); });
  return best;
}

(() => {
  const btn = document.getElementById("colbtn");
  if (!btn) return;
  const box = document.createElement("div");
  box.id = "col";
  box.hidden = true;
  box.innerHTML = `<div class="col-card" role="dialog" aria-label="コレクション"><h2>コレクション</h2><p class="col-wallet" id="colWallet"></p>
    <div class="col-tabs"><button data-t="zukan">図鑑</button><button data-t="badge">称号</button><button data-t="grandma">資産図鑑</button><button data-t="shelf">ほしい物</button></div>
    <div id="colBody"></div><div class="row"><button id="colClose">とじる</button></div></div>`;
  document.body.appendChild(box);
  let tab = "zukan";
  const close = () => { box.hidden = true; };
  box.querySelector("#colClose").onclick = close;
  box.onclick = e => { if (e.target === box) close(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  box.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; render(); });
  btn.onclick = () => { box.hidden = false; render(); };

  function render(){
    const book = readBook().filter(x => !x.s), wallet = Shop.state();
    const c = { book, years: countYears(book), sum: book.reduce((a, x) => a + yenOf(x), 0), wallet };
    const g = Shop.goal();
    document.getElementById("colWallet").innerHTML = `👛 さいふ <b>${yenText(wallet.yen)}</b>（ショップは遊ぶ画面の上）`
      + (g ? `<br>🎯 ${g.name}まで あと ${yenText(g.rest)}` : "");
    box.querySelectorAll("[data-t]").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
    let html = "";
    if (tab === "zukan") {
      // 遊び×金額のマス。出たら埋まる。まだ解放されていない遊びは、名前もかくす
      let filled = 0, all = 0;
      html = GAME_LIST.filter(x => GAMES[x.id]).map(x => {
        const open = Release.isOpen(x.id);
        const amounts = [...new Set(GAMES[x.id].table.map(r => r.t).filter(t => t !== "もう一回"))].sort((a, b) => parseInt(b) - parseInt(a));
        const cells = amounts.map(t => {
          const got = book.some(r => r.m === x.id && r.t === t);
          all++; if (got) filled++;
          return `<span class="cell ${got ? (parseInt(t) >= BIG_PRIZE_YEN ? "big" : "") : "no"}">${got ? t : "？？？"}</span>`;
        }).join("");
        return `<div class="zukan-row"><b>${open ? x.name : "？？？"}</b><div class="zukan-cells">${cells}</div></div>`;
      }).join("");
      html = `<p class="col-sub">遊びと金額のマス：${filled}/${all} 埋まった</p>` + html;
    }
    if (tab === "badge") {
      const got = BADGES.filter(b => b.ok(c)).length;
      html = `<p class="col-sub">称号：${got}/${BADGES.length}</p><ul class="badges">`
        + BADGES.map(b => b.ok(c) ? `<li><b>${b.name}</b>${b.desc}</li>` : `<li class="no"><b>？？？</b>${b.secret ? "ひみつ" : b.desc}</li>`).join("") + "</ul>";
    }
    if (tab === "grandma") {
      // ルーレットのひみつ。出た資産だけ見える
      const got = GRANDMA.table.filter(x => book.some(r => r.t === x.t));
      html = `<p class="col-sub">おばあちゃんの資産：${got.length}/${GRANDMA.table.length}（ルーレットのひみつ。めったに出ない）</p><div class="zukan-cells">`
        + GRANDMA.table.map(x => got.includes(x) ? `<span class="cell big"><span class="kin-ic">${kinFace("grandma")}</span>${x.name}<br>${manYen(x.t)}</span>` : `<span class="cell no">？？？</span>`).join("") + "</div>";
      // 遺産相続チャンスで出た遺産（roulette-inherit.js）。完全にひみつなので、1回でも起こるまでは欄ごと出さない
      const gotI = INHERIT.table.filter(x => book.some(r => r.t === x.t));
      if (gotI.length) html += `<p class="col-sub">遠い親戚の遺産：${gotI.length}/${INHERIT.table.length}（遺産相続チャンスで出た）</p><div class="zukan-cells">`
        + INHERIT.table.map(x => gotI.includes(x) ? `<span class="cell big">📜${x.name}<br>${manYen(x.t)}</span>` : `<span class="cell no">？？？</span>`).join("") + "</div>";
    }
    if (tab === "shelf") {
      // 買ったほしい物が棚に並ぶ（買うのは遊ぶ画面のショップの「ほしい物」）
      html = `<p class="col-sub">買った物：${wallet.got.length}/${SHOP.wishes.length}（ショップの「ほしい物」で買う。🎯で目標にできる）</p><div class="shelf">`
        + SHOP.wishes.map(x => wallet.got.includes(x.id) ? `<span><i>${x.ic}</i>${x.name}</span>` : `<span class="no"><i>？</i>${yenText(x.price)}</span>`).join("") + "</div>";
    }
    document.getElementById("colBody").innerHTML = html;
  }
  Shop.onChange(() => { if (!box.hidden) render(); });
})();
