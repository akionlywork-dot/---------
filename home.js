// ===== home.js：ホーム画面（index.html） =====
// 上から：キャッチコピーの確率 → 新着 → メニューの鍵とシルエット → 次の解放 → 下のボタンとパネル
//         → 挑戦の記録とシェア → 来場スタンプ → 今日の運勢 → お年玉帳
// スクロールしなくてよいように、記録・スタンプ・運勢・遊び方は「パネル」（下から出る板）にしまってある
// ※ 先に読み込まれているもの：schedule.js（公開日・スタンプ・シェア）、prizes.js（賞金表・確率・記録を読む）、fortune.js（運勢の文章）

// ============================================================
// 決まった数字
// ============================================================
const GAME_NAMES = Object.fromEntries(GAME_LIST.map(g => [g.id, g.name]));   // {wheel:"ルーレット", …}
const CHART_DAYS = 7;            // お年玉帳のグラフに出す日数（新しい日から）
const LIST_COUNT = 12;           // お年玉帳の一覧に出す記録の数（新しいものから）
const FORTUNE_KEY = Release.saveKey("otoshidama-fortune");   // 今日の運勢を保存する場所の名前。中身は {day:"2026-12-10", level, msg, money, item, color}

// ============================================================
// 小さな道具
// ============================================================
const $ = id => document.getElementById(id);           // id で画面の部品を取り出す
const pad2 = n => String(n).padStart(2, "0");          // 5 → "05"
const monthDay = date => `${date.getMonth() + 1}/${date.getDate()}`;   // "1/2" の形の日付
const pickOne = list => list[Math.random() * list.length | 0];         // 配列からランダムに1つ
const topOdds = bigPrizeOdds(items)[0];                // いちばん大きい賞金と確率 {t:"10000円", text:"1/10000"}

// ============================================================
// キャッチコピーの下の確率（賞金表から自動）
// ============================================================
$("topOdds").textContent = `${topOdds.t}は ${topOdds.text}`;

// ============================================================
// 新着のお知らせ（解放日とその次の日だけ）
// ============================================================
const newId = Release.newest();
if (newId) {
  $("news").hidden = false;
  $("news").href = Release.href(newId);
  $("news").innerHTML = `<b>NEW!</b> ${GAME_NAMES[newId]}が解放されました　あそぶ ›`;
}

// ============================================================
// メニュー：まだ解放されていない遊びは、シルエット（黒いかげ）と「？？？」にして押せなくする
// ============================================================
document.querySelectorAll(".menu a[data-id]").forEach(a => {
  const id = a.dataset.id;
  if (Release.isOpen(id)) return;
  a.classList.add("locked");
  if (id === Release.nextId()) a.classList.add("next");
  a.removeAttribute("href");                    // 押してもページが変わらないように
  a.setAttribute("aria-disabled", "true");
  a.lastChild.textContent = "？？？";           // 名前をかくす（いちばん後ろの文字が名前）
  const note = document.createElement("small");
  note.textContent = "🔒 " + Release.lockText(id);
  a.appendChild(note);
});

// ============================================================
// 次の解放（シルエットで予告）
// ============================================================
const nextId = Release.nextId();
if (nextId) {
  const icon = document.querySelector(`.menu a[data-id="${nextId}"] svg`).cloneNode(true);   // メニューの絵を借りる
  $("next").hidden = false;
  $("next").innerHTML = `<div class="sil"></div><div><h2>次の遊び</h2><p class="q">？？？</p><p>${Release.dateText(nextId)} 解放　<b>あと${Release.daysUntil(nextId)}日</b></p></div>`;
  $("next").querySelector(".sil").appendChild(icon);
}

// ============================================================
// 下のボタンとパネル（押すと下から出てくる。暗いところ・「とじる」・Escキーで閉じる）
// ============================================================
const openSheet = id => $(id).classList.add("on");
const closeSheets = () => document.querySelectorAll(".sheet-ov.on").forEach(el => el.classList.remove("on"));
document.querySelectorAll(".dock [data-sheet]").forEach(b => b.onclick = () => openSheet(b.dataset.sheet));
document.querySelectorAll(".sheet-ov").forEach(el => el.onclick = e => {
  if (e.target === el || e.target.classList.contains("close")) closeSheets();   // パネルの外（暗いところ）か「とじる」
});
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeSheets(); $("ov").classList.remove("on"); } });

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
  $("stampBadge").textContent = count;   // 下のボタンに、たまった数を出す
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
  $("fortuneBadge").hidden = !notYet;   // まだひいていない日は、下のボタンに「!」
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

// ============================================================
// お年玉帳を画面に書く
// ============================================================
let clearArmed = false;   // 「ぜんぶ消す」を1回押したら true（もう1回押すと本当に消える）

function renderBook(){
  const all = readBook();
  const normal = all.filter(x => !x.s);            // 確定モード以外の記録
  const sureCount = all.length - normal.length;    // 確定モードの記録の数
  const sum = normal.reduce((a, x) => a + yenOf(x), 0);

  // 日ごとに集計（確定モードは除く）。perDay["1/2"] = {s:合計, n:回数}
  const perDay = {};
  normal.forEach(x => {
    const key = monthDay(new Date(x.d));
    perDay[key] = perDay[key] || {s: 0, n: 0};
    perDay[key].s += yenOf(x);
    perDay[key].n++;
  });
  const days = Object.keys(perDay).slice(-CHART_DAYS);
  const maxYen = Math.max(1, ...days.map(k => perDay[k].s));   // いちばん多い日（棒の長さの基準）

  // 合計
  $("sum").innerHTML = all.length
    ? `全${normal.length}回　合計 <b>${sum}円</b>${sureCount ? `<br><small>★確定モードの${sureCount}回分は、合計に入れていません</small>` : ""}`
    : "まだ記録がありません。遊ぶとここに残ります。";
  // 日ごとの棒グラフ（棒は最低 2% の長さ）
  $("chart").innerHTML = days.map(k =>
    `<div class="bar"><span>${k}</span><i style="width:${Math.max(perDay[k].s / maxYen * 100, 2)}%"></i><em>${perDay[k].s}円（${perDay[k].n}回）</em></div>`).join("");
  // 新しい順の一覧
  $("list").innerHTML = all.slice(-LIST_COUNT).reverse().map(x => {
    const t = new Date(x.d);
    const gm = grandmaItem(x.t);   // おばあちゃんの所持品ルーレットで出た資産なら、名前もそえる
    return `<li>${monthDay(t)} ${pad2(t.getHours())}:${pad2(t.getMinutes())}　${GAME_NAMES[x.m] || ""}　${gm ? `👵${gm.name} ` : ""}${x.t}${x.s ? "　★確定" : ""}</li>`;
  }).join("");

  $("clr").textContent = "ぜんぶ消す";
  clearArmed = false;
  $("clr").hidden = !all.length;   // 記録がないときは「ぜんぶ消す」を隠す
}

// 「ぜんぶ消す」：まちがえて消さないように、2回押したときだけ消す（お年玉帳と挑戦の記録。スタンプと運勢は残す）
$("clr").onclick = () => {
  if (!clearArmed) {
    clearArmed = true;
    $("clr").textContent = "ほんとに消す？";
    return;
  }
  try { localStorage.removeItem(BOOK_KEY); localStorage.removeItem(STATS_KEY); } catch (e) {}
  renderBook();
  renderRecord();
};
$("book").onclick = () => { renderBook(); $("ov").classList.add("on"); };   // 帳面を開く
$("cls").onclick = () => $("ov").classList.remove("on");                     // 帳面を閉じる
renderBook();
