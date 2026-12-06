// ===== roulette-core.js：土台 =====
// このファイルには、どの遊びでも使う「共通の部品」が入っています。
//   ・賞金表（items と GAMES）… 金額や当たりやすさを変えたいときは、ここを直します
//   ・決まった数字（大きさ・待ち時間など）
//   ・今の状態（テーマ・遊び・確定モードなど）
//   ・ルーレット盤の絵、音、紙吹雪・花火
//   ・抽選 drawPrize() と、結果を出す award() / finishRound()
// 読み込み順は core → games → extra です。このファイルがいちばん先に読まれます。

// ============================================================
// 賞金表（※中身と w の値は変えないこと）
// ============================================================
// 確率の決め方（2通り）
//   oneIn がある行 … ちょうど「oneIn 回に1回」出る（oneIn:10000 なら 1/10000）。この行の w は使わない
//   oneIn がない行 … 残りの確率（1 − oneIn の行の確率の合計）を、w の比率で分け合う（w=0 なら出ない）
// ルーレット用。t=表示する文字, w=当たりやすさの比率, oneIn=「何回に1回」
const items = [
  {t:"10000円", w:0, oneIn:10000}, {t:"1000円", w:1}, {t:"100円", w:33}, {t:"5000円", w:0, oneIn:5000},
  {t:"もう一回", w:33}, {t:"7777円", w:0, oneIn:7777}, {t:"100円", w:33}, {t:"3000円", w:0, oneIn:3000},
];
// ゲームごとの賞金表（むずかしさに合わせて変える）
// 基本の金額は上の items と同じ。やさしい遊びは「0円」も入れて、あたりすぎないようにしてある。
// t=金額  w=当たりやすさの比率  oneIn=「何回に1回」  k=スロットの絵柄の組み合わせ  role=チンチロの役  f/m=おみくじの運勢と一言
const GAMES = {
  wheel:{ level:"ふつう", table:items },
  slot:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,oneIn:10000,k:"t0"},{t:"7777円",w:0,oneIn:7777,k:"t1"},{t:"5000円",w:0,oneIn:5000,k:"t2"},{t:"3000円",w:0,oneIn:3000,k:"t3"},{t:"1000円",w:0,k:"t4"},
    {t:"100円",w:48,k:"pair"},{t:"0円",w:30,k:"none"},{t:"もう一回",w:10,k:"again"}]},
  card:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,oneIn:10000},{t:"5000円",w:0,oneIn:5000},{t:"1000円",w:1},{t:"100円",w:50},{t:"0円",w:30},{t:"もう一回",w:10}]},
  gara:{ level:"ふつう", table:[
    {t:"10000円",w:0,oneIn:10000},{t:"7777円",w:0,oneIn:7777},{t:"5000円",w:0,oneIn:5000},{t:"3000円",w:0,oneIn:3000},{t:"1000円",w:1},{t:"100円",w:50},{t:"0円",w:20},{t:"もう一回",w:20}]},
  kuji:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,oneIn:10000,f:"超大吉",m:"1万回に1回。出たらすごい"},
    {t:"7777円",w:0,oneIn:7777,f:"ラッキー吉",m:"7が並ぶ日。でも今日は並びません"},
    {t:"5000円",w:0,oneIn:5000,f:"大吉",m:"今日の運を使い切った。明日は気をつけよう"},
    {t:"3000円",w:0,oneIn:3000,f:"中吉",m:"ガチャを回さずに貯金すると吉"},
    {t:"1000円",w:1,f:"吉",m:"友達にジュースをおごれる日"},
    {t:"100円",w:50,f:"小吉",m:"自販機の下に小銭の予感"},
    {t:"0円",w:30,f:"凶",m:"財布を探せば出てくる。たぶん"},
    {t:"もう一回",w:10,f:"もう一回",m:"もう一度ひこう"}]},
  dice:{ level:"むずかしい（役をそろえる）", table:[
    {t:"10000円",w:0,oneIn:10000,role:"pinzoro"},{t:"7777円",w:0,oneIn:7777,role:"zorome"},{t:"5000円",w:0,oneIn:5000,role:"shigoro"},{t:"3000円",w:1,oneIn:3000,role:"me6"},
    {t:"1000円",w:3,role:"me45"},{t:"100円",w:30,role:"me123"},{t:"0円",w:35,role:"hifumi"},{t:"もう一回",w:30,role:"menashi"}]},
};

// 遊びの名前（画面やお年玉帳に出す日本語）。並び順は上のメニューの順番と同じ
const GAME_NAMES = {wheel:"ルーレット", slot:"スロット", card:"カード", gara:"ガラポン", kuji:"おみくじ", dice:"チンチロ"};
const GAME_IDS = Object.keys(GAME_NAMES);   // ["wheel","slot","card","gara","kuji","dice"]

// 見た目のテーマ。title=タイトル, sym=スロットの絵柄（先頭がいちばん上の絵柄）, conf=紙吹雪の色
// casino は今は使っていないが、あとで使うので残してある（?th=casino で出る）
const THEMES = {
  casino:{title:"ロイヤル お小遣いカジノ", sym:["7","◆","♠","♥","♣"], conf:["#d9b86c","#f1dca0","#fff6dc","#b8923f"]},
  wa:{title:"お年玉 福引き大会", sym:["福","寿","鶴","松","梅"], conf:["#b3202a","#fff8ea","#d4a437","#1f3a5f"]},
};

// ============================================================
// 決まった数字（ここを変えると全体に反映される）
// ============================================================
const BOOK_KEY = "otoshidama";     // お年玉帳を保存する場所の名前（home.js と同じにすること）
const BOOK_MAX = 300;              // お年玉帳に残す記録の数（古いものから消える）

const STATS_KEY = "otoshidama-stats"; // 挑戦回数と大当たりの回数を保存する場所の名前（お年玉帳とは別）
const BIG_PRIZE_YEN = 3000;        // この金額以上を「大当たり」とする（確率の表示・惜しい演出・シェアの文で使う）

// ちょいあま：1000〜5000円の行を出やすくする
//   oneIn がある行 … 確率を oneInBoost 倍にする（1/5000 → 10/5000 = 1/500）
//   oneIn がない行 … w を最低 minWeight にする
const SWEET = { minYen:1000, maxYen:5000, minWeight:4, oneInBoost:10 };

const WHEEL = {                    // ルーレット盤の絵（キャンバスの中の大きさ）
  size: 600,                       // 盤の縦横（ピクセル）
  textX: 275,                      // 文字を書く位置（中心からの距離）
  fontTop: 44,                     // いちばん上の賞金（10000円）の文字の大きさ
  font: 38,                        // ほかのマスの文字の大きさ
  bulbs: 24,                       // 盤のまわりの電球の数
};

const LONG_MESSAGE = 12;           // 結果の文がこの文字数より長いと、小さめの文字で出す
const AGAIN_DELAY = 1300;          // 「もう一回」が出てから、引き直すまでの待ち時間（ミリ秒）
const CELEBRATE = {                // 金額ごとのお祝いの大きさ。confetti=紙吹雪の数, fireworks=花火の数, fuku=降る文字の数
  big:    { minYen:3000, confetti:260, fireworks:6, fuku:16 },
  medium: { minYen:1000, confetti:140, fireworks:3, fuku:8 },
  small:  { minYen:100,  confetti:50,  fireworks:1 },
};

// ============================================================
// 小さな道具
// ============================================================
const $ = id => document.getElementById(id);                         // id で画面の部品を取り出す
const pickOne = list => list[Math.random() * list.length | 0];       // 配列からランダムに1つ選ぶ
const rollDie = n => 1 + Math.random() * n | 0;                      // 1〜n の数をランダムに作る（サイコロ）
const yenOf = prize => parseInt(prize.t) || 0;                       // "100円" → 100。数字でなければ 0
const topPrize = table => table.reduce((a, x) => yenOf(x) > yenOf(a) ? x : a, table[0]);   // いちばん大きい賞金（確定モードで出す大当たり）
const toRadian = deg => deg * Math.PI / 180;                         // 角度（度）→ ラジアン

// 配列の順番をランダムに入れかえたコピーを作る（フィッシャー–イェーツという、かたよらない方法）
function shuffle(list){
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.random() * (i + 1) | 0;
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SLICE_COUNT = items.length;            // ルーレットのマスの数
const SLICE_ANGLE = 360 / SLICE_COUNT;       // 1マスの角度

// ============================================================
// 今の状態
// ============================================================
let theme = "casino";      // 見た目のテーマ（最後に setTheme で決まる）
let mode = "wheel";        // 今の遊び（GAME_IDS のどれか）
let wheelAngle = 0;        // ルーレット盤の今の角度
let busy = false;          // 遊んでいる最中なら true（ボタンを押せなくする）
let playCount = 0;         // 遊んだ回数（確定モードは数えない）
let totalYen = 0;          // もらった合計（確定モードは数えない）
let luckMode = "normal";   // 合言葉で変わる： "normal"=ふつう / "sweet"=ちょいあま / "sure"=確定
let lastResult = null;     // 最後の結果 {t, gameName, game, kakutei, tryNo}（画像で保存・シェアに使う）
const isKakutei = () => luckMode === "sure";   // 確定モードかどうか
const onChange = [];       // 結果が出たときや遊びを変えたときに呼ぶ関数のリスト（extra.js が挑戦回数やシェアの表示を足す）

// ============================================================
// 見た目・遊びの切り替え
// ============================================================
// テーマを切り替える（知らない名前なら お正月 にする）
function setTheme(name){
  if (!THEMES[name]) name = "wa";
  theme = name;
  document.body.dataset.theme = name;
  $("ttl").textContent = document.body.dataset.title || THEMES[name].title;   // ページが自分のタイトル（data-title）を持っていればそれを使う
  // テーマ切り替えボタン（カジノ用。今は画面にない）
  document.querySelectorAll("[data-th]").forEach(b => b.classList.toggle("on", b.dataset.th === name));
  if ($("thseg")) $("thseg").style.setProperty("--i", name === "wa" ? 0 : 1);
  drawWheel();
  renderPay();
}

// 遊びを切り替える（遊んでいる最中や、知らない名前なら何もしない）
function setMode(name){
  if (busy || !GAMES[name]) return;
  mode = name;
  document.querySelectorAll("[data-m]").forEach(b => b.classList.toggle("on", b.dataset.m === name));
  GAME_IDS.forEach(id => { if ($("p-" + id)) $("p-" + id).hidden = id !== name; });   // 選んだ遊びの画面だけ出す（ないページでは何もしない）
  $("res").textContent = "";
  if (name === "card") resetCards();
  // 上のメニュー（3列×2段）の、色のついた枠を動かす（メニューがあるページだけ）
  const index = GAME_IDS.indexOf(name);
  if ($("seg")) {
    $("seg").style.setProperty("--col", index % 3);
    $("seg").style.setProperty("--row", index / 3 | 0);
  }
  renderPay();
  onChange.forEach(fn => fn());   // 挑戦回数などの表示を、新しい遊びに合わせて書きかえる
}
document.querySelectorAll("[data-th]").forEach(b => b.onclick = () => setTheme(b.dataset.th));
document.querySelectorAll("[data-m]").forEach(b => b.onclick = () => setMode(b.dataset.m));

// 遊んでいる最中かどうかを切り替え、「回す」などのボタンを押せる／押せないようにする
function setBusy(on){
  busy = on;
  document.querySelectorAll(".btn").forEach(b => b.disabled = on);
}

// ============================================================
// ルーレット盤の絵
// ============================================================
const stage = $("stage");
const wheelCanvas = $("wheel");
const wheelCtx = wheelCanvas.getContext("2d");

// 盤のまわりに電球を並べる
for (let k = 0; k < WHEEL.bulbs; k++) {
  const bulb = document.createElement("span");
  bulb.className = "b";
  bulb.style.transform = `rotate(${k * 360 / WHEEL.bulbs}deg) translateY(calc(var(--r) * -1))`;
  stage.appendChild(bulb);
}

// i 番目のマスの色を返す： [塗りの色, 文字の色]
function sliceColors(i){
  const t = items[i].t;
  if (i === 0) return ["#e3c777", "#2a1c00"];                     // いちばん上のマス（金色）
  if (theme === "casino") {
    if (t === "0円") return ["#0f5a40", "#f3ead7"];
    return i % 2 ? ["#14141a", "#ead9a8"] : ["#7e1626", "#f3ead7"];
  }
  if (t === "もう一回") return ["#1f3a5f", "#fff8ea"];
  return i % 2 ? ["#fbf3e2", "#8a1520"] : ["#b3202a", "#fff8ea"];  // 赤と白を交互に
}

// 盤を描く（テーマを変えたときにも描き直す）
function drawWheel(){
  const size = WHEEL.size, center = size / 2;
  wheelCanvas.width = wheelCanvas.height = size;
  const fontName = theme === "wa"
    ? " 'Yomogi','Hiragino Maru Gothic ProN',sans-serif"
    : " 'Shippori Mincho','Yu Mincho','Hiragino Mincho ProN',serif";
  items.forEach((prize, i) => {
    const [fill, textColor] = sliceColors(i);
    // マス（扇形）を塗る
    wheelCtx.beginPath();
    wheelCtx.moveTo(center, center);
    wheelCtx.arc(center, center, center, toRadian(i * SLICE_ANGLE), toRadian((i + 1) * SLICE_ANGLE));
    wheelCtx.closePath();
    wheelCtx.fillStyle = fill;
    wheelCtx.fill();
    wheelCtx.lineWidth = theme === "wa" ? 5 : 3;
    wheelCtx.strokeStyle = theme === "wa" ? "#3a2a20" : "#d9b86c";
    wheelCtx.stroke();
    // マスの真ん中の向きに回して、金額を書く
    wheelCtx.save();
    wheelCtx.translate(center, center);
    wheelCtx.rotate(toRadian((i + .5) * SLICE_ANGLE));
    wheelCtx.textAlign = "right";
    wheelCtx.textBaseline = "middle";
    wheelCtx.fillStyle = textColor;
    wheelCtx.font = `bold ${i === 0 ? WHEEL.fontTop : WHEEL.font}px` + fontName;
    wheelCtx.fillText(prize.t, WHEEL.textX, 0);
    wheelCtx.restore();
  });
}
document.fonts.ready.then(drawWheel);   // 文字の形（フォント）が届いたら描き直す

// ============================================================
// 音（控えめなベル音）
// 音の装置は bg.js の window.sound が1つだけ持っている（♪ボタンの消音もそこ）
// ============================================================
let audioCtx;   // 最初にボタンを押したときに startAudio() で用意する

// 1つの音を鳴らす。freq=高さ(Hz), sec=長さ(秒), type=音色, vol=大きさ, when=何秒後に鳴らすか
function beep(freq, sec, type = "sine", vol = .07, when = 0){
  if (sound.muted || !audioCtx) return;
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), t = audioCtx.currentTime + when;
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(.001, t + sec);   // だんだん小さくする
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + sec);
}
const startAudio = () => { audioCtx = sound.getContext(); };   // ブラウザは、タップのあとでないと音を出せない
const koto  = (freq, when = 0) => { beep(freq, .9, "triangle", .1, when); beep(freq * 2, .4, "sine", .04, when); };   // 琴
const chime = n => [587, 784, 880, 1175, 1568].slice(0, n || 5).forEach((f, k) => koto(f, k * .1));               // 琴の音を n 個ならべる
const don   = (when = 0) => { beep(110, .45, "sine", .25, when); beep(68, .55, "sine", .2, when); };                 // 太鼓
const suzu  = (when = 0) => { beep(3136, .5, "sine", .05, when); beep(4186, .35, "sine", .03, when + .02); };        // 鈴
const fanfare = () => { don(); chime(); suzu(.5); };                                                               // 大当たり
const sad     = () => { beep(150, .6, "sine", .16); beep(98, .8, "sine", .14, .25); };                             // はずれ
$("mute").onclick = e => {
  sound.muted = !sound.muted;
  e.currentTarget.classList.toggle("off", sound.muted);
};

// ============================================================
// 紙吹雪と花火（キャンバスに小さな四角＝つぶ をたくさん描く）
// ============================================================
const confettiCanvas = $("cf");
const confettiCtx = confettiCanvas.getContext("2d");
let particles = [];        // 今、画面にあるつぶ
let animating = false;     // つぶを動かしている最中なら true

// キャンバスを画面の大きさに合わせる
const fitConfettiCanvas = () => { confettiCanvas.width = innerWidth; confettiCanvas.height = innerHeight; };
fitConfettiCanvas();
addEventListener("resize", fitConfettiCanvas);

// つぶを動かす処理を始める（もう動いていれば何もしない）
function startParticles(){
  if (!animating) { animating = true; particleLoop(); }
}

// 紙吹雪：画面の真ん中から n 個のつぶを飛ばす
function confetti(n){
  for (let k = 0; k < n; k++) {
    particles.push({
      x: innerWidth / 2, y: innerHeight * .45,
      vx: (Math.random() - .5) * 16, vy: -Math.random() * 17 - 4,        // 飛ぶ速さ
      w: Math.random() * 5 + 3, h: Math.random() * 9 + 5,               // つぶの大きさ
      a: Math.random() * 6, c: pickOne(THEMES[theme].conf),             // 傾きと色
    });
  }
  startParticles();
}

// 花火：n 発、少しずつ時間をずらして打ち上げる。1発ごとに光のつぶが円形に広がる
const FIREWORK = { gap: 380, sparks: 46, life: 70 };   // gap=発射の間かく(ミリ秒), sparks=1発のつぶの数, life=つぶが消えるまでのコマ数
function fireworks(n){
  for (let b = 0; b < n; b++) setTimeout(() => {
    const x = (.15 + Math.random() * .7) * innerWidth, y = (.12 + Math.random() * .28) * innerHeight, c = pickOne(THEMES[theme].conf);
    beep(170 + Math.random() * 80, .3, "triangle", .1);
    for (let k = 0; k < FIREWORK.sparks; k++) {
      const angle = k / FIREWORK.sparks * 6.283, speed = 3 + Math.random() * 4;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, w: 3, h: 3, a: 0, c, l: FIREWORK.life });
    }
    startParticles();
  }, b * FIREWORK.gap);
}

// 「福」などの文字を n 個降らせる（見た目は bg.css の .p と @keyframes fall）
function rainFuku(n){
  for (let k = 0; k < n; k++) {
    const el = document.createElement("span"), size = 24 + Math.random() * 22;
    el.className = "p";
    el.textContent = pickOne(["福", "寿", "春", "吉"]);
    el.style.cssText = `left:${Math.random() * 92}vw;font-size:${size}px;color:${Math.random() < .5 ? "#d4a437" : "#b3202a"};font-weight:800;animation-iteration-count:1;--dx:${Math.random() * 60 - 30}px;animation-duration:${4 + Math.random() * 3}s;animation-delay:${Math.random() * 1.5}s`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 9500);   // 落ちきったら消す
  }
}

// 1コマごとに、すべてのつぶを少し動かして描き直す
function particleLoop(){
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  particles = particles.filter(p => p.y < confettiCanvas.height + 20 && !(p.l <= 0));   // 画面の外に出たもの・消えた花火は捨てる
  particles.forEach(p => {
    const isSpark = p.l !== undefined;   // l（残りの命）があるのは花火のつぶ
    p.vy += isSpark ? .06 : .3;          // 重力
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= isSpark ? .97 : .99;         // 空気でゆっくりになる
    if (isSpark) { p.vy *= .97; p.l--; }
    p.a += .15;                          // くるくる回る
    confettiCtx.save();
    confettiCtx.globalAlpha = isSpark ? Math.max(p.l / FIREWORK.life, 0) : 1;
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate(p.a);
    confettiCtx.fillStyle = p.c;
    confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    confettiCtx.restore();
  });
  if (particles.length) requestAnimationFrame(particleLoop);
  else animating = false;
}

// ============================================================
// 共通：抽選と結果表示
// ============================================================
// 賞金表 table の各行が出る確率（0〜1 の数の配列。合計は 1）を計算する。luck = "normal" / "sweet"
//   1. oneIn がある行は、確率 1/oneIn（ちょいあまで 1000〜5000円なら oneInBoost 倍）
//   2. 残りの確率を、oneIn がない行で w の比率に分ける
function chances(table, luck = luckMode){
  const isSweet = prize => luck === "sweet" && yenOf(prize) >= SWEET.minYen && yenOf(prize) <= SWEET.maxYen;
  const fixed = table.map(prize => {
    if (!prize.oneIn) return 0;
    return (isSweet(prize) ? SWEET.oneInBoost : 1) / prize.oneIn;
  });
  const rest = Math.max(0, 1 - fixed.reduce((a, b) => a + b, 0));   // oneIn のない行で分け合う確率
  const weights = table.map(prize => {
    if (prize.oneIn) return 0;
    return isSweet(prize) ? Math.max(prize.w, SWEET.minWeight) : prize.w;
  });
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const p = table.map((prize, k) => prize.oneIn ? fixed[k] : weightSum ? rest * weights[k] / weightSum : 0);
  // 合計がちょうど 1 になるようにそろえる（ふつうはすでに 1。oneIn の合計が 1 をこえたときなどのための安全策）
  const sum = p.reduce((a, b) => a + b, 0);
  return sum > 0 ? p.map(x => x / sum) : p;
}

// 賞金表 table から1つ選ぶ（戻り値は何番目か）
function drawPrize(table = items){
  if (isKakutei()) return table.indexOf(topPrize(table));   // 確定：いちばん大きい賞金を必ず出す
  const p = chances(table);
  // 0〜1 の数をランダムに1つ決めて、それがどの賞金の範囲に入るかを調べる
  let r = Math.random();
  for (let i = 0; i < table.length; i++) if ((r -= p[i]) < 0) return i;
  // 計算の小さな誤差で最後まで行ったときは、確率が 0 でない最後の行にする
  for (let i = table.length - 1; i >= 0; i--) if (p[i] > 0) return i;
  return 0;
}

// 確率を「1/10000」のような短い文字にする。oneIn がある行はぴったりの数、ほかは「約」をつける
function oddsText(p, exact){
  if (p <= 0) return "出ない";
  if (exact) return "1/" + Math.round(1 / p);
  if (p >= .1) return "約" + Math.round(p * 100) + "%";
  return "約1/" + Math.round(1 / p);
}

// 金額ごとの確率の一覧を、大きい順に作る（同じ金額の行は確率を足す）
// 戻り値の例：[ {t:"10000円", p:0.0001, text:"1/10000"}, {t:"100円", p:0.66, text:"約66%"}, … ]
function oddsByAmount(table, luck = luckMode){
  const p = chances(table, luck), list = [];
  table.forEach((prize, k) => {
    const same = list.find(x => x.t === prize.t);
    if (same) { same.p += p[k]; same.exact = false; }
    else list.push({t:prize.t, p:p[k], exact:!!prize.oneIn});
  });
  list.sort((a, b) => yenOf(b) - yenOf(a));   // 「もう一回」と「0円」は 0 として最後のほうへ
  list.forEach(x => x.text = oddsText(x.p, x.exact));
  return list;
}

// 大当たり（BIG_PRIZE_YEN 以上）だけの一覧
const bigPrizeOdds = (table, luck = luckMode) => oddsByAmount(table, luck).filter(x => yenOf(x) >= BIG_PRIZE_YEN);

// 真ん中に大きく文字を出す（ポンと飛び出す動き付き）
function showMessage(text){
  const el = $("res");
  // 「10000円」のような金額は途中で改行しないように、<span class="nowrap"> で包む
  el.replaceChildren(...text.split(/(\d+円)/).filter(part => part !== "").map(part => {
    if (!/^\d+円$/.test(part)) return part;
    const span = document.createElement("span");
    span.className = "nowrap";
    span.textContent = part;
    return span;
  }));
  el.classList.toggle("long", text.length > LONG_MESSAGE);   // 長い文は少し小さい文字にする（roulette.css の #res.long）
  el.classList.remove("pop");
  void el.offsetWidth;          // 一度リセットして、動きを最初からやり直させるおまじない
  el.classList.add("pop");
}

// 部品をぶるぶるゆらす
function shake(el){
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

// お年玉帳を読む（読めなければ空の配列）
function readBook(){
  try { return JSON.parse(localStorage.getItem(BOOK_KEY) || "[]"); } catch (e) { return []; }
}

// お年玉帳に1行足す。形は {d:時刻, t:金額, m:遊びの名前, s:1なら確定モード}
function saveToBook(prize){
  try {
    const book = JSON.parse(localStorage.getItem(BOOK_KEY) || "[]");
    book.push({d:Date.now(), t:prize.t, m:mode, s:isKakutei() ? 1 : 0});
    localStorage.setItem(BOOK_KEY, JSON.stringify(book.slice(-BOOK_MAX)));
  } catch (e) {}
}

// ============================================================
// 挑戦の記録（遊びごとの「何回目か」と「大当たりが何回出たか」）。お年玉帳とは別の場所に保存する
// 形は { wheel:{plays:回数, hits:{"10000円":回数, …}}, slot:{…}, … }。確定モードと「もう一回」は数えない
// ============================================================
function readStats(){
  try {
    const saved = localStorage.getItem(STATS_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  // まだ記録がなければ、お年玉帳（確定モード以外）から作る
  const stats = {};
  readBook().filter(x => !x.s).forEach(x => countPlay(stats, x.m, x.t));
  return stats;
}

// stats に1回分を足す（game=遊びのid, t=金額の文字）
function countPlay(stats, game, t){
  const s = stats[game] = stats[game] || {plays:0, hits:{}};
  s.plays++;
  if (parseInt(t) >= BIG_PRIZE_YEN) s.hits[t] = (s.hits[t] || 0) + 1;
}

// 今の遊びの記録（なければ 0回）
function statsOf(game = mode){
  return readStats()[game] || {plays:0, hits:{}};
}

// 1回分を保存する（確定モードは数えない）
function saveStats(prize){
  if (isKakutei()) return;
  const stats = readStats();
  countPlay(stats, mode, prize.t);
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) {}
}

// 下の「回数・合計」の文字を書きかえる
function updateStatus(){
  $("st").textContent = isKakutei()
    ? `確定モード中（記録は別あつかい）　合計 ${totalYen}円`
    : `回数 ${playCount}回　合計 ${totalYen}円`;
}

// 結果を出す。prize=賞金表の1行, near=惜しい演出をするか, nearText=惜しいときの一言, again=もう一回のときに呼ぶ関数
// 「もう一回」なら true を返す（このときは記録しない）
function award(prize, near, nearText, again){
  const yen = yenOf(prize), pane = $("p-" + mode);
  if (prize.t === "もう一回") {
    showMessage("もう一回");
    chime(2);
    setTimeout(again, AGAIN_DELAY);
    return true;
  }
  if (!isKakutei()) { playCount++; totalYen += yen; }   // 確定モードの結果は、回数にも合計にも入れない
  saveStats(prize);    // 先に挑戦の記録（はじめての時はお年玉帳から作るので、帳面に足す前にする）
  saveToBook(prize);

  // 金額に合わせてお祝いする
  if (yen >= CELEBRATE.big.minYen) {
    showMessage(prize.t + " 獲得"); fanfare(); confetti(CELEBRATE.big.confetti); fireworks(CELEBRATE.big.fireworks); rainFuku(CELEBRATE.big.fuku);
  } else if (yen >= CELEBRATE.medium.minYen) {
    showMessage(prize.t + " 獲得"); fanfare(); confetti(CELEBRATE.medium.confetti); fireworks(CELEBRATE.medium.fireworks); rainFuku(CELEBRATE.medium.fuku);
  } else if (yen >= CELEBRATE.small.minYen) {
    showMessage(prize.t + " 獲得"); chime(3); confetti(CELEBRATE.small.confetti); fireworks(CELEBRATE.small.fireworks);
  } else if (yen > 0) {
    showMessage(prize.t); chime(2);
  } else {
    showMessage("0円 … 残念"); sad(); shake(pane);
  }
  if (near) { showMessage(prize.t + " … 惜しい！" + nearText); shake(pane); }

  updateStatus();
  lastResult = {t:prize.t, gameName:GAME_NAMES[mode], game:mode, kakutei:isKakutei(), tryNo:statsOf().plays};
  $("save").hidden = false;
  onChange.forEach(fn => fn());   // 挑戦回数・シェアのボタンなどを書きかえる
  return false;
}

// ============================================================
// 遊びの「はじめ」と「おわり」（5つの遊びで同じ流れなので、ここにまとめた）
// ============================================================
// はじめ：遊んでいる最中なら false を返す。そうでなければボタンを止め、音を用意し、前の結果を消して true を返す
function startRound(){
  if (busy) return false;
  setBusy(true);
  startAudio();
  $("res").textContent = "";
  return true;
}

// おわり：結果を出す。「もう一回」なら少し待って playAgain（その遊びの関数）をもう一度呼ぶ。そうでなければボタンを戻す
function finishRound(prize, near, nearText, playAgain){
  const isAgain = award(prize, near, nearText, () => { setBusy(false); playAgain(); });
  if (!isAgain) setBusy(false);
}
