/*
 * desk-pet-card — one face card for every Desk Pet. It reads the active pet from
 * select.desk_pets_active_pet and the Echo Show's Assist satellite, and draws:
 *   eyes  — big glowing eyes with lids and a talking mouth (Rocky, Mochi)
 *   neon  — angular neon visor face (Capri)
 *   pixel — LED-matrix robot face (Sprocket)
 *   blob  — soft squishy blob with blush (Mochi)
 *
 *   type: custom:desk-pet-card
 *   entity: assist_satellite.echo_show_8      # Show's Assist satellite
 *   pet_entity: select.desk_pets_active_pet   # optional (this is the default)
 *   mood_entity: input_select.rocky_mood      # optional idle mood (happy, sleepy, hungry...)
 *   show_name: true                           # optional pet name under the face
 *   full_height: true                         # fill a panel view
 *   tap_to_switch: false                      # optional: tap cycles to the next pet
 */
(() => {
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const f1 = (n) => n.toFixed(1);
const lerp = (a, b, k) => a + (b - a) * k;

// Assist satellite state -> face mood
const SAT_MOOD = { listening: "listening", processing: "curious", responding: "happy",
  unavailable: "sleepy", unknown: "sleepy" };

/* ------------------------------------------------------------------ EYES */
const EYE_MOODS = {
  idle:      { w: 86, h: 98,  lidT: 0,    ang: 0,   lidB: 0,    mw: 46, mc: 6,   mo: 0,   bounce: 2 },
  happy:     { w: 90, h: 100, lidT: 0,    ang: 0,   lidB: 0.42, mw: 70, mc: 22,  mo: 0.1, bounce: 5 },
  excited:   { w: 102,h: 112, lidT: 0,    ang: 0,   lidB: 0.3,  mw: 80, mc: 26,  mo: 0.45,bounce: 9 },
  curious:   { w: 88, h: 102, lidT: 0.12, ang: 0,   lidB: 0,    mw: 22, mc: 0,   mo: 0.35,bounce: 1, squint: 1 },
  sad:       { w: 84, h: 90,  lidT: 0.32, ang: -20, lidB: 0,    mw: 46, mc: -14, mo: 0,   bounce: 1, tint: "#cfe0ff" },
  alarm:     { w: 74, h: 112, lidT: 0.2,  ang: 24,  lidB: 0,    mw: 40, mc: -4,  mo: 0.6, bounce: 2, tint: "#ff8a78", shake: 3 },
  sleepy:    { w: 88, h: 98,  lidT: 0.86, ang: 0,   lidB: 0,    mw: 28, mc: 0,   mo: 0,   bounce: 1, tint: "#9aa6c4" },
  bored:     { w: 88, h: 96,  lidT: 0.48, ang: 0,   lidB: 0,    mw: 40, mc: -2,  mo: 0,   bounce: 0.5, lookX: 16, lookY: 4 },
  hungry:    { w: 86, h: 92,  lidT: 0.36, ang: -10, lidB: 0,    mw: 26, mc: -3,  mo: 0.3, bounce: 1, tint: "#ffd9a8", lookY: 6 },
  listening: { w: 92, h: 106, lidT: 0,    ang: 0,   lidB: 0,    mw: 18, mc: 0,   mo: 0.5, bounce: 1, tint: "#b8fff0", lookY: -8 },
};
const EYE_KEYS = ["w", "h", "lidT", "ang", "lidB", "mw", "mc", "mo", "bounce"];

class EyesFace {
  constructor(host) {
    this.svg = el("svg", { viewBox: "0 0 400 240", class: "pf eyesf" }, host);
    this.root = el("g", {}, this.svg);
    this.eyes = [-1, 1].map((side) => {
      const g = el("g", {}, this.root);
      return { side, ball: el("rect", { class: "eye" }, g),
        glint: el("rect", { class: "glint", width: 7, height: 7, rx: 1 }, g),
        top: el("rect", { class: "lid", width: 220, height: 200 }, g),
        bottom: el("ellipse", { class: "lid" }, g) };
    });
    this.mouth = el("path", { class: "mouth" }, this.root);
    this.zzz = el("text", { x: 300, y: 40, class: "zzz", opacity: 0 }, this.svg);
    this.zzz.textContent = "z z z";
    this.cur = { ...EYE_MOODS.idle };
    this.look = { x: 0, y: 0 }; this.lookTarget = { x: 0, y: 0 };
    this.nextGlance = 0; this.blinkAt = performance.now() + 2000; this.pokeAt = -1e9;
  }
  poke(nx, ny) {
    this.lookTarget = { x: nx * 22, y: ny * 14 };
    this.nextGlance = performance.now() + 2500;
    this.pokeAt = this.blinkAt = performance.now();
  }
  frame(now, t, mood, level, pet) {
    const target = EYE_MOODS[mood] || EYE_MOODS.idle;
    for (const k of EYE_KEYS) this.cur[k] += (target[k] - this.cur[k]) * 0.14;
    const c = this.cur;
    this.svg.style.setProperty("--eye", target.tint && pet.color === "#ffffff" ? target.tint : pet.color);
    if (now > this.nextGlance) {
      const calm = mood === "sleepy" ? 0.3 : 1;
      this.lookTarget = Math.random() < 0.35 ? { x: 0, y: 0 }
        : { x: (Math.random() * 2 - 1) * 20 * calm, y: (Math.random() * 2 - 1) * 10 * calm };
      this.nextGlance = now + 1200 + Math.random() * 3200;
    }
    this.look.x = lerp(this.look.x, (target.lookX || 0) + this.lookTarget.x, 0.22);
    this.look.y = lerp(this.look.y, (target.lookY || 0) + this.lookTarget.y, 0.22);
    let blink = 1;
    const bt = now - this.blinkAt;
    if (bt >= 0 && bt < 180) blink = Math.max(0.08, Math.abs(bt - 90) / 90);
    else if (bt >= 180) this.blinkAt = now + 1800 + Math.random() * 4500;
    if (mood === "sleepy") blink = 1;
    const sp = (now - this.pokeAt) / 1000;
    const squeeze = sp < 0.7 ? Math.sin((sp / 0.7) * Math.PI) : 0;
    const shake = target.shake ? Math.sin(t * 55) * target.shake : 0;
    const bob = Math.sin(t * 2) * c.bounce * 0.5;
    this.root.setAttribute("transform", `translate(${f1(shake)},${f1(bob)}) rotate(${target.squint ? 5 : 0} 200 140)`);
    for (const E of this.eyes) {
      const sq = target.squint ? (E.side < 0 ? 0.78 : 1.12) : 1;
      const w = c.w * (1 - squeeze * 0.05) * (sq > 1 ? 1.06 : 1);
      const h = c.h * sq * blink * (1 - squeeze * 0.15);
      const cx = 200 + E.side * 72 + this.look.x;
      const cy = 100 + this.look.y * (1 - c.lidT);
      E.ball.setAttribute("x", f1(cx - w / 2)); E.ball.setAttribute("y", f1(cy - h / 2));
      E.ball.setAttribute("width", f1(w)); E.ball.setAttribute("height", f1(Math.max(2, h)));
      E.ball.setAttribute("rx", f1(Math.min(w * 0.46, h / 2)));
      E.glint.setAttribute("x", f1(cx - w * 0.22 + this.look.x * 0.3)); E.glint.setAttribute("y", f1(cy - h * 0.3));
      E.glint.setAttribute("opacity", h > 30 ? 1 : 0);
      const edge = cy - h / 2 + Math.min(1, c.lidT) * h - 1;
      E.top.setAttribute("x", f1(cx - 110)); E.top.setAttribute("y", f1(edge - 200));
      E.top.setAttribute("transform", `rotate(${f1(c.ang * -E.side)} ${f1(cx)} ${f1(edge)})`);
      const lidB = Math.max(c.lidB, squeeze * 0.45), ry = h * 0.75;
      E.bottom.setAttribute("cx", f1(cx)); E.bottom.setAttribute("rx", f1(w * 0.85));
      E.bottom.setAttribute("ry", f1(ry)); E.bottom.setAttribute("cy", f1(cy + h / 2 - lidB * h + ry + 0.5));
    }
    const open = Math.max(c.mo, level * 0.85) + squeeze * 0.2;
    const mw = c.mw + level * 6 + squeeze * 16, mc = c.mc + squeeze * 10;
    const x0 = 200 - mw / 2 + this.look.x * 0.4, x1 = 200 + mw / 2 + this.look.x * 0.4;
    const my = 192 + this.look.y * 0.3, top = mc * 0.6, bot = mc * 0.6 + open * 34;
    this.mouth.setAttribute("d", `M${f1(x0)},${f1(my)} Q200,${f1(my + top)} ${f1(x1)},${f1(my)} Q200,${f1(my + bot)} ${f1(x0)},${f1(my)}Z`);
    this.zzz.setAttribute("opacity", mood === "sleepy" ? (0.4 + 0.4 * Math.sin(t)).toFixed(2) : 0);
  }
}

/* ------------------------------------------------------------------ NEON */
class NeonFace {
  constructor(host) {
    this.svg = el("svg", { viewBox: "0 0 400 320", class: "pf neonf" }, host);
    this.svg.innerHTML = `
      <defs><filter id="dpglow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <g class="ring r1"><circle class="acc" cx="200" cy="160" r="150"/></g>
      <g class="ring r2"><circle class="acc" cx="200" cy="160" r="150"/></g>
      <g class="head">
        <path class="stroke" d="M120 40 L280 40 L325 95 L318 205 L262 280 L138 280 L82 205 L75 95 Z"/>
        <path class="acc" d="M95 110 L60 110 M305 110 L340 110 M100 190 L70 215 M300 190 L330 215"/>
        <path class="acc" d="M150 58 L180 58 L190 68 L210 68 L220 58 L250 58" opacity=".8"/>
        <circle class="fillc" cx="150" cy="58" r="3"/><circle class="fillc" cx="250" cy="58" r="3"/>
        <g class="eyes">
          <g class="eye"><path class="stroke" d="M118 128 L178 118 L182 146 L124 152 Z"/><circle class="fillc" cx="152" cy="135" r="7"/></g>
          <g class="eye"><path class="stroke" d="M282 128 L222 118 L218 146 L276 152 Z"/><circle class="fillc" cx="248" cy="135" r="7"/></g>
          <g class="loader"><circle class="stroke" cx="152" cy="135" r="16" stroke-dasharray="60 40"/></g>
          <g class="loader"><circle class="stroke" cx="248" cy="135" r="16" stroke-dasharray="60 40"/></g>
        </g>
        <g class="mouth"><path class="stroke" d="M165 222 Q200 236 235 222"/></g>
        <g class="wave">${[...Array(9)].map((_, i) => `<rect x="${164 + i * 9}" y="216" width="5" height="14" rx="2"/>`).join("")}</g>
      </g>`;
    this.bars = [...this.svg.querySelectorAll(".wave rect")];
  }
  poke() { this.svg.classList.remove("poked"); void this.svg.getBBox; this.svg.classList.add("poked");
    setTimeout(() => this.svg.classList.remove("poked"), 600); }
  frame(now, t, mood, level, pet) {
    this.svg.style.setProperty("--c", pet.color);
    this.svg.style.setProperty("--a", pet.accent);
    this.svg.dataset.mood = mood;
    this.bars.forEach((b, i) => {
      const s = mood === "happy" && level > 0.05 ? 0.3 + level * (0.6 + 0.6 * Math.abs(Math.sin(t * 13 + i * 1.7))) : 0.2;
      b.setAttribute("transform", `translate(0 ${f1(223 - 223 * s)}) scale(1 ${f1(s)})`);
      b.setAttribute("transform-origin", "0 0");
    });
  }
}

/* ------------------------------------------------------------------ PIXEL */
const PIX = {
  idle:      { eye: ["01110", "11111", "11111", "11111", "01110"], mouth: ["0000000", "1000001", "0111110"] },
  happy:     { eye: ["00000", "01110", "11011", "10001", "00000"], mouth: ["1000001", "0111110", "0000000"] },
  curious:   { eye: ["00000", "11111", "10001", "11111", "00000"], mouth: ["0000000", "0011100", "0000000"] },
  listening: { eye: ["01110", "10001", "10101", "10001", "01110"], mouth: ["0011100", "0100010", "0011100"] },
  sleepy:    { eye: ["00000", "00000", "00000", "11111", "00000"], mouth: ["0000000", "0011100", "0000000"] },
  sad:       { eye: ["00000", "11111", "11111", "01110", "00000"], mouth: ["0000000", "0111110", "1000001"] },
  hungry:    { eye: ["00000", "11111", "11111", "11111", "00000"], mouth: ["0111110", "1000001", "0111110"] },
  bored:     { eye: ["00000", "00000", "11111", "11111", "00000"], mouth: ["0000000", "1111111", "0000000"] },
  alarm:     { eye: ["11111", "10001", "10101", "10001", "11111"], mouth: ["0111110", "1000001", "0111110"] },
};
PIX.excited = PIX.happy;
class PixelFace {
  constructor(host) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "pf pixf";
    this.canvas.width = 400; this.canvas.height = 240;
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d");
    this.blinkAt = performance.now() + 2500; this.dx = 0; this.nextLook = 0; this.lookX = 0;
  }
  poke() { this.blinkAt = performance.now(); }
  frame(now, t, mood, level, pet) {
    const ctx = this.ctx, cell = 16, on = pet.color, off = "rgba(255,255,255,0.05)";
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 400, 240);
    const p = PIX[mood] || PIX.idle;
    let eye = p.eye;
    const bt = now - this.blinkAt;
    if (bt >= 0 && bt < 160 && mood !== "sleepy") eye = ["00000", "00000", "11111", "00000", "00000"];
    else if (bt >= 160) this.blinkAt = now + 2200 + Math.random() * 4000;
    if (now > this.nextLook) { this.lookX = mood === "idle" ? [-1, 0, 0, 1][Math.floor(Math.random() * 4)] : 0; this.nextLook = now + 1500 + Math.random() * 2500; }
    let mouth = p.mouth;
    if (mood === "happy" && level > 0.05) mouth = level > 0.5 ? ["0111110", "1000001", "0111110"] : ["0000000", "0111110", "0000000"];
    const draw = (rows, ox, oy, glow) => rows.forEach((r, y) => [...r].forEach((b, x) => {
      const lit = b === "1";
      ctx.shadowBlur = lit ? glow : 0; ctx.shadowColor = on;
      ctx.fillStyle = lit ? on : off;
      ctx.beginPath(); ctx.arc(ox + x * cell + cell / 2, oy + y * cell + cell / 2, cell * 0.38, 0, 6.29); ctx.fill();
    }));
    const lx = this.lookX * cell, bob = Math.round(Math.sin(t * 2) * 2);
    draw(eye, 60 + lx, 40 + bob, 12);
    draw(eye, 260 + lx, 40 + bob, 12);
    draw(mouth, 144, 160 + bob, 10);
    if (mood === "sleepy") { ctx.shadowBlur = 0; ctx.fillStyle = pet.accent; ctx.font = "italic 22px monospace";
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t); ctx.fillText("z z z", 300, 30); ctx.globalAlpha = 1; }
  }
}


/* ------------------------------------------------------------------ BLOB */
// Soft round blob: squishy body, dot eyes with shine, blush cheeks, small mouth.
const BLOB_MOODS = {
  idle:      { eye: 1,    squish: 0,    mouth: "smile", blush: 0.5, bounce: 1 },
  happy:     { eye: 0,    squish: 0.06, mouth: "open",  blush: 0.9, bounce: 2.5 },
  excited:   { eye: 0,    squish: 0.1,  mouth: "open",  blush: 1,   bounce: 4 },
  curious:   { eye: 1.15, squish: 0,    mouth: "o",     blush: 0.4, bounce: 0.6, tilt: 6 },
  listening: { eye: 1.25, squish: -0.03,mouth: "o",     blush: 0.6, bounce: 0.5 },
  sleepy:    { eye: -1,   squish: 0.08, mouth: "flat",  blush: 0.3, bounce: 0.4 },
  sad:       { eye: 0.85, squish: 0.05, mouth: "frown", blush: 0.2, bounce: 0.3 },
  bored:     { eye: 0.7,  squish: 0.04, mouth: "flat",  blush: 0.3, bounce: 0.3 },
  hungry:    { eye: 0.9,  squish: 0,    mouth: "o",     blush: 0.4, bounce: 0.6 },
  alarm:     { eye: 1.35, squish: -0.06,mouth: "o",     blush: 0.1, bounce: 1, shake: 2 },
};
class BlobFace {
  constructor(host) {
    this.svg = el("svg", { viewBox: "0 0 400 240", class: "pf blobf" }, host);
    const defs = el("defs", {}, this.svg);
    const g = el("radialGradient", { id: "dpblob", cx: "40%", cy: "32%", r: "75%" }, defs);
    this.stop1 = el("stop", { offset: "0%" }, g); this.stop2 = el("stop", { offset: "100%" }, g);
    this.shadow = el("ellipse", { cx: 200, cy: 222, rx: 110, ry: 10, fill: "rgba(255,255,255,0.08)" }, this.svg);
    this.root = el("g", {}, this.svg);
    this.body = el("path", { fill: "url(#dpblob)" }, this.root);
    this.shine = el("ellipse", { rx: 22, ry: 11, fill: "rgba(255,255,255,0.45)" }, this.root);
    this.cheeks = [-1, 1].map(() => el("ellipse", { rx: 18, ry: 9, class: "cheek" }, this.root));
    this.eyes = [-1, 1].map(() => ({ dot: el("ellipse", { class: "beye" }, this.root),
      shine: el("circle", { r: 3.5, fill: "#fff" }, this.root),
      shut: el("path", { class: "bline" }, this.root) }));
    this.mouth = el("path", { class: "bline" }, this.root);
    this.zzz = el("text", { x: 300, y: 50, class: "zzz", opacity: 0 }, this.svg);
    this.zzz.textContent = "z z z";
    this.cur = { eye: 1, squish: 0, blush: 0.5, bounce: 1 };
    this.blinkAt = performance.now() + 2500; this.pokeAt = -1e9; this.look = 0; this.lookT = 0; this.nextLook = 0;
  }
  poke(nx) { this.pokeAt = performance.now(); this.lookT = nx * 12; this.nextLook = performance.now() + 2000; }
  frame(now, t, mood, level, pet) {
    const m = BLOB_MOODS[mood] || BLOB_MOODS.idle;
    for (const k of ["squish", "blush", "bounce"]) this.cur[k] += (m[k] - this.cur[k]) * 0.12;
    this.cur.eye += (m.eye - this.cur.eye) * 0.18;
    const c = this.cur;
    this.stop1.setAttribute("stop-color", pet.color); this.stop2.setAttribute("stop-color", pet.accent);
    if (now > this.nextLook) { this.lookT = mood === "idle" ? (Math.random() * 2 - 1) * 10 : 0; this.nextLook = now + 1500 + Math.random() * 3000; }
    this.look = lerp(this.look, this.lookT, 0.15);
    const sp = (now - this.pokeAt) / 1000, poke = sp < 0.8 ? Math.sin((sp / 0.8) * Math.PI) * Math.exp(-sp * 2) : 0;
    const breathe = Math.sin(t * 1.6) * 0.02;
    const hop = Math.abs(Math.sin(t * 2.2)) * c.bounce * 2;
    const sq = c.squish + poke * 0.18 + breathe;
    const W = 130 * (1 + sq), H = 100 * (1 - sq), cx = 200, base = 214 - hop * (mood === "happy" || mood === "excited" ? 1 : 0.3);
    const top = base - 2 * H;
    // rounded blob with a flatter bottom
    this.body.setAttribute("d",
      `M${f1(cx - W)},${f1(base - 18)} C${f1(cx - W)},${f1(top + 30)} ${f1(cx - W * 0.55)},${f1(top)} ${f1(cx)},${f1(top)}` +
      ` C${f1(cx + W * 0.55)},${f1(top)} ${f1(cx + W)},${f1(top + 30)} ${f1(cx + W)},${f1(base - 18)}` +
      ` C${f1(cx + W)},${f1(base + 2)} ${f1(cx + W * 0.6)},${f1(base + 4)} ${f1(cx)},${f1(base + 4)}` +
      ` C${f1(cx - W * 0.6)},${f1(base + 4)} ${f1(cx - W)},${f1(base + 2)} ${f1(cx - W)},${f1(base - 18)}Z`);
    this.shadow.setAttribute("rx", f1(W * 0.85));
    this.shine.setAttribute("cx", f1(cx - W * 0.45)); this.shine.setAttribute("cy", f1(top + H * 0.35));
    this.root.setAttribute("transform", `rotate(${m.tilt || 0} 200 ${f1(base)}) translate(${m.shake ? f1(Math.sin(t * 50) * m.shake) : 0},0)`);
    const ey = top + H * 0.95, ex = W * 0.36;
    let blink = 1; const bt = now - this.blinkAt;
    if (bt >= 0 && bt < 170) blink = 0; else if (bt >= 170) this.blinkAt = now + 2200 + Math.random() * 4000;
    this.eyes.forEach((E, i) => {
      const s = i ? 1 : -1, x = cx + s * ex + this.look, open = c.eye > 0.2 && blink;
      const r = 10 * Math.max(0.5, c.eye);
      E.dot.setAttribute("cx", f1(x)); E.dot.setAttribute("cy", f1(ey)); E.dot.setAttribute("rx", f1(r)); E.dot.setAttribute("ry", f1(r * 1.2));
      E.dot.setAttribute("opacity", open ? 1 : 0); E.shine.setAttribute("opacity", open ? 1 : 0);
      E.shine.setAttribute("cx", f1(x - r * 0.35)); E.shine.setAttribute("cy", f1(ey - r * 0.45));
      // closed eyes: happy arcs (^ ^) or sleepy lines
      const arc = mood === "sleepy" || mood === "bored" ? `M${f1(x - 11)},${f1(ey + 2)} Q${f1(x)},${f1(ey + 8)} ${f1(x + 11)},${f1(ey + 2)}`
        : `M${f1(x - 11)},${f1(ey + 4)} Q${f1(x)},${f1(ey - 9)} ${f1(x + 11)},${f1(ey + 4)}`;
      E.shut.setAttribute("d", arc); E.shut.setAttribute("opacity", open ? 0 : 1);
    });
    this.cheeks.forEach((ch, i) => { const s = i ? 1 : -1;
      ch.setAttribute("cx", f1(cx + s * (ex + 26) + this.look)); ch.setAttribute("cy", f1(ey + 24));
      ch.setAttribute("opacity", (0.15 + c.blush * 0.55).toFixed(2)); });
    const my = ey + 30, mx = cx + this.look;
    let d, talk = level * 10;
    switch (m.mouth) {
      case "open": d = `M${f1(mx - 13)},${f1(my)} Q${f1(mx)},${f1(my + 16 + talk)} ${f1(mx + 13)},${f1(my)} Z`; break;
      case "o":    d = `M${f1(mx)},${f1(my - 5)} a5,${f1(6 + talk / 2)} 0 1,0 0.1,0 Z`; break;
      case "flat": d = `M${f1(mx - 8)},${f1(my + 3)} L${f1(mx + 8)},${f1(my + 3)}`; break;
      case "frown":d = `M${f1(mx - 10)},${f1(my + 6)} Q${f1(mx)},${f1(my - 3)} ${f1(mx + 10)},${f1(my + 6)}`; break;
      default:     d = talk > 1 ? `M${f1(mx - 10)},${f1(my)} Q${f1(mx)},${f1(my + 8 + talk)} ${f1(mx + 10)},${f1(my)} Z`
                                : `M${f1(mx - 10)},${f1(my)} Q${f1(mx)},${f1(my + 9)} ${f1(mx + 10)},${f1(my)}`;
    }
    this.mouth.setAttribute("d", d);
    this.mouth.setAttribute("fill", d.endsWith("Z") ? "#3a1f2a" : "none");
    this.zzz.setAttribute("opacity", mood === "sleepy" ? (0.4 + 0.4 * Math.sin(t)).toFixed(2) : 0);
  }
}

const FACES = { eyes: EyesFace, neon: NeonFace, pixel: PixelFace, blob: BlobFace };

const CSS = `
  :host{display:block}
  ha-card{display:block;background:#000;overflow:hidden;position:relative;height:100%}
  .wrap{position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .pf{width:100%;flex:1;min-height:0;display:block;overflow:hidden;object-fit:contain}
  .name{font:600 14px/1 system-ui,sans-serif;letter-spacing:.45em;text-transform:uppercase;padding:6px 0 12px;opacity:.75}
  .eyesf{--eye:#fff}
  .eyesf .eye,.eyesf .mouth{fill:var(--eye);transition:fill .6s}
  .eyesf .mouth{stroke:var(--eye);stroke-width:7;stroke-linejoin:round}
  .eyesf .glint{fill:#1a1a1a} .eyesf .lid{fill:#000}
  .eyesf .eye{filter:drop-shadow(0 0 6px rgba(255,255,255,.35))}
  .eyesf .zzz{fill:#8a93a8;font:italic 22px system-ui,sans-serif;letter-spacing:4px}
  .blobf .beye{fill:#2a1a22} .blobf .bline{stroke:#2a1a22;stroke-width:4;stroke-linecap:round;fill:none}
  .blobf .cheek{fill:#ff6f9f} .blobf .zzz{fill:#b9a3b0;font:italic 22px system-ui,sans-serif;letter-spacing:4px}
  .neonf{--c:#0ff;--a:#f0f;font-family:monospace}
  .neonf .stroke{fill:none;stroke:var(--c);stroke-width:3;filter:url(#dpglow)}
  .neonf .acc{fill:none;stroke:var(--a);stroke-width:2;filter:url(#dpglow)}
  .neonf .fillc,.neonf .wave rect{fill:var(--c);filter:url(#dpglow)}
  .neonf .head{animation:dpb 5s ease-in-out infinite}
  @keyframes dpb{0%,100%{opacity:.85}50%{opacity:1}}
  .neonf .eyes{animation:dpd 9s ease-in-out infinite}
  @keyframes dpd{0%,100%{transform:translate(0,0)}20%{transform:translate(-6px,1px)}45%{transform:translate(5px,-2px)}70%{transform:translate(2px,3px)}}
  .neonf .eye{transform-box:fill-box;transform-origin:center;animation:dpk 6s infinite}
  @keyframes dpk{0%,46%,50%,100%{transform:scaleY(1)}48%{transform:scaleY(.08)}}
  .neonf .loader{opacity:0;transform-box:fill-box;transform-origin:center}
  .neonf .wave{opacity:0} .neonf .ring{opacity:0;transform-origin:200px 160px}
  .neonf[data-mood=listening] .eye{animation:none;transform:scale(1.25)}
  .neonf[data-mood=listening] .eyes{animation:none}
  .neonf[data-mood=listening] .ring{animation:dpr 1.6s ease-out infinite}
  .neonf[data-mood=listening] .ring.r2{animation-delay:.8s}
  @keyframes dpr{0%{opacity:.8;transform:scale(.85)}100%{opacity:0;transform:scale(1.35)}}
  .neonf[data-mood=curious] .eye{opacity:0}
  .neonf[data-mood=curious] .loader{opacity:1;animation:dps 1s linear infinite}
  .neonf[data-mood=curious] .head{animation:dpg 1.2s steps(2) infinite}
  @keyframes dps{to{transform:rotate(360deg)}}
  @keyframes dpg{0%,90%,100%{transform:none;opacity:1}92%{transform:translate(4px,-2px) skewX(6deg);opacity:.6}95%{transform:translate(-3px,1px);opacity:.9}}
  .neonf[data-mood=happy] .mouth{opacity:0} .neonf[data-mood=happy] .wave{opacity:1}
  .neonf[data-mood=sleepy]{opacity:.3;filter:grayscale(1)}
  .neonf[data-mood=sleepy] *{animation:none!important}
  .neonf.poked .head{animation:dpg .5s steps(2) 1}
`;

class DeskPetCard extends HTMLElement {
  setConfig(config) {
    if (!config.entity) throw new Error("Set 'entity' to the Assist satellite (e.g. assist_satellite.echo_show_8)");
    this._config = { pet_entity: "select.desk_pets_active_pet", show_name: true, full_height: false, ...config };
    if (!this.shadowRoot) this._build();
    this._applyHeight();
  }
  static getStubConfig() { return { entity: "assist_satellite.echo_show_8", full_height: true }; }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: "full", rows: 6, min_rows: 4 }; }

  _build() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap"><div class="stage" style="width:100%;flex:1;min-height:0;display:flex"></div><div class="name"></div></div></ha-card>`;
    this._card = root.querySelector("ha-card");
    this._stage = root.querySelector(".stage");
    this._name = root.querySelector(".name");
    this._faceType = null; this._face = null;
    this._pet = { name: "Rocky", face: "eyes", color: "#ffffff", accent: "#f2b25c" };
    this._mood = "idle"; this._level = 0; this._talkAt = 0; this._t0 = performance.now();
    root.querySelector(".wrap").addEventListener("pointerdown", (ev) => this._tap(ev));
    this._loop = this._loop.bind(this);
  }
  _applyHeight() {
    if (!this._card) return;
    if (this._config.full_height) { this._card.style.height = "calc(100vh - var(--header-height, 0px))"; this._card.style.borderRadius = "0"; }
    else { this._card.style.height = ""; this._card.style.aspectRatio = "5 / 3"; }
  }
  connectedCallback() { if (this.shadowRoot && !this._raf) this._raf = requestAnimationFrame(this._loop); }
  disconnectedCallback() { cancelAnimationFrame(this._raf); this._raf = null; }

  set hass(hass) {
    this._hass = hass;
    const c = this._config;
    let petSt = hass.states[c.pet_entity];
    if (!petSt) {
      // Find the Desk Pets picker whatever its entity ID is.
      if (!this._autoPet || !hass.states[this._autoPet]) {
        this._autoPet = Object.keys(hass.states).find((id) => id.startsWith("select.") &&
          hass.states[id].attributes && hass.states[id].attributes.pets && hass.states[id].attributes.face);
      }
      petSt = this._autoPet ? hass.states[this._autoPet] : undefined;
    }
    const a = petSt ? petSt.attributes : {};
    const pet = { name: petSt ? petSt.state : "Rocky", face: a.face || "eyes",
      color: a.color || "#ffffff", accent: a.accent || "#f2b25c", pets: a.pets };
    if (c.color) pet.color = c.color;
    this._pet = pet;
    this._name.textContent = c.show_name ? pet.name : "";
    this._name.style.color = pet.color;
    this._name.style.display = c.show_name ? "" : "none";
    if (pet.face !== this._faceType) {
      this._stage.innerHTML = "";
      this._face = new (FACES[pet.face] || EyesFace)(this._stage);
      this._faceType = pet.face;
    }
    const sat = hass.states[c.entity] ? hass.states[c.entity].state : "unavailable";
    let mood = SAT_MOOD[sat];
    if (!mood) {
      const m = c.mood_entity && hass.states[c.mood_entity] ? hass.states[c.mood_entity].state : null;
      mood = EYE_MOODS[m] ? m : "idle";
    }
    this._mood = mood;
    this._talking = sat === "responding";
    if (!this._raf && this.isConnected) this._raf = requestAnimationFrame(this._loop);
  }

  _tap(ev) {
    const r = this._stage.getBoundingClientRect();
    const nx = ((ev.clientX - r.left) / r.width) * 2 - 1, ny = ((ev.clientY - r.top) / r.height) * 2 - 1;
    if (this._face) this._face.poke(nx, ny);
    if (this._config.tap_to_switch && this._hass && this._pet.pets) {
      const names = Object.values(this._pet.pets).map((p) => p.name);
      const next = names[(names.indexOf(this._pet.name) + 1) % names.length];
      this._hass.callService("select", "select_option", { entity_id: this._hass.states[this._config.pet_entity] ? this._config.pet_entity : this._autoPet, option: next });
    }
  }

  _loop(now) {
    this._raf = requestAnimationFrame(this._loop);
    if (!this._face) return;
    if (this._talking && now > this._talkAt) { this._level = 0.6 + Math.random() * 0.4; this._talkAt = now + 90 + Math.random() * 160; }
    this._level *= 0.86;
    this._face.frame(now, (now - this._t0) / 1000, this._mood, this._level, this._pet);
  }
}

if (!customElements.get("desk-pet-card")) {
  customElements.define("desk-pet-card", DeskPetCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "desk-pet-card", name: "Desk Pet",
    description: "Face of the active Desk Pet, reacting to an Assist satellite" });
}
})();
