// ===== home.js：ホーム画面（index.html） =====
// 上から：キャッチコピーの確率 → メニュー（まだの遊びはシルエット、新しい遊びに NEW の帯）→ 遊び方（右上の？）
//         → Xでシェア → お年玉帳
// ※ 先に読み込まれているもの：schedule.js（公開日・シェア）、prizes.js（賞金表・確率・記録を読む）
// ※ 挑戦の記録・来場スタンプ・今日の運勢の画面は、今は出していない（部品は home-extra.js に残してある）

// ============================================================
// 決まった数字
// ============================================================
const GAME_NAMES = Object.fromEntries(GAME_LIST.map(g => [g.id, g.name]));   // {wheel:"ルーレット", …}
const CHART_DAYS = 7;            // お年玉帳のグラフに出す日数（新しい日から）
const LIST_COUNT = 12;           // お年玉帳の一覧に出す記録の数（新しいものから）

// ============================================================
// 小さな道具
// ============================================================
const $ = id => document.getElementById(id);           // id で画面の部品を取り出す
const pad2 = n => String(n).padStart(2, "0");          // 5 → "05"
const monthDay = date => `${date.getMonth() + 1}/${date.getDate()}`;   // "1/2" の形の日付
const topOdds = bigPrizeOdds(items)[0];                // いちばん大きい賞金と確率 {t:"10000円", text:"1/10000"}

// ============================================================
// キャッチコピーの下の確率（賞金表から自動）
// ============================================================
$("topOdds").textContent = `${topOdds.t}は ${topOdds.text}`;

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

// 先行プレイの間だけ、タイトルの下に「先行プレイバージョン」の帯を大きく出す（全面公開の日は schedule.js の LAUNCH_AT）
if (Release.phase() === "early") {
  $("earlyNote").textContent = `いまはルーレットだけ。${Release.launchText} から順に解放`;
  $("earlyBanner").hidden = false;
}

// 解放されたばかりの遊び（解放日とその次の日）のタイルに、斜めの「NEW」の帯をつける（見た目は home.css の .menu a.new）
const newId = Release.newest();
if (newId) document.querySelector(`.menu a[data-id="${newId}"]`).classList.add("new");

// 公開の段階が変わっていないか、タイルを押す直前にも調べる（開いたまま 12/10 0:00 をまたいだ人のため）。
// 変わっていたら（先行プレイ → 全面公開）、お知らせを少し見せてから、タイルを今の段階で出し直す（ページを開き直す）
Release.onChange(() => setTimeout(() => location.reload(), 1800));
document.querySelector(".menu").addEventListener("click", e => {
  if (Release.refresh()) e.preventDefault();   // 切り替わったときは、いったん止めて画面を出し直す
}, true);

// ============================================================
// 遊び方（右上の「？」）。暗いところ・「とじる」・Escキーで閉じる
// ============================================================
const closeHelp = () => $("help").classList.remove("on");
$("helpBtn").onclick = () => $("help").classList.add("on");
$("help").onclick = e => { if (e.target === $("help") || e.target.classList.contains("close")) closeHelp(); };
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeHelp(); $("ov").classList.remove("on"); } });

// ============================================================
// Xでシェア（遊んだ回数と、いちばん大きい賞金が出た回数を入れる）
// ============================================================
function updateShare(){
  let plays = 0, topHits = 0;
  Object.values(readStats()).forEach(x => { plays += x.plays; topHits += x.hits[topOdds.t] || 0; });
  const text = plays
    ? `${SITE_NAME}で${plays}回挑戦して、${topOdds.t}は${topHits}回でした（${topOdds.t}は${topOdds.text}）
${CATCH_COPY}
#${HASHTAG}`
    : `${SITE_NAME}　${CATCH_COPY}（${topOdds.t}は${topOdds.text}）
#${HASHTAG}`;
  $("share").href = shareLink(text);
}
updateShare();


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
  updateShare();
};
$("book").onclick = () => { renderBook(); $("ov").classList.add("on"); };   // 帳面を開く
$("cls").onclick = () => $("ov").classList.remove("on");                     // 帳面を閉じる
renderBook();
