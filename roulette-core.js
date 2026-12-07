// ===== roulette-core.js：土台 =====
// このファイルには、どの遊びでも使う「共通の部品」が入っています。
//   ・賞金表（items と GAMES）と確率の計算は prizes.js（ホームでも使うので別のファイル）
//   ・決まった数字（大きさ・待ち時間など）
//   ・今の状態（テーマ・遊び・確定モードなど）
//   ・ルーレット盤の絵、音、紙吹雪・花火
//   ・抽選 drawPrize() と、結果を出す award() / finishRound()
// 読み込み順は prizes → core → games → extra です。


// 遊びの名前（画面やお年玉帳に出す日本語）。並び順は上のメニューの順番と同じ
const GAME_NAMES = {wheel:"ルーレット", slot:"スロット", card:"カード", gara:"ガラポン", kuji:"おみくじ", dice:"チンチロ", kagami:"鏡開き"};
const GAME_IDS = Object.keys(GAME_NAMES);   // ["wheel","slot","card","gara","kuji","dice","kagami"]

// 見た目のテーマ。title=タイトル, sym=スロットの絵柄（先頭がいちばん上の絵柄）, conf=紙吹雪の色
// casino は今は使っていないが、あとで使うので残してある（?th=casino で出る）
const THEMES = {
  casino:{title:"ロイヤル お小遣いカジノ", sym:["7","◆","♠","♥","♣"], conf:["#d9b86c","#f1dca0","#fff6dc","#b8923f"]},
  wa:{title:"お年玉 福引き大会", sym:["福","寿","鶴","松","梅"], conf:["#b3202a","#fff8ea","#d4a437","#1f3a5f"]},
};

// ============================================================
// 決まった数字（ここを変えると全体に反映される）
// ============================================================
const BOOK_MAX = 5000;             // お年玉帳に残す記録の数（古いものから消える）。親戚のぽち袋で1回に何枚も記録するので多め（1行は約60バイト）


const WHEEL = {                    // ルーレット盤の絵（キャンバスの中の大きさ）
  size: 600,                       // 盤の縦横（ピクセル）
  textX: 262,                      // 文字を書く位置（中心からの距離。外の金の鋲にかからないように）
  fontTop: 44,                     // いちばん上の賞金（10000円）の文字の大きさ
  font: 38,                        // ほかのマスの文字の大きさ
  bulbs: 24,                       // 盤のまわりの電球の数
  pinInset: 22,                    // マスの境目の金の鋲：盤のふちから鋲の中心までの距離
  pinSize: 7.5,                    // 鋲の半径（線の太さ 2.5 は別）。針との当たり判定もこの大きさで計算する（roulette-games.js）
};

const LONG_MESSAGE = 12;           // 結果の文がこの文字数より長いと、小さめの文字で出す
const AGAIN_DELAY = 1300;          // 「もう一回」が出てから、引き直すまでの待ち時間（ミリ秒）
const CELEBRATE = {                // 金額ごとのお祝いの大きさ。confetti=紙吹雪の数, fireworks=花火の数, fuku=降る文字の数
  big:    { minYen:3000, confetti:260, fireworks:6, fuku:16 },
  medium: { minYen:1000, confetti:140, fireworks:3, fuku:8 },
  small:  { minYen:100,  confetti:50,  fireworks:1 },
};

// 「惜しい！」のときに、結果の札の下に出す一言（わざと、ちょっとうざい）。1行足せば増やせる
const NEAR_TAUNTS = [
  "あ〜あ", "ざんね〜ん♪", "見えてたのにね", "いまの、ほぼ当たりでは？", "あと1ミリ", "これは悔しい",
  "お年玉の神さまが、くすっと笑った", "もう1回だけ…もう1回だけ…", "指がふるえたかな？", "惜しすぎて逆にすごい",
  "神さま「まだ早い」", "おしい！おしい！おしい！", "次こそは…たぶん", "いまのは練習ってことで", "ぜんぜん気にしてないよね？",
  "大当たりのほうが逃げていった", "顔に「悔しい」って書いてある", "あ、いまの見なかったことに", "ちょっとだけ、ずれちゃった",
  "運は貯金中です", "惜しい人ランキング 1位", "あきらめたら、そこで…", "100回に1回の惜しさ（たぶん）", "あと一歩！ の一歩が遠い",
];

// ============================================================
// 小さな道具
// ============================================================
const $ = id => document.getElementById(id);                         // id で画面の部品を取り出す
const pickOne = list => list[Math.random() * list.length | 0];       // 配列からランダムに1つ選ぶ
const rollDie = n => 1 + Math.random() * n | 0;                      // 1〜n の数をランダムに作る（サイコロ）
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
  $("ttl").textContent = THEMES[name].title;
  // テーマ切り替えボタン（カジノ用。今は画面にない）
  document.querySelectorAll("[data-th]").forEach(b => b.classList.toggle("on", b.dataset.th === name));
  if ($("thseg")) $("thseg").style.setProperty("--i", name === "wa" ? 0 : 1);
  drawWheel();
  renderPay();
}

// 遊びを切り替える（遊んでいる最中や、知らない名前なら何もしない）
function setMode(name){
  if (busy || !GAMES[name]) return;
  if (!Release.isOpen(name)) {   // まだ解放されていない遊び（schedule.js）は開かない（URL の ?m= で直接開いても同じ）
    showMessage(Release.lockMessage(name));   // 例：「次の遊びは 12/12 に解放！」（名前はまだひみつ）
    return;
  }
  mode = name;
  document.body.dataset.mode = name;   // 下の操作バーは、これを見て今の遊びのボタンだけを出す（game-ui.css）
  document.querySelectorAll("[data-m]").forEach(b => b.classList.toggle("on", b.dataset.m === name));
  GAME_IDS.forEach(id => { if ($("p-" + id)) $("p-" + id).hidden = id !== name; });   // 選んだ遊びの画面だけ出す（ないページでは何もしない）
  $("res").textContent = "";
  if (name === "card") resetCards();
  if (name === "kagami") resetKagami();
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
//   下の操作バーのボタンに data-busy があれば、動いている間はその文字（「回転中…」など）に変える
function setBusy(on){
  busy = on;
  if (on) Shop.roundStart();   // 新しい回が始まった：前の回のぽち袋をうすくする・「ふつうの速さ」をもとに戻す（shop.js）
  document.querySelectorAll(".btn").forEach(b => {
    b.disabled = on;
    if (!b.dataset.busy) return;
    if (!b.dataset.label) b.dataset.label = b.textContent;   // 元の文字（「回す」など）を覚えておく
    b.textContent = on ? b.dataset.busy : b.dataset.label;
  });
}

// ============================================================
// ルーレット盤の絵
// ============================================================
const stage = $("stage");
const wheelCanvas = $("wheel");
const wheelCtx = wheelCanvas.getContext("2d");

// 盤のまわりに電球を並べる（--k=何番目か。回っているあいだ、順番に光が走る）
for (let k = 0; k < WHEEL.bulbs; k++) {
  const bulb = document.createElement("span");
  bulb.className = "b";
  bulb.style.setProperty("--k", k);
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

// ============================================================
// 盤を描く共通の部品（ふつうの盤と、おばあちゃんの盤の両方で使う）
// ============================================================
// 見た目は2Dのフラット（影・光沢・グラデーションなし）。輪郭は墨の線、飾りは平らな金色
const DISC_GOLD = "#e0b44a";   // 金の輪・金の鋲の色
// ctx=描く場所, count=マスの数, look(i)={fill:塗り, text:文字の色, label(ctx):文字を書く関数}
// opts.only=そのマスだけ描く（外れて飛んでいくかけら用）, opts.hole=そのマスを穴にする, opts.crack=そのマスにひびを入れる
function paintDisc(ctx, count, look, opts = {}){
  const size = WHEEL.size, c = size / 2, angle = 360 / count, wa = theme === "wa";
  const sector = i => { ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, c - 2, toRadian(i * angle), toRadian((i + 1) * angle)); ctx.closePath(); };
  const ring = (r, width, color) => { ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(); };
  for (let i = 0; i < count; i++) {
    if (opts.only !== undefined && opts.only !== i) continue;
    sector(i);
    if (opts.hole === i) {               // 穴：奥から光がもれている（平らな明るい黄色）
      ctx.fillStyle = "#ffe680";
      ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = "#3a2a20"; ctx.stroke();
      continue;
    }
    const {fill, text, label} = look(i);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = wa ? 5 : 3;
    ctx.strokeStyle = wa ? "#3a2a20" : "#d9b86c";
    ctx.stroke();
    // 文字（マスの真ん中の向きに回して書く）
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(toRadian((i + .5) * angle));
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = text;
    label(ctx);
    ctx.restore();
    if (opts.crack === i) paintCrack(ctx, i, angle);
  }
  if (opts.only !== undefined) return;
  // 外まわりの金の輪（墨の線ではさむ）と、マスの境目の金の鋲（針がこれに当たって「カチッ」と鳴る）
  ring(c - 6, 9, DISC_GOLD);
  ring(c - 11, 2, "#3a2a20");
  ring(c - 1.5, 3, "#3a2a20");
  for (let k = 0; k < count; k++) {
    const x = c + Math.cos(toRadian(k * angle)) * (c - WHEEL.pinInset), y = c + Math.sin(toRadian(k * angle)) * (c - WHEEL.pinInset);
    ctx.beginPath(); ctx.arc(x, y, WHEEL.pinSize, 0, Math.PI * 2); ctx.fillStyle = DISC_GOLD; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = "#3a2a20"; ctx.stroke();
  }
  // 真ん中の飾り（.hub）のまわりの金の輪
  ring(c * .33, 7, DISC_GOLD);
  ring(c * .33 + 5, 2.5, "#3a2a20");
}

// マス i にひびを入れる（おばあちゃんの演出で使う）
function paintCrack(ctx, i, angle){
  const c = WHEEL.size / 2;
  const at = (deg, r) => [c + Math.cos(toRadian(deg)) * r, c + Math.sin(toRadian(deg)) * r];
  const from = i * angle, to = (i + 1) * angle, mid = from + angle / 2;
  ctx.save();
  ctx.lineWidth = 4; ctx.strokeStyle = "#1a0f08"; ctx.lineJoin = "round";
  // マスの両側の線にそって、ぎざぎざの割れ目
  [from + 1.5, to - 1.5].forEach((edge, side) => {
    ctx.beginPath();
    for (let r = c * .34, k = 0; r < c - 8; r += 22, k++) {
      const [x, y] = at(edge + (k % 2 ? 2.2 : -2.2) * (side ? -1 : 1), r);
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  });
  // 真ん中から外へのびる小さなひび
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  [[0, .4], [-4, .55], [3, .68], [-2, .82]].forEach(([d, r], k) => { const [x, y] = at(mid + d, c * r); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.stroke();
  ctx.restore();
}

// ふつうの盤の、マス i の見た目
function wheelLook(i){
  const [fill, text] = sliceColors(i);
  const fontName = theme === "wa"
    ? " 'Yomogi','Hiragino Maru Gothic ProN',sans-serif"
    : " 'Shippori Mincho','Yu Mincho','Hiragino Mincho ProN',serif";
  return { fill, text, label: ctx => {
    ctx.font = `bold ${i === 0 ? WHEEL.fontTop : WHEEL.font}px` + fontName;
    ctx.fillText(items[i].t, WHEEL.textX, 0);
  }};
}

// 盤を描く（テーマを変えたときにも描き直す）。opts は paintDisc と同じ（穴・ひび）
function drawWheel(opts = {}){
  wheelCanvas.width = wheelCanvas.height = WHEEL.size;
  paintDisc(wheelCtx, SLICE_COUNT, wheelLook, opts);
}
document.fonts.ready.then(drawWheel);   // 文字の形（フォント）が届いたら描き直す

// ============================================================
// 音：効果音はすべて sound.js の SE.play("名前") で鳴らす（音の作り方・ファイルの差し替えは sound.js）
// ============================================================
const startAudio = () => SE.unlock();   // ブラウザは、タップのあとでないと音を出せない（ふつうは sound.js が自動でやる）
$("mute").onclick = e => {
  SE.muted = !SE.muted;
  e.currentTarget.classList.toggle("off", SE.muted);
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
    SE.play("firework");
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

// 賞金表 table から1つ選ぶ（戻り値は何番目か）。extra=true は親戚のぽち袋（本命ではない分）
//   ・オート回し中は「もう一回」を出さない（出たら、その場で引き直す。「もう一回」はもともと引き直しなので、確率は変わらない）
//   ・本命が 1000円以上のときは、その回だけ高速・スキップを解除して、ふつうの速さで見せる（shop.js の Shop.normalOnce）
// 親戚のぽち袋（shop.js）は、本命と同時にここで引いておく（award が使う）。
//   親戚のほうが大きく当たったら、本命と入れかえる → 盤やカードの演出で、その大きい金額を見せる。
//   入れかえても、ぽち袋の金額の組み合わせは同じなので、1枚ずつの確率は変わらない
let pendingExtras = null;
function drawPrize(table = items, extra = false){
  let i = drawOnce(table);
  if (!isKakutei() && Shop.autoOn()) while (table[i].t === "もう一回") i = drawOnce(table);
  if (extra) return i;
  pendingExtras = null;
  if (table[i].t !== "もう一回" && !isKakutei()) {
    const extras = [];
    for (let k = 1; k < Shop.draws(mode); k++) {
      let x;
      do { x = table[drawPrize(table, true)]; } while (x.t === "もう一回");
      extras.push(x);
    }
    const best = extras.reduce((b, x, k) => yenOf(x) > yenOf(b < 0 ? table[i] : extras[b]) ? k : b, -1);
    if (best >= 0) { const main = table[i]; i = table.indexOf(extras[best]); extras[best] = main; }   // 親戚の大当たりを本命に
    pendingExtras = { table, extras };
  }
  if (yenOf(table[i]) >= SHOP.normalFromYen) Shop.normalOnce();
  return i;
}
function drawOnce(table){
  if (isKakutei()) return table.indexOf(topPrize(table));   // 確定：いちばん大きい賞金を必ず出す
  const p = chances(table, luckMode);   // 今のモード（ふつう／ちょいあま）の確率
  // 0〜1 の数をランダムに1つ決めて、それがどの賞金の範囲に入るかを調べる
  let r = Math.random();
  for (let i = 0; i < table.length; i++) if ((r -= p[i]) < 0) return i;
  // 計算の小さな誤差で最後まで行ったときは、確率が 0 でない最後の行にする
  for (let i = table.length - 1; i >= 0; i--) if (p[i] > 0) return i;
  return 0;
}


// 結果の札を出す（舞台のすぐ下。ぽんと出る。見た目は game-ui.css の #res）
//   text=大きく出す文字, kind=札の種類, subs=札の下に小さく出す一言（文字か、文字の配列）
//   kind："info"=お知らせ・途中の一言 / "win"=金額 / "big"=大当たり / "again"=もう一回 / "lose"=外れ / "near"=惜しい
function showMessage(text, kind = "info", subs = []){
  const el = $("res");
  // 「10000円」のような金額は途中で改行しないように、<span class="nowrap"> で包む
  const main = document.createElement("b");
  main.className = "main";
  main.append(...text.split(/(\d+円)/).filter(part => part !== "").map(part => {
    if (!/^\d+円$/.test(part)) return part;
    const span = document.createElement("span");
    span.className = "nowrap";
    span.textContent = part;
    return span;
  }));
  const lines = [].concat(subs).filter(Boolean).map(s => {
    const small = document.createElement("small");
    small.className = "sub";
    small.textContent = s;
    return small;
  });
  el.replaceChildren(main, ...lines);
  el.dataset.kind = kind;
  el.classList.toggle("long", text.length > LONG_MESSAGE);   // 長い文は少し小さい文字にする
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


// お年玉帳に足す。形は {d:時刻, t:金額, m:遊びの名前, s:1なら確定モード}
// list=1回分のぽち袋（親戚がいると何枚も）。1枚ごとに1行。同じ回の行は同じ時刻 d にする（何年分かを数えるとき、同じ1年にするため）
function saveToBook(list){
  try {
    const book = JSON.parse(localStorage.getItem(BOOK_KEY) || "[]");
    const d = Date.now();
    list.forEach(prize => book.push({d, t:prize.t, m:mode, s:isKakutei() ? 1 : 0}));
    localStorage.setItem(BOOK_KEY, JSON.stringify(book.slice(-BOOK_MAX)));
    return d;
  } catch (e) { return Date.now(); }
}


// 今の遊びの記録（なければ 0回）
function statsOf(game = mode){
  return readStats()[game] || {plays:0, hits:{}};
}

// 1回分を保存する（確定モードは数えない）。list=1回分のぽち袋。回数（年）は1つだけ増やし、大当たりは1枚ずつ数える
function saveStats(list){
  if (isKakutei()) return;
  const stats = readStats();
  list.forEach((prize, k) => countPlay(stats, mode, prize.t, k === 0));
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) {}
}

// 下の「何年分・合計」の文字を書きかえる（お年玉は年に1回なので、1回＝1年と数える。数え方は回数と同じ）
function updateStatus(){
  $("st").textContent = isKakutei()
    ? `確定モード中（記録は別あつかい）　合計 ${totalYen}円`
    : `${playCount}年分　合計 ${totalYen}円`;
}

// 結果を出す。prize=賞金表の1行, near=惜しい演出をするか, nearText=惜しいときの一言, again=もう一回のときに呼ぶ関数
// 「もう一回」なら true を返す（このときは記録しない）
function award(prize, near, nearText, again){
  const pane = $("p-" + mode);
  if (prize.t === "もう一回") {
    showMessage("もう一回", "again", "自動でもう一度…");
    SE.play("chime", {n: 2});
    setTimeout(again, AGAIN_DELAY * Shop.rate(mode, true));   // 高速・スキップを買うと短くなる（shop.js。「もう一回」の札は見えるように残す）
    return true;
  }
  // 親戚のぽち袋（shop.js）：親戚がいると、1回でぽち袋が何枚も出る。
  //   1枚ずつ、同じ賞金表・同じ確率で別々に引く（「もう一回」は引き直し）。いちばん最後が本命（盤やカードで出た分）。
  //   ふつうは drawPrize で本命と同時に引いてある（親戚が大きく当たったら、本命と入れかえ済み）。引いてなければここで引く
  //   惜しい演出は本命（最後の1枚）だけ。確定モードでは親戚は来ない（1枚だけ）
  const table = GAMES[mode].table;
  const pre = pendingExtras && pendingExtras.table === table ? pendingExtras.extras : null;
  pendingExtras = null;
  const extras = pre || [];
  for (let k = pre ? Shop.draws(mode) : 1; k < (isKakutei() ? 1 : Shop.draws(mode)); k++) {
    let x;
    do { x = table[drawPrize(table, true)]; } while (x.t === "もう一回");
    extras.push(x);
  }
  const all = [...extras, prize], multi = all.length > 1;
  const sum = all.reduce((a, x) => a + yenOf(x), 0);
  const yen = Math.max(...all.map(yenOf));                  // お祝いの大きさは、いちばん大きい1枚で決める
  const head = multi ? `${all.length}枚で 合計 ${sum}円` : prize.t;
  const amounts = multi ? all.map(x => x.t).join("・") : "";   // 1枚ずつの金額（札の下に小さく）

  if (!isKakutei()) { playCount++; totalYen += sum; Shop.add(sum); }   // 確定モードの結果は、回数にも合計にも財布にも入れない（1回の操作で1年）
  saveStats(all);      // 先に挑戦の記録（はじめての時はお年玉帳から作るので、帳面に足す前にする）
  const d = saveToBook(all);
  Shop.showPochi(all);   // 画面の下の親戚の列に、1枚ずつの金額を出す

  // 金額に合わせてお祝いする
  if (yen >= CELEBRATE.big.minYen) {
    showMessage(head + " 獲得", "big", amounts); SE.play("fanfare"); confetti(CELEBRATE.big.confetti); fireworks(CELEBRATE.big.fireworks); rainFuku(CELEBRATE.big.fuku);
  } else if (yen >= CELEBRATE.medium.minYen) {
    showMessage(head + " 獲得", "win", amounts); SE.play("fanfare"); confetti(CELEBRATE.medium.confetti); fireworks(CELEBRATE.medium.fireworks); rainFuku(CELEBRATE.medium.fuku);
  } else if (yen >= CELEBRATE.small.minYen) {
    showMessage(head + " 獲得", "win", amounts); SE.play("chime", {n: 3}); confetti(CELEBRATE.small.confetti); fireworks(CELEBRATE.small.fireworks);
  } else if (yen > 0) {
    showMessage(head, "win", amounts); SE.play("chime", {n: 2});
  } else {
    showMessage(multi ? head : "0円", "lose", multi ? amounts : "残念…"); SE.play("sad"); shake(pane);
  }
  // 惜しい：金額の札の下に「惜しい！〇〇」と、ちょっとうざい一言（NEAR_TAUNTS から1つ）
  if (near) { showMessage(head, "near", ["惜しい！" + nearText, pickOne(NEAR_TAUNTS)]); shake(pane); }

  updateStatus();
  // t=金額（何枚も出たときは合計）, main=本命の1枚, count=ぽち袋の枚数, sum=合計
  lastResult = {t: multi ? sum + "円" : prize.t, main:prize.t, count:all.length, sum, gameName:GAME_NAMES[mode], game:mode, kakutei:isKakutei(), tryNo:statsOf().plays};
  // ストーリー用の動画（story-video.js）で使う：ひとこと・テストかどうか・ルーレットの動きの記録
  const gm = grandmaItem(prize.t);
  lastResult.word = near ? "惜しい！" + nearText : gm ? "おばあちゃんの所持品！" : yen >= BIG_PRIZE_YEN ? "大当たり！" : sum > 0 ? "" : "残念…";
  lastResult.label = multi ? `ぽち袋${all.length}枚で 合計 ${gm ? manYen(sum + "円") : sum + "円"}` : gm ? `👵${gm.name}　${manYen(prize.t)}` : prize.t;
  lastResult.test = Release.dev;
  lastResult.spin = mode === "wheel" && typeof lastSpin !== "undefined" ? lastSpin : null;
  $("save").hidden = false;
  onChange.forEach(fn => fn());   // 挑戦回数・シェアのボタンなどを書きかえる
  Shop.onAward(all);              // オート回しが回数を数える。1000円以上なら少し長く止まって見せる（shop.js）
  // 遺産相続チャンス（ごくまれ。roulette-inherit.js）：画面を出して、オート回しは止める
  if (typeof inheritComes === "function" && inheritComes()) startInherit(d);
  return false;
}

// ============================================================
// 遊びの「はじめ」と「おわり」（5つの遊びで同じ流れなので、ここにまとめた）
// ============================================================
// 遊ぶ直前の確認：公開の段階が変わっていないか（12/10 0:00 をまたいだ人も、ここで全面公開に切り替わる）と、
// 今の遊びが遊べるか（schedule.js）を調べる。遊べなければ案内を出し、ルーレットに戻して false
function canPlayNow(){
  Release.refresh();
  if (Release.isOpen(mode)) return true;
  const message = Release.lockMessage(mode);
  setMode("wheel");
  showMessage(message);
  return false;
}

// はじめ：遊んでいる最中なら false を返す。そうでなければボタンを止め、音を用意し、前の結果を消して true を返す
function startRound(){
  if (busy || inheriting || !canPlayNow()) return false;   // inheriting：遺産相続の画面が出ているあいだ（roulette-inherit.js）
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
