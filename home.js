// ===== home.js：ホーム画面 =====
// お年玉帳（ゲーム側 roulette-core.js が保存した記録を読む）と、帳面の開閉。背景の飾りは bg.js
// ※ ホームとゲームは別のページなので、下の BOOK_KEY は roulette-core.js と同じ中身を書いている
// ※ 遊びの名前と公開日は schedule.js の GAME_LIST（このファイルより先に読み込まれる）

// ============================================================
// 決まった数字
// ============================================================
const BOOK_KEY = "otoshidama";   // お年玉帳を保存する場所の名前（roulette-core.js と同じにすること）
const GAME_NAMES = Object.fromEntries(GAME_LIST.map(g => [g.id, g.name]));   // {wheel:"ルーレット", …}
const CHART_DAYS = 7;            // グラフに出す日数（新しい日から）
const LIST_COUNT = 12;           // 一覧に出す記録の数（新しいものから）

// ============================================================
// 小さな道具
// ============================================================
const $ = id => document.getElementById(id);           // id で画面の部品を取り出す
const yenOf = record => parseInt(record.t) || 0;       // "100円" → 100
const pad2 = n => String(n).padStart(2, "0");          // 5 → "05"
const monthDay = date => `${date.getMonth() + 1}/${date.getDate()}`;   // "1/2" の形の日付

// お年玉帳を読む。1つの記録は {d:時刻, t:金額, m:遊びの名前, s:1なら確定モード}
function readBook(){
  try { return JSON.parse(localStorage.getItem(BOOK_KEY) || "[]"); } catch (e) { return []; }
}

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
    return `<li>${monthDay(t)} ${pad2(t.getHours())}:${pad2(t.getMinutes())}　${GAME_NAMES[x.m] || ""}　${x.t}${x.s ? "　★確定" : ""}</li>`;
  }).join("");

  $("book").textContent = `お年玉帳をひらく（${normal.length}回）`;
  $("clr").textContent = "ぜんぶ消す";
  clearArmed = false;
  $("clr").hidden = !all.length;   // 記録がないときは「ぜんぶ消す」を隠す
}

// 「ぜんぶ消す」：まちがえて消さないように、2回押したときだけ消す
$("clr").onclick = () => {
  if (!clearArmed) {
    clearArmed = true;
    $("clr").textContent = "ほんとに消す？";
    return;
  }
  try { localStorage.removeItem(BOOK_KEY); } catch (e) {}
  renderBook();
};
$("book").onclick = () => { renderBook(); $("ov").classList.add("on"); };   // 帳面を開く
$("cls").onclick = () => $("ov").classList.remove("on");                     // 帳面を閉じる
renderBook();

// ============================================================
// メニュー：まだ解放されていない遊びに鍵をつける（押せなくして、「12/12 解放」「あと2日」を出す）
// ============================================================
document.querySelectorAll(".menu a[data-id]").forEach(a => {
  const id = a.dataset.id;
  if (Release.isOpen(id)) return;
  a.classList.add("locked");
  if (id === Release.nextId()) a.classList.add("next");
  a.removeAttribute("href");                    // 押してもページが変わらないように
  a.setAttribute("aria-disabled", "true");
  const note = document.createElement("small");
  note.textContent = "🔒 " + Release.lockText(id);
  a.appendChild(note);
});
