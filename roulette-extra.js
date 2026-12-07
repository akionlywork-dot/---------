// ===== roulette-extra.js：おまけと起動 =====
// 画像で保存、あたり表の開閉、確定演出（cutin）、あたり表の中身（renderPay）、合言葉、いちばん最後の起動処理。
// 読み込み順は core → games → extra です（HTMLの下のほうを参照）。

// ============================================================
// 決まった数字
// ============================================================
// 合言葉と、それで変わるモード（※変えないこと）
const PASSWORDS = {"かくてい":"sure", "ちょいあま":"sweet", "ふつう":"normal"};
const MODE_MESSAGES = {sure:"確定モード", sweet:"ちょいあまモード", normal:"ふつうにもどしました"};

const SECRET_TAP = { count: 3, within: 1500 };   // タイトルを 1.5秒以内に 3回タップすると、合言葉の入力欄が出る
const SAVE_IMAGE = { width: 1080, height: 1350 }; // 保存する画像の大きさ（ピクセル。SNS で見やすい 4:5 の縦長）

// シェア（X）で使う文字。公開URL（SITE_URL）・キャッチコピー・ハッシュタグは schedule.js にある
const PLAY_VERB = {wheel:"回して", slot:"回して", card:"めくって", gara:"回して", kuji:"ひいて", dice:"ふって", kagami:"割って"};   // 「〇回◯◯、」の動詞（前のシェアの文で使っていた。今は使っていない）
const CUTIN_TIME = 3300;                         // 確定演出（斜めの帯）を出しておく時間（ミリ秒）
const FESTIVAL = {                               // お祭り（確定モードのあいだ）
  lanterns: 9,                                   // 提灯の数
  fireworksEvery: 1100,                          // 花火を打つ間かく（ミリ秒）
  fukuEvery: 1300,                               // 「福」を降らせる間かく
  fukuCount: 5,                                  // 1回に降らせる数
  drumEvery: 1200,                               // 太鼓のリズムの間かく
};

// ============================================================
// 画像で保存（スマホなら共有画面、だめならダウンロード）
// ============================================================
// 今日（0時から）の記録：確定モードは入れない。{count:回数, yen:合計}
function todayTotals(){
  const start = new Date().setHours(0, 0, 0, 0);
  const today = readBook().filter(x => !x.s && x.d >= start);
  return { count: countYears(today), yen: today.reduce((sum, x) => sum + yenOf(x), 0) };
}

// いちばん大きい賞金の「確率・出た回数・挑戦回数」（シェアの文と画像で使う。確率は ふつうのときの値）
function topOdds(game = mode){
  const top = bigPrizeOdds(GAMES[game].table, "normal")[0], stats = statsOf(game);
  return { t: top.t, text: top.text, hits: stats.hits[top.t] || 0, plays: stats.plays };
}

function saveResultImage(){
  if (!lastResult) return;
  const { width: W, height: H } = SAVE_IMAGE, cx = W / 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  const RED = "#b3202a", INK = "#3a2a20", GOLD = "#d4a437";
  // 背景（上から下へ色が変わる）と二重の枠
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#fbf0d8");
  grad.addColorStop(1, "#f3d9a6");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.lineWidth = 24; g.strokeStyle = RED; g.strokeRect(36, 36, W - 72, H - 72);
  g.lineWidth = 6;  g.strokeStyle = INK; g.strokeRect(64, 64, W - 128, H - 128);
  // 文字を書く道具：size=大きさ, color=色, y=高さ（真ん中ぞろえ）
  const font = "'Yomogi','Hiragino Maru Gothic ProN',sans-serif";
  const text = (str, size, color, y, bold = false) => {
    g.font = `${bold ? "bold " : ""}${size}px ${font}`;
    g.fillStyle = color;
    g.fillText(str, cx, y, W - 180);   // 最後の数字：これより横に長いときは縮めて収める
  };
  g.textAlign = "center";
  const odds = topOdds(lastResult.game), today = todayTotals();

  text("お年玉ひろば", 40, INK, 150);
  text(SHARE_TITLE, 56, RED, 240);
  // 今日の結果（金色の帯の上に大きく）
  text(`今日の結果　${new Date().toLocaleDateString("ja-JP")}`, 40, INK, 360);
  g.fillStyle = "#fff8ea"; g.strokeStyle = GOLD; g.lineWidth = 8;
  g.beginPath(); g.roundRect(150, 400, W - 300, 260, 36); g.fill(); g.stroke();
  text(lastResult.count > 1 ? `${lastResult.gameName}・ぽち袋${lastResult.count}枚の合計` : lastResult.gameName, 40, INK, 465);   // 親戚がいて何枚も出たときは合計
  text(lastResult.t, 150, RED, 615, true);
  // 何年目のお年玉か（お年玉は年に1回なので、1回＝1年と数える。確定モードは数えないので、別の書き方）
  text(lastResult.kakutei ? "★確定モード（年数には数えない）" : `${lastResult.tryNo}年目のお年玉`, 60, INK, 780);
  // 今までに大当たりが出た回数（10000円の確率の文字は、出さないことにした）
  text(`これまで ${odds.plays}年で、${odds.t}は ${odds.hits}回`, 42, INK, 900);
  text(`今日は ${today.count}年分　合計 ${today.yen}円`, 42, INK, 980);
  text("※お金は架空です（本当のお金はもらえません）", 30, INK, 1170);
  text(siteUrl().replace(/^https?:\/\//, ""), 28, INK, 1220);

  canvas.toBlob(async blob => {
    if (InApp.on) { InApp.saveHelp(blob); return; }   // インスタなどアプリの中では、画像を出して「長押しで保存」（schedule.js）
    const file = new File([blob], "otoshidama.png", {type: "image/png"});
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      try { await navigator.share({files: [file]}); return; } catch (e) {}
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "otoshidama.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);   // 使い終わった一時URLを片づける
  });
}
$("save").onclick = saveResultImage;

// ============================================================
// X（旧Twitter）でシェア：「今年のお年玉は 100円でした（ルーレット・3年目）」の文を作り、投稿画面へのリンクにする
//   お年玉は年に1回なので、1回＝1年と数える。確定モードは「ネタモード」、先行プレイ中は「先行プレイ中」とそえる
//   URL は shareLink（schedule.js）がうしろにつける
// ============================================================

function shareText(){
  const r = lastResult && lastResult.game === mode ? lastResult : null;
  const early = Release.phase() === "early" ? "\n先行プレイ中" : "";
  if (!r) return `${SHARE_TITLE}\n${SITE_NAME}の${GAME_NAMES[mode]}で運だめし！${early}\n#${HASHTAG}`;
  const when = r.kakutei ? "ネタモード" : `${r.tryNo}年目`;
  const word = r.word ? `\n${r.word}` : "";
  return `今年のお年玉は ${r.label || r.t}でした（${r.gameName}・${when}）${word}${early}\n#${HASHTAG}`;
}

// シェアのリンクを書きかえる（shareLink は schedule.js）
function updateShare(){
  if ($("share")) $("share").href = shareLink(shareText());
}
onChange.push(updateShare);
$("paybtn").onclick = () => $("pay").classList.toggle("on");   // あたり表を開く／閉じる
$("pay").onclick = () => $("pay").classList.remove("on");      // あたり表をタップで閉じる

// ============================================================
// 確定演出（ゲームやガチャでおなじみの流れ：警告 → 覚醒 → SSR確定）。見た目は roulette.css の #ci
// ============================================================
function showCutin(){
  const el = document.createElement("div");
  el.id = "ci";
  el.innerHTML = '<div class="dim"></div><div class="band b1">WARNING!!</div><div class="band b2">覚醒</div><div class="band b3">SSR 確定！</div>';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), CUTIN_TIME);
  // 帯が出るタイミングに合わせて音を鳴らす
  setTimeout(() => { SE.play("don"); SE.play("don", {when: .12}); }, 100);
  setTimeout(() => { SE.play("don"); SE.play("suzu", {when: .1}); }, 1100);
  setTimeout(() => { SE.play("chime"); SE.play("suzu", {when: .4}); }, 2000);
}

// ============================================================
// あたり表（今の遊びとテーマに合わせて中身を作る）
// ============================================================
// 確率はすべて賞金表（items / GAMES）から自動で計算する（chances / oddsByAmount は roulette-core.js）
function renderPay(){
  const symbols = THEMES[theme].sym, game = GAMES[mode], table = game.table, p = chances(table, luckMode);
  const odds = k => `<td class="odds">${oddsText(p[k], !!table[k].oneIn)}</td>`;   // 1行ずつの確率のマス
  const head = (title, first) => `<b>${title}</b><br><small>むずかしさ：${game.level}</small>${luckNote()}`
    + `<table><tr class="th"><td>${first}</td>${first === "金額" ? "" : "<td>金額</td>"}<td class="odds">確率</td></tr>`;
  const foot = text => `</table><small>${text}</small><br><small>※「惜しい！」の演出は見せ方だけで、確率とは関係ありません</small>`;
  let html;
  if (mode === "slot") {
    const label = k => /^t\d$/.test(k) ? `${symbols[+k[1]]} ${symbols[+k[1]]} ${symbols[+k[1]]}`
      : k === "pair" ? "同じ絵柄が2つ" : k === "again" ? "↻ ↻ ↻" : "ばらばら";
    html = head("あたり表", "絵柄") + table.map((x, k) => `<tr><td>${label(x.k)}</td><td>${x.t}</td>${odds(k)}</tr>`).join("") + foot("3つそろった絵柄の金額");
  }
  else if (mode === "dice") {
    const roleCell = role => ROLE[role][0] + (ROLE[role][1] ? `<br><small>${ROLE[role][1]}</small>` : "");
    html = head("チンチロの役と金額", "役") + table.map((x, k) => `<tr><td>${roleCell(x.role)}</td><td>${x.t}</td>${odds(k)}</tr>`).join("") + foot("「目なし」はふり直し");
  }
  else if (mode === "kuji") html = head("運勢と金額", "運勢") + table.map((x, k) => `<tr><td>${x.f}</td><td>${x.t === "もう一回" ? "ひき直し" : x.t}</td>${odds(k)}</tr>`).join("") + foot("ひいた運勢の金額がもらえる");
  else if (mode === "gara") html = head("玉の色と金額", "玉") + table.map((x, k) => `<tr><td><span class="dot" style="background:${ballColor(x.t)}"></span></td><td>${x.t}</td>${odds(k)}</tr>`).join("") + foot("出てきた玉の金額がもらえる");
  else {   // ルーレット・カード・鏡開きは、同じ金額をまとめて出す
    let rows = oddsByAmount(table, luckMode).map(x => `<tr><td>${x.t}</td><td class="odds">${x.text}</td></tr>`).join("");
    if (mode === "wheel") rows += `<tr><td>？？？<br><small>ひみつの確定演出</small></td><td class="odds">1/${GRANDMA.oneIn}</td></tr>`;   // おばあちゃん（roulette-grandma.js）
    html = head("あたり表", "金額") + rows + foot(mode === "card" ? "3枚から1枚えらぶ。めくった金額がもらえる。「もう一回」はえらび直し"
      : mode === "kagami" ? "割れた5つのかけらから1つえらぶ。めくった金額がもらえる。「もう一回」はえらび直し"
      : "針が止まったマスの金額。「もう一回」は自動でもう一度回る");
  }
  $("pay").innerHTML = html + payMore(table);
}

// あたり表の下に足す：親戚のぽち袋の説明と、「あたり表の詳細」（ショップで買ったとき。shop.js）
//   確率は ぽち袋1枚ごと。親戚がいると1回で何枚も引くので、そのぶん出やすくなる（大当たりの確率そのものは変わらない）
function payMore(table){
  const n = isKakutei() ? 1 : Shop.draws(mode);
  const top = topPrize(table), pTop = oddsByAmount(table, luckMode).find(x => x.t === top.t);
  let html = `<p class="pay-note">確率は <b>ぽち袋1枚ごと</b> です。`;
  if (n > 1 && pTop && pTop.p > 0) html += `今は親戚がいて1回で${n}枚引くので、${top.t}が出る見込みは 1回で約${n}/${Math.round(1 / pTop.p)} です。`;
  html += "</p>";
  // 遺産相続チャンス（roulette-inherit.js）：どの遊びでも、1回の操作ごとに 1/oneIn。遺産ルーレットの中身と確率
  const wsum = INHERIT.table.reduce((a, x) => a + x.w, 0);
  const inheritList = INHERIT.table.map(x => `${x.name} ${manYen(x.t)}（約${Math.round(x.w / wsum * 100)}%）`).join("・");
  html += `<p class="pay-note">📜<b>遺産相続チャンス</b>：1回の操作ごとに 1/${INHERIT.oneIn}`
    + (INHERIT.afterAllAbilities ? "（どれか1つの遊びで、ショップの能力を全部そろえると起こるようになる）" : "")
    + `。遠い親戚から遺産が届き、遺産ルーレットで中身が決まる：${inheritList}</p>`;
  if (!Shop.has("detail")) return html;
  // 詳細：金額ごとの確率（1/〇〇）と、自分がこの遊びで出した回数（お年玉帳から。確定モードは数えない）
  const mine = readBook().filter(x => !x.s && x.m === mode);
  const rows = oddsByAmount(table, luckMode).filter(x => x.t !== "もう一回").map(x =>
    `<tr><td>${x.t}</td><td class="odds">${x.p > 0 ? "1/" + (1 / x.p).toFixed(1 / x.p >= 100 ? 0 : 1).replace(/\.0$/, "") : "出ない"}</td><td class="odds">${mine.filter(r => r.t === x.t).length}回</td></tr>`).join("");
  return html + `<b>📜 くわしい確率と、あなたの記録</b><table><tr class="th"><td>金額</td><td class="odds">確率</td><td class="odds">出た回数</td></tr>${rows}</table>`
    + `<small>この遊びで ${countYears(mine)}年分・ぽち袋${mine.length}枚（確定モードは入れない）</small>`;
}

// 合言葉のモード中なら、あたり表に一言そえる
function luckNote(){
  if (isKakutei()) return `<br><small>★確定モード中：いつも ${topPrize(GAMES[mode].table).t}（下の確率は ふつうのとき）</small>`;
  if (luckMode === "sweet") return "<br><small>ちょいあまモード中（1000〜5000円の確率が上がっている）</small>";
  return "";
}

// ============================================================
// 隠しコマンド：タイトルを短い時間に何回かタップ → 合言葉の入力欄
// ============================================================
let titleTaps = [];   // タップした時刻のリスト
$("ttl").onclick = () => {
  const now = Date.now();
  titleTaps = titleTaps.filter(t => now - t < SECRET_TAP.within);   // 古いタップは忘れる
  titleTaps.push(now);
  if (titleTaps.length >= SECRET_TAP.count) {
    titleTaps = [];
    $("pw").hidden = false;
    $("pwin").value = "";
    $("pwin").focus();
  }
};

// お祭り（提灯・花火・降る文字・太鼓）。確定モードのあいだだけ動く
let festival = null;   // 動いているときは {el:提灯の入れ物, timers:[タイマー]}
function setFestival(on){
  // まず、動いているお祭りを止めて片づける
  if (festival) {
    festival.timers.forEach(clearInterval);
    festival.el.remove();
    festival = null;
  }
  if (!on) return;
  // 提灯を横に並べる（交互に高さを変え、揺れ始めをずらす）
  const el = document.createElement("div");
  el.id = "fest";
  el.innerHTML = Array.from({length: FESTIVAL.lanterns}, (_, k) =>
    `<div class="lantern" style="left:${5 + k * 11.2}%;top:${k % 2 ? -12 : -34}px;animation-delay:-${(k * .37).toFixed(2)}s"><span>${pickOne(["祭", "福", "吉", "祝"])}</span></div>`).join("");
  document.body.appendChild(el);
  festival = {el, timers: [
    setInterval(() => fireworks(1), FESTIVAL.fireworksEvery),               // 花火を打ち続ける
    setInterval(() => rainFuku(FESTIVAL.fukuCount), FESTIVAL.fukuEvery),     // 「福」「寿」が降り続ける
    setInterval(() => {                                                      // 太鼓のリズム（お祭りが終わっていたら残りは鳴らさない）
      SE.play("festDrum", {index: 0});
      setTimeout(() => festival && SE.play("festDrum", {index: 1}), 300);
      setTimeout(() => festival && SE.play("festDrum", {index: 2}), 600);
    }, FESTIVAL.drumEvery),
  ]};
}

// 合言葉のモードに切り替える（"sure"=確定 / "sweet"=ちょいあま / "normal"=ふつう）
function setLuckMode(name){
  startAudio();
  luckMode = name;
  document.body.classList.toggle("kakutei", isKakutei());   // 虹色（roulette.css の body.kakutei）
  showMessage(MODE_MESSAGES[name]);
  setFestival(isKakutei());
  renderPay();                    // あたり表・確率の表示を、新しいモードに合わせる
  onChange.forEach(fn => fn());
  if (isKakutei()) { showCutin(); fireworks(3); }           // 斜めの文字は、確定にした最初の1回だけ
  if (navigator.vibrate) navigator.vibrate(60);
}
// テストの切り替えの合言葉（schedule.js の Release.setTestMode。この端末のこのブラウザに覚える → ページを開き直して効かせる）
//   てすと  … テスト（全部の遊びが遊べる・記録は "test-" つきの別の場所）
//   ほんばん … 日付で決まる段階（先行プレイ／全面公開）に戻す
const SITE_PASSWORDS = {"てすと": true, "ほんばん": false};
$("pwok").onclick = () => {
  const word = $("pwin").value.trim();
  const name = PASSWORDS[word];
  $("pw").hidden = true;
  if (word in SITE_PASSWORDS) {
    const test = SITE_PASSWORDS[word];
    Release.setTestMode(test);
    showMessage(test ? "テストにします" : "本番の動きに戻します");
    setTimeout(() => location.reload(), 900);
    return;
  }
  if (name) setLuckMode(name);
  else showMessage("あいことばがちがいます");
};
$("pwin").onkeydown = e => { if (e.key === "Enter") $("pwok").click(); };
$("pwx").onclick = () => { $("pw").hidden = true; };

// ============================================================
// 起動
// ============================================================
// 開き直しても続きから：お年玉帳の記録（確定モード以外）を数え直す
function restoreStats(){
  const book = readBook().filter(x => !x.s);
  playCount = countYears(book);   // 1回の操作で1年（親戚のぽち袋が何枚あっても）
  totalYen = book.reduce((sum, x) => sum + yenOf(x), 0);
  if (playCount) updateStatus();
  else if (!isKakutei()) $("st").textContent = "";   // 記録がなくなったとき（先行プレイの記録のリセット）は空に戻す
}
restoreStats();
const params = new URLSearchParams(location.search);   // ホーム（index.html）から ?m=wheel などで来る
setTheme(params.get("th") || "wa");
if (params.get("m")) setMode(params.get("m"));
updateShare();   // シェアのリンクと挑戦回数を、最初に1回書いておく

// 公開の段階が変わったら（先行プレイ → 全面公開）、あたり表などを書き直す（札とお知らせは schedule.js が出す）
// 開いたまま 12/10 0:00 をまたいだときは、ここで先行プレイの記録をリセットして、回数・合計を数え直す
Release.onChange(() => { if (announceEarlyClear()) restoreStats(); renderPay(); onChange.forEach(fn => fn()); });

// まだ解放されていない遊びのボタンは、シルエット（黒いかげ）と「？？？」にする（押すと「〇/〇 に解放！」と出る）
// ※ 今の遊ぶ画面には切り替えボタンはない（#seg を外した）。ボタンを戻したときのために残してある
document.querySelectorAll("[data-m]").forEach(b => {
  if (Release.isOpen(b.dataset.m)) return;
  b.classList.add("locked");
  b.querySelector(".ic").textContent = "？";
  b.lastChild.textContent = "？？？";          // 名前をかくす（いちばん後ろの文字が名前）
  b.title = Release.lockText(b.dataset.m);
});

// 上のメニュー（#bar）は画面に固定なので、その高さぶんページの上をあける。
// ふだんは 76px（roulette.css）。文字が大きい設定でメニューが高くなったときだけ、そのぶん広げる
if (window.ResizeObserver) new ResizeObserver(() => {
  document.body.style.paddingTop = Math.max(76, $("bar").offsetHeight + 12) + "px";
}).observe($("bar"));
