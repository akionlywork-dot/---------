// ===== story-video.js：Instagram ストーリー用の共有動画（今はルーレットの結果だけ） =====
// 縦長 1080×1920（9:16）・30コマ/秒・音なし。長さは「実際に回った時間＋結果の札 約3秒」（ふつう 10〜16秒くらい）。
// canvas に「時刻 → 1コマ」を描き、canvas.captureStream(30) と MediaRecorder で録画する（実時間なので、動画の長さだけかかる）。
// 形式は MP4（H.264）→ WebM の順に、使えるものを選ぶ（選んだ形式は画面の小さな文字とコンソールに出る）。
//
// 構成（プレイ映像だけ。ロゴの場面はなし）
//   0秒〜       ルーレットが回って止まる（実際に回したときの動きの記録 lastSpin を、等倍の速さでそのまま再生。惜しい演出も）
//   止まったら   止まったマスが光る → 盤の下に結果の札：金額・ひとこと・「〇年目のお年玉」（お年玉は年に1回なので、1回＝1年と数える）、公開URL・「※お金は架空です」
//   確定モードの結果は「ネタモード」、テストの結果は「テスト」と小さく入れる
// 盤と文字は重ならないように、上から「紅白幕 → タイトルの看板 → 針と盤 → 吹き出し／結果の札 → URL」の順に並べる
// 上下 250px は、Instagram のユーザー名や返信欄が重なるので、文字・大事な絵を置かない（STORY.safeTop / safeBottom）。飾りの絵だけ置く
//   出典：https://lifestyle.assist-all.co.jp/instagram-story-ratio-size-guide/
//
// ※ Instagram に直接投稿する方法（instagram-stories:// など）は、アプリ向けの仕組みで、ウェブからは使えないので使わない。
//    作った動画を保存（または共有画面から渡す）→ Instagram のストーリーズで選んでもらう。
//
// 遊びごとの場面は STORY_SCENES に足していく（今は wheel だけ）。
// 読み込み順：… → roulette-extra.js → story-video.js（いちばん最後）

// ============================================================
// 決まった数字
// ============================================================
const STORY = {
  width: 1080, height: 1920,   // 動画の大きさ（ピクセル）
  fps: 30,                     // 1秒のコマ数
  safeTop: 250, safeBottom: 250,   // 上下の、文字を置かない帯
  title: SHARE_TITLE,          // 動画のタイトル（上の紅白幕からつるした看板に書く。schedule.js の SHARE_TITLE）
  hold: .5,                    // 止まってから結果の札が出るまで（秒）
  resultSec: 3,                // 結果の札を見せる長さ（秒）
  bitrate: 2500000,            // 画質（ビット/秒）。15秒で 約5MB（50MB よりずっと小さい）
  // 録画の形式：上から順に、使えるものを選ぶ
  types: ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"],
};
const STORY_COLOR = { paper: "#fbf3e2", paper2: "#fff8ea", red: "#b3202a", ink: "#3a2a20", gold: "#e0b44a", goldLight: "#f4d77a", navy: "#1f3a5f", gray: "#6b5a48",
  wave: "#f0d9c4", waveTop: "#f3e2b4", plum: "#f2b8b5" };
const STORY_FONT = "'Yomogi','Hiragino Maru Gothic ProN',sans-serif";

// ============================================================
// 絵を描く道具
// ============================================================
const clamp01 = x => Math.max(0, Math.min(1, x));
const popIn = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);   // 少し大きくなってから戻る
function storyText(g, text, x, y, size, color, opts = {}){
  g.save();
  g.font = `${opts.bold ? "bold " : ""}${size}px ${STORY_FONT}`;
  g.fillStyle = color;
  g.textAlign = opts.align || "center";
  g.textBaseline = "middle";
  g.globalAlpha *= opts.alpha === undefined ? 1 : opts.alpha;
  g.fillText(text, x, y, opts.max || STORY.width - 120);
  g.restore();
}
function storyRoundRect(g, x, y, w, h, r){
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}

// 青海波（波の模様）を、y0〜y1 の帯にしきつめる
function drawStoryWaves(g, y0, y1, color){
  const R = 60, W = STORY.width;
  g.save();
  g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip();
  for (let row = 0, y = y0; y < y1 + R; row++, y += R / 2) {
    for (let x = (row % 2) * R - R; x < W + R; x += R * 2) {
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.arc(x, y, R * (1 - k * .24), Math.PI, 0);
        g.closePath();
        g.fillStyle = k % 2 ? STORY_COLOR.paper : color; g.fill();
      }
    }
  }
  g.restore();
}

// 梅の花（平らな5枚の花びら）
function drawStoryPlum(g, x, y, r, rot){
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = STORY_COLOR.plum; g.strokeStyle = STORY_COLOR.ink; g.lineWidth = 3;
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 2 / 5;
    g.beginPath(); g.arc(Math.cos(a) * r * .55, Math.sin(a) * r * .55, r * .48, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.beginPath(); g.arc(0, 0, r * .28, 0, Math.PI * 2); g.fillStyle = STORY_COLOR.goldLight; g.fill(); g.stroke();
  g.restore();
}

// 提灯（ひもでつるして、少しゆれる）
function drawStoryLantern(g, x, topY, y, text, swing){
  g.save();
  g.translate(x, topY); g.rotate(swing);
  const d = y - topY;
  g.lineWidth = 4; g.strokeStyle = STORY_COLOR.ink;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, d - 70); g.stroke();
  // 本体（赤い楕円・金の骨・黒いふた）
  g.beginPath(); g.ellipse(0, d, 52, 70, 0, 0, Math.PI * 2);
  g.fillStyle = STORY_COLOR.red; g.fill(); g.lineWidth = 5; g.stroke();
  g.lineWidth = 3; g.strokeStyle = STORY_COLOR.gold;
  [-.55, .55].forEach(k => { g.beginPath(); g.ellipse(0, d, 52 * Math.abs(k), 68, 0, 0, Math.PI * 2); g.stroke(); });
  g.fillStyle = STORY_COLOR.ink;
  g.fillRect(-26, d - 80, 52, 14); g.fillRect(-26, d + 66, 52, 14);
  storyText(g, text, 0, d + 2, 46, STORY_COLOR.goldLight);
  g.restore();
}

// 紙吹雪（平らな四角。当たりのときだけ、結果の札のうしろに降る）
function drawStoryConfetti(g, p){
  const colors = [STORY_COLOR.red, STORY_COLOR.gold, STORY_COLOR.navy, STORY_COLOR.plum];
  for (let k = 0; k < 40; k++) {
    const seed = Math.sin(k * 12.9898) * 43758.5453, rnd = seed - Math.floor(seed);
    const x = (k * 97 + rnd * 400) % STORY.width;
    const y = STORY.safeTop + 80 + (p * (900 + rnd * 500)) + Math.sin(p * 6 + k) * 20 - rnd * 300;
    if (y < STORY.safeTop + 80) continue;
    g.save(); g.translate(x, y); g.rotate(p * 8 * (rnd - .5) + k);
    g.fillStyle = colors[k % colors.length]; g.fillRect(-12, -7, 24, 14);
    g.restore();
  }
}

// 背景：和紙色。上と下に青海波、上に紅白幕、左右に提灯、すみに梅の花（文字のない飾りだけ）
function drawStoryBack(g, t){
  const { width: W, height: H, safeTop } = STORY;
  g.fillStyle = STORY_COLOR.paper;
  g.fillRect(0, 0, W, H);
  drawStoryWaves(g, 0, safeTop - 10, STORY_COLOR.waveTop);
  drawStoryWaves(g, H - STORY.safeBottom + 20, H, STORY_COLOR.wave);
  g.lineWidth = 6; g.strokeStyle = STORY_COLOR.ink;
  g.beginPath(); g.moveTo(0, H - STORY.safeBottom + 20); g.lineTo(W, H - STORY.safeBottom + 20); g.stroke();
  // 梅の花（盤と文字にかからない、左右のすき間）
  [[70, 1000, 46, .2], [1010, 960, 40, 1.1], [70, 1625, 36, .7], [1015, 1625, 40, 2], [60, 1330, 30, 1.5], [1020, 1300, 32, .4]]
    .forEach(([x, y, r, rot]) => drawStoryPlum(g, x, y, r, rot));
  // 提灯（左に「福」、右に「寿」）
  const swing = Math.sin(t * 2.2) * .06;
  drawStoryLantern(g, 85, safeTop + 60, safeTop + 300, "福", swing);
  drawStoryLantern(g, W - 85, safeTop + 60, safeTop + 300, "寿", -swing);
  // 紅白幕（たて縞）とひも（上の 250px の帯の下のふちにかける）
  const y = safeTop - 10, h = 70, stripe = 90;
  for (let x = 0, k = 0; x < W; x += stripe, k++) { g.fillStyle = k % 2 ? STORY_COLOR.paper2 : STORY_COLOR.red; g.fillRect(x, y, stripe, h); }
  g.lineWidth = 6; g.strokeStyle = STORY_COLOR.ink;
  g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.moveTo(0, y + h); g.lineTo(W, y + h); g.stroke();
}

// タイトルの看板（紅白幕から2本のひもでつるす。金の板・赤の内枠・こげ茶の太い線。上の 250px より下）
function drawStoryTitle(g){
  const cx = STORY.width / 2, top = STORY.safeTop + 85, w = 680, h = 110;
  g.lineWidth = 5; g.strokeStyle = STORY_COLOR.ink;
  [-1, 1].forEach(k => { g.beginPath(); g.moveTo(cx + k * w * .32, STORY.safeTop + 60); g.lineTo(cx + k * w * .32, top); g.stroke(); });
  storyRoundRect(g, cx - w / 2, top, w, h, 20);
  g.fillStyle = STORY_COLOR.goldLight; g.fill(); g.lineWidth = 7; g.stroke();
  storyRoundRect(g, cx - w / 2 + 12, top + 12, w - 24, h - 24, 12);
  g.lineWidth = 4; g.strokeStyle = STORY_COLOR.red; g.stroke();
  storyText(g, STORY.title, cx, top + h / 2 + 2, 60, STORY_COLOR.red, { max: w - 70 });
}

// 「ネタモード」「テスト」の小さな札（右上。上の 250px より下）
function drawStoryMark(g, result){
  const text = result.test ? "テスト" : result.kakutei ? "ネタモード" : "";
  if (!text) return;
  const w = text.length * 34 + 40, x = STORY.width - w - 30, y = STORY_BELOW - 70;   // 盤の右下のすき間
  storyRoundRect(g, x, y, w, 56, 28);
  g.fillStyle = STORY_COLOR.paper2; g.fill();
  g.lineWidth = 4; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  storyText(g, text, x + w / 2, y + 29, 30, STORY_COLOR.red);
}

// ============================================================
// 場面：ルーレット（wheel）。ゲームごとの場面は STORY_SCENES に足す
// ============================================================
// 盤の位置と大きさ（遊ぶ画面の .stage と同じ比率で描く。盤＝舞台の 88%）
// 針の上のはし（cy − 舞台の 58.5%）がタイトルの看板の下、盤の下のはしが 1195 くらい
const STORY_WHEEL = { cx: 540, cy: 854, r: 300 };
const STORY_BELOW = 1225;      // 盤の下：吹き出しと結果の札を置く場所の上のはし

// 記録（frames）の時刻 ms の、盤と針の角度（前後のコマのあいだをなめらかにつなぐ）
function spinAt(spin, ms){
  const f = spin.frames;
  if (!f.length) return [spin.final, 0];
  if (ms <= f[0][0]) return [f[0][1], f[0][2]];
  let lo = 0, hi = f.length - 1;
  if (ms >= f[hi][0]) return [f[hi][1], f[hi][2]];
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f[mid][0] <= ms) lo = mid; else hi = mid; }
  const a = f[lo], b = f[hi], k = (ms - a[0]) / Math.max(1, b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
// 記録の長さ（秒）＝ 回り始めから止まるまで
const spinSeconds = spin => spin.frames.length ? spin.frames[spin.frames.length - 1][0] / 1000 : 0;

// 盤の絵（マス・鋲）は1回だけ描いておいて、毎コマ回して貼る
function makeStoryDisc(spin){
  const c = document.createElement("canvas");
  c.width = c.height = WHEEL.size;
  paintDisc(c.getContext("2d"), spin.count, spin.look);
  return c;
}

// 盤・縁・電球・真ん中の飾り・針を描く。angle=盤の角度, ptr=針の角度, glow=止まったマスの光（0〜1）
function drawStoryWheel(g, data, angle, ptr, glow){
  const { cx, cy, r } = STORY_WHEEL, spin = data.spin;
  const S = r * 2 / .88;           // 舞台の大きさ（遊ぶ画面の .stage にあたる）
  // 朱塗りの縁（墨・金・墨の輪）
  g.beginPath(); g.arc(cx, cy, S / 2, 0, Math.PI * 2);
  g.fillStyle = STORY_COLOR.red; g.fill();
  g.lineWidth = 8; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.beginPath(); g.arc(cx, cy, S / 2 - 9, 0, Math.PI * 2); g.lineWidth = 5; g.strokeStyle = STORY_COLOR.gold; g.stroke();
  // 電球（平らな丸）
  for (let k = 0; k < WHEEL.bulbs; k++) {
    const a = k * 2 * Math.PI / WHEEL.bulbs - Math.PI / 2, rr = S / 2 - 20;
    g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 9, 0, Math.PI * 2);
    g.fillStyle = STORY_COLOR.goldLight; g.fill(); g.lineWidth = 3; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  }
  // 盤（回す）
  g.save();
  g.translate(cx, cy); g.rotate(angle * Math.PI / 180);
  g.drawImage(data.disc, -r, -r, r * 2, r * 2);
  g.restore();
  // 止まったマスの光（遊ぶ画面の .win と同じ範囲：真ん中の輪の外から、外の金の輪の内側まで）
  if (glow > 0) {
    const slice = 360 / spin.count, mid = (spin.final + (spin.i + .5) * slice) * Math.PI / 180, half = slice / 2 * Math.PI / 180;
    g.save();
    g.globalAlpha = glow * .55;
    g.beginPath();
    g.arc(cx, cy, r * .955, mid - half, mid + half);
    g.arc(cx, cy, r * .36, mid + half, mid - half, true);
    g.closePath();
    g.fillStyle = "#fff6c0"; g.fill();
    g.restore();
  }
  // 真ん中の飾り（赤い丸に「福」）
  g.beginPath(); g.arc(cx, cy, S * .13, 0, Math.PI * 2);
  g.fillStyle = STORY_COLOR.red; g.fill(); g.lineWidth = 7; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.beginPath(); g.arc(cx, cy, S * .13 - 10, 0, Math.PI * 2); g.lineWidth = 5; g.strokeStyle = STORY_COLOR.gold; g.stroke();
  storyText(g, "福", cx, cy + 4, S * .1, STORY_COLOR.paper2);
  // 針（遊ぶ画面の針の絵と同じ形。軸は金の丸の中心。位置と大きさは WHEEL_SPIN.ptrTop / ptrWidth）
  const W = S * WHEEL_SPIN.ptrWidth / 100, unit = W / 40;
  const pivotY = cy - S / 2 + S * WHEEL_SPIN.ptrTop / 100 + 16 * unit;
  g.save();
  g.translate(cx, pivotY); g.rotate(ptr * Math.PI / 180); g.scale(unit, unit); g.translate(-20, -16);
  g.lineJoin = "round";
  g.beginPath(); g.moveTo(20, 62); g.lineTo(6, 22); g.quadraticCurveTo(20, 14, 34, 22); g.closePath();
  g.fillStyle = "#c4161c"; g.fill(); g.lineWidth = 3; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.beginPath(); g.arc(20, 16, 13, 0, Math.PI * 2); g.fillStyle = STORY_COLOR.gold; g.fill(); g.stroke();
  g.beginPath(); g.arc(20, 16, 5, 0, Math.PI * 2); g.fillStyle = STORY_COLOR.paper2; g.fill(); g.lineWidth = 2; g.stroke();
  g.restore();
}

// 吹き出し（「5000円 ！？」など）。盤の下に出す（盤と重ならない）
function drawStoryBubble(g, text, p){
  const s = popIn(clamp01(p / .25));
  if (s <= 0) return;
  g.save(); g.translate(STORY.width / 2, STORY_BELOW + 110); g.scale(s, s);
  storyRoundRect(g, -340, -75, 680, 150, 30);
  g.fillStyle = STORY_COLOR.paper2; g.fill(); g.lineWidth = 6; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  storyText(g, text, 0, 2, 80, STORY_COLOR.red, { max: 620 });
  g.restore();
}

const STORY_SCENES = {
  // ルーレット：記録した動きを、等倍の速さでそのまま再生する。止まったら、止まったマスを光らせる
  wheel(g, t, data){
    const spin = data.spin, end = spinSeconds(spin);
    const [angle, ptr] = spinAt(spin, Math.min(t, end) * 1000);
    const stopped = t >= end;
    drawStoryWheel(g, data, angle, ptr, stopped ? .5 + .5 * Math.round((t * 4) % 1) : 0);
    // 惜しい演出の「！？」（記録の中で出た時刻から、止まるまで）
    if (!stopped) spin.events.forEach(([evMs, text]) => { if (text && t * 1000 >= evMs) drawStoryBubble(g, text, t - evMs / 1000); });
  },
};
// 場面の長さ（秒）。結果の札が出るまで
const STORY_SCENE_SECONDS = { wheel: data => spinSeconds(data.spin) };

// ============================================================
// 結果の札（盤の下。止まってから STORY.hold 秒あとに出る）
// ============================================================
function drawStoryResult(g, t, a, data){
  const r = data.result;
  const s = popIn(clamp01((t - a) / .45));
  if (s <= 0) return;
  const cx = STORY.width / 2, top = STORY_BELOW, w = 860, h = 310;
  if (r.t !== "0円") drawStoryConfetti(g, clamp01((t - a) / STORY.resultSec));
  g.save();
  g.translate(cx, top + h / 2); g.scale(s, s); g.rotate((1 - s) * -.08); g.translate(-cx, -(top + h / 2));
  // のし紙のような札：和紙色＋上の帯（惜しいは紅白）
  storyRoundRect(g, cx - w / 2, top, w, h, 18);
  g.fillStyle = r.kakutei || /大当たり|所持品/.test(r.word) ? STORY_COLOR.goldLight : STORY_COLOR.paper2; g.fill();
  g.lineWidth = 8; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.save(); storyRoundRect(g, cx - w / 2, top, w, h, 18); g.clip();
  if (/惜しい/.test(r.word)) for (let x = cx - w / 2, k = 0; x < cx + w / 2; x += 40, k++) { g.fillStyle = k % 2 ? STORY_COLOR.paper2 : STORY_COLOR.red; g.fillRect(x, top, 40, 24); }
  else { g.fillStyle = r.t === "0円" ? STORY_COLOR.gray : STORY_COLOR.red; g.fillRect(cx - w / 2, top, w, 24); }
  g.restore();
  g.beginPath(); g.moveTo(cx - w / 2, top + 24); g.lineTo(cx + w / 2, top + 24); g.lineWidth = 5; g.stroke();
  // 中身（金額 → ひとこと → 何年目）。ひとことがないときは、金額を少し下げる
  const word = r.word || "";
  storyText(g, r.label || r.t, cx, top + (word ? 100 : 120), r.label && r.label.length > 8 ? 84 : 120, r.t === "0円" ? STORY_COLOR.gray : STORY_COLOR.red, { max: w - 70 });
  if (word) storyText(g, word, cx, top + 190, 44, STORY_COLOR.red, { max: w - 70 });
  storyText(g, r.kakutei ? "★ネタモード（年数には数えない）" : `${r.tryNo}年目のお年玉`, cx, top + 262, 42, STORY_COLOR.ink, { max: w - 70 });
  g.restore();
  // URL と注意書き（札の下、下の 250px より上）
  const q = clamp01((t - a - .5) / .4);
  storyText(g, siteUrl().replace(/^https?:\/\//, "").replace(/\/$/, ""), cx, top + h + 45, 36, STORY_COLOR.ink, { alpha: q });
  storyText(g, "※お金は架空です", cx, top + h + 95, 34, STORY_COLOR.ink, { alpha: q });
}

// ============================================================
// 1コマを描く（時刻 t 秒と、ゲームの状態 data から）
//   data = { result:lastResult, spin:記録, disc:盤の絵 }
// ============================================================
// 結果の札が出る時刻と、動画全体の長さ（秒）
const storyResultAt = data => (STORY_SCENE_SECONDS[data.result.game] || (() => 0))(data) + STORY.hold;
const storyLength = data => storyResultAt(data) + STORY.resultSec;

function drawStoryFrame(g, t, data){
  drawStoryBack(g, t);
  drawStoryTitle(g);
  const scene = STORY_SCENES[data.result.game];
  if (scene) scene(g, t, data);
  drawStoryResult(g, t, storyResultAt(data), data);
  drawStoryMark(g, data.result);
}


// 今の結果で、動画を作れるか（今はルーレットだけ）
const storyReady = () => !!(lastResult && lastResult.game === "wheel" && lastResult.spin && lastResult.spin.frames.length > 1);

// ============================================================
// 録画
// ============================================================
// 使える形式を選ぶ（MP4 → WebM）。なければ ""
function storyMimeType(){
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
  return STORY.types.find(type => MediaRecorder.isTypeSupported(type)) || "";
}

// 動画を作る。onProgress(0〜1) で進み具合。戻り値は { stop() }（やめる）。できたら done({blob, type})、失敗は fail(文)
function recordStory(canvas, data, { onProgress, done, fail }){
  const type = storyMimeType();
  console.log("[story] 録画の形式：", type || "（使える形式なし）");
  if (!type || !canvas.captureStream) { fail("この端末のブラウザでは、動画を作れませんでした"); return { stop(){} }; }
  const g = canvas.getContext("2d");
  const stream = canvas.captureStream(STORY.fps);
  let recorder;
  try { recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: STORY.bitrate }); }
  catch (e) { fail("動画を作る準備ができませんでした"); return { stop(){} }; }
  const chunks = [];
  let canceled = false, raf = 0;
  recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    stream.getTracks().forEach(track => track.stop());
    if (canceled) return;
    const blob = new Blob(chunks, { type: type.split(";")[0] });
    // 中身が空（0バイト）の動画は渡さない（端末によっては、エラーなしで空になることがある）
    if (!blob.size) { console.warn("[story] 録画が空でした：", type); fail("この端末では、動画を作れませんでした"); return; }
    done({ blob, type });
  };
  drawStoryFrame(g, 0, data);
  recorder.start(500);
  const t0 = performance.now(), length = storyLength(data);   // 動画の長さ（秒）
  (function frame(now){
    const t = (now - t0) / 1000;
    drawStoryFrame(g, Math.min(t, length), data);
    onProgress(Math.min(1, t / length));
    if (t < length + .15) raf = requestAnimationFrame(frame);
    else recorder.stop();
  })(t0);
  return { stop(){ canceled = true; cancelAnimationFrame(raf); if (recorder.state !== "inactive") recorder.stop(); } };
}

// 同じ構図の静止画（結果の場面の 1コマ。WebM しか作れない端末のかわり）
function storyStill(data){
  const c = document.createElement("canvas");
  c.width = STORY.width; c.height = STORY.height;
  drawStoryFrame(c.getContext("2d"), storyLength(data) - .3, data);   // 結果の札が出そろったところ
  return new Promise(ok => c.toBlob(ok, "image/png"));
}

// ============================================================
// 画面（「ストーリー用の動画を作る」ボタンと、作っている間・できたあとの画面）
// ============================================================
// 保存か共有（共有画面が使えればそれ、だめならダウンロード）
async function shareOrDownload(blob, name){
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}

function openStory(){
  if (!storyReady()) return;
  const box = $("story");
  const data = {
    result: Object.assign({}, lastResult),
    spin: lastResult.spin,
    disc: makeStoryDisc(lastResult.spin),
  };
  const canvas = $("storyCanvas");
  canvas.width = STORY.width; canvas.height = STORY.height;
  box.hidden = false;
  $("storyMaking").hidden = false;
  $("storyDone").hidden = true;
  $("storyVideo").removeAttribute("src");
  $("storyBar").style.width = "0%";
  $("storyStatus").textContent = `動画を作っています（約${Math.round(storyLength(data))}秒）。この画面を開いたままにしてください`;
  $("storyInfo").textContent = "形式：" + (storyMimeType() || "なし");
  let job = null;
  const close = () => { if (job) job.stop(); box.hidden = true; };
  $("storyCancel").onclick = close;
  $("storyClose").onclick = close;
  document.fonts.load(`40px ${STORY_FONT}`).catch(() => {}).then(() => {
    job = recordStory(canvas, data, {
      onProgress: p => { $("storyBar").style.width = Math.round(p * 100) + "%"; },
      fail: async text => {
        $("storyMaking").hidden = true;
        showStoryDone(null, "", data, text);
      },
      done: ({ blob, type }) => {
        job = null;
        $("storyMaking").hidden = true;
        showStoryDone(blob, type, data, "");
      },
    });
  });
}

// できあがりの画面：プレビュー・保存（共有）・手順。WebM しか作れないときは、静止画と画面収録の案内
function showStoryDone(blob, type, data, failText){
  const mp4 = /mp4/.test(type);
  const ext = mp4 ? "mp4" : "webm";
  $("storyDone").hidden = false;
  $("storyInfo").textContent = blob ? `形式：${type}　大きさ：${(blob.size / 1024 / 1024).toFixed(1)}MB` : "形式：なし";
  console.log("[story] できた動画：", type, blob ? blob.size + " bytes" : "");
  const video = $("storyVideo");
  video.hidden = !blob;
  if (blob) { video.src = URL.createObjectURL(blob); video.play().catch(() => {}); }
  $("storySave").hidden = !blob;
  $("storySave").onclick = () => InApp.on
    ? InApp.saveHelp(null, () => storyStill(data))                  // インスタなどアプリの中：動画は保存できないので、静止画をすすめる（schedule.js）
    : shareOrDownload(blob, `otoshidama-story.${ext}`);
  $("storyStill").onclick = async () => InApp.on
    ? InApp.saveHelp(await storyStill(data))                        // アプリの中：画像を出して「長押しで保存」
    : shareOrDownload(await storyStill(data), "otoshidama-story.png");
  // MP4 が作れたとき：ふつうの手順 ／ WebM だけ・作れなかったとき：静止画と画面収録の案内
  $("storySteps").hidden = !mp4;
  $("storyWebm").hidden = mp4;
  $("storyWebmText").textContent = failText || "この端末ではInstagramで選べない可能性があります（MP4 が作れず、WebM になりました）。";
}

// ボタン：結果が出て、ルーレットの動きの記録があるときだけ見せる
if ($("storyBtn")) {
  $("storyBtn").onclick = openStory;
  const refreshStoryBtn = () => { $("storyBtn").hidden = !storyReady(); };
  onChange.push(refreshStoryBtn);
  refreshStoryBtn();
}
