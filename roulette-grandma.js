// ===== roulette-grandma.js：おばあちゃんの所持品ルーレット（ルーレットのひみつの確定演出） =====
// 流れ：ルーレットが100円で止まる → 針が外れる → おばあちゃん登場 → 盤が「おばあちゃんの資産」に変わって回る → 金額をもらう
// 出る割合と資産の表は prizes.js の GRANDMA。見た目は roulette.css の #grandma と #stage.grandma
// 読み込み順：roulette-core.js → roulette-games.js → roulette-grandma.js → roulette-extra.js

// ============================================================
// 決まった数字
// ============================================================
const GRANDMA_TIME = {
  slip: 1200,      // 100円で止まってから、針が外れるまで（ミリ秒）
  appear: 3000,    // おばあちゃん登場の画面を出しておく時間
  spin: 8000,      // 資産のルーレットが止まるまで
};
const GRANDMA_SLICE = 360 / GRANDMA.table.length;   // 資産のルーレットの1マスの角度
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
  drawWheel();
}

// ============================================================
// 資産のルーレット盤を描く（ふつうの盤と同じキャンバスに描きかえる）
// ============================================================
function drawGrandmaWheel(){
  const size = WHEEL.size, center = size / 2;
  wheelCanvas.width = wheelCanvas.height = size;
  const fontName = " 'Yomogi','Hiragino Maru Gothic ProN',sans-serif";
  GRANDMA.table.forEach((x, i) => {
    // マスの色：むらさきと金を交互に（おばあちゃんのふろしき風）
    wheelCtx.beginPath();
    wheelCtx.moveTo(center, center);
    wheelCtx.arc(center, center, center, toRadian(i * GRANDMA_SLICE), toRadian((i + 1) * GRANDMA_SLICE));
    wheelCtx.closePath();
    wheelCtx.fillStyle = i % 2 ? "#f4d77a" : "#6b3d8f";
    wheelCtx.fill();
    wheelCtx.lineWidth = 5;
    wheelCtx.strokeStyle = "#3a2a20";
    wheelCtx.stroke();
    // 名前（外側）と金額（その内側）
    wheelCtx.save();
    wheelCtx.translate(center, center);
    wheelCtx.rotate(toRadian((i + .5) * GRANDMA_SLICE));
    wheelCtx.textAlign = "right";
    wheelCtx.textBaseline = "middle";
    wheelCtx.fillStyle = i % 2 ? "#3a2a20" : "#fff8ea";
    const name = x.name.length > 5 ? x.name.slice(0, 2) : x.name;   // 長い名前は短く（真珠のネックレス → 真珠）
    wheelCtx.font = `bold ${WHEEL.font * .8}px` + fontName;
    wheelCtx.fillText(name, WHEEL.textX, -WHEEL.font * .35);
    wheelCtx.font = `${WHEEL.font * .62}px` + fontName;
    wheelCtx.fillText(manYen(x.t), WHEEL.textX, WHEEL.font * .45);
    wheelCtx.restore();
  });
}

// 資産を1つ選ぶ（w の比率で）。戻り値は何番目か
function drawGrandmaItem(){
  const total = GRANDMA.table.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < GRANDMA.table.length; i++) if ((r -= GRANDMA.table[i].w) < 0) return i;
  return 0;
}

// ============================================================
// 演出
// ============================================================
// おばあちゃん登場の画面（数秒で消える）
function showGrandma(){
  const el = document.createElement("div");
  el.id = "grandma";
  el.innerHTML = '<div class="dim"></div><div class="card"><p class="face">👵</p><p class="t1">おばあちゃん 登場！</p><p class="t2">所持品ルーレット 確定！</p></div>';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), GRANDMA_TIME.appear);
  SE.play("don"); SE.play("don", {when: .15});
  setTimeout(() => { SE.play("suzu"); SE.play("chime", {n: 3}); }, 700);
  setTimeout(() => { SE.play("festDrum", {index: 0}); SE.play("festDrum", {index: 1, when: .2}); }, 1600);
}

// ルーレットが100円で止まったあとに呼ぶ（roulette-games.js の spin から）
function startGrandma(){
  showMessage("100円 …？");
  setTimeout(() => {
    // 針が外れる
    $("ptr").classList.add("slip");
    shake($("p-wheel"));
    SE.play("sad");
    showMessage("あっ！ 針が外れた！");
    setTimeout(() => {
      $("ptr").classList.remove("slip");
      $("res").textContent = "";
      showGrandma();
      // 登場のあいだに、盤を「おばあちゃんの資産」に描きかえる
      setTimeout(() => {
        grandmaShown = true;
        stage.classList.add("grandma");
        drawGrandmaWheel();
        wheelAngle = 0;
        wheelCanvas.style.transform = "rotate(0deg)";
      }, GRANDMA_TIME.appear / 2);
      setTimeout(spinGrandma, GRANDMA_TIME.appear + 200);
    }, GRANDMA_TIME.slip);
  }, GRANDMA_TIME.slip);
}

// 資産のルーレットを回す
function spinGrandma(){
  const i = drawGrandmaItem(), item = GRANDMA.table[i];
  const sliceAt = angle => Math.floor((((POINTER_ANGLE - angle) % 360) + 360) % 360 / GRANDMA_SLICE);
  const offset = (Math.random() - .5) * GRANDMA_SLICE * WHEEL_SPIN.wobble;
  const target = POINTER_ANGLE - (i + .5) * GRANDMA_SLICE - offset;
  const distance = (((target - wheelAngle) % 360) + 360) % 360 + 360 * (WHEEL_SPIN.turns + 2);
  const startAngle = wheelAngle, startTime = performance.now();
  let lastSlice = sliceAt(wheelAngle);
  stage.classList.add("spin");
  showMessage("どれが出る？");
  (function frame(now){
    const progress = Math.min((now - startTime) / GRANDMA_TIME.spin, 1);
    wheelAngle = startAngle + distance * (1 - Math.pow(1 - progress, 4));   // だんだんゆっくり
    wheelCanvas.style.transform = `rotate(${wheelAngle}deg)`;
    const slice = sliceAt(wheelAngle);
    if (slice !== lastSlice) {
      lastSlice = slice;
      SE.play("tick");
      $("ptr").style.transform = "rotate(-20deg)";
      setTimeout(() => $("ptr").style.transform = "", TIMING.pointerKick);
    }
    if (progress < 1) { requestAnimationFrame(frame); return; }
    stage.classList.remove("spin");
    // 結果：ふつうの賞金と同じように記録してお祝いする（お年玉帳には金額だけが残る）
    finishRound({t: item.t}, false, "", spin);
    showMessage(`おばあちゃんの${item.name}　${manYen(item.t)} 獲得！`);
    rainFuku(CELEBRATE.big.fuku);
  })(startTime);
}
