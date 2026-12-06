// 共通の背景（見た目のCSSは bg.css）：初日の出と富士山・門松・鏡餅・凧・しめ縄・風鈴・舞う花びら（home.html と roulette2.html が読み込む）
// 音の共通部品：音を鳴らす装置（AudioContext）は1ページに1つだけ作って使い回す。muted=true なら鳴らさない
window.sound = {
  muted: false, ctx: null,
  getContext() { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); return this.ctx; },
};
(function () {
  const R = (a, b) => a + Math.random() * (b - a), h = new Date().getHours();
  // 時間帯ごとの [空の上, 空の下, 太陽の高さ]
  const sky = h >= 5 && h < 7 ? ["#7f86d8", "#f8b595", 112] : h >= 7 && h < 16 ? ["#8ed0f5", "#e8f6ff", -10]
            : h >= 16 && h < 18 ? ["#7a68c8", "#f6a56b", 100] : ["#14213d", "#2b3a67", 0];
  const night = !(h >= 5 && h < 18);
  const kado = `<rect x="22" y="228" width="12" height="46" fill="#7fbf7a" transform="rotate(-3 28 250)"/><rect x="37" y="214" width="12" height="60" fill="#6aa56b"/><rect x="52" y="236" width="12" height="38" fill="#8acb86" transform="rotate(4 58 255)"/>
    <path d="M20 232 L8 214 M30 226 L22 200 M48 214 L56 192 M62 238 L78 222" stroke="#2e6b3a" fill="none"/><rect x="16" y="268" width="54" height="14" rx="4" fill="#d9a441"/>`;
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
    <g transform="translate(0 230)"><g id="kite" class="sway"><path d="M285 38 L312 70 L285 114 L258 70Z" fill="#f4c542"/><path d="M285 38 V114 M258 70 H312" fill="none"/><circle cx="285" cy="70" r="8" fill="#e4574b"/>
      <path d="M285 114 q-10 16 0 28 t0 28 t0 28" fill="none"/><path d="M279 130 l12 0 M279 158 l12 0" fill="none"/></g></g>
    <g id="shime" class="sway slow"><path d="M-5 20 Q180 56 365 20" fill="none" stroke="#c9953c" stroke-width="12" stroke-dasharray="9 3"/>
      <path d="M70 38 l-5 14 l9 -4 l-5 14 M180 46 l-5 14 l9 -4 l-5 14 M290 38 l-5 14 l9 -4 l-5 14" fill="#fff" stroke-width="2"/></g>
    <g id="bell" class="sway" style="animation-duration:3s"><path d="M120 36 V50" fill="none"/><path d="M108 66 Q108 50 120 50 Q132 50 132 66Z" fill="#9ad0e8"/><circle cx="120" cy="69" r="3" fill="#e4574b"/><path d="M120 72 v12 M114 84 h12" fill="none" stroke="#e4574b"/></g>
  </svg>`;
  document.body.prepend(bg);

  if (night) for (let k = 0; k < 28; k++) {   // 夜は星
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    c.setAttribute("cx", R(8, 352)); c.setAttribute("cy", R(60, 420)); c.setAttribute("r", R(.8, 1.8)); c.setAttribute("fill", "#fff");
    bg.querySelector("#stars").appendChild(c);
  }
  for (let k = 0; k < 22; k++) {              // 梅の花びらと雪
    const s = document.createElement("span"), snow = k % 2, z = R(6, 12);
    s.className = "p";
    s.style.cssText = `left:${R(0, 100)}vw;width:${z}px;height:${snow ? z : z * .7}px;background:${snow ? "#fff" : "#ffb3c7"};border-radius:${snow ? "50%" : "50% 0 50% 0"};opacity:.85;--dx:${R(-60, 60)}px;animation-duration:${R(9, 18)}s;animation-delay:-${R(0, 18)}s`;
    document.body.appendChild(s);
  }

  const beep = (f1, f2, d, v = .12, when = 0) => { if (window.sound.muted) return; try {
    const ac = window.sound.getContext();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) {} };
  const m = bg.querySelector("#mochi");   // 鏡餅をタップ：ぷるん
  m.onclick = () => { m.classList.remove("boing"); void m.getBoundingClientRect(); m.classList.add("boing"); beep(380, 160, .35); };
  bg.querySelector("#bell").onclick = () => { beep(2093, 2000, .9, .1); beep(1568, 1500, 1.1, .08, .12); };   // 風鈴をタップ：チリン
})();
