// ===== shop.js：お年玉ショップ（財布・能力・先に解放・あたり表の詳細・ほしい物） =====
// ※お金はすべて架空です。本物のお金とは関係ありません（画面にもそう書く）
//
// 読み込み：prizes.js のすぐあと（ホーム index.html と 遊ぶ画面 roulette2.html の両方）
//   ホームでは「先に解放」した遊びを開けるのと、コレクション（collection.js）で財布を見せるのに使う
//   ショップの画面・親戚の列・オートのボタンは、遊ぶ画面（#shopbtn があるページ）だけで作る
//
// 保存：localStorage の WALLET_KEY（prizes.js。"otoshidama-wallet"。テストモードは "test-otoshidama-wallet"）
//   形 { v:1, yen:財布の中, spent:使った合計,
//        own:{ wheel:{speed:2, kin:1, auto:1, skip:1}, … },   … 遊びごとの能力（数字はレベル。kin は親戚の人数）
//        early:{ slot:1 }, detail:1, skipOn:{ wheel:0 },       … 先に解放した遊び / あたり表の詳細 / スキップを切っている遊び
//        wish:"bike", got:["manga", …] }                      … 目標にしているほしい物 / 買ったほしい物
//   ・財布に入るのは、獲得したお金（確定モードの結果は入れない。テストモードはテスト用の財布に入る）
//   ・買うと財布は減るが、お年玉帳の記録・これまでの合計は減らない
//   ・12/10 の最初の起動で、先行プレイの記録と一緒に財布も消える（prizes.js の clearEarlyRecords）
//   ※日付も財布も端末の中（localStorage）にあるので、端末の中を書きかえれば変えられる。ネタのゲームなので、それでよしとする
//
// ほかのファイルから使う道具（Shop.〇〇）
//   draws(game)        … 1回の操作で出るぽち袋の枚数（1 + 親戚の人数）
//   rate(game, tease)  … 演出の時間を何倍にするか（高速・スキップ）。tease=true は「ため」と惜しい演出（短くしても消さない）
//   add(yen)           … 財布にお金を入れる（roulette-core.js の award）
//   has("detail")      … あたり表の詳細を買ったか
//   isEarlyOpen(id)    … お金で先に解放した遊びか（schedule.js の Release.isOpen が使う）
//   showPochi(list)    … 1回分のぽち袋を、画面の下の親戚の列に出す（award）
//   onAward()          … 結果が1回出たことを知らせる（オート回しが数える）

// ============================================================
// 設定（値段と効き目。値段は tools/shop-balance.mjs で「その遊びだけで、約30分で全部そろう」ように計算した値）
// ============================================================
const SHOP = {
  // 能力の値段（遊びごと。お金はどの遊びで得ても同じ財布に入る）
  //   遊びごとに、1枚の平均獲得額と1回の時間がちがうので、「その遊びだけで約30分で全部そろう」ように値段を変えてある
  //   （node tools/shop-balance.mjs で計算した案を、切りのいい数字にした。値段を変えたら、もう一度動かして何分になるか確かめる）
  //   speed=高速回転 Lv1〜3 の値段, kin=親戚の値段（おばあちゃん→おじいちゃん→おばさん→おじさん の順に1人ずつ）
  //   auto=オート回し, skip=演出スキップ
  prices: {
    wheel:  { speed:[300, 2000, 8000],  kin:[500, 4000, 15000, 70000],   auto:20000, skip:40000 },
    slot:   { speed:[300, 2000, 8000],  kin:[500, 4000, 15000, 60000],   auto:20000, skip:40000 },
    kuji:   { speed:[500, 4000, 15000], kin:[1000, 7000, 25000, 100000], auto:35000, skip:70000 },
    kagami: { speed:[500, 3000, 10000], kin:[1000, 6000, 20000, 90000],  auto:25000, skip:50000 },
    gara:   { speed:[500, 3000, 10000], kin:[1000, 6000, 20000, 100000], auto:30000, skip:60000 },
    card:   { speed:[500, 3000, 10000], kin:[1000, 6000, 20000, 100000], auto:30000, skip:60000 },
    dice:   { speed:[500, 3000, 10000], kin:[1000, 6000, 20000, 90000],  auto:25000, skip:50000 },
  },
  // 能力の名前と説明（遊びごと。効き目はどの遊びも同じ）。speed=速くする, auto=続けて遊ぶ, skip=結果が一瞬で出る
  names: {
    wheel:  { speed:"高速回転",     auto:"オート回し",       skip:"一瞬で止める",   play:"回す" },
    slot:   { speed:"高速リール",   auto:"オートスタート",   skip:"一発停止",       play:"回す" },
    kuji:   { speed:"早振り",       auto:"おまかせおみくじ", skip:"一瞬で引く",     play:"ふる" },
    kagami: { speed:"力もち",       auto:"おまかせ木槌",     skip:"一撃割り",       play:"たたく" },
    gara:   { speed:"高速ガラガラ", auto:"オートガラポン",   skip:"一瞬で出す",     play:"回す" },
    card:   { speed:"早めくり",     auto:"おまかせカード",   skip:"一瞬でめくる",   play:"めくる" },
    dice:   { speed:"高速ふり",     auto:"オートふり",       skip:"一瞬で決まる",   play:"ふる" },
  },
  speedRate: [1, 2/3, .4, .25],   // 高速 Lv0〜3：演出の時間を何倍にするか（Lv1 約3分の2、Lv2 約4割、Lv3 約4分の1）
  teaseMin: .5,                   // 「ため」と惜しい演出は、高速でもこの倍より短くしない（消さない）
  skipRate: .08,                  // 演出スキップ：時間をこの倍に（結果が一瞬で出る）
  skipTease: .2,                  // 演出スキップでも、惜しい演出はこの倍（ちらっと見える）
  autoMax: 10,                    // オート回し：1回押すと、最大この回数まで続けて遊ぶ
  autoGap: 900,                   // オート回し：結果が出てから、次を始めるまで（ミリ秒。速さの倍率をかける）
  autoKinGap: 1500,               // オート回し：親戚がいるときは、ぽち袋の金額が見えるように、最低これだけ待つ
  autoWinGap: 3000,               // オート回し：1000円以上が出たら、お祝いが見えるように、これだけ待つ
  normalFromYen: 1000,            // 本命がこの金額以上の回は、高速・スキップを一度解除して、ふつうの速さで見せる
  kin: [                          // 親戚（この順に増える）。絵は下の KIN_FACE
    { id:"grandma", name:"おばあちゃん" }, { id:"grandpa", name:"おじいちゃん" },
    { id:"aunt",    name:"おばさん" },     { id:"uncle",   name:"おじさん" },
  ],
  // 先に解放：日付が来る前に、お金で開ける（全面公開のあとだけ。解放日が来たらお金なしで開く。払ったぶんは戻らない）
  //   値段は高め（能力を全部そろえたあとの、大きな目標）。解放日が遠い遊びほど高い（2日あとになるごとに、だいたい10万円ずつ上がる）
  //   能力が全部そろったルーレットで、1分に約2万円たまる → 50万円で約25分
  early: { slot:500000, kuji:600000, kagami:700000, gara:800000, card:1000000, dice:1200000 },   // 12/12・12/14・12/16・12/18・12/22・12/26 解放
  detail: 800,                    // あたり表の詳細（くわしい確率と、自分の出た回数）
  // ほしい物（目標にして、財布のお金で「買う」。買った物はホームのコレクションの棚に並ぶ）。架空の品物
  wishes: [
    { id:"dagashi", name:"駄菓子セット",   ic:"🍬", price:300 },
    { id:"manga",   name:"まんが",         ic:"📕", price:500 },
    { id:"pens",    name:"文房具セット",   ic:"✏️", price:1000 },
    { id:"plush",   name:"ぬいぐるみ",     ic:"🧸", price:2000 },
    { id:"board",   name:"ボードゲーム",   ic:"🎲", price:4000 },
    { id:"soft",    name:"ゲームソフト",   ic:"💿", price:6000 },
    { id:"shoes",   name:"スニーカー",     ic:"👟", price:8000 },
    { id:"phones",  name:"ヘッドホン",     ic:"🎧", price:15000 },
    { id:"console", name:"ゲーム機",       ic:"🎮", price:30000 },
    { id:"bike",    name:"自転車",         ic:"🚲", price:50000 },
    { id:"trip",    name:"家族旅行",       ic:"🧳", price:100000 },
    { id:"jiritsu", name:"経済的自立",     ic:"🌅", price:100000000 },   // いちばんの目標（遺産相続チャンスがあって、やっと届く）
  ],
};

// 親戚の顔（手書き風の2D。影なし。だれか実在の人や、ほかの作品のキャラクターではない）
const KIN_FACE = {
  grandma: '<circle cx="20" cy="10" r="6" fill="#d8d2c8"/><circle cx="20" cy="23" r="13" fill="#fbe3c8"/><path d="M8 20 Q20 6 32 20 Q30 12 20 11 Q10 12 8 20Z" fill="#d8d2c8"/><circle cx="15" cy="24" r="1.6" fill="#3a2a20" stroke="none"/><circle cx="25" cy="24" r="1.6" fill="#3a2a20" stroke="none"/><path d="M16 30 Q20 33 24 30" fill="none"/><circle cx="11" cy="28" r="2" fill="#f4a3a3" stroke="none"/><circle cx="29" cy="28" r="2" fill="#f4a3a3" stroke="none"/>',
  grandpa: '<circle cx="20" cy="22" r="13" fill="#fbe3c8"/><path d="M7 22 Q7 15 11 14 M33 22 Q33 15 29 14" fill="none" stroke="#d8d2c8" stroke-width="4"/><circle cx="15" cy="22" r="3.6" fill="none"/><circle cx="25" cy="22" r="3.6" fill="none"/><path d="M18.6 22 H21.4" fill="none"/><path d="M14 29 Q20 26 26 29 Q20 33 14 29Z" fill="#f2f2f2"/>',
  aunt:    '<circle cx="20" cy="22" r="13" fill="#fbe3c8"/><path d="M7 24 Q6 8 20 8 Q34 8 33 24 Q30 14 20 14 Q10 14 7 24Z" fill="#5a3a2a"/><circle cx="15" cy="23" r="1.6" fill="#3a2a20" stroke="none"/><circle cx="25" cy="23" r="1.6" fill="#3a2a20" stroke="none"/><path d="M16 29 Q20 32 24 29" fill="none" stroke="#c4161c"/><circle cx="7.5" cy="29" r="2.2" fill="#e0b44a"/><circle cx="32.5" cy="29" r="2.2" fill="#e0b44a"/>',
  uncle:   '<circle cx="20" cy="22" r="13" fill="#fbe3c8"/><path d="M8 18 Q10 8 20 8 Q30 8 32 18 Q26 12 20 13 Q14 12 8 18Z" fill="#3a2a20"/><path d="M13 20 H17 M23 20 H27" fill="none" stroke-width="3"/><circle cx="15" cy="23.5" r="1.5" fill="#3a2a20" stroke="none"/><circle cx="25" cy="23.5" r="1.5" fill="#3a2a20" stroke="none"/><path d="M14 28 Q17 26 20 28 Q23 26 26 28" fill="none" stroke-width="3"/>',
};
const kinFace = id => `<svg viewBox="0 0 40 40" aria-hidden="true" stroke="#3a2a20" stroke-width="2" stroke-linejoin="round">${KIN_FACE[id] || ""}</svg>`;

const Shop = (() => {
  // ── 財布を読む・書く ──
  const blank = () => ({ v:1, yen:0, spent:0, own:{}, early:{}, detail:0, skipOn:{}, wish:"", got:[] });
  function load(){
    try {
      const w = JSON.parse(localStorage.getItem(WALLET_KEY) || "null");
      if (w && w.v === 1) return Object.assign(blank(), w);
    } catch (e) {}
    return blank();
  }
  let w = load();
  const listeners = [];
  function save(){
    try { localStorage.setItem(WALLET_KEY, JSON.stringify(w)); } catch (e) {}
    listeners.forEach(fn => { try { fn(); } catch (e) {} });
  }
  // ほかのタブで書きかえられたら、読み直す
  window.addEventListener("storage", e => { if (e.key === WALLET_KEY) { w = load(); listeners.forEach(fn => fn()); } });
  // 12/10 のリセット（prizes.js）で財布が消えたあとにも読み直せるように
  const reload = () => { w = load(); listeners.forEach(fn => fn()); };

  const yen = () => w.yen;
  const own = (game, kind) => (w.own[game] && w.own[game][kind]) || 0;
  const priceOf = game => SHOP.prices[game] || null;
  const has = what => !!w[what];
  const skipOn = game => !!own(game, "skip") && w.skipOn[game] !== 0;   // 買ったら、はじめはオン
  const draws = game => 1 + Math.min(own(game, "kin"), SHOP.kin.length);
  let normal = false;   // true の間（1000円以上が出た回）は、高速・スキップを解除する
  function rate(game, tease = false){
    if (normal) return 1;
    if (skipOn(game)) return tease ? SHOP.skipTease : SHOP.skipRate;
    const r = SHOP.speedRate[own(game, "speed")] || 1;
    return tease ? Math.max(r, SHOP.teaseMin) : r;
  }
  function add(amount){
    if (!(amount > 0)) return;
    w = load();   // ほかのタブの分も足し合わせる
    w.yen += amount;
    save();
  }
  const isEarlyOpen = id => !!w.early[id];

  // ── 品物の一覧（今の状態に合わせて作る）。tab="ability"（今の遊びの能力）/ "early" / "wish" ──
  //   1行 = {id, ic, name, desc, price（次に買う値段。買い終わったら 0）, done（全部買った）, note（買えない理由など）}
  function list(tab, game){
    const rows = [];
    if (tab === "ability") {
      const p = priceOf(game);
      if (p) {
        const sp = own(game, "speed"), kin = own(game, "kin");
        const nm = SHOP.names[game] || SHOP.names.wheel;
        rows.push({ id:`${game}:speed`, ic:"⚡", name:`${nm.speed} Lv${Math.min(sp + 1, 3)}`,
          desc: sp >= 3 ? "演出の時間が約4分の1（全部買った）" : ["演出の時間が約3分の2に", "演出の時間が約4割に", "演出の時間が約4分の1に"][sp] + "（ためと惜しい演出は残る）",
          price: sp < 3 ? p.speed[sp] : 0, done: sp >= 3 });
        const next = SHOP.kin[kin];
        rows.push({ id:`${game}:kin`, ic:"👪", name: next ? `親戚：${next.name}` : "親戚：全員そろった",
          desc: next ? `1回で ぽち袋が${kin + 2}枚 出る（1枚ずつ同じ確率で引く）` : `1回で ぽち袋が${kin + 1}枚 出る`,
          price: next ? p.kin[kin] : 0, done: !next, face: next ? next.id : "" });
        rows.push({ id:`${game}:auto`, ic:"🔁", name:nm.auto, desc:`ボタン1つで、最大${SHOP.autoMax}回まで続けて${nm.play}（とちゅうで止められる）`,
          price: own(game, "auto") ? 0 : p.auto, done: !!own(game, "auto") });
        rows.push({ id:`${game}:skip`, ic:"⏩", name:nm.skip, desc:"結果が一瞬で出る。買ったあとは、オン・オフを切りかえられる",
          price: own(game, "skip") ? 0 : p.skip, done: !!own(game, "skip"), toggle: own(game, "skip") ? (skipOn(game) ? "on" : "off") : "" });
      }
      rows.push({ id:"detail", ic:"📜", name:"あたり表の詳細", desc:"金額ごとの確率（1/〇〇）と、自分が出した回数が見られる（全部の遊び）",
        price: w.detail ? 0 : SHOP.detail, done: !!w.detail });
    }
    if (tab === "early") {
      Object.keys(SHOP.early).forEach(id => {
        const g = Release.find(id);
        if (!g) return;
        const dateOpen = Release.phase() === "full" && g.ready && Release.daysUntil(id) === 0;   // 日付が来て開いた
        let note = "";
        if (Release.phase() === "early") note = "全面公開（" + Release.launchText + "）のあとに買えます";
        else if (!g.ready) note = "準備中";
        rows.push({ id:`early:${id}`, ic:g.ic, name:`${g.name}を先に解放`, desc: dateOpen ? "もう解放されています" : `${Release.dateText(id)} の解放日を待たずに遊べる`,
          price: w.early[id] || dateOpen || Release.dev ? 0 : SHOP.early[id], done: !!w.early[id] || dateOpen, note: Release.dev && !w.early[id] && !dateOpen ? "テストモードは全部遊べます" : note });
      });
    }
    if (tab === "wish") {
      SHOP.wishes.forEach(x => {
        const got = w.got.includes(x.id);
        rows.push({ id:`wish:${x.id}`, ic:x.ic, name:x.name, desc: got ? "買った！（ホームのコレクションの棚にある）" : w.wish === x.id ? "🎯 目標にしている" : "",
          price: got ? 0 : x.price, done: got, goal: !got });
      });
    }
    return rows;
  }

  // 買う（id は list() の id）。買えたら true
  function buy(id){
    w = load();
    const [kind, sub] = id.split(":");
    let price = 0, apply;
    if (kind === "detail") { if (w.detail) return false; price = SHOP.detail; apply = () => { w.detail = 1; }; }
    else if (kind === "early") {
      if (Release.phase() !== "full" || w.early[sub] || !SHOP.early[sub]) return false;
      price = SHOP.early[sub]; apply = () => { w.early[sub] = 1; };
    }
    else if (kind === "wish") {
      const x = SHOP.wishes.find(v => v.id === sub);
      if (!x || w.got.includes(sub)) return false;
      price = x.price; apply = () => { w.got.push(sub); if (w.wish === sub) w.wish = ""; };
    }
    else {
      const p = priceOf(kind), level = own(kind, sub);
      if (!p) return false;
      if (sub === "speed") { if (level >= 3) return false; price = p.speed[level]; }
      else if (sub === "kin") { if (level >= SHOP.kin.length) return false; price = p.kin[level]; }
      else if (sub === "auto" || sub === "skip") { if (level) return false; price = p[sub]; }
      else return false;
      apply = () => { (w.own[kind] = w.own[kind] || {})[sub] = level + 1; };
    }
    if (!(price > 0) || w.yen < price) return false;
    w.yen -= price;
    w.spent += price;
    apply();
    save();
    return true;
  }
  function setSkip(game, on){ w = load(); if (on) delete w.skipOn[game]; else w.skipOn[game] = 0; save(); }
  function setWish(id){ w = load(); w.wish = w.wish === id ? "" : id; save(); }
  // 目標のほしい物（{name, ic, price, rest} か null）
  function goal(){
    const x = SHOP.wishes.find(v => v.id === w.wish);
    return x && !w.got.includes(x.id) ? Object.assign({ rest: Math.max(0, x.price - w.yen) }, x) : null;
  }

  // ── テストモードだけの隠し操作（先行プレイ・全面公開では何もしない） ──
  const test = {
    add(n = 10000){ if (!Release.dev) return; w = load(); w.yen += n; save(); },
    zero(){ if (!Release.dev) return; w = blank(); save(); },
    inherit(){ if (!Release.dev) return; try { sessionStorage.setItem("inherit", "1"); Release.notice("次の1回で、遺産相続チャンスが起こります"); } catch (e) {} },
    all(){
      if (!Release.dev) return;
      w = load();
      Object.keys(SHOP.prices).forEach(g => { w.own[g] = { speed:3, kin:SHOP.kin.length, auto:1, skip:1 }; });
      Object.keys(SHOP.early).forEach(id => { w.early[id] = 1; });
      w.detail = 1;
      save();
    },
  };

  // 1000円以上が出た回：その回だけ、ふつうの速さにする（roulette-core.js の drawPrize が呼ぶ）。次の回の始まりでもとに戻る
  const normalOnce = () => { normal = true; api.fx(); };
  const roundStart = () => { normal = false; api.fx(); api.dimPochi(); };
  const api = { yen, own, has, draws, rate, skipOn, add, normalOnce, roundStart, fx(){}, dimPochi(){}, autoOn: () => false, isEarlyOpen, list, buy, setSkip, setWish, goal, reload,
           onChange: fn => listeners.push(fn), state: () => w, test };
  return api;
})();
// 「先に解放」した遊びは、日付の前でも開く（schedule.js の Release.isOpen が、この関数を見る）
Release.setExtraOpen(Shop.isEarlyOpen);

// 数を「1,250円」の形に
const yenText = n => Math.round(n).toLocaleString("ja-JP") + "円";


// ============================================================
// 遊ぶ画面の部品（ショップの画面・親戚の列・オートのボタン）。#shopbtn があるページだけ
// ============================================================
if (document.getElementById("shopbtn")) document.addEventListener("DOMContentLoaded", () => {
  const el = id => document.getElementById(id);
  let tab = "ability";

  // ── ショップの画面（上から下りてくるシート。下の操作バーとあたり表には重ならない） ──
  const sheet = document.createElement("div");
  sheet.id = "shop";
  sheet.hidden = true;
  sheet.innerHTML = `<div class="shop-card" role="dialog" aria-label="お年玉ショップ">
    <div class="shop-head"><b>お年玉ショップ</b><button class="shop-x" aria-label="とじる">×</button></div>
    <div class="shop-wallet">
      <div class="w-now"><small>👛 さいふ（使えるお金）</small><b id="shopYen"></b></div>
      <div class="w-total"><small>もらった合計</small><span id="shopTotal"></span><small>買っても減らない</small></div>
    </div>
    <p class="shop-goal" id="shopGoal" hidden></p>
    <div class="shop-tabs" role="tablist"><button data-tab="ability">能力</button><button data-tab="early">先に解放</button><button data-tab="wish">ほしい物</button></div>
    <ul class="shop-list" id="shopList"></ul>
    <div class="shop-dev" id="shopDev" hidden><small>🛠 テストモードだけの隠し操作</small>
      <button data-dev="add">+10000円</button><button data-dev="all">全部買う</button><button data-dev="zero">さいふを0に</button><button data-dev="inherit">次に遺産を起こす</button></div>
    <p class="shop-note">※お金はすべて架空です。本物のお金とは関係ありません。お金を払うこともありません。</p>
  </div>`;
  document.body.appendChild(sheet);
  const close = () => { sheet.hidden = true; };
  sheet.querySelector(".shop-x").onclick = close;
  sheet.onclick = e => { if (e.target === sheet) close(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  sheet.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
  sheet.querySelectorAll("[data-dev]").forEach(b => b.onclick = () => { Shop.test[b.dataset.dev](); });
  el("shopbtn").onclick = () => {
    if (!sheet.hidden) { close(); return; }
    stopAuto();
    el("pay").classList.remove("on");   // あたり表とは同時に出さない
    sheet.hidden = false;
    render();
  };

  function render(){
    el("walletYen").textContent = yenText(Shop.yen());
    renderKin();
    renderAuto();
    if (sheet.hidden) return;
    const book = readBook().filter(x => !x.s);
    el("shopYen").textContent = yenText(Shop.yen());
    el("shopTotal").textContent = yenText(book.reduce((a, x) => a + yenOf(x), 0));
    const g = Shop.goal();
    el("shopGoal").hidden = !g;
    if (g) el("shopGoal").textContent = g.rest ? `🎯 ${g.name}まで あと ${yenText(g.rest)}` : `🎯 ${g.name}が買えます！（ほしい物のタブ）`;
    sheet.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
    el("shopDev").hidden = !Release.dev;
    const rows = Shop.list(tab, mode);
    const head = tab === "ability" ? `<li class="si-empty">${SHOP.prices[mode] ? `ここの能力は「${GAME_NAMES[mode]}」だけに効きます（遊びごとに買う）` : "この遊びの能力は準備中です"}</li>` : "";
    el("shopList").innerHTML = head + rows.map(r => {
      const icon = r.face ? `<span class="si-ic face">${kinFace(r.face)}</span>` : `<span class="si-ic">${r.ic}</span>`;
      let right;
      if (r.toggle) right = `<button class="si-toggle ${r.toggle}" data-skip="${r.toggle === "on" ? 0 : 1}">${r.toggle === "on" ? "オン" : "オフ"}</button>`;
      else if (r.done) right = `<span class="si-done">✓</span>`;
      else if (r.note) right = `<span class="si-note">${r.note}</span>`;
      else {
        const short = r.price - Shop.yen();
        right = `<button class="si-buy" data-buy="${r.id}" ${short > 0 ? "disabled" : ""}>${yenText(r.price)}${short > 0 ? `<small>あと${yenText(short)}</small>` : ""}</button>`;
      }
      const goalBtn = r.goal ? `<button class="si-goal ${Shop.state().wish === r.id.slice(5) ? "on" : ""}" data-goal="${r.id.slice(5)}">🎯</button>` : "";
      return `<li class="${r.done ? "done" : ""}">${icon}<span class="si-body"><b>${r.name}</b>${r.desc ? `<small>${r.desc}</small>` : ""}</span>${goalBtn}${right}</li>`;
    }).join("");
    el("shopList").querySelectorAll("[data-buy]").forEach(b => b.onclick = () => {
      const id = b.dataset.buy;
      if (!Shop.buy(id)) return;
      SE.play("chime", { n: 3 });
      if (id.startsWith("wish:")) Release.notice(`${SHOP.wishes.find(x => x.id === id.slice(5)).name}を買った！（ホームのコレクションの棚に並びます）`);
      if (id === "detail" || id.endsWith(":kin")) renderPay();
    });
    el("shopList").querySelectorAll("[data-skip]").forEach(b => b.onclick = () => Shop.setSkip(mode, b.dataset.skip === "1"));
    el("shopList").querySelectorAll("[data-goal]").forEach(b => b.onclick = () => Shop.setWish(b.dataset.goal));
  }

  // ── 親戚の列（画面の下、操作バーのすぐ上に小さく並ぶ）。1回分のぽち袋もここに出す ──
  const strip = document.createElement("div");
  strip.id = "kin";
  strip.hidden = true;
  strip.setAttribute("aria-live", "polite");
  document.body.appendChild(strip);
  let shown = null;   // いま出しているぽち袋 [{t}, …]（最後が本命）。null なら、ふたの閉じたぽち袋
  function renderKin(){
    const n = Shop.draws(mode) - 1;
    strip.hidden = n < 1 || isKakutei();   // 確定モードでは親戚は来ない（ぽち袋1枚）
    document.body.classList.toggle("has-kin", !strip.hidden);
    if (strip.hidden) return;
    const people = SHOP.kin.slice(0, n);
    const bag = (x, k, who) => `<span class="pochi${x ? " open" : ""}${x && yenOf(x) >= BIG_PRIZE_YEN ? " big" : ""}" style="--k:${k}">${who}<i>${x ? x.t : "？"}</i></span>`;
    strip.innerHTML = people.map((p, k) => bag(shown && shown[k], k, `<span class="kin-face" title="${p.name}">${kinFace(p.id)}</span>`)).join("")
      + bag(shown && shown[n], n, `<span class="kin-face me">${(Release.find(mode) || {}).ic || "福"}</span>`);
  }
  Shop.showPochi = list => { shown = list.length > 1 ? list : null; strip.classList.remove("old"); renderKin(); };
  Shop.clearPochi = () => { strip.classList.remove("old"); if (shown) { shown = null; renderKin(); } };
  // 次の回が始まったら、前の回のぽち袋は消さずに、うすく残す（オートで速く回しても、金額が読めるように）
  Shop.dimPochi = () => { if (shown) strip.classList.add("old"); };

  // ── オート回し（買った遊びだけ。操作バーの右に「オート」ボタン） ──
  // 遊びごとの「次の一手」（人がボタンを押すのと同じことをする）
  const pressIf = id => { const b = el(id); if (b && !b.disabled && !b.hidden) b.click(); };
  const AUTO_STEP = {
    wheel: () => pressIf("go"), gara: () => pressIf("garago"), kuji: () => pressIf("kujigo"), dice: () => pressIf("dicego"),
    slot: () => {   // 回っていたら、止めるボタンを左から押す。止まっていたら回す
      const stop = [...document.querySelectorAll("#actbar .sb")].find(b => !b.disabled);
      if (stop) stop.click(); else if (!busy) pressIf("slotgo");
    },
    card: () => { if (!busy) pickOne(cards).click(); },   // めくり終わりなら1回目のタップで戻る。次のタップで1枚えらぶ
    kagami: () => {
      if (kagamiState === "choosing") pickOne(kagamiPieces.filter(p => !p.classList.contains("flip"))).click();
      else if (!busy) pressIf("kagamigo");
    },
  };
  const autoBtn = document.createElement("button");
  autoBtn.id = "autobtn";
  autoBtn.className = "act-auto";
  autoBtn.hidden = true;
  el("actbar").appendChild(autoBtn);
  let auto = null;   // 動いているときは {count:回数, timer, last:最後に結果が出た時刻}
  function renderAuto(){
    const can = !!Shop.own(mode, "auto") && !!AUTO_STEP[mode];
    autoBtn.hidden = !can;
    document.body.classList.toggle("has-auto", can);
    autoBtn.textContent = auto ? `とめる ${auto.count}/${SHOP.autoMax}` : "オート";
    autoBtn.classList.toggle("on", !!auto);
  }
  function stopAuto(){
    if (!auto) return;
    clearInterval(auto.timer);
    auto = null;
    renderAuto();
  }
  function startAuto(){
    if (auto) { stopAuto(); return; }
    auto = { count: 0, last: 0, gap: 0, game: mode };
    auto.timer = setInterval(() => {
      // 画面が見えていないとき（タブが裏のとき）・遊びが変わったとき・決めた回数になったら止める
      if (document.hidden || mode !== auto.game || auto.count >= SHOP.autoMax) { stopAuto(); return; }
      if (Date.now() - auto.last < auto.gap || (typeof inheriting !== "undefined" && inheriting)) return;   // 遺産相続の画面のあいだは待つ
      AUTO_STEP[mode]();
    }, 250);
    renderAuto();
  }
  autoBtn.onclick = startAuto;
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopAuto(); });
  Shop.onAward = (list = []) => {
    if (!auto) return;
    auto.count++;
    auto.last = Date.now();
    // 次を始めるまでの待ち：ふつうは速さに合わせて短く。親戚がいるときは金額が読めるだけ、1000円以上はお祝いが見えるだけ待つ
    auto.gap = Math.max(SHOP.autoGap * Shop.rate(mode), list.length > 1 ? SHOP.autoKinGap : 0,
      list.some(x => yenOf(x) >= SHOP.normalFromYen) ? SHOP.autoWinGap : 0);
    renderAuto();
    if (auto.count >= SHOP.autoMax) setTimeout(stopAuto, 0);
  };
  Shop.autoOn = () => !!auto;
  Shop.stopAuto = stopAuto;

  // 演出スキップ中は、CSS の動き（カードのめくりなど）も速くする（shop.css の body.fx-skip）
  const renderFx = () => document.body.classList.toggle("fx-skip", Shop.rate(mode) <= SHOP.skipRate);
  Shop.fx = renderFx;   // 1000円以上の回で、ふつうの速さに戻すとき・次の回で戻すときにも呼ぶ

  Shop.onChange(() => { render(); renderFx(); });
  onChange.push(() => { if (!busy) Shop.clearPochi(); render(); renderFx(); });   // 遊びを変えたとき・結果が出たとき（roulette-core.js）
  Release.onChange(() => { Shop.reload(); });
  render();
  renderFx();
});
// 遊ぶ画面以外では、何もしない道具にしておく（award などから呼んでも困らないように）
Shop.showPochi = Shop.showPochi || (() => {});
Shop.clearPochi = Shop.clearPochi || (() => {});
Shop.onAward = Shop.onAward || (() => {});
Shop.stopAuto = Shop.stopAuto || (() => {});
