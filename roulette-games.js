// ===== roulette-games.js：7つの遊び =====
// ① ルーレット ② スロット ③ カード ④ ガラポン ⑤ おみくじ ⑥ チンチロ ⑦ 鏡開き。
// 遊びごとに「関数1つ＋ボタンの設定」でできています。新しい遊びはここに足します。
// どの遊びも、だいたい次の流れです：
//   startRound()（はじめ）→ drawPrize()（抽選）→ 演出 → finishRound()（結果。もう一回なら引き直し）
// 抽選の結果は最初に決まっていて、演出はそれに合わせて見せているだけです。
// 「惜しい！」の演出（わざと、ちょっとうざい）も見せ方だけで、当たる確率は変わりません。
// ボタンは下の操作バー（roulette2.html の #actbar。見た目は game-ui.css）にあります。

// ============================================================
// 待ち時間（ミリ秒。1000 = 1秒）
// ============================================================
// ※ショップの「高速回転」「演出スキップ」（shop.js）を買うと、下の TIMING が短くなる（TIMING_BASE はそのまま。読むたびに倍率をかける）
const TIMING_BASE = {
  wheelSpin: 6000,           // ルーレットが止まるまで
  wheelSpinNear: 9500,       // 惜しいときは、ゆっくりじらす
  wheelTeasePause: 900,      // 惜しい「ずれ」：大当たりに止まったように見せて、止まっている時間
  wheelTeaseSlide: 1300,     // 惜しい「ずれ」：そこから本当のマスへ、ずるっと動く時間
  wheelWobble: 1800,         // 惜しい「ぐらぐら」：境目の上でぐらぐらする時間
  slotTick: 70,              // スロットの絵柄が切りかわる間かく
  slotAutoStop: 12000,       // 止めるボタンを押し忘れても、自動で止まるまで
  slotAutoStopGap: 700,      // 自動で止めるときの、リールとリールの間
  slotResult: 450,           // 3つ止まってから結果が出るまで
  slotTeaseShow: 700,        // 惜しい「すべり」：大当たりの絵柄がそろって見えている時間
  slotFlicker: [90, 120, 160, 220, 300, 420],   // 惜しい「ちらちら」：絵柄が入れかわる間かく（だんだん遅く）
  slotLate: 1900,            // 惜しい「ねばり」：最後のリールが止まらずに回りつづける時間
  cardFlip: 900,             // カードをめくってから結果が出るまで
  cardShowOthers: 1100,      // ほかのカードをめくるまで
  cardPeek: 800,             // 惜しい「すりかえ」：大当たりが見えている時間
  garaTurn: 2200,            // ガラポンを回す時間
  garaTease: 1500,           // 金の玉が出かけて戻る時間
  garaBack: 1300,            // 惜しい「逆もどり」：金の玉が出たあと、戻っていくまで
  garaExtra: 1000,           // 惜しい「もうひと回し」：もう一度回る時間
  garaBall: 900,             // 玉が転がり出て、文字が出るまで
  garaRattle: 90,            // ガラガラ音の間かく
  kujiShake: 1700,           // おみくじの箱をふる時間
  kujiSlip: 900,             // 棒が出てから紙が開くまで
  kujiRattle: 110,           // カラカラ音の間かく
  kujiFake: 900,             // 惜しい「はがれ」：大当たりの紙が見えている時間
  kujiStickBack: 900,        // 惜しい「ひっこみ」：金の棒が出て、ひっこむまで
  diceTick: 90,              // サイコロの目が切りかわる間かく
  diceStop: [1000, 1600, 2200],      // 3つのサイコロが止まる時間
  diceStopNear: [900, 1400, 3200],   // 惜しい「じらし」：3つ目をじらす
  diceTip: 900,              // 惜しい「かたむき」「はね」：3つ目が1の目でぐらぐらする時間
  diceName: 350,             // 止まってから役の名前が出るまで
  diceResult: 800,           // 役の名前が出てから結果が出るまで
  kagamiSwing: 520,          // 木づちをふり下ろして、お餅に当たるまで
  kagamiSplit: 650,          // 割れて、かけらが散らばり終わるまで
  kagamiFlip: 900,           // かけらをめくってから結果が出るまで
  kagamiShowOthers: 1100,    // ほかのかけらをめくるまで
};
// 短くしない（音や絵柄が切りかわる間かく。短くすると、かえって見づらい）
const TIMING_KEEP = ["slotTick", "garaRattle", "kujiRattle", "diceTick", "slotAutoStop"];
// 「ため」と惜しい演出：高速でも短くしすぎない（消さない）。Shop.rate(mode, true) の倍率を使う
const TIMING_TEASE = ["wheelTeasePause", "wheelTeaseSlide", "wheelWobble", "slotTeaseShow", "slotFlicker", "slotLate", "cardPeek",
  "garaTease", "garaBack", "garaExtra", "kujiFake", "kujiStickBack", "diceTip"];
const TIMING = new Proxy(TIMING_BASE, { get(base, key){
  const v = base[key];
  if (TIMING_KEEP.includes(key) || typeof Shop === "undefined") return v;
  const r = Shop.rate(mode, TIMING_TEASE.includes(key));
  return Array.isArray(v) ? v.map(x => x * r) : typeof v === "number" ? v * r : v;
}});

// ボタンに押したときの動きをつける。そのページにボタンがなければ何もしない
const onClick = (id, fn) => { if ($(id)) $(id).onclick = fn; };

// 「惜しい！」の演出が出る割合（0.6 = 60%）。当たる確率は変わらず、見せ方だけが変わる
const NEAR_RATE = { wheel: .6, slot: .45, card: .45, gara: .4, kuji: .45, dice: .5, kagami: .45 };
// 惜しいときの演出の種類（遊びごとに、この中から毎回ランダムに1つ。名前を消せば、その演出は出なくなる）
const NEAR_TEASES = {
  wheel: ["edge", "fake", "wobble"],   // edge=隣の大当たりギリギリ / fake=大当たりに止まった…と思ったらずれる / wobble=境目でぐらぐら
  slot:  ["slip", "flicker", "late"],  // slip=そろった…と思ったら1コマすべる / flicker=ちらちら入れかわる / late=最後のリールがねばる
  card:  ["peek", "brag"],             // peek=大当たりが見えて、すりかわる / brag=となりの大当たりが「ここでした♪」とはしゃぐ
  gara:  ["peek", "rollback", "extra"],// peek=金の玉が出かけて戻る / rollback=金の玉が出たのに転がって戻る / extra=もうひと回ししてから
  kuji:  ["fake", "stick"],            // fake=超大吉の紙がはがれて下から本当の紙 / stick=金の棒が出たのにひっこむ
  dice:  ["slow", "tip", "hop"],       // slow=3つ目をじらす / tip=1の目でぐらぐらして倒れる / hop=1の目で止まったのに、はねる
  kagami:["next"],                     // next=えらんだかけらの となりのかけらに大当たりが入っていて「ここでした♪」とはしゃぐ
};
// 動きを減らす設定の人には、ため・ゆれ・ぐらぐらを控えめにする
const REDUCED_MOTION = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
// 惜しい演出の種類を1つ選ぶ（動きを減らす設定の人には、いちばん最初の、おとなしい演出だけ）
const pickTease = game => REDUCED_MOTION ? NEAR_TEASES[game][0] : pickOne(NEAR_TEASES[game]);

// ============================================================
// ① ルーレット（賞金表は core の items）
// ============================================================
// 回り方の数字（調整しやすいように、ここにまとめてある。角度は度、時間はミリ秒）
const WHEEL_SPIN = {
  turns: 6,           // 止まるまでに回る回数（ぐるっと6周以上）
  wobble: .9,         // ふつうのとき、止まる位置のばらつき（針がきちんとマスに入る範囲の何割を使うか）
  windup: 12,         // 回し始めの「ため」：少し逆にひく角度
  windupTime: 300,    // 「ため」の時間
  accel: .12,         // 加速にかける時間の割合（そのあと最高速 → 摩擦で減速。最後の1〜2マスはじわっと遅くなる）
  settle: 1.4,        // 止まったあと、盤が少しだけゆれる角度（マスからはみ出さない小ささ）
  settleTime: 500,    // ゆれて落ち着くまでの時間
  nearLean: 4,        // 惜しい「ギリギリ」：大賞との境目の鋲が、針の真ん中を何度 越えたところで止めるか
                      //   （鋲が針を押して大きく倒したまま止まる。PTR.release − ptrMargin より大きくはしない）
  nearCreep: 30,      // 惜しいとき、最後にじわじわ進む角度
  nearSplit: .72,     // 惜しいとき、全体の何割の時間で一度ほぼ止まるか
  fakeIn: .25,        // 惜しい「ずれ」：大当たりのマスに、どれだけ入りこんで止まって見せるか（1マスの何割か）
  wobbleOver: 4,      // 惜しい「ぐらぐら」：境目をどれだけ越えてゆれるか（度）
  // 針（ストッパー）：金の鋲に当たると、形どおりに押しのけられ、はね返り、ばねで戻る（movePointer）
  ptrTop: -8.5,       // 針の絵の上のはし（舞台の大きさを100とした位置。マイナスは舞台より上）
  ptrWidth: 12,       // 針の絵の幅（同じく 100 に対して）。この2つで、鋲にどれだけ深くかかるかが決まる
                      //   今の数字：針の先が鋲の中心より少し下まで届き、鋲に押されると最大 約31度 倒れる
                      //   深くするほど大きく倒れる（ptrMax より大きく倒れる深さにはしないこと）
  ptrStiff: 1100,     // 針がまっすぐに戻るばねの強さ（大きいほど速く戻る）
  ptrDamp: 18,        // 針のゆれのおさまりやすさ（大きいほど、すぐ止まる）
  ptrBounce: .3,      // 鋲に当たったときの はね返り（0=はね返らない 〜 1=同じ速さではね返る）
  ptrMax: 40,         // 針が倒れられる いちばん大きい角度（台に当たって、はね返る）
  ptrStep: 1.2,       // 当たり判定を細かく分ける角度（盤がこれ以上動く1コマは、何回かに分けて調べる。速くても鋲をすりぬけない）
  ptrClick: 25,       // 「カチッ」を続けて鳴らす いちばん短い間かく（ミリ秒）
  ptrMargin: 2.5,     // 止める位置を、鋲が針から外れる角度より さらにこれだけ離す（止まったあとのゆれ settle より大きく）
};
let lastSpin = null;         // 最後に回したルーレットの動きの記録（spinWheelTo が書く。ストーリー用の動画 story-video.js で使う）
const POINTER_ANGLE = 270;   // 針がある向き（上）を、盤の角度で表したもの

// 盤の角度 angle のとき、針が指しているマスの番号（count=マスの数）
const sliceAtPointer = (angle, count = SLICE_COUNT) => Math.floor((((POINTER_ANGLE - angle) % 360) + 360) % 360 / (360 / count));

// 回転の進み具合（0→1）を、時間の進み具合 p（0→1）から求める
//   はじめの accel の間はだんだん速く（加速）→ 最高速 → 摩擦でだんだん遅く（最後はじわっと）
function spinCurve(p){
  const a = WHEEL_SPIN.accel;
  const top = 1 / (a / 2 + (1 - a) / 4);   // 最高速（全体で ちょうど 1 進むように決めた数）
  if (p < a) return top * p * p / (2 * a);
  const q = (p - a) / (1 - a);
  return top * a / 2 + top * (1 - a) * (1 - Math.pow(1 - q, 4)) / 4;
}
const easeOut = p => 1 - (1 - p) * (1 - p);
const easeInOut = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

// ============================================================
// 針（ストッパー）と金の鋲の当たり判定
// ============================================================
// 座標は「舞台（.stage）の大きさを 100」としたもの。盤の中心は (50, 50)、上が y の小さいほう。
// 針の角度 θ は CSS の rotate と同じ（プラス＝時計回り＝針の先が左へ）。
//
// 針の形：roulette2.html の針の絵（viewBox 40×64）と同じ。
//   軸＝上の金の丸の中心（y=16）。本体＝赤い三角（y=22 で幅28 → y=62 の先でとがる）＋ふちの線 1.5
//   当たり判定は、三角の中心線にそって並べた「円」の列で近似する（先ほど小さい円）
// 鋲：盤の絵（roulette-core.js の paintDisc）と同じ位置・大きさ。盤（キャンバス）は舞台の 88%（半径 44）
const PTR = (() => {
  const W = WHEEL_SPIN.ptrWidth, H = W * 64 / 40, toStage = v => v / 40 * W;
  const parts = [];
  for (let y = 22; y <= 62; y += 2) parts.push({ t: toStage(y - 16), r: toStage(14 * (62 - y) / 40 + 1.5) });   // t=軸からの距離, r=その場所の針の太さの半分
  const half = WHEEL.size / 2, scale = 44 / half;
  return {
    pivotY: WHEEL_SPIN.ptrTop + H * 16 / 64,            // 針の軸の高さ
    parts,
    pinRing: (half - WHEEL.pinInset) * scale,          // 盤の中心から鋲の中心まで
    pinR: (WHEEL.pinSize + 1.25) * scale,              // 鋲の半径（線の太さの半分を足す）
  };
})();
// 針の絵の位置と大きさを、当たり判定と同じ数字にそろえる（CSS の .ptr の top / width を上書き）
(() => { const p = $("ptr"); if (!p) return;
  p.style.top = WHEEL_SPIN.ptrTop + "%"; p.style.width = WHEEL_SPIN.ptrWidth + "%"; p.style.marginLeft = -WHEEL_SPIN.ptrWidth / 2 + "%"; })();

// 盤の角度 wheel のとき、鋲 k が「針がその角度に入ると重なる」範囲を返す：{mid, half}（mid±half の範囲に針が入れない）
// 鋲が針に届かないときは null
function pinBlock(wheel, k, slice){
  const phi = toRadian(wheel + k * slice);
  const qx = PTR.pinRing * Math.cos(phi), qy = 50 + PTR.pinRing * Math.sin(phi) - PTR.pivotY;   // 軸から見た鋲の位置
  if (qy <= 0) return null;                                  // 盤の下半分の鋲は関係ない
  const d = Math.hypot(qx, qy);
  let half = 0;
  for (const s of PTR.parts) {                               // 針の円の列のどれかが、鋲と重なる角度の幅
    const reach = PTR.pinR + s.r;
    const c = (d * d + s.t * s.t - reach * reach) / (2 * d * s.t);
    if (c < 1) half = Math.max(half, Math.acos(Math.max(-1, c)));
  }
  if (!half) return null;
  return { mid: Math.atan2(-qx, qy) * 180 / Math.PI, half: half * 180 / Math.PI };
}
// 鋲が針の真ん中を通りすぎてから、針から外れるまでの角度（盤の角度で）。止める位置を選ぶのに使う
PTR.release = (() => { let r = 0; for (let d = 0; d < 60; d += .05) if (pinBlock(POINTER_ANGLE + d, 0, 360)) r = d; return r; })();

// 針の動き：まっすぐに戻るばね ＋ 鋲との当たり判定。
//   鋲が針に入りこもうとしたら、針を鋲の外へ押し出し、鋲の速さに合わせる（ぶつかる速さに応じて少しはね返る）。
//   速く回っているときは、戻りきる前に次の鋲が来るので小刻みに。遅いときは大きく押されて、鋲を乗りこえたらパチンと戻る。
//   1コマで盤が大きく動くときは、細かく分けて調べる（鋲が針をすりぬけないように）。
// 戻り値：今、鋲が針に当たっているか
const pointer = { angle: 0, speed: 0, touching: false, lastClick: 0, clicked: false };
function movePointer(wheelNow, wheelBefore, count, dt){
  const slice = 360 / count, S = WHEEL_SPIN;
  const stiff = S.ptrStiff, damp = REDUCED_MOTION ? 60 : S.ptrDamp;
  // 細かく分ける回数：盤が ptrStep 度動くごと、または 1/240 秒ごと（画面のコマが少ない端末でも、針が鋲をすりぬけない）
  const steps = Math.min(400, Math.max(1, Math.ceil(Math.abs(wheelNow - wheelBefore) / S.ptrStep), Math.ceil(dt * 240)));
  const h = dt / steps;
  let touching = false, hitSpeed = 0;
  for (let n = 1; n <= steps; n++) {
    const wPrev = wheelBefore + (wheelNow - wheelBefore) * (n - 1) / steps;
    const w = wheelBefore + (wheelNow - wheelBefore) * n / steps;
    // ばね（まっすぐ下に戻ろうとする）
    pointer.speed += (-stiff * pointer.angle - damp * pointer.speed) * h;
    let next = pointer.angle + pointer.speed * h;
    // 鋲との当たり判定（針の近くの鋲だけ）
    for (let k = 0; k < count; k++) {
      const now = pinBlock(w, k, slice);
      // 針が今回動く道すじ（今の角度 → next）が、鋲の範囲にかかっていなければ当たらない
      if (!now || Math.max(pointer.angle, next) <= now.mid - now.half || Math.min(pointer.angle, next) >= now.mid + now.half) continue;
      // どちら側から当たったか：1つ前の、針と鋲の並び方で決める（鋲が通りぬけないように）
      const before = pinBlock(wPrev, k, slice) || now;
      const side = pointer.angle >= before.mid ? 1 : -1;
      const edge = now.mid + side * now.half;                 // 針が行ける、鋲のぎりぎりの角度
      const edgeSpeed = (edge - (before.mid + side * before.half)) / h;   // 鋲のふちが動く速さ
      const rel = pointer.speed - edgeSpeed;                  // 針が鋲に向かってくる速さ（side と逆向きなら近づいている）
      if (rel * side < 0) {
        hitSpeed = Math.max(hitSpeed, Math.abs(rel));
        // ぶつかって、はね返る（ゆっくり当たったときは、はね返らずに鋲にもたれる）
        pointer.speed = edgeSpeed - (Math.abs(rel) > 20 ? rel * S.ptrBounce : 0);
      }
      next = edge;
      touching = true;
    }
    // 台に当たるところまでしか倒れない（はね返る）
    if (Math.abs(next) > S.ptrMax) { next = Math.sign(next) * S.ptrMax; if (pointer.speed * next > 0) pointer.speed *= -S.ptrBounce; }
    pointer.angle = next;
  }
  // 「カチッ」：鋲が針に当たった瞬間に、ぶつかった強さに合わせた大きさで鳴らす
  const now = performance.now();
  if (touching && !pointer.touching && hitSpeed > 8 && now - pointer.lastClick > S.ptrClick) {
    SE.play("tick", { vol: Math.min(1, .25 + hitSpeed / 900) });
    pointer.lastClick = now;
    pointer.clicked = true;
  }
  pointer.touching = touching;
  $("ptr").style.transform = `rotate(${pointer.angle.toFixed(2)}deg)`;
  return touching;
}

// 盤を回して、マス i（count マスの盤）で止める。止まったら done() を呼ぶ
//   opts.nearSide=惜しいときの大賞の側（-1 か 1）, opts.duration=止まるまでの時間, opts.turns=回る回数
//   opts.tease=惜しい演出（"edge" / "fake" / "wobble"）, opts.onTease=「！？」の場面で呼ぶ関数
//   動き：ため → 加速 → 最高速 → 摩擦で減速 →（惜しい演出）→ 少しゆれて落ち着く
//   ※ 最後の角度は、計算で必ず目標（マス i）に合わせる。動きが結果を変えることはない
function spinWheelTo(i, count, opts = {}, done){
  const {nearSide = 0, duration = TIMING.wheelSpin, turns = WHEEL_SPIN.turns, tease = nearSide ? "edge" : "", onTease} = opts;
  const slice = 360 / count;
  // ── 止める位置（マスの真ん中からのずれ offset）。針の当たり判定と食いちがわないように選ぶ ──
  // 当たりのマスは「針の先がのっているマス」。鋲は針の真ん中を通りすぎても、PTR.release 度 進むまでは
  // 針を押したまま（針の先はまだ前のマスにある）。なので、最後に動く向きで「先頭の鋲が通りすぎた直後」には止めない。
  //   offset がプラス＝針がマスの右寄り（時計回りの先頭の鋲の近く）、マイナス＝左寄り（後ろの鋲の近く）
  const dirEnd = tease === "fake" ? (nearSide || 1) : 1;              // 最後に動く向き（1=時計回り。「ずれ」だけは大賞から戻る向き）
  const margin = WHEEL_SPIN.ptrMargin, release = PTR.release;
  const lo = dirEnd > 0 ? -slice / 2 + margin : -slice / 2 + release + margin;   // 止めてよい offset の範囲
  const hi = dirEnd > 0 ? slice / 2 - release - margin : slice / 2 - margin;
  let offset = (lo + hi) / 2 + (Math.random() - .5) * (hi - lo) * WHEEL_SPIN.wobble;   // ふつうは範囲の中のどこか
  if (nearSide && tease !== "fake") {
    // 惜しい（ギリギリ・ぐらぐら）：
    //   大賞が後ろ（-1）なら、大賞との境目の鋲が針の真ん中を nearLean 度 越えたところで止まる。
    //     針は鋲に押されて大きく倒れたまま、先はまだこのマスにある（あと少しで乗りこえられない）
    //   大賞が先（+1）なら、大賞との境目の鋲を越えて、針がパチンと落ちたばかりのところで止まる
    offset = nearSide < 0 ? -(slice / 2 + Math.min(WHEEL_SPIN.nearLean, release - margin)) : hi;
  }
  if (tease === "fake") offset = nearSide * (slice / 2 - release - margin);   // 「ずれ」：大賞から戻って、鋲を越えて落ちたところ
  const gap = slice / 2 - Math.abs(offset);                           // 止まる位置から、大賞との境目までの角度
  const back = REDUCED_MOTION ? 0 : WHEEL_SPIN.windup;
  const before = wheelAngle, startAngle = before - back;
  const target = POINTER_ANGLE - (i + .5) * slice - offset;           // 止める角度（0〜360 のどこか）
  // 「ずれ」のときは、まず大賞のマスに入りこんだところで止めて見せる（大賞は角度が小さいほう＝ -nearSide の向き）
  const fakeShift = tease === "fake" ? -nearSide * (gap + slice * WHEEL_SPIN.fakeIn) : 0;
  const distance = ((((target + fakeShift) - startAngle) % 360) + 360) % 360 + 360 * turns;
  const mainEnd = startAngle + distance;            // 最初に止まる角度
  const final = mainEnd - fakeShift;                // 本当に止まる角度（目標）

  // ストーリー用の動画（story-video.js）のために、この回の動きを覚えておく：
  //   frames=[経過ミリ秒, 盤の角度, 針の角度] をコマごとに / events=[経過ミリ秒, 文字]（「5000円 ！？」が出た時刻）
  const rec = lastSpin = { count, i, look: opts.look || wheelLook, final, frames: [], events: [], t0: performance.now() };
  const note = () => rec.frames.push([performance.now() - rec.t0, wheelAngle, pointer.angle]);
  note();
  const teaseStart = onTease && (() => { rec.events.push([performance.now() - rec.t0, opts.teaseText || ""]); onTease(); });

  // 動きを「区切り」に分けて、順番に動かす。at(p) は 0→1 の進み具合から角度を返す
  const parts = [];
  if (back) parts.push({ ms: WHEEL_SPIN.windupTime * Shop.rate(mode, true), at: p => before - back * easeOut(p) });
  if (tease === "edge" || tease === "wobble") {
    // 隣の大賞ギリギリまで来て、一度ほぼ止まり、じわじわ進む
    const creep = WHEEL_SPIN.nearCreep, split = WHEEL_SPIN.nearSplit;
    parts.push({ ms: duration * split, at: p => startAngle + (distance - creep) * spinCurve(p) });
    parts.push({ ms: duration * (1 - split), at: p => startAngle + distance - creep + creep * easeOut(p) });
  } else {
    parts.push({ ms: duration, at: p => startAngle + distance * spinCurve(p) });
  }
  if (tease === "fake") {
    // 大賞に止まった…！？（止まったまま）→ ずるっと本当のマスへ
    parts.push({ ms: TIMING.wheelTeasePause, start: teaseStart, at: () => mainEnd });
    parts.push({ ms: TIMING.wheelTeaseSlide, at: p => mainEnd + (final - mainEnd) * easeInOut(p) });
  }
  if (tease === "wobble") {
    // 境目の上でぐらぐら（大賞のマスに3回はみ出して、3回とも戻ってくる）
    // 鋲が針から外れる手前（release の 1.5度手前）まで押しこんで戻る＝針はぐいっと倒れるが、大賞には落ちない
    const over = Math.max(0, release - 1.5 - (-gap));
    parts.push({ ms: TIMING.wheelWobble, start: teaseStart, at: p => final - nearSide * over * Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p * .45) });
  }
  if (!REDUCED_MOTION) {
    // 止まったあと、盤が少しだけゆれて落ち着く
    parts.push({ ms: WHEEL_SPIN.settleTime * Shop.rate(mode), at: p => final + WHEEL_SPIN.settle * Math.sin(p * Math.PI * 2) * (1 - p) });
  }

  let k = 0, partStart = performance.now(), last = partStart, lastSlice = sliceAtPointer(wheelAngle, count);
  if (parts[0].start) parts[0].start();
  $("win").classList.remove("on");
  stage.classList.add("spin");
  (function frame(now){
    // 今の区切りが終わっていたら、次の区切りへ
    while (k < parts.length && now - partStart >= parts[k].ms) {
      partStart += parts[k].ms;
      k++;
      if (k < parts.length && parts[k].start) parts[k].start();
    }
    const prev = wheelAngle;
    wheelAngle = k < parts.length ? parts[k].at(Math.min((now - partStart) / parts[k].ms, 1)) : final;
    wheelCanvas.style.transform = `rotate(${wheelAngle}deg)`;
    movePointer(wheelAngle, prev, count, Math.min((now - last) / 1000, .05));
    note();
    last = now;
    // 「カチッ」はふつう、鋲が針に当たったとき（movePointer）に鳴る。
    // 針が倒れたままで鋲に当たらずに境目を通ったときだけ、ここで小さく鳴らす（速いときに音がぬけないように）
    const sliceNow = sliceAtPointer(wheelAngle, count);
    if (sliceNow !== lastSlice) {
      lastSlice = sliceNow;
      if (!pointer.clicked) SE.play("tick", { vol: .5 });
      pointer.clicked = false;
    }
    if (k < parts.length) { requestAnimationFrame(frame); return; }
    wheelAngle = final;   // 念のため、ぴったり目標に合わせる
    wheelCanvas.style.transform = `rotate(${final}deg)`;
    stage.classList.remove("spin");
    // 針がまだゆれていたら、ばねで落ち着かせる（鋲のすぐ手前で止まったときは、鋲にもたれたまま）
    let relaxStart = performance.now(), relaxLast = relaxStart;
    (function relax(now){
      const touching = movePointer(final, final, count, Math.min((now - relaxLast) / 1000, .05) || 1 / 60);
      relaxLast = now;
      note();
      if ((touching || Math.abs(pointer.angle) < .2) && Math.abs(pointer.speed) < 3) return;
      if (now - relaxStart < 4000) requestAnimationFrame(relax);
    })(relaxStart);
    // 止まったマスを光らせる：光を、止まったマスの真ん中の向きに回して重ねる
    // （マスの真ん中は盤の角度 final ＋ (i+0.5)マス分。光の絵は上向き＝POINTER_ANGLE なので、その差だけ回す）
    $("win").style.transform = `rotate(${final + (i + .5) * slice - POINTER_ANGLE}deg)`;
    $("win").classList.add("on");
    done();
  })(partStart);
}

function spin(){
  if (!startRound()) return;
  resetGrandmaWheel();               // おばあちゃんの盤になっていたら、ふつうの盤に戻す（roulette-grandma.js）
  stage.classList.remove("jackpot");
  const grandma = grandmaComes();    // まれに（prizes.js の GRANDMA.oneIn）、おばあちゃんが来る（来るときは100円で止める）
  const i = grandma ? items.findIndex(x => x.t === "100円") : drawPrize();
  // 隣のマスが「大当たり」（BIG_PRIZE_YEN＝3000円以上）なら、「惜しい」にできる
  const isBig = n => yenOf(items[n]) >= BIG_PRIZE_YEN;
  const neighbors = [[(i + SLICE_COUNT - 1) % SLICE_COUNT, -1], [(i + 1) % SLICE_COUNT, 1]].filter(([n]) => isBig(n));   // [マスの番号, どちら側か]
  let bigNeighbor = neighbors.length ? pickOne(neighbors) : null;
  const near = !grandma && !isKakutei() && !!bigNeighbor && yenOf(items[i]) < BIG_PRIZE_YEN && Math.random() < NEAR_RATE.wheel;
  let tease = near ? pickTease("wheel") : "";
  // 「ぐらぐら」は、大賞が後ろ側（-1）のときだけできる（鋲が針を押したまま、越えそうで越えない）。前側しかなければ「ギリギリ」にする
  if (tease === "wobble") {
    const back = neighbors.find(([, side]) => side < 0);
    if (back) bigNeighbor = back; else tease = "edge";
  }
  const big = near ? items[bigNeighbor[0]].t : "";
  const nearText = { edge: big + "の隣！", fake: big + "に止まったのに、ずれた！", wobble: big + "に落ちそうで落ちない！" }[tease] || "";

  spinWheelTo(i, SLICE_COUNT, {
    nearSide: near ? bigNeighbor[1] : 0,
    duration: near ? TIMING.wheelSpinNear : TIMING.wheelSpin,
    tease,
    teaseText: big + " ！？",
    onTease: () => { showMessage(big + " ！？"); SE.play("reach"); },
  }, () => {
    if (grandma) { startGrandma(i); return; }   // 100円のマスが外れて、おばあちゃんの所持品ルーレットへ
    if (isBig(i)) {                             // 大当たりは照明と電球を点滅
      stage.classList.add("jackpot");
      setTimeout(() => stage.classList.remove("jackpot"), 4000);
    }
    finishRound(items[i], near, nearText, spin);
  });
}
onClick("go", spin);

// ============================================================
// ② スロット（賞金表 GAMES.slot：k=絵柄の組み合わせ）
// 「回す」で回し始め、回っている間は下の操作バーが「止める」3つ（左・真ん中・右のリール）に変わる
// ============================================================
const reels = [...document.querySelectorAll(".reel")];      // 3つのリール
const stopButtons = [...document.querySelectorAll(".sb")];  // 3つの「止める」ボタン（操作バーの中）
const slotBar = document.querySelector('#actbar .act[data-for="slot"]');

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
  const symbols = THEMES[theme].sym, top = symbols[0];
  const tease = near ? pickTease("slot") : "";
  let left = 3;   // まだ回っているリールの数
  if (slotBar) slotBar.classList.add("running");   // 操作バーを「止める」3つに切り替える

  const timers = reels.map(r => setInterval(() => r.textContent = pickOne(symbols), TIMING.slotTick));   // 全部回しておく
  // 押し忘れても、少したったら順番に自動で止める
  const autoStop = setTimeout(() => stopButtons.forEach((b, k) => setTimeout(() => { if (!b.disabled) b.click(); }, k * TIMING.slotAutoStopGap)), TIMING.slotAutoStop);

  // リール k を止めて、本当の絵柄を出す
  function settle(k){
    clearInterval(timers[k]);
    reels[k].textContent = faces[k];
    SE.play("reelStop", {index: k});
    left--;
    reels.forEach(r => r.classList.remove("reach", "slip"));
    // 残り1つで、止まった2つが同じなら「リーチ！」
    const shown = reels.filter((r, x) => stopButtons[x].disabled).map(r => r.textContent);
    if (left === 1 && shown[0] === shown[1]) {
      reels.find((r, x) => !stopButtons[x].disabled).classList.add("reach");
      showMessage("リーチ！");
      SE.play("reach");
    }
    if (left === 0) {
      clearTimeout(autoStop);
      if (slotBar) slotBar.classList.remove("running");
      const nearText = { slip: "そろったのに1コマすべった！", flicker: "そろいかけたのに！", late: "最後のリールがねばったのに！" }[tease] || "";
      setTimeout(() => finishRound(prize, near, nearText || "あと1つで" + topPrize(table).t + "！", slot), TIMING.slotResult);
    }
  }

  // 最後のリールで、トップの絵柄が2つそろっているときの「うざい」演出。終わったら then()
  function teaseLast(k, then){
    const reel = reels[k];
    if (tease === "slip") {            // 3つそろって止まった！…と思ったら、1コマすべる
      clearInterval(timers[k]);
      reel.textContent = top;
      reel.classList.add("reach");
      SE.play("reelStop", {index: k});
      showMessage(top + " " + top + " " + top + " ！？");
      setTimeout(() => { reel.classList.add("slip"); then(); }, TIMING.slotTeaseShow);
    } else if (tease === "flicker") {  // トップの絵柄と本当の絵柄が、ちらちら入れかわる（だんだん遅く）
      clearInterval(timers[k]);
      let n = 0;
      (function flick(){
        if (n >= TIMING.slotFlicker.length) { then(); return; }
        reel.textContent = n % 2 ? faces[k] : top;
        SE.play("tick");
        setTimeout(flick, TIMING.slotFlicker[n++]);
      })();
    } else {                           // late：押しても止まらず、ねばってから止まる
      showMessage("…止まらない！？");
      setTimeout(then, TIMING.slotLate);
    }
  }

  // 押したリールだけ止まる（順番は自由）
  stopButtons.forEach((b, k) => {
    b.disabled = false;
    b.onclick = () => {
      b.disabled = true;
      const others = reels.filter((r, x) => x !== k && stopButtons[x].disabled).map(r => r.textContent);
      const isLast = left === 1 && others.length === 2;
      if (near && isLast && others[0] === top && others[1] === top && faces[k] !== top) teaseLast(k, () => settle(k));
      else settle(k);
    };
  });
}
onClick("slotgo", slot);

// ============================================================
// ③ カード（賞金表 GAMES.card。選ばなかったカードに大賞を見せる）
// ※ カードは「もう一回」のとき自動で引き直さず、選び直してもらうので finishRound を使わない
// 操作バーには、ヒントと「もう一度」（めくり終わったあと）を出す
// ============================================================
const cards = [...document.querySelectorAll(".card")];
let cardDone = false;   // 3枚ともめくり終わったら true（次のタップで元に戻す）

// カードを全部裏に戻す
function resetCards(){
  cards.forEach(c => {
    c.classList.remove("flip", "brag");
    c.querySelector(".front").textContent = "";
  });
  cardDone = false;
  $("hint").textContent = "1枚えらんでください";
  if ($("cardagain")) $("cardagain").hidden = true;
}
onClick("cardagain", () => { if (!busy) resetCards(); });

// カードの表に金額を書く（大賞なら金色）
function setCardFront(card, text){
  const front = card.querySelector(".front");
  front.textContent = text;
  front.classList.toggle("gold", text === topPrize(GAMES.card.table).t);
}

cards.forEach((card, k) => card.onclick = () => {
  if (busy) return;
  if (cardDone) { resetCards(); return; }
  if (!canPlayNow()) return;   // 遊ぶ直前の確認（roulette-core.js）
  setBusy(true);
  startAudio();
  $("res").textContent = "";
  const table = GAMES.card.table, prize = table[drawPrize(table)], big = topPrize(table);
  const others = [0, 1, 2].filter(x => x !== k);   // 選ばなかった2枚
  const bigCard = pickOne(others);                 // そのうち1枚に大賞を見せる
  const near = !isKakutei() && prize !== big && prize.t !== "もう一回" && yenOf(prize) < BIG_PRIZE_YEN && Math.random() < NEAR_RATE.card;
  const tease = near ? pickTease("card") : "";
  others.forEach(x => setCardFront(cards[x],
    x === bigCard && prize !== big ? big.t                        // 大賞を引いたときは、ほかに大賞を出さない
      : pickOne(table.filter(p => p !== big && p !== prize)).t));
  $("hint").textContent = "";

  // めくった結果を出して、ほかの2枚も見せる
  const reveal = () => {
    setCardFront(card, prize.t);
    card.classList.add("flip");
    SE.play("cardFlip");
    setTimeout(() => {
      const nearText = tease === "peek" ? big.t + "が見えたのに、すりかわった！" : "となりが" + big.t + "だった！";
      if (award(prize, near, nearText, () => { resetCards(); setBusy(false); })) return;   // もう一回なら、選び直し
      // 少し待ってから、ほかの2枚もめくって見せる
      setTimeout(() => {
        others.forEach(x => cards[x].classList.add("flip"));
        SE.play("cardOthers");
        if (tease === "brag" && prize !== big) cards[bigCard].classList.add("brag");   // 大賞のカードが「ここでした♪」とはしゃぐ
        $("hint").textContent = isKakutei() ? "カードをタップでもう一度" : "別のカードなら…";
        if ($("cardagain")) $("cardagain").hidden = false;
        cardDone = true;
        setBusy(false);
      }, TIMING.cardShowOthers);
    }, TIMING.cardFlip);
  };

  if (tease === "peek") {
    // 大当たりが見えた！…と思ったら、裏に戻って本当の金額にすりかわる
    setCardFront(card, big.t);
    card.classList.add("flip");
    SE.play("cardFlip");
    setTimeout(() => { showMessage(big.t + " ！？"); SE.play("reach"); }, 400);
    setTimeout(() => {
      card.classList.remove("flip");
      SE.play("cardFlip");
      setTimeout(reveal, 850);
    }, 400 + TIMING.cardPeek);
  } else reveal();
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
  const tease = near ? pickTease("gara") : "";
  const drum = $("drum"), ball = $("ball");
  ball.className = "ball";
  ball.textContent = "";

  // ドラムを ms のあいだ回す（ガラガラ音つき）。終わったら then()
  const turn = (ms, then) => {
    drum.classList.add("turn");
    const rattle = setInterval(() => SE.play("garaRattle"), TIMING.garaRattle);
    setTimeout(() => { clearInterval(rattle); drum.classList.remove("turn"); then(); }, ms);
  };
  // 本当の玉が転がり出る
  const dropBall = () => {
    ball.style.background = ballColor(prize.t);
    ball.textContent = "";
    ball.className = "ball drop";
    SE.play("suzu");
    setTimeout(() => {
      ball.textContent = prize.t;
      fitBallText(ball);
      const nearText = { peek: "金色の玉が出かけた！", rollback: "金色の玉が、転がって戻っていった！", extra: "もうひと回しでも、だめだった！" }[tease] || "";
      finishRound(prize, near, nearText, gara);
    }, TIMING.garaBall);
  };
  // 金の玉が出かけて戻る（peek）
  const peekGold = then => {
    ball.style.background = ballColor(big.t);
    ball.className = "ball tease";
    SE.play("reach");
    setTimeout(then, TIMING.garaTease);
  };

  turn(TIMING.garaTurn, () => {
    if (tease === "peek") peekGold(dropBall);
    else if (tease === "rollback") {
      // 金の玉がしっかり出てきた！ …のに、転がって戻っていく
      ball.style.background = ballColor(big.t);
      ball.className = "ball drop";
      SE.play("suzu");
      setTimeout(() => { ball.textContent = big.t; fitBallText(ball); showMessage(big.t + " ！？"); SE.play("reach"); }, TIMING.garaBall);
      setTimeout(() => { ball.textContent = ""; ball.className = "ball back"; SE.play("garaRattle"); }, TIMING.garaBall + TIMING.garaBack);
      setTimeout(dropBall, TIMING.garaBall + TIMING.garaBack + 900);
    }
    else if (tease === "extra") {
      // 金の玉が出かけて戻る → 「もうひと回し！」でもう一度回る → 本当の玉
      peekGold(() => { showMessage("…もうひと回し！"); turn(TIMING.garaExtra, dropBall); });
    }
    else dropBall();
  });
}
onClick("garago", gara);

// ============================================================
// ⑤ おみくじ（賞金表 GAMES.kuji：f=運勢 m=一言）
// ============================================================
function kuji(){
  if (!startRound()) return;
  $("kslip").classList.remove("on", "turn");
  const table = GAMES.kuji.table, prize = table[drawPrize(table)], big = topPrize(table), box = $("kbox"), stick = $("kstick");
  const near = !isKakutei() && yenOf(prize) > 0 && yenOf(prize) < 1000 && Math.random() < NEAR_RATE.kuji;
  const tease = near ? pickTease("kuji") : "";
  const slipHtml = p => `<div class="fo">${p.f}</div><div class="fy">${p.t === "もう一回" ? "" : p.t}</div><small>${p.m}</small>`;

  // 箱を ms のあいだふる（カラカラ音つき）。終わったら then()
  const shakeBox = (ms, then) => {
    box.classList.add("shake");
    const rattle = setInterval(() => SE.play("kujiRattle"), TIMING.kujiRattle);
    setTimeout(() => { clearInterval(rattle); box.classList.remove("shake"); then(); }, ms);
  };
  // 本当の棒が出て、紙が開く
  const openSlip = () => {
    stick.classList.add("out");
    SE.play("suzu");
    setTimeout(() => {
      const nearText = { fake: big.f + "の紙が、はがれて落ちた！", stick: "金の棒が出たのに、ひっこんだ！" }[tease] || "あと一歩で" + big.f + "（" + big.t + "）！";
      const show = () => {
        $("kslip").innerHTML = slipHtml(prize);
        $("kslip").classList.add("on");
        stick.classList.remove("out");
        finishRound(prize, near, nearText, kuji);
      };
      if (tease === "fake") {
        // 超大吉の紙が開いた！ …と思ったら、ペリッとはがれて下から本当の紙
        $("kslip").innerHTML = slipHtml(big);
        $("kslip").classList.add("on");
        showMessage(big.f + " ！？");
        SE.play("reach");
        setTimeout(() => { $("kslip").classList.add("turn"); SE.play("cardFlip"); }, TIMING.kujiFake);
        setTimeout(() => { $("kslip").classList.remove("turn"); show(); }, TIMING.kujiFake + 450);
      } else show();
    }, TIMING.kujiSlip);
  };

  shakeBox(TIMING.kujiShake, () => {
    if (tease === "stick") {
      // 金の棒が出てきた！ …のに、ひっこんで、もう一度ふる
      stick.classList.add("out", "gold");
      SE.play("reach");
      showMessage("金の棒 ！？");
      setTimeout(() => { stick.classList.remove("out", "gold"); SE.play("kujiRattle"); }, TIMING.kujiStickBack);
      setTimeout(() => shakeBox(700, openSlip), TIMING.kujiStickBack + 400);
    } else openSlip();
  });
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
  const tease = near ? pickTease("dice") : "";
  const { faces, name } = makeDiceFaces(prize.role, near);
  // 3つとも転がす（チリンチリン）
  const timers = diceEls.map(d => {
    d.classList.add("roll");
    return setInterval(() => { showFace(d, rollDie(6)); SE.play("diceRoll"); }, TIMING.diceTick);
  });
  // 1つずつ止める。「かたむき」「はね」のときは、3つ目をいったん1の目で止めて、ぐらぐら・ぴょんとしてから本当の目
  const stopAt = tease === "slow" ? TIMING.diceStopNear : TIMING.diceStop;
  const extra = tease === "tip" || tease === "hop" ? TIMING.diceTip : 0;
  diceEls.forEach((d, k) => setTimeout(() => {
    clearInterval(timers[k]);
    d.classList.remove("roll");
    SE.play("suzu");
    if (k === 2 && extra) {
      showFace(d, 1);
      d.classList.add(tease);
      showMessage("ピンゾロ ！？");
      SE.play("reach");
      setTimeout(() => { d.classList.remove(tease); showFace(d, faces[k]); SE.play("diceRoll"); }, extra);
    } else showFace(d, faces[k]);
  }, stopAt[k]));
  // 全部止まったら役の名前、そのあと結果
  setTimeout(() => {
    showMessage(name);
    const nearText = { tip: "1の目でぐらぐらして、倒れた！", hop: "1の目で止まったのに、はねた！" }[tease] || "1が2つ並んだのに…あと1つでピンゾロ（" + topPrize(table).t + "）！";
    setTimeout(() => finishRound(prize, near, nearText, dice), TIMING.diceResult);
  }, stopAt[2] + extra + TIMING.diceName);
}
onClick("dicego", dice);

// ============================================================
// ⑦ 鏡開き（賞金表 GAMES.kagami。12/16 解放）
// 「たたく」→ 木づちで鏡餅が5つのかけらに割れる → かけらを1つえらんでめくると金額 → ほかのかけらもめくって見せる
// 金額は「たたく」を押したときに決まっている（どのかけらをえらんでも同じ）。ほかのかけらの金額は見せるためだけ
// 「もう一回」は、かけらを裏に戻して えらび直し。大当たり（いちばん大きい金額）のときは、上のみかんが金色になる
// 見た目は roulette.css の「⑦ 鏡開き」、絵は roulette2.html の #p-kagami
// ============================================================
const kagamiBox = $("kagami");
const kagamiPieces = [...document.querySelectorAll(".kg-piece")];
// 今の様子："whole"=割る前 / "choosing"=かけらをえらぶ / "busy"=めくっている / "done"=めくり終わった
let kagamiState = "whole";
let kagamiRound = null;   // 今回の抽選 { prize, big, near, tease }

// 割る前の鏡餅にもどす
function resetKagami(){
  if (!kagamiBox) return;
  kagamiBox.classList.remove("hit", "broken", "gold");
  kagamiPieces.forEach(p => { p.classList.remove("flip", "brag", "picked"); setKagamiFront(p, ""); });
  kagamiState = "whole";
  kagamiRound = null;
  showKagamiHint(false);
}

// 操作バー：かけらをえらぶ間は「たたく」をかくして、ヒントを出す
function showKagamiHint(on){
  if ($("kagamigo")) $("kagamigo").hidden = on;
  if ($("kghint")) $("kghint").hidden = !on;
}

// かけらの表に金額を書く（大当たりなら金色）
function setKagamiFront(piece, text){
  const front = piece.querySelector(".kg-front");
  front.textContent = text;
  front.classList.toggle("gold", !!text && text === topPrize(GAMES.kagami.table).t);
  front.classList.toggle("long", (text || "").length >= 5);   // 5文字以上（「10000円」「7777円」など）は小さく
}

// 抽選する（「たたく」のときと、「もう一回」でえらび直すとき）
function drawKagami(){
  const table = GAMES.kagami.table, prize = table[drawPrize(table)], big = topPrize(table);
  const near = !isKakutei() && prize !== big && prize.t !== "もう一回" && yenOf(prize) < BIG_PRIZE_YEN && Math.random() < NEAR_RATE.kagami;
  kagamiRound = { prize, big, near, tease: near ? pickTease("kagami") : "" };
}

// たたく：木づちをふり下ろす → 割れて、かけらが散らばる → えらんでもらう
function kagami(){
  if (!kagamiBox || kagamiState === "choosing" || kagamiState === "busy") return;
  if (!startRound()) return;   // 遊ぶ直前の確認と、ボタンを止める（roulette-core.js）
  resetKagami();
  kagamiState = "busy";
  drawKagami();
  void kagamiBox.offsetWidth;          // 木づちの動きを最初からやり直させるおまじない
  kagamiBox.classList.add("hit");
  setTimeout(() => {
    SE.play("don");
    SE.play("mochi", {when: .05});
    kagamiBox.classList.add("broken");
    setTimeout(() => SE.play("cardOthers"), 120);
  }, TIMING.kagamiSwing);
  setTimeout(() => {
    kagamiState = "choosing";
    showKagamiHint(true);
  }, TIMING.kagamiSwing + TIMING.kagamiSplit);
}
onClick("kagamigo", kagami);

// かけらをえらぶ
kagamiPieces.forEach((piece, k) => piece.onclick = () => {
  if (kagamiState !== "choosing") return;
  kagamiState = "busy";
  showKagamiHint(false);
  const { prize, big, near, tease } = kagamiRound, table = GAMES.kagami.table;
  // ほかのかけらの金額：惜しいときは、となりのかけらに大当たり。それ以外は、大当たりと「もう一回」以外から
  const others = kagamiPieces.map((p, x) => x).filter(x => x !== k);
  const nextTo = k === kagamiPieces.length - 1 ? k - 1 : k + 1;
  const filler = () => pickOne(table.filter(p => p !== big && p.t !== "もう一回")).t;
  const shown = {};
  others.forEach(x => { shown[x] = tease === "next" && x === nextTo ? big.t : filler(); });

  // えらんだかけらをめくる
  piece.classList.add("picked", "flip");
  setKagamiFront(piece, prize.t);
  SE.play("cardFlip");
  if (prize === big) kagamiBox.classList.add("gold");   // 大当たり：上のみかんが金色に
  setTimeout(() => {
    const nearText = "となりのかけらに" + big.t + "が入っていた！";
    const again = () => {   // 「もう一回」：かけらを裏に戻して、えらび直し
      piece.classList.remove("flip", "picked");
      setTimeout(() => { setKagamiFront(piece, ""); drawKagami(); kagamiState = "choosing"; showKagamiHint(true); }, 500);
    };
    if (award(prize, near, nearText, again)) return;
    // 少し待ってから、ほかのかけらもめくって見せる
    setTimeout(() => {
      others.forEach(x => { setKagamiFront(kagamiPieces[x], shown[x]); kagamiPieces[x].classList.add("flip"); });
      SE.play("cardOthers");
      if (tease === "next") kagamiPieces[nextTo].classList.add("brag");   // となりの大当たりが「ここでした♪」とはしゃぐ
      kagamiState = "done";
      setBusy(false);
    }, TIMING.kagamiShowOthers);
  }, TIMING.kagamiFlip);
});
