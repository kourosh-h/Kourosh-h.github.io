// The bead field: one canvas behind every page, under the content blocks of field.css.
// Each scene is a material at its own length scale, and scrolling moves from one scene to the next:
// paper fibers, a cut through coated paper, block copolymer layers, polymer on graphene,
// a monolayer on silica, and the grains of a steel. The scale bar in the corner follows the scene.
// The beads keep a little thermal motion, and they move out of the way of the cursor.

(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = innerWidth < 700;
  const N = phone ? 600 : 2000;   // number of beads
  const HIDDEN = 4;               // color of the beads that a scene does not use
  const ZOOM = 7;                 // how far a scene zooms in or out while it hands over to the next one

  const canvas = document.createElement("canvas");
  canvas.id = "field";
  canvas.setAttribute("aria-hidden", "true");
  const scale = document.createElement("div");
  scale.className = "field-scale";
  scale.setAttribute("aria-hidden", "true");
  scale.innerHTML = "<span></span><p><i></i><b></b></p>";
  document.body.prepend(canvas, scale);
  const ctx = canvas.getContext("2d");

  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ease = s => s * s * (3 - 2 * s);
  const clamp01 = s => Math.min(1, Math.max(0, s));

  // ------------------------------------------------------------------ scenes
  // width: how wide the screen is in the real material, in meters. r: bead radius in pixels.
  // jitter: size of the thermal motion in pixels. focus: the point that a zoom goes into or out of.
  const SCENES = [
    { key: "paper", label: "paper fibers", width: 3e-3, r: 2.2, jitter: 0.5, focus: [0.72, 0.45], build: paper },
    { key: "coated", label: "coated paper, cut through", width: 1.5e-4, r: 2.2, jitter: 0.6, focus: [0.7, 0.55], build: coatedPaper },
    { key: "lamellae", label: "block copolymer layers, DPD", width: 1e-7, r: 4.6, jitter: 1.2, focus: [0.7, 0.5], build: lamellae },
    { key: "graphene", label: "polymer on graphene, MD", width: 2e-8, r: 2.3, jitter: 0.8, focus: [0.72, 0.6], build: graphene },
    { key: "monolayer", label: "silane monolayer on silica, MD", width: 8e-9, r: 2.5, jitter: 0.7, focus: [0.7, 0.62], build: monolayer },
    { key: "grains", label: "grains in a steel", width: 1.6e-4, r: 2.4, jitter: 0.3, focus: [0.7, 0.5], build: grains },
  ];

  // The builders work in screen widths: x runs from 0 to 1 across the screen and y from 0 to Hu down it.
  let W = 0, H = 0, Hu = 1;

  function buildScenes() {
    SCENES.forEach((s, index) => {
      s.x = new Float32Array(N);
      s.y = new Float32Array(N);
      s.c = new Uint8Array(N).fill(HIDDEN);
      s.b = new Uint8Array(N);   // 1 if the bead is bonded to the next one
      let n = 0;
      const put = (x, y, color, bond) => {
        if (n >= N) return;
        s.x[n] = x;
        s.y[n] = y / Hu;
        s.c[n] = color;
        s.b[n] = bond ? 1 : 0;
        n++;
      };
      seed = 1009 + 7919 * index;
      s.build(put, () => N - n);
      if (n > 0) s.b[n - 1] = 0;
      for (let i = n; i < N; i++) {   // unused beads wait, hidden, at random places
        s.x[i] = rnd();
        s.y[i] = rnd();
      }
    });
  }

  // a sheet of paper seen from above: long cellulose fibers that cross each other, and mineral filler
  function paper(put) {
    const fibers = phone ? 13 : 40, beads = 40, step = 0.017;
    for (let f = 0; f < fibers; f++) {
      let x = rnd() * 1.4 - 0.2, y = (rnd() * 1.4 - 0.2) * Hu, angle = rnd() * Math.PI;
      const bend = (rnd() - 0.5) * 0.05, color = f % 3 === 2 ? 3 : 2;
      for (let k = 0; k < beads; k++) {
        put(x, y, color, k < beads - 1);
        angle += bend + (rnd() - 0.5) * 0.04;
        x += Math.cos(angle) * step;
        y += Math.sin(angle) * step;
      }
    }
    for (let filler = phone ? 40 : 110; filler > 0;) {
      const x = rnd(), y = rnd() * Hu, size = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < size; k++) put(x + (rnd() - 0.5) * 0.01, y + (rnd() - 0.5) * 0.01, 1, false);
      filler -= size;
    }
  }

  // a cut through coated paper: flattened fibers below, and on top a coating in two layers, blue next to
  // the paper and orange at the surface. The coating has one crack.
  function coatedPaper(put, left) {
    const spacing = phone ? 0.022 : 0.0125;
    const surface = Hu - Math.min(0.55 * Hu, 0.36);
    const paperTop = x => surface + 0.012 * Math.sin(7 * x + 1) + 0.007 * Math.sin(19 * x + 2);
    const crack = 0.69, rows = 8;
    for (let j = 0; j < rows; j++) {
      const gap = 0.003 + 0.0035 * j, flat = 1 - j / (rows + 1);
      for (let x = -0.04; x < 1.04; x += spacing) {
        if (Math.abs(x - crack) < gap) continue;
        const y = surface + flat * (paperTop(x) - surface) - 0.008 - j * spacing * 0.9;
        put(x + (rnd() - 0.5) * spacing * 0.3, y + (rnd() - 0.5) * spacing * 0.3, j < rows / 2 ? 0 : 1, false);
      }
    }
    // the fibers are hollow tubes that collapse when paper is made, so a cut shows flat rings
    const ring = spacing * 1.6;
    for (let y = surface + 0.022; y < Hu + 0.03 && left() > 40; y += 0.04 + rnd() * 0.008) {
      for (let x = -0.05 - rnd() * 0.1; x < 1.05 && left() > 40;) {
        const ax = 0.05 + rnd() * 0.045, ay = 0.01 + rnd() * 0.007, tilt = (rnd() - 0.5) * 0.12;
        const cx = x + ax, cy = y + (rnd() - 0.5) * 0.01;
        const around = Math.PI * (3 * (ax + ay) - Math.sqrt((3 * ax + ay) * (ax + 3 * ay)));
        const beads = Math.max(10, Math.round(around / ring));
        for (let k = 0; k < beads; k++) {
          const phi = (k / beads) * 2 * Math.PI, ex = ax * Math.cos(phi), ey = ay * Math.sin(phi);
          const bx = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), by = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
          put(bx, by, 2, k < beads - 1);
        }
        x = cx + ax + 0.008 + rnd() * 0.02;
      }
    }
  }

  // a block copolymer melt in DPD, a snapshot of soft beads in which the blue and the orange blocks have
  // separated into layers that undulate a little. Beads only, without bond lines, as in the DPD demos.
  function lamellae(put, left) {
    const half = (phone ? 0.2 : 0.12) / 2, count = left();
    const spacing = 1.02 * Math.sqrt((1.1 * 1.1 * Hu) / (0.87 * count));   // fills the screen with all the beads
    let row = 0;
    for (let y = -0.05 * Hu; y < 1.05 * Hu; y += spacing * 0.87, row++) {
      for (let x = -0.05 + (row % 2) * spacing * 0.5; x < 1.05; x += spacing) {
        const bx = x + (rnd() - 0.5) * spacing * 0.6, by = y + (rnd() - 0.5) * spacing * 0.6;
        const layer = Math.floor((by + 0.012 * Math.sin(7 * bx + 1)) / half);
        put(bx, by, Math.abs(layer) % 2, false);
      }
    }
  }

  // polymer chains next to a graphene sheet, seen from the side. Every fourth chain is grafted to the
  // sheet (orange first bead), and the others lie on it or wander above and below it.
  function graphene(put, left) {
    const sheet = Hu * 0.62, atom = 0.0062, bond = 0.0085, length = 16;
    const atoms = Math.ceil(1.12 / atom);
    for (let k = 0; k < atoms; k++) {
      const x = -0.06 + k * atom;
      put(x, sheet + 0.003 * Math.sin(11 * x), 2, k < atoms - 1);
    }
    const chains = Math.floor(left() / length);
    for (let c = 0; c < chains; c++) {
      const grafted = c % 4 === 0, below = !grafted && rnd() < 0.3;
      let x = rnd() * 1.1 - 0.05;
      let y = grafted ? sheet - 0.007 : below ? sheet + 0.012 + rnd() * (Hu - sheet) : rnd() * (sheet - 0.012);
      let angle = grafted ? -Math.PI / 2 : rnd() * 2 * Math.PI, turn = 1;
      for (let k = 0; k < length; k++) {
        put(x, y, grafted && k === 0 ? 1 : 0, k < length - 1);
        // each bond turns by about 68 degrees, to the left or the right, like a carbon backbone
        turn = rnd() < 0.7 ? -turn : turn;
        angle += turn * 1.19 + (rnd() - 0.5) * 0.5;
        if (grafted && k < 3) angle = -Math.PI / 2 + turn * 0.6;
        x += Math.cos(angle) * bond;
        y += Math.sin(angle) * bond;
        if (!below && y > sheet - 0.007) { y = sheet - 0.007; angle = -angle; }
        if (below && y < sheet + 0.007) { y = sheet + 0.007; angle = -angle; }
      }
    }
  }

  // decyl silane chains on silica, under water, with every atom except the hydrogens of the chains.
  // A few chains are missing, and water fills the gaps, as in the monolayer paper.
  function monolayer(put, left) {
    const surface = Hu - Math.min(0.22 * Hu, 0.16);
    // silica: rows of silicon and oxygen, bonded along each row
    for (let row = 0; row < 4; row++) {
      const y = surface + 0.012 + row * 0.024, shift = (row % 2) * 0.01, count = Math.ceil(1.1 / 0.02);
      for (let k = 0; k < count; k++) {
        put(-0.05 + shift + k * 0.02 + (rnd() - 0.5) * 0.004, y + (rnd() - 0.5) * 0.006, k % 2 ? 3 : 2, k < count - 1);
      }
    }
    // chains: one every 0.47 nm along the surface, tilted by about 20 degrees, a few with a gauche kink
    const site = 0.059, rise = 0.0159, zig = 0.0053, tilt = 0.35;
    const height = 11 * rise, gaps = [];
    for (let x0 = -0.03; x0 < 1.03; x0 += site) {
      if (rnd() < 0.18) { gaps.push(x0); continue; }
      let lean = tilt + (rnd() - 0.5) * 0.12, cx = x0, cy = surface - 0.006;
      put(cx, cy, 1, true);   // the silicon of the silane head
      const kink = rnd() < 0.25 ? 6 + Math.floor(rnd() * 3) : 99;
      for (let k = 1; k <= 10; k++) {
        if (k === kink) lean += 0.9;
        // the carbons zigzag around the chain axis
        const ax = Math.sin(lean), ay = -Math.cos(lean), side = k % 2 ? 1 : -1;
        cx += ax * rise;
        cy += ay * rise;
        put(cx - ay * zig * side, cy + ax * zig * side, 0, k < 10);
      }
    }
    // water: an oxygen with two hydrogens, from the chain ends upwards, and down into the gaps
    const water = (wx, wy) => {
      const turn = rnd() * 2 * Math.PI, oh = 0.012;
      put(wx, wy, 2, false);
      put(wx + oh * Math.cos(turn - 0.91), wy + oh * Math.sin(turn - 0.91), 3, false);
      put(wx + oh * Math.cos(turn + 0.91), wy + oh * Math.sin(turn + 0.91), 3, false);
    };
    for (const g of gaps) {
      for (let y = surface - 0.03; y > surface - height; y -= 0.04) water(g + (rnd() - 0.5) * 0.02, y);
    }
    const top = surface - height - 0.03;
    for (let y = top; y > -0.03 && left() >= 3; y -= 0.036) {
      for (let x = -0.02 + rnd() * 0.02; x < 1.02 && left() >= 3; x += 0.036) {
        water(x + (rnd() - 0.5) * 0.02, y + (rnd() - 0.5) * 0.02);
      }
    }
  }

  // grains in a steel, as in a polished and etched cut: each grain is a small crystal whose lattice rows
  // run in their own direction, and the grain boundaries are orange
  function grains(put, left) {
    const count = left(), area = 1.21 * Hu;
    const a = Math.sqrt((2 * area) / (Math.sqrt(3) * count));
    const seeds = [];
    for (let g = 0; g < (phone ? 9 : 15); g++) seeds.push([rnd() * 1.1 - 0.05, (rnd() * 1.1 - 0.05) * Hu, rnd() * Math.PI / 3]);
    // which seed is nearest to a point, and how far the point is from the next grain
    const nearest = (px, py) => {
      let best = Infinity, second = Infinity, near = -1;
      seeds.forEach(([qx, qy], h) => {
        const d = (px - qx) ** 2 + (py - qy) ** 2;
        if (d < best) { second = best; best = d; near = h; } else if (d < second) second = d;
      });
      return [near, Math.sqrt(second) - Math.sqrt(best)];
    };
    seeds.forEach(([sx, sy, turn], g) => {
      const reach = Math.ceil((0.7 * Math.max(1, Hu)) / a), cos = Math.cos(turn), sin = Math.sin(turn);
      for (let j = -reach; j <= reach; j++) {
        let row = [];   // neighbors along one lattice row inside this grain, bonded in the drawing
        const flush = () => {
          row.forEach(([px, py, color], k) => put(px, py, color, k < row.length - 1));
          row = [];
        };
        for (let i = -reach; i <= reach; i++) {
          const u = (i + 0.5 * (j % 2)) * a, v = j * a * 0.866;
          const px = sx + u * cos - v * sin, py = sy + u * sin + v * cos;
          const [near, edge] = nearest(px, py);
          if (near !== g || px < -0.03 || px > 1.03 || py < -0.03 * Hu || py > 1.03 * Hu) { flush(); continue; }
          row.push([px, py, edge < a * 0.9 ? 1 : [0, 2, 3][g % 3]]);
        }
        flush();
      }
    });
  }

  // ------------------------------------------------------------------ which scene each part of the page shows
  const page = (location.pathname.split("/").pop() || "index").replace(".html", "");   // GitHub Pages also serves "/research"
  const parts = [...document.querySelectorAll(".wrap > :not(.nav)")];
  const order = SCENES.map(s => s.key);

  function makePlan() {
    if (page === "index") {
      const home = ["paper", "paper", "coated", "lamellae", "graphene", "graphene", "monolayer", "monolayer", "grains"];
      return parts.map((el, k) => order.indexOf(home[Math.min(k, home.length - 1)]));
    }
    if (page === "research") {
      const byId = { overview: "coated", coatings: "lamellae", monolayers: "monolayer", composites: "graphene", papers: "grains" };
      let scene = order.indexOf("coated");
      return parts.map(el => (byId[el.id] ? (scene = order.indexOf(byId[el.id])) : scene));
    }
    // other pages start with a scene that fits them, and every new section moves on to the next scene
    const starts = [["industry", "coated"], ["learn-md", "monolayer"], ["learn-analysis", "monolayer"], ["learn-param", "monolayer"],
      ["learn-polymer", "paper"], ["learn", "lamellae"], ["play", "graphene"], ["cv", "grains"], ["ai-use", "paper"],
      ["bead-lab", "lamellae"], ["404", "paper"]];
    const start = starts.find(([prefix]) => page.startsWith(prefix));
    let scene = order.indexOf(start ? start[1] : "monolayer"), sections = 0;
    return parts.map(el => {
      if (el.tagName === "SECTION" && sections++ > 0) scene = (scene + 1) % order.length;
      return scene;
    });
  }
  const plan = makePlan();

  let from = plan[0] ?? 0, to = from, t = 0;
  function readScroll() {
    const top = scrollY, view = innerHeight;
    const maxTop = Math.max(0, document.documentElement.scrollHeight - view);
    // a change of scene runs while the new part of the page moves from 80% to 30% of the way down the screen
    const changes = [];
    for (let k = 1; k < parts.length; k++) {
      if (plan[k] === plan[k - 1]) continue;
      const at = parts[k].getBoundingClientRect().top + top;
      changes.push({ scene: plan[k], start: at - 0.8 * view, end: at - 0.3 * view });
    }
    // near the bottom of the page, squeeze the last changes so that they can still finish
    let limit = maxTop;
    for (let j = changes.length - 1; j >= 0; j--) {
      changes[j].end = Math.min(changes[j].end, limit);
      changes[j].start = Math.min(changes[j].start, changes[j].end - 0.25 * view);
      limit = changes[j].start;
    }
    let before = 0;
    for (const c of changes) {
      c.start = Math.max(c.start, before);
      c.end = Math.max(c.end, c.start + 1);
      before = c.end;
    }
    let a = plan[0] ?? 0, b = a, s = 0;
    for (const c of changes) {
      if (top >= c.end) { a = b = c.scene; continue; }
      if (top > c.start) { b = c.scene; s = (top - c.start) / (c.end - c.start); }
      break;
    }
    if (still) { if (s > 0.5) a = b; b = a; s = 0; }
    const changed = a !== from || b !== to;
    from = a; to = b; t = ease(clamp01(s));
    if (changed) group();
    showScale(SCENES[t > 0.5 ? to : from]);
    return changed;
  }

  // ------------------------------------------------------------------ scale bar
  // It sits in the free space left of the content, and only shows when it fits there.
  const bar = scale.querySelector("i"), value = scale.querySelector("b"), label = scale.querySelector("span");
  let scaleShown = "", maxBar = 150;
  function placeScale() {
    const menu = document.querySelector(".wrap > *");
    const free = menu ? menu.getBoundingClientRect().left - 30 : 0;
    scale.hidden = free < 110;
    scale.style.maxWidth = `${Math.round(free)}px`;
    maxBar = Math.min(150, free - 56);
    scaleShown = "";
  }
  function showScale(s) {
    if (scale.hidden) return;
    // a round length, 1, 2 or 5 times a power of ten, that fits in the free space
    const perPixel = s.width / W;
    let length = 10 ** Math.floor(Math.log10(perPixel * maxBar));
    for (const f of [5, 2]) if ((f * length) / perPixel <= maxBar) { length *= f; break; }
    const units = [[1e-3, "mm"], [1e-6, "\u00b5m"], [1e-9, "nm"], [1e-10, "\u00c5"]];
    const [size, unit] = units.find(([u]) => length >= u * 0.999) || units[3];
    const text = `${Math.round(length / size)} ${unit}`;
    if (text + s.label === scaleShown) return;
    scaleShown = text + s.label;
    bar.style.width = `${Math.round(length / perPixel)}px`;
    value.textContent = text;
    label.textContent = s.label;
  }

  // ------------------------------------------------------------------ colors
  let colors = [], bondColor = "", alpha = 1;
  function readColors() {
    const css = getComputedStyle(document.documentElement);
    const rgb = name => {
      const n = parseInt(css.getPropertyValue(name).trim().replace("#", ""), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const ground = rgb("--ground"), muted = rgb("--muted");
    const mix = (p, q, f) => p.map((v, i) => Math.round(v + (q[i] - v) * f));
    const dark = ground[0] + ground[1] + ground[2] < 384;
    colors = [rgb("--a"), rgb("--b"), mix(muted, ground, dark ? 0.1 : 0.15), mix(muted, ground, dark ? 0.45 : 0.55), ground];
    const g = colors[2];
    bondColor = `rgba(${g[0]},${g[1]},${g[2]},${dark ? 0.55 : 0.5})`;
    alpha = dark ? 0.17 : 0.15;   // how strongly the field shows: lower is fainter
    group();
  }

  // beads are drawn in groups that share a color pair (color in this scene, color in the next one)
  let groups = [];
  function group() {
    if (!SCENES[0].c || !colors.length) return;
    const A = SCENES[from], B = SCENES[to];
    groups = [];
    for (let i = 0; i < N; i++) {
      const key = A.c[i] * 5 + B.c[i];
      (groups[key] || (groups[key] = [])).push(i);
    }
  }

  // ------------------------------------------------------------------ motion and drawing
  const x = new Float32Array(N), y = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
  const phase = new Float32Array(N), tx = new Float32Array(N), ty = new Float32Array(N), seen = new Uint8Array(N);
  let mx = -1e4, my = -1e4, last = 0, placed = false, busyUntil = 0;
  const wake = () => { busyUntil = performance.now() + 2500; };

  function resize() {
    const w = innerWidth, h = canvas.clientHeight || innerHeight;
    if (w === W && Math.abs(h - H) < 2) return;
    W = w; H = h; Hu = H / W;
    const dpr = Math.min(1.5, devicePixelRatio || 1);   // a little soft on sharp screens, but much lighter to draw
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildScenes();
    group();
    placeScale();
    readScroll();
    draw(performance.now());
  }

  function targets() {
    const A = SCENES[from], B = SCENES[to];
    const zoomIn = B.width < A.width;
    const ga = zoomIn ? 1 + (ZOOM - 1) * t : 1 - (1 - 1 / ZOOM) * t;
    const gb = zoomIn ? 1 / ZOOM + (1 - 1 / ZOOM) * t : ZOOM - (ZOOM - 1) * t;
    const w = from === to ? 0 : ease(clamp01((t - 0.25) / 0.5));
    const [fax, fay] = A.focus, [fbx, fby] = B.focus;
    for (let i = 0; i < N; i++) {
      tx[i] = ((fax + (A.x[i] - fax) * ga) * (1 - w) + (fbx + (B.x[i] - fbx) * gb) * w) * W;
      ty[i] = ((fay + (A.y[i] - fay) * ga) * (1 - w) + (fby + (B.y[i] - fby) * gb) * w) * H;
    }
    return w;
  }

  function draw(now) {
    const dt = last ? Math.min(2, (now - last) / 16.7) : 1;
    last = now;
    const A = SCENES[from], B = SCENES[to], w = targets();
    if (!placed || still) {
      // start close to the first scene, so a page opens with the beads settling into place
      for (let i = 0; i < N; i++) {
        x[i] = tx[i] + (still ? 0 : (rnd() - 0.5) * 60);
        y[i] = ty[i] + (still ? 0 : (rnd() - 0.5) * 60);
        phase[i] = rnd() * 2 * Math.PI;
      }
      placed = true;
    }
    if (!still) {
      const amp = A.jitter * (1 - w) + B.jitter * w, time = now * 0.0016, k = 0.07 * dt, damp = Math.pow(0.8, dt);
      for (let i = 0; i < N; i++) {
        let fx = (tx[i] + Math.sin(time + phase[i]) * amp - x[i]) * k;
        let fy = (ty[i] + Math.cos(time * 1.3 + phase[i] * 1.7) * amp - y[i]) * k;
        const dx = x[i] - mx, dy = y[i] - my, d2 = dx * dx + dy * dy;
        if (d2 < 12000) {   // the cursor pushes beads away within about 110 pixels
          const push = ((1 - d2 / 12000) * 3) / Math.sqrt(d2 + 1);
          fx += dx * push * dt;
          fy += dy * push * dt;
        }
        vx[i] = (vx[i] + fx) * damp;
        vy[i] = (vy[i] + fy) * damp;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
      }
    }

    const zoomIn = B.width < A.width && from !== to;
    const r = (A.r * (1 - w) + B.r * w) * (zoomIn ? 1 + 1.2 * Math.sin(Math.PI * t) : 1);

    // beads off the screen are not drawn
    for (let i = 0; i < N; i++) seen[i] = x[i] > -10 && x[i] < W + 10 && y[i] > -10 && y[i] < H + 10 ? 1 : 0;

    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = alpha;
    // bonds: those in both scenes, those only in this one, and those only in the next one
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = bondColor;
    for (const [inA, inB, weight] of [[1, 1, 1], [1, 0, 1 - w], [0, 1, w]]) {
      if (weight < 0.03) continue;
      ctx.globalAlpha = alpha * weight;
      ctx.beginPath();
      for (let i = 0; i < N - 1; i++) {
        if (A.b[i] !== inA || B.b[i] !== inB || !(seen[i] || seen[i + 1])) continue;
        const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i];
        if (dx * dx + dy * dy > 2500) continue;
        ctx.moveTo(x[i], y[i]);
        ctx.lineTo(x[i + 1], y[i + 1]);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    groups.forEach((list, key) => {
      if (!list) return;
      const ca = Math.floor(key / 5), cb = key % 5;
      if (ca === HIDDEN && cb === HIDDEN) return;
      const p = colors[ca === HIDDEN ? cb : ca], q = colors[cb === HIDDEN ? ca : cb];
      const opacity = ca === HIDDEN ? w : cb === HIDDEN ? 1 - w : 1;
      if (opacity < 0.02) return;
      ctx.fillStyle = `rgba(${p[0] + (q[0] - p[0]) * w | 0},${p[1] + (q[1] - p[1]) * w | 0},${p[2] + (q[2] - p[2]) * w | 0},${opacity})`;
      ctx.beginPath();
      for (const i of list) {
        if (!seen[i]) continue;
        ctx.moveTo(x[i] + r, y[i]);
        ctx.arc(x[i], y[i], r, 0, 2 * Math.PI);
      }
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    // full speed while the page scrolls or the cursor moves, and slower when nothing happens, to save power.
    // Phones never go above about 30 frames a second.
    const busy = now < busyUntil;
    if (now - last >= (busy ? (phone ? 30 : 0) : (phone ? 66 : 50))) draw(now);
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------------ start
  readColors();
  resize();
  addEventListener("resize", () => { wake(); resize(); });
  addEventListener("scroll", () => {
    wake();
    if (readScroll() && still) draw(performance.now());
  }, { passive: true });
  if (!still) {
    wake();
    const away = () => { mx = my = -1e4; };
    addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; wake(); }, { passive: true });
    document.documentElement.addEventListener("pointerleave", away);
    // a finger that lifts off the screen should stop pushing beads
    addEventListener("pointerup", e => { if (e.pointerType !== "mouse") away(); });
    addEventListener("pointercancel", away);
    requestAnimationFrame(loop);
  }
  const recolor = () => { readColors(); draw(performance.now()); };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
