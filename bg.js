// ===== bg.js：共通の背景 =====
// 初日の出と富士山・門松・鏡餅・凧・しめ縄・風鈴・舞う花びら。見た目のCSSは bg.css
// home.html と roulette2.html が、body のいちばん最初で読み込む（ほかの部品より先に背景と音の準備をするため）

// 音の共通部品：音を鳴らす装置（AudioContext）は1ページに1つだけ作って使い回す。muted=true なら鳴らさない
// ゲーム側（roulette-core.js）もこれを使い、♪ボタンで muted を切り替える
window.sound = {
  muted: false,
  ctx: null,
  getContext() {
    this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
    return this.ctx;
  },
};

// ( function(){ ... } )() は「その場で1回だけ動かす」書き方。中の変数がほかのファイルとぶつからない
(function () {
  const STAR_COUNT = 28;    // 夜に出す星の数
  const PETAL_COUNT = 22;   // 舞う花びらと雪の数（半分ずつ）
  const randomBetween = (min, max) => min + Math.random() * (max - min);   // min〜max のランダムな数
  const hour = new Date().getHours();

  // 時間帯ごとの [空の上の色, 空の下の色, 太陽の高さ]
  const sky = hour >= 5 && hour < 7 ? ["#7f86d8", "#f8b595", 112]      // 朝焼け
            : hour >= 7 && hour < 16 ? ["#8ed0f5", "#e8f6ff", 10]      // 昼（太陽はお年玉帳のボタンに隠れない高さ）
            : hour >= 16 && hour < 18 ? ["#7a68c8", "#f6a56b", 100]    // 夕方
            : ["#14213d", "#2b3a67", 0];                               // 夜
  const night = !(hour >= 5 && hour < 18);

  // 門松の絵（左右に2つ置くので、文字にしておいて使い回す）
  const kado = `<rect x="22" y="228" width="12" height="46" fill="#7fbf7a" transform="rotate(-3 28 250)"/><rect x="37" y="214" width="12" height="60" fill="#6aa56b"/><rect x="52" y="236" width="12" height="38" fill="#8acb86" transform="rotate(4 58 255)"/>
    <path d="M20 232 L8 214 M30 226 L22 200 M48 214 L56 192 M62 238 L78 222" stroke="#2e6b3a" fill="none"/><rect x="16" y="268" width="54" height="14" rx="4" fill="#d9a441"/>`;
  // 背景の入れ物を作り、空の色と絵（SVG）を入れる
  const bg = document.createElement("div");
  bg.id = "bg"; bg.style.background = `linear-gradient(${sky[0]},${sky[1]})`;
  bg.innerHTML = `<svg viewBox="0 0 360 720" preserveAspectRatio="xMidYMax meet">
    <defs><filter id="w"><feTurbulence baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.5"/></filter></defs>
    <g id="stars" class="ns"></g>
    <g transform="translate(0 390)">
      <circle cx="180" cy="${sky[2]}" r="32" fill="#ff8a5b" style="display:${night ? "none" : ""}"/>
      <circle cx="90" cy="-20" r="20" fill="#fff3b0" style="display:${night ? "" : "none"}"/>
      <rect x="-2000" y="272" width="4360" height="600" fill="#fbf6ea" class="ns"/>
      <g filter="url(#w)">
        <path d="M30 275 L150 128 Q180 108 210 128 L330 275Z" fill="#7b93c4"/>
        <path d="M133 150 L150 128 Q180 108 210 128 L227 152 Q212 142 202 156 Q190 140 178 156 Q166 140 154 156 Q142 144 133 150Z" fill="#fff"/>
        <path d="M-5 275 Q60 262 120 274 T250 272 T365 270 L365 335 L-5 335Z" fill="#fbf6ea"/>
        <g>${kado}</g><g transform="translate(262 0)">${kado}</g>
        <g transform="rotate(-18 245 262)"><rect x="239" y="262" width="12" height="26" rx="3" fill="#c98a4b"/><rect x="228" y="226" width="34" height="44" rx="12" fill="#e4574b"/><circle cx="245" cy="246" r="8" fill="#fff"/><path d="M240 246 h10 M245 241 v10" stroke="#e4574b"/></g>
      </g>
      <g id="mochi"><rect x="150" y="262" width="60" height="12" rx="3" fill="#d9a441"/><ellipse cx="180" cy="254" rx="30" ry="13" fill="#fff"/><ellipse cx="180" cy="236" rx="21" ry="11" fill="#fff"/>
        <circle cx="180" cy="221" r="10" fill="#f08a24"/><path d="M180 211 q8 -8 14 -2 q-8 6 -14 2Z" fill="#6aa56b"/></g>
    </g>
    <!-- 凧：メニューと重ならないよう、富士山の右の空に置く -->
    <g transform="translate(0 342)"><g id="kite" class="sway"><path d="M285 38 L312 70 L285 114 L258 70Z" fill="#f4c542"/><path d="M285 38 V114 M258 70 H312" fill="none"/><circle cx="285" cy="70" r="8" fill="#e4574b"/>
      <path d="M285 114 q-10 16 0 28 t0 28 t0 28" fill="none"/><path d="M279 130 l12 0 M279 158 l12 0" fill="none"/></g></g>
    <g id="shime" class="sway slow"><path d="M-5 20 Q180 56 365 20" fill="none" stroke="#c9953c" stroke-width="12" stroke-dasharray="9 3"/>
      <path d="M70 38 l-5 14 l9 -4 l-5 14 M180 46 l-5 14 l9 -4 l-5 14 M290 38 l-5 14 l9 -4 l-5 14" fill="#fff" stroke-width="2"/></g>
    <!-- 風鈴：しめ縄の右の端に吊るす（タイトルやメニューと重ならないように） -->
    <g transform="translate(228 -13)"><g id="bell" class="sway" style="animation-duration:3s"><path d="M120 36 V50" fill="none"/><path d="M108 66 Q108 50 120 50 Q132 50 132 66Z" fill="#9ad0e8"/><circle cx="120" cy="69" r="3" fill="#e4574b"/><path d="M120 72 v12 M114 84 h12" fill="none" stroke="#e4574b"/></g></g>
  </svg>`;
  document.body.prepend(bg);

  // 夜は星を出す（SVG の丸をランダムな場所に置く）
  if (night) for (let k = 0; k < STAR_COUNT; k++) {
    const star = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    star.setAttribute("cx", randomBetween(8, 352));
    star.setAttribute("cy", randomBetween(60, 420));
    star.setAttribute("r", randomBetween(.8, 1.8));
    star.setAttribute("fill", "#fff");
    bg.querySelector("#stars").appendChild(star);
  }

  // 梅の花びらと雪を交互に作って降らせる（落ちる動きは bg.css の .p）
  for (let k = 0; k < PETAL_COUNT; k++) {
    const petal = document.createElement("span"), isSnow = k % 2, size = randomBetween(6, 12);
    petal.className = "p";
    petal.style.cssText = `left:${randomBetween(0, 100)}vw;width:${size}px;height:${isSnow ? size : size * .7}px;background:${isSnow ? "#fff" : "#ffb3c7"};border-radius:${isSnow ? "50%" : "50% 0 50% 0"};opacity:.85;--dx:${randomBetween(-60, 60)}px;animation-duration:${randomBetween(9, 18)}s;animation-delay:-${randomBetween(0, 18)}s`;
    document.body.appendChild(petal);
  }

  // 音の高さが fromHz から toHz へ変わる音を鳴らす。sec=長さ(秒), vol=大きさ, when=何秒後か
  const sweep = (fromHz, toHz, sec, vol = .12, when = 0) => {
    if (window.sound.muted) return;
    try {
      const ac = window.sound.getContext();
      const osc = ac.createOscillator(), gain = ac.createGain(), t = ac.currentTime + when;
      osc.frequency.setValueAtTime(fromHz, t);
      osc.frequency.exponentialRampToValueAtTime(toHz, t + sec);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + sec);   // だんだん小さくする
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + sec);
    } catch (e) {}
  };

  // 鏡餅をタップ：ぷるん（boing の動きを最初からやり直す）
  const mochi = bg.querySelector("#mochi");
  mochi.onclick = () => {
    mochi.classList.remove("boing");
    void mochi.getBoundingClientRect();
    mochi.classList.add("boing");
    sweep(380, 160, .35);
  };
  // 風鈴をタップ：チリン
  bg.querySelector("#bell").onclick = () => {
    sweep(2093, 2000, .9, .1);
    sweep(1568, 1500, 1.1, .08, .12);
  };
})();
