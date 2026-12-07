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
const topOdds = bigPrizeOdds(items)[0];                // いちばん大きい賞金と確率 {t:"10000円", text:"1/10000"}（今は使っていない。戻すとき用）
// ※ ホームのキャッチコピーと確率の表示（.catch と #topOdds）は外した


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
// Xでシェア（お年玉帳の「何年分・合計いくら」を入れる。お年玉は年に1回なので、1回＝1年と数える。確定モードは入れない）
// ============================================================
function updateShare(){
  const normal = readBook().filter(x => !x.s);
  const sum = normal.reduce((a, x) => a + yenOf(x), 0);
  const early = Release.phase() === "early" ? "\n先行プレイ中" : "";
  const text = normal.length
    ? `${SITE_NAME}で ${countYears(normal)}年分のお年玉をもらって、合計 ${sum}円になりました${early}\n#${HASHTAG}`
    : `${SHARE_TITLE}\n${SITE_NAME}で運だめし！${early}\n#${HASHTAG}`;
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
  const sureCount = countYears(all.filter(x => x.s));   // 確定モードの記録の数（年）
  const sum = normal.reduce((a, x) => a + yenOf(x), 0);

  // 日ごとに集計（確定モードは除く）。perDay["1/2"] = {s:合計, n:何年分}。親戚のぽち袋で同じ時刻の記録は、まとめて1年
  const perDay = {};
  normal.forEach((x, k) => {
    const key = monthDay(new Date(x.d));
    perDay[key] = perDay[key] || {s: 0, n: 0};
    perDay[key].s += yenOf(x);
    if (k === 0 || normal[k - 1].d !== x.d) perDay[key].n++;
  });
  const days = Object.keys(perDay).slice(-CHART_DAYS);
  const maxYen = Math.max(1, ...days.map(k => perDay[k].s));   // いちばん多い日（棒の長さの基準）

  // 合計
  $("sum").innerHTML = all.length
    ? `全${countYears(normal)}年分　合計 <b>${sum}円</b>${sureCount ? `<br><small>★確定モードの${sureCount}年分は、合計に入れていません</small>` : ""}`
    : "まだ記録がありません。遊ぶとここに残ります。";
  // 先行プレイ中は、記録が全面公開の日に消えることを小さく書いておく
  if (Release.phase() === "early") $("sum").innerHTML += `<br><small class="early-note">先行プレイの記録は、${Release.launchText}に消えます</small>`;
  // 日ごとの棒グラフ（棒は最低 2% の長さ）
  $("chart").innerHTML = days.map(k =>
    `<div class="bar"><span>${k}</span><i style="width:${Math.max(perDay[k].s / maxYen * 100, 2)}%"></i><em>${perDay[k].s}円（${perDay[k].n}年分）</em></div>`).join("");
  // 新しい順の一覧
  $("list").innerHTML = all.slice(-LIST_COUNT).reverse().map(x => {
    const t = new Date(x.d);
    const gm = grandmaItem(x.t);   // おばあちゃんの所持品ルーレットで出た資産なら、名前もそえる
    const ih = inheritItem(x.t);   // 遺産相続チャンスで出た遺産なら、名前もそえる
    return `<li>${monthDay(t)} ${pad2(t.getHours())}:${pad2(t.getMinutes())}　${GAME_NAMES[x.m] || ""}　${gm ? `👵${gm.name} ` : ih ? `📜遺産 ${ih.name} ` : ""}${x.t}${x.s ? "　★確定" : ""}</li>`;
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
