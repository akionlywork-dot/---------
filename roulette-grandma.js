// ===== roulette-grandma.js：おばあちゃんの所持品ルーレット（ルーレットのひみつの確定演出） =====
// 流れ：
//   1. ルーレットが100円で止まる
//   2. 盤がガタガタゆれて、100円のマスにひびが入る
//   3. 100円のマスが外れて、ポロッと落ちる → 穴から金色の光がもれる
//   4. おばあちゃん登場
//   5. 穴のところから、盤がぐるっと「おばあちゃんの資産」のマスに変わっていく
//   6. 資産のルーレットが回る → 止まった資産の金額をもらう
// 出る割合と資産の表は prizes.js の GRANDMA。見た目は roulette.css の #grandma / .chip / .win.beam
// 読み込み順：roulette-core.js → roulette-games.js → roulette-grandma.js → roulette-extra.js

// ============================================================
// 決まった数字（時間はミリ秒）
// ============================================================
const GRANDMA_TIME = {
  wait: 900,       // 100円で止まってから、ゆれ始めるまで
  rattle: 1300,    // ガタガタゆれる時間（とちゅうでひびが入る）
  fall: 1300,      // マスが外れて落ちる時間
  light: 900,      // 穴から光がもれているのを見せる時間
  appear: 3000,    // おばあちゃん登場の画面を出しておく時間
  change: 1500,    // 盤が資産のマスに変わっていく時間
  spin: 8000,      // 資産のルーレットが止まるまで
};
const GRANDMA_COUNT = GRANDMA.table.length;   // 資産のルーレットのマスの数
let grandmaShown = false;   // 盤が「おばあちゃんの資産」になっているあいだ true（次に回すとき、ふつうの盤に戻す）

// ============================================================
// おばあちゃんが来るかどうか（ルーレットを回すたびに1回だけ聞く）
// ============================================================
// テストモードでは、test.html の「次のルーレットでおばあちゃんを出す」で必ず来るようにできる（1回だけ）
function grandmaComes(){
  if (isKakutei()) return false;   // 確定モードは、いつもの大当たりだけ
  if (Release.dev) {
    try {
      if (sessionStorage.getItem("grandma") === "1") { sessionStorage.removeItem("grandma"); return true; }
    } catch (e) {}
  }
  return Math.random() < 1 / GRANDMA.oneIn;
}

// ルーレットを回す前に、盤をふつうに戻す（roulette-games.js の spin から呼ぶ）
function resetGrandmaWheel(){
  if (!grandmaShown) return;
  grandmaShown = false;
  stage.classList.remove("grandma");
  stage.style.removeProperty("--half");
  drawWheel();
}

// ============================================================
// 資産のルーレット盤の絵
// ============================================================
// マス i の見た目（むらさきと金を交互に。おばあちゃんのふろしき風）。名前（外側）と金額（内側）を書く
function grandmaLook(i){
  const x = GRANDMA.table[i];
  const fontName = " 'Yomogi','Hiragino Maru Gothic ProN',sans-serif";
  return { fill: i % 2 ? "#f4d77a" : "#6b3d8f", text: i % 2 ? "#3a2a20" : "#fff8ea", label: ctx => {
    const name = x.name.length > 5 ? x.name.slice(0, 2) : x.name;   // 長い名前は短く（真珠のネックレス → 真珠）
    ctx.font = `bold ${WHEEL.font * .78}px` + fontName;
    ctx.fillText(name, WHEEL.textX, -WHEEL.font * .34);
    ctx.font = `${WHEEL.font * .6}px` + fontName;
    ctx.fillText(manYen(x.t), WHEEL.textX, WHEEL.font * .44);
  }};
}

// 資産を1つ選ぶ（w の比率で）。戻り値は何番目か
function drawGrandmaItem(){
  const total = GRANDMA.table.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < GRANDMA.table.length; i++) if ((r -= GRANDMA.table[i].w) < 0) return i;
  return 0;
}

// 決まった時間 ms のあいだ、毎コマ step(0→1) を呼ぶ。終わったら then()
function animate(ms, step, then){
  const t0 = performance.now();
  (function frame(now){
    const p = Math.min((now - t0) / ms, 1);
    step(p);
    if (p < 1) requestAnimationFrame(frame); else if (then) then();
  })(t0);
}

// ============================================================
// 演出の部品
// ============================================================
// 2. 盤がガタガタゆれる（とちゅうで、マス i にひびが入る）
function rattleWheel(i, then){
  const base = wheelAngle;
  let cracked = false, lastKnock = 0;
  SE.play("kujiRattle");
  animate(GRANDMA_TIME.rattle, p => {
    const power = p < .5 ? p * 2 : 1;   // だんだん強く
    wheelCanvas.style.transform = `rotate(${base + Math.sin(p * 70) * 2.2 * power}deg)`;
    if (p - lastKnock > .12) { lastKnock = p; SE.play("reelStop", {index: Math.random() * 3 | 0}); }
    if (!cracked && p > .55) {        // ピシッ！ とひびが入る
      cracked = true;
      drawWheel({crack: i});
      SE.play("don");
      showMessage("ピシッ！");
    }
  }, () => { wheelCanvas.style.transform = `rotate(${base}deg)`; then(); });
}

// 3. マス i が外れて落ちる。盤のそのマスは穴になり、光がもれる
function dropSlice(i, then){
  // 外れるかけら：同じ大きさのキャンバスに、そのマスだけ描いて、盤と同じ角度で重ねる
  const chip = document.createElement("div");
  chip.className = "chip";
  const piece = document.createElement("canvas");
  piece.width = piece.height = WHEEL.size;
  paintDisc(piece.getContext("2d"), SLICE_COUNT, wheelLook, {only: i, crack: i});
  piece.style.transform = `rotate(${wheelAngle}deg)`;
  chip.appendChild(piece);
  stage.appendChild(chip);
  // 盤のほうは穴にする
  drawWheel({hole: i});
  $("win").classList.remove("on");
  $("win").classList.add("beam");
  SE.play("cardFlip");
  showMessage("100円が 外れた！？");
  // かけら：少し浮いてから、回りながら下へ落ちていく
  const side = Math.random() < .5 ? -1 : 1;
  chip.animate([
    { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
    { transform: `translate(${side * 2}%, -7%) rotate(${side * -6}deg)`, opacity: 1, offset: .18 },
    { transform: `translate(${side * 28}%, 150%) rotate(${side * 70}deg)`, opacity: 0 },
  ], { duration: GRANDMA_TIME.fall, easing: "cubic-bezier(.4,0,.8,.6)", fill: "forwards" });
  setTimeout(() => SE.play("don"), GRANDMA_TIME.fall * .8);   // どこかに落ちた音
  setTimeout(() => {
    chip.remove();
    SE.play("suzu"); SE.play("koto", {when: .2});
    setTimeout(then, GRANDMA_TIME.light);
  }, GRANDMA_TIME.fall);
}

// 4. おばあちゃん登場の画面（数秒で消える）
function showGrandma(){
  const el = document.createElement("div");
  el.id = "grandma";
  el.innerHTML = '<div class="dim"></div><div class="rays"></div><div class="card"><p class="face">' + kinFace("grandma") + '</p><p class="t1">おばあちゃん 登場！</p><p class="t2">所持品ルーレット 確定！</p></div>';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), GRANDMA_TIME.appear);
  SE.play("don"); SE.play("don", {when: .15});
  setTimeout(() => { SE.play("suzu"); SE.play("chime", {n: 3}); }, 700);
  setTimeout(() => { SE.play("festDrum", {index: 0}); SE.play("festDrum", {index: 1, when: .2}); }, 1600);
}

// 5. 穴のところから左右に広がるように、盤が「おばあちゃんの資産」のマスに変わっていく
function changeToGrandma(i, then){
  const size = WHEEL.size, c = size / 2;
  const before = document.createElement("canvas");   // 今の盤（穴あき）の絵
  before.width = before.height = size;
  before.getContext("2d").drawImage(wheelCanvas, 0, 0);
  const after = document.createElement("canvas");    // 資産の盤の絵
  after.width = after.height = size;
  paintDisc(after.getContext("2d"), GRANDMA_COUNT, grandmaLook);
  const from = toRadian((i + .5) * SLICE_ANGLE);     // 穴の向き（キャンバスの中の角度）
  grandmaShown = true;
  stage.classList.add("grandma");
  stage.style.setProperty("--half", 180 / GRANDMA_COUNT + "deg");   // 光らせるマスの幅を、資産の盤に合わせる
  $("win").classList.remove("beam");
  SE.play("garaRattle");
  animate(GRANDMA_TIME.change, p => {
    const spread = Math.PI * (1 - Math.pow(1 - p, 2));   // 左右に広がる角度（最後は1周）
    wheelCtx.clearRect(0, 0, size, size);
    wheelCtx.drawImage(before, 0, 0);
    wheelCtx.save();
    wheelCtx.beginPath();
    wheelCtx.moveTo(c, c);
    wheelCtx.arc(c, c, c, from - spread, from + spread);
    wheelCtx.closePath();
    wheelCtx.clip();
    wheelCtx.drawImage(after, 0, 0);
    wheelCtx.restore();
    // 変わっていくところの境目に、金の光の線
    if (p < 1) {
      wheelCtx.save();
      wheelCtx.strokeStyle = "#fff3a0"; wheelCtx.lineWidth = 10; wheelCtx.shadowColor = "#ffd24a"; wheelCtx.shadowBlur = 20;
      [from - spread, from + spread].forEach(a => { wheelCtx.beginPath(); wheelCtx.moveTo(c, c); wheelCtx.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); wheelCtx.stroke(); });
      wheelCtx.restore();
    }
  }, () => { wheelCtx.clearRect(0, 0, size, size); wheelCtx.drawImage(after, 0, 0); then(); });
}

// ============================================================
// 全体の流れ（roulette-games.js の spin が、100円のマス i で止まったあとに呼ぶ）
// ============================================================
function startGrandma(i){
  showMessage("100円 …？");
  setTimeout(() => rattleWheel(i, () => dropSlice(i, () => {
    $("res").textContent = "";
    showGrandma();
    setTimeout(() => changeToGrandma(i, () => setTimeout(spinGrandma, 300)), GRANDMA_TIME.appear - 300);
  })), GRANDMA_TIME.wait);
}

// 6. 資産のルーレットを回す（回し方はふつうの盤と同じ spinWheelTo。少し長く回す）
function spinGrandma(){
  const k = drawGrandmaItem(), item = GRANDMA.table[k];
  showMessage("どれが出る？");
  spinWheelTo(k, GRANDMA_COUNT, { duration: GRANDMA_TIME.spin, turns: WHEEL_SPIN.turns + 2, look: grandmaLook }, () => {
    // 結果：ふつうの賞金と同じように記録してお祝いする（お年玉帳には金額だけが残る）
    stage.classList.add("jackpot");
    setTimeout(() => stage.classList.remove("jackpot"), 5000);
    finishRound({t: item.t}, false, "", spin);
    showMessage(`👵${item.name}　${manYen(item.t)}！`, "big", "おばあちゃんの所持品");   // 例：👵家　3000万円！
    rainFuku(CELEBRATE.big.fuku);
  });
}
