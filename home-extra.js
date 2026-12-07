// ===== home-extra.js：今は使っていないホームの部品（挑戦の記録・来場スタンプ・今日の運勢） =====
// 2026-12 にホームをすっきりさせたとき、画面から外した。あとで戻せるように、部品だけ残してある。
// （このファイルは、今はどのページも読み込んでいない）
//
// 戻し方：
//   1. index.html に箱を足す：<section class="box" id="record"></section> など（record / stamps / fortune）
//   2. 運勢を戻すなら、index.html で fortune.js を読み込む
//   3. index.html の home.js のあとに <script src="home-extra.js"></script> を足す
//   見た目（.tries .bigs .stampgrid .slip など）は home.css に残してある
// ※ 来場スタンプを押すしくみ（schedule.js）と、挑戦の記録を保存するしくみ（roulette-core.js）は今も動いている。
//   画面に出していないだけなので、戻せば今までの分も出る

const FORTUNE_KEY = Release.saveKey("otoshidama-fortune");   // 今日の運勢を保存する場所の名前。中身は {day:"2026-12-10", level, msg, money, item, color}
const pickOne = list => list[Math.random() * list.length | 0];   // 配列からランダムに1つ

// ============================================================
// 挑戦の記録（全部の遊びの合計）と、Xでシェア
// ============================================================
function renderRecord(){
  const stats = readStats();
  let plays = 0;
  const hits = {};
  Object.values(stats).forEach(s => {
    plays += s.plays;
    Object.entries(s.hits).forEach(([t, n]) => hits[t] = (hits[t] || 0) + n);
  });
  const rows = bigPrizeOdds(items).map(x => `<li><b>${x.t}</b><span>${x.text}</span><em>${hits[x.t] || 0}回</em></li>`).join("");
  const text = plays
    ? `${SITE_NAME}で${plays}回挑戦して、${topOdds.t}は${hits[topOdds.t] || 0}回でした（${topOdds.t}は${topOdds.text}）\n${CATCH_COPY}\n#${HASHTAG}`
    : `${SITE_NAME}　${CATCH_COPY}（${topOdds.t}は${topOdds.text}）\n#${HASHTAG}`;
  $("record").innerHTML = `<h2>挑戦の記録</h2>
    <p class="tries">これまで <b>${plays}</b> 回</p>
    <ul class="bigs">${rows}</ul>
    <a class="share" href="${shareLink(text)}" target="_blank" rel="noopener">Xでシェア</a>`;
}
renderRecord();

// ============================================================
// 来場スタンプカード（スタンプを押すのは schedule.js。ここでは見せるだけ）
// ============================================================
function renderStamps(){
  const days = Release.stampDays(), got = Release.readStamps(), today = Release.todayKey();
  const count = days.filter(d => got.includes(d)).length;
  const title = STAMP_TITLES.filter(x => count >= x.count).pop();   // もらえた中でいちばん上の称号
  const nextTitle = STAMP_TITLES.find(x => count < x.count);
  const cells = days.map(d => {
    const [, m, day] = d.split("-").map(Number);
    const cls = got.includes(d) ? "got" : d === today ? "today" : d < today ? "miss" : "";
    return `<li class="${cls}" title="${m}/${day}"><span>${day}</span></li>`;   // 日にちだけ出す（月は見出しに）
  }).join("");
  const [, firstMonth] = days[0].split("-").map(Number);
  $("stamps").innerHTML = `<h2>来場スタンプ <small>${firstMonth}月　${count} / ${days.length}</small></h2>
    <ol class="stampgrid">${cells}</ol>
    <p class="title">${title ? `称号：<b>${title.title}</b>` : "まだ称号はありません"}${nextTitle ? `<br><small>あと${nextTitle.count - count}個で「${nextTitle.title}」</small>` : ""}</p>`;
}
renderStamps();

// ============================================================
// 今日の運勢（1日1回。同じ日は同じ結果）
// ============================================================
function readFortune(){
  try { return JSON.parse(localStorage.getItem(FORTUNE_KEY) || "null"); } catch (e) { return null; }
}
// 出やすさ w の比率で運勢を1つ選ぶ
function pickLevel(){
  const total = FORTUNE.levels.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * total;
  return FORTUNE.levels.find(x => (r -= x.w) < 0) || FORTUNE.levels[0];
}
function drawFortune(){
  const level = pickLevel();
  const result = { day: Release.todayKey(), level: level.name, msg: pickOne(level.msgs), money: pickOne(FORTUNE.money), item: pickOne(FORTUNE.items), color: pickOne(FORTUNE.colors) };
  try { localStorage.setItem(FORTUNE_KEY, JSON.stringify(result)); } catch (e) {}
  SE.play("suzu");
  renderFortune(true);
}
function renderFortune(justDrawn){
  const f = readFortune();
  const notYet = !f || f.day !== Release.todayKey();
  if (notYet) {   // 今日はまだひいていない
    $("fortune").innerHTML = `<h2>今日の運勢</h2><p>1日1回、ひけます（お金はもらえません）</p><button class="draw" id="drawFortune">運勢をひく</button>`;
    $("drawFortune").onclick = drawFortune;
    return;
  }
  $("fortune").innerHTML = `<h2>今日の運勢</h2>
    <div class="slip${justDrawn ? " pop" : ""}"><p class="lv">${f.level}</p><p>${f.msg}</p>
    <dl><dt>金運</dt><dd>${f.money}</dd><dt>ラッキーアイテム</dt><dd>${f.item}</dd><dt>ラッキーカラー</dt><dd>${f.color}</dd></dl></div>
    <p><small>また明日ひけます</small></p>`;
}
renderFortune(false);

