// ===== roulette-games.js：6つの遊び =====
// ① ルーレット ② スロット ③ カード ④ ガラポン ⑤ おみくじ ⑥ チンチロ。
// 遊びごとに「関数1つ＋ボタンの設定」でできています。新しい遊びはここに足します。
// どの遊びも、だいたい次の流れです：
//   startRound()（はじめ）→ drawPrize()（抽選）→ 演出 → finishRound()（結果。もう一回なら引き直し）
// 抽選の結果は最初に決まっていて、演出はそれに合わせて見せているだけです。

// ============================================================
// 待ち時間（ミリ秒。1000 = 1秒）
// ============================================================
const TIMING = {
  wheelSpin: 6000,           // ルーレットが止まるまで
  wheelSpinNear: 9500,       // 惜しいときは、ゆっくりじらす
  pointerKick: 80,           // 針がマスに当たってはねる時間
  slotTick: 70,              // スロットの絵柄が切りかわる間かく
  slotAutoStop: 12000,       // 止めるボタンを押し忘れても、自動で止まるまで
  slotAutoStopGap: 700,      // 自動で止めるときの、リールとリールの間
  slotResult: 450,           // 3つ止まってから結果が出るまで
  cardFlip: 900,             // カードをめくってから結果が出るまで
  cardShowOthers: 1100,      // ほかのカードをめくるまで
  garaTurn: 2200,            // ガラポンを回す時間
  garaTease: 1500,           // 金の玉が出かけて戻る時間
  garaBall: 900,             // 玉が転がり出て、文字が出るまで
  garaRattle: 90,            // ガラガラ音の間かく
  kujiShake: 1700,           // おみくじの箱をふる時間
  kujiSlip: 900,             // 棒が出てから紙が開くまで
  kujiRattle: 110,           // カラカラ音の間かく
  diceTick: 90,              // サイコロの目が切りかわる間かく
  diceStop: [1000, 1600, 2200],      // 3つのサイコロが止まる時間
  diceStopNear: [900, 1400, 3200],   // 惜しいときは3つ目をじらす
  diceName: 350,             // 止まってから役の名前が出るまで
  diceResult: 800,           // 役の名前が出てから結果が出るまで
};

// ボタンに押したときの動きをつける。そのページにボタンがなければ何もしない（index.html はルーレットだけなので）
const onClick = (id, fn) => { if ($(id)) $(id).onclick = fn; };

// 「惜しい！」の演出が出る割合（0.6 = 60%）。当たる確率は変わらず、見せ方だけが変わる
const NEAR_RATE = { wheel: .6, slot: .45, gara: .4, kuji: .45, dice: .5 };

// ============================================================
// ① ルーレット（賞金表は core の items）
// ============================================================
const WHEEL_SPIN = {
  turns: 6,           // 止まるまでに回る回数（ぐるっと6周以上）
  wobble: .7,         // ふつうのとき、マスの中で止まる位置のばらつき（1マスの何割か）
  nearEdge: .43,      // 惜しいとき、マスの端（隣の大賞ギリギリ）に寄せる量
  nearCreep: 30,      // 惜しいとき、最後にじわじわ進む角度
  nearSplit: .72,     // 惜しいとき、全体の何割の時間で一度ほぼ止まるか
};
const POINTER_ANGLE = 270;   // 針がある向き（上）を、盤の角度で表したもの

// 盤の角度 angle のとき、針が指しているマスの番号
const sliceAtPointer = angle => Math.floor((((POINTER_ANGLE - angle) % 360) + 360) % 360 / SLICE_ANGLE);

function spin(){
  if (!startRound()) return;
  resetGrandmaWheel();               // おばあちゃんの盤になっていたら、ふつうの盤に戻す（roulette-grandma.js）
  const grandma = grandmaComes();    // 10万回に1回、おばあちゃんが来る（来るときは100円で止める）
  const i = grandma ? items.findIndex(x => x.t === "100円") : drawPrize();
  // 隣のマスが「大当たり」（BIG_PRIZE_YEN＝3000円以上）なら、「惜しい」にできる
  const isBig = n => yenOf(items[n]) >= BIG_PRIZE_YEN;
  const neighbors = [[(i + SLICE_COUNT - 1) % SLICE_COUNT, -1], [(i + 1) % SLICE_COUNT, 1]].filter(([n]) => isBig(n));   // [マスの番号, どちら側か]
  const bigNeighbor = neighbors.length ? pickOne(neighbors) : null;
  const near = !grandma && !isKakutei() && !!bigNeighbor && yenOf(items[i]) < BIG_PRIZE_YEN && Math.random() < NEAR_RATE.wheel;

  // どこで止めるか：マスの真ん中から少しずらす。惜しいときは大賞側の端ギリギリ
  let offset = (Math.random() - .5) * SLICE_ANGLE * WHEEL_SPIN.wobble;
  if (near) offset = bigNeighbor[1] * SLICE_ANGLE * WHEEL_SPIN.nearEdge;
  const target = POINTER_ANGLE - (i + .5) * SLICE_ANGLE - offset;
  const current = ((wheelAngle % 360) + 360) % 360;
  const distance = (((target - current) % 360) + 360) % 360 + 360 * WHEEL_SPIN.turns;   // 回す角度の合計
  const startAngle = wheelAngle;
  const duration = near ? TIMING.wheelSpinNear : TIMING.wheelSpin;
  const creep = near ? WHEEL_SPIN.nearCreep : 0;
  const split = near ? WHEEL_SPIN.nearSplit : 1;
  const startTime = performance.now();
  let lastSlice = sliceAtPointer(wheelAngle);
  stage.classList.add("spin");

  // 1コマごとに盤を少し回す
  (function frame(now){
    const progress = Math.min((now - startTime) / duration, 1);   // 0 → 1 に進む
    // だんだんゆっくりになる動き（ease-out）。惜しいときは2段階
    const ease1 = 1 - Math.pow(1 - Math.min(progress / split, 1), 4);
    const ease2 = creep && progress >= split ? 1 - Math.pow(1 - (progress - split) / (1 - split), 2) : 0;
    wheelAngle = startAngle + (distance - creep) * ease1 + creep * ease2;
    wheelCanvas.style.transform = `rotate(${wheelAngle}deg)`;
    // マスが変わったら「カチッ」と鳴らして、針をはねさせる
    const slice = sliceAtPointer(wheelAngle);
    if (slice !== lastSlice) {
      lastSlice = slice;
      SE.play("tick");
      $("ptr").style.transform = "rotate(-20deg)";
      setTimeout(() => $("ptr").style.transform = "", TIMING.pointerKick);
    }
    if (progress < 1) requestAnimationFrame(frame);
    else {
      stage.classList.remove("spin");
      if (grandma) startGrandma();   // 針が外れて、おばあちゃんの所持品ルーレットへ
      else finishRound(items[i], near, near ? items[bigNeighbor[0]].t + "の隣！" : "", spin);
    }
  })(startTime);
}
onClick("go", spin);

// ============================================================
// ② スロット（賞金表 GAMES.slot：k=絵柄の組み合わせ）
// ============================================================
const reels = [...document.querySelectorAll(".reel")];      // 3つのリール
const stopButtons = [...document.querySelectorAll(".sb")];  // 3つの「止める」ボタン

// 賞金の行に合わせて、3つのリールに出す絵柄を決める
function slotFaces(prize){
  const symbols = THEMES[theme].sym, top = symbols[0], rest = symbols.slice(1);
  let faces, near = false;
  if (/^t\d$/.test(prize.k)) faces = Array(3).fill(symbols[+prize.k[1]]);   // 同じ絵柄3つ（t0=トップ … t4）
  else if (prize.k === "again") faces = ["↻", "↻", "↻"];
  else if (prize.k === "pair") {                                            // 2つ同じ。惜しいときはトップの絵柄が2つ
    near = !isKakutei() && Math.random() < NEAR_RATE.slot;
    const pairSym = near ? top : pickOne(rest);
    const other = pickOne(symbols.filter(x => x !== pairSym));
    faces = near ? [top, top, other] : shuffle([pairSym, pairSym, other]);
  }
  else faces = shuffle(rest).slice(0, 3);                                   // ばらばら
  return { faces, near };
}

function slot(){
  if (!startRound()) return;
  const table = GAMES.slot.table, prize = table[drawPrize(table)];
  const { faces, near } = slotFaces(prize);
  const symbols = THEMES[theme].sym;
  let left = 3;   // まだ回っているリールの数

  const timers = reels.map(r => setInterval(() => r.textContent = pickOne(symbols), TIMING.slotTick));   // 全部回しておく
  // 押し忘れても、少したったら順番に自動で止める
  const autoStop = setTimeout(() => stopButtons.forEach((b, k) => setTimeout(() => { if (!b.disabled) b.click(); }, k * TIMING.slotAutoStopGap)), TIMING.slotAutoStop);

  // 押したリールだけ止まる（順番は自由）
  stopButtons.forEach((b, k) => {
    b.disabled = false;
    b.onclick = () => {
      clearInterval(timers[k]);
      reels[k].textContent = faces[k];
      b.disabled = true;
      SE.play("reelStop", {index: k});
      left--;
      reels.forEach(r => r.classList.remove("reach"));
      // 残り1つで、止まった2つが同じなら「リーチ！」
      const shown = reels.filter((r, x) => stopButtons[x].disabled).map(r => r.textContent);
      if (left === 1 && shown[0] === shown[1]) {
        reels.find((r, x) => !stopButtons[x].disabled).classList.add("reach");
        showMessage("リーチ！");
        SE.play("reach");
      }
      if (left === 0) {
        clearTimeout(autoStop);
        setTimeout(() => finishRound(prize, near, "あと1つで" + topPrize(table).t + "！", slot), TIMING.slotResult);
      }
    };
  });
}
onClick("slotgo", slot);

// ============================================================
// ③ カード（賞金表 GAMES.card。選ばなかったカードに大賞を見せる）
// ※ カードは「もう一回」のとき自動で引き直さず、選び直してもらうので finishRound を使わない
// ============================================================
const cards = [...document.querySelectorAll(".card")];
let cardDone = false;   // 3枚ともめくり終わったら true（次のタップで元に戻す）

// カードを全部裏に戻す
function resetCards(){
  cards.forEach(c => {
    c.classList.remove("flip");
    c.querySelector(".front").textContent = "";
  });
  cardDone = false;
  $("hint").textContent = "1枚えらんでください";
}

// カードの表に金額を書く（大賞なら金色）
function setCardFront(card, text){
  const front = card.querySelector(".front");
  front.textContent = text;
  front.classList.toggle("gold", text === topPrize(GAMES.card.table).t);
}

cards.forEach((card, k) => card.onclick = () => {
  if (busy) return;
  if (cardDone) { resetCards(); return; }
  setBusy(true);
  startAudio();
  const table = GAMES.card.table, prize = table[drawPrize(table)], big = topPrize(table);
  const others = [0, 1, 2].filter(x => x !== k);   // 選ばなかった2枚
  const bigCard = pickOne(others);                 // そのうち1枚に大賞を見せる
  setCardFront(card, prize.t);
  others.forEach(x => setCardFront(cards[x],
    x === bigCard && prize !== big ? big.t                        // 大賞を引いたときは、ほかに大賞を出さない
      : pickOne(table.filter(p => p !== big && p !== prize)).t));
  card.classList.add("flip");
  SE.play("cardFlip");

  setTimeout(() => {
    if (award(prize, false, "", () => { resetCards(); setBusy(false); })) return;   // もう一回なら、選び直し
    // 少し待ってから、ほかの2枚もめくって見せる
    setTimeout(() => {
      others.forEach(x => cards[x].classList.add("flip"));
      SE.play("cardOthers");
      $("hint").textContent = isKakutei() ? "タップでもう一度" : "別のカードなら…　タップでもう一度";
      cardDone = true;
      setBusy(false);
    }, TIMING.cardShowOthers);
  }, TIMING.cardFlip);
});

// ============================================================
// ④ ガラポン（賞金表 GAMES.gara。玉の色は金額ごと）
// ============================================================
const BALL_COLORS = {"10000円":"#f1c40f", "7777円":"#ff2d55", "5000円":"#9b59b6", "3000円":"#2ec4b6", "1000円":"#3a86ff", "100円":"#ff5d8f", "0円":"#bdbdbd", "もう一回":"#ff9f1c"};
const BALL_FONT = { start: 8.5, min: 4, step: .5 };   // 玉の文字の大きさ（ピクセル）：最初・いちばん小さく・へらす量

// 文字が玉に収まるまで、少しずつ小さくする
function fitBallText(ball){
  let size = BALL_FONT.start;
  ball.style.fontSize = size + "px";
  while (ball.scrollWidth > ball.clientWidth && size > BALL_FONT.min) {
    size -= BALL_FONT.step;
    ball.style.fontSize = size + "px";
  }
}
const ballColor = t => BALL_COLORS[t] || `hsl(${(parseInt(t) || 0) % 360},70%,60%)`;   // 表にない金額は自動で色をつける

function gara(){
  if (!startRound()) return;
  const table = GAMES.gara.table, prize = table[drawPrize(table)], big = topPrize(table);
  const near = !isKakutei() && prize !== big && prize.t !== "もう一回" && Math.random() < NEAR_RATE.gara;
  const drum = $("drum"), ball = $("ball");
  ball.className = "ball";
  drum.classList.add("turn");
  const rattle = setInterval(() => SE.play("garaRattle"), TIMING.garaRattle);   // ガラガラ音

  setTimeout(() => {
    clearInterval(rattle);
    drum.classList.remove("turn");
    // 本当の玉が転がり出る
    const dropBall = () => {
      ball.style.background = ballColor(prize.t);
      ball.textContent = "";
      ball.className = "ball drop";
      SE.play("suzu");
      setTimeout(() => {
        ball.textContent = prize.t;
        fitBallText(ball);
        finishRound(prize, near, "金色の玉が出かけた！", gara);
      }, TIMING.garaBall);
    };
    if (near) {   // 惜しいときは、金の玉が出かけて戻ってから
      ball.style.background = ballColor(big.t);
      ball.className = "ball tease";
      SE.play("reach");
      setTimeout(dropBall, TIMING.garaTease);
    } else dropBall();
  }, TIMING.garaTurn);
}
onClick("garago", gara);

// ============================================================
// ⑤ おみくじ（賞金表 GAMES.kuji：f=運勢 m=一言）
// ============================================================
function kuji(){
  if (!startRound()) return;
  $("kslip").classList.remove("on");
  const table = GAMES.kuji.table, prize = table[drawPrize(table)], big = topPrize(table), box = $("kbox");
  const near = !isKakutei() && yenOf(prize) > 0 && yenOf(prize) < 1000 && Math.random() < NEAR_RATE.kuji;
  box.classList.add("shake");
  const rattle = setInterval(() => SE.play("kujiRattle"), TIMING.kujiRattle);   // カラカラ音

  setTimeout(() => {
    clearInterval(rattle);
    box.classList.remove("shake");
    $("kstick").classList.add("out");   // 棒が出る
    SE.play("suzu");
    setTimeout(() => {
      // 紙を開く
      $("kslip").innerHTML = `<div class="fo">${prize.f}</div><div class="fy">${prize.t === "もう一回" ? "" : prize.t}</div><small>${prize.m}</small>`;
      $("kslip").classList.add("on");
      $("kstick").classList.remove("out");
      finishRound(prize, near, "あと一歩で" + big.f + "（" + big.t + "）！", kuji);
    }, TIMING.kujiSlip);
  }, TIMING.kujiShake);
}
onClick("kujigo", kuji);

// ============================================================
// ⑥ チンチロ風（賞金表 GAMES.dice：role=役。3つのサイコロをどんぶりに振る）
// ============================================================
// 役の説明（あたり表で使う）：[どんな目か, 役の名前]
const ROLE = {
  pinzoro: ["1・1・1", "ピンゾロ"],
  zorome:  ["同じ目が3つ（2〜6）", "ゾロ目"],
  shigoro: ["4・5・6", "シゴロ"],
  me6:     ["2つ同じ＋残りが6", "残りの1つが「目」"],
  me45:    ["2つ同じ＋残りが4か5", ""],
  me123:   ["2つ同じ＋残りが1〜3", ""],
  hifumi:  ["1・2・3", "ヒフミ"],
  menashi: ["どれにもならない", "目なし"],
};
// サイコロの面：3×3 のマスのうち、どこに点を打つか（0〜8 番。左上が0、右下が8）
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const diceEls = [...document.querySelectorAll("#bowl .d")];
diceEls.forEach(d => { for (let k = 0; k < 9; k++) d.appendChild(document.createElement("i")); });   // 点を置く9マスを作る

// サイコロ d に face の目を表示する
function showFace(d, face){
  [...d.children].forEach((dot, k) => dot.classList.toggle("on", PIPS[face - 1].includes(k)));
  d.classList.toggle("one", face === 1);   // 1の目は赤く大きく
}
diceEls.forEach(d => showFace(d, rollDie(6)));

// 役 role に合う3つの目と、役の名前を作る。near=惜しい（1が2つ並ぶ）ようにするか
function makeDiceFaces(role, near){
  let faces, name, eye, pairFace;
  if (role === "pinzoro") { faces = [1, 1, 1]; name = "ピンゾロ！"; }
  else if (role === "zorome") { eye = 1 + rollDie(5); faces = [eye, eye, eye]; name = "ゾロ目！"; }
  else if (role === "shigoro") { faces = shuffle([4, 5, 6]); name = "シゴロ！"; }
  else if (role === "hifumi") { faces = shuffle([1, 2, 3]); name = "ヒフミ…"; }
  else if (role === "menashi") {
    // 3つともちがう目で、1・2・3 でも 4・5・6 でもないものが出るまでふり直す
    do { faces = [rollDie(6), rollDie(6), rollDie(6)]; }
    while (new Set(faces).size < 3 || ["1,2,3", "4,5,6"].includes(faces.slice().sort().join()));
    name = "目なし";
  }
  else {   // 2つ同じ＋残りの1つが「目」
    eye = role === "me6" ? 6 : role === "me45" ? 3 + rollDie(2) : near ? 1 + rollDie(2) : rollDie(3);
    do { pairFace = near ? 1 : rollDie(6); } while (pairFace === eye);
    faces = near ? [pairFace, pairFace, eye] : shuffle([pairFace, pairFace, eye]);   // 惜しいときは 1・1 が先に止まる
    name = "目 " + eye;
  }
  return { faces, name };
}

function dice(){
  if (!startRound()) return;
  const table = GAMES.dice.table, prize = table[drawPrize(table)];
  const near = !isKakutei() && ["me45", "me123"].includes(prize.role) && Math.random() < NEAR_RATE.dice;
  const { faces, name } = makeDiceFaces(prize.role, near);
  // 3つとも転がす（チリンチリン）
  const timers = diceEls.map(d => {
    d.classList.add("roll");
    return setInterval(() => { showFace(d, rollDie(6)); SE.play("diceRoll"); }, TIMING.diceTick);
  });
  // 1つずつ止める
  const stopAt = near ? TIMING.diceStopNear : TIMING.diceStop;
  diceEls.forEach((d, k) => setTimeout(() => {
    clearInterval(timers[k]);
    d.classList.remove("roll");
    showFace(d, faces[k]);
    SE.play("suzu");
  }, stopAt[k]));
  // 全部止まったら役の名前、そのあと結果
  setTimeout(() => {
    showMessage(name);
    setTimeout(() => finishRound(prize, near, "1が2つ並んだのに…あと1つでピンゾロ（" + topPrize(table).t + "）！", dice), TIMING.diceResult);
  }, stopAt[2] + TIMING.diceName);
}
onClick("dicego", dice);
