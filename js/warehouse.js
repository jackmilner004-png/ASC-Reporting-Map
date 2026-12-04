/* =========================================================================
   ASC warehouse layout and viewer.
   - Site elements (benches, chutes, racking, hanging rails, dock doors) are
     defined here in the same style as the element library.
   - Everything placed is instanced per zone, so thousands of items stay fast
     and each zone can be greyed out or highlighted on its own.
   Axes: +X east, +Z south (the bay-door wall), +Y up. 1 unit = 1 m.
   ========================================================================= */
(() => {
const T = THREE, C = window.ASC_LAYOUT, PI = Math.PI;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const R = seeded(20261125);
const pick = a => a[Math.floor(R() * a.length)];

function std(color, o = {}) { return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0 }, o)); }
function bx(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cy(r, len, mat, axis, x = 0, y = 0, z = 0, seg = 14) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, len, seg), mat);
  if (axis === "x") m.rotation.z = PI / 2;
  if (axis === "z") m.rotation.x = PI / 2;
  m.position.set(x, y, z); return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
}

/* ---------- Zones ---------- */
const ZONES = [
  { id: "inbound",  name: "Inbound",             color: "#3b7fc4", key: "1" },
  { id: "conveyor", name: "Conveyor processing", color: "#e0a800", key: "2" },
  { id: "vendor",   name: "Vendor sort",         color: "#b98a52", key: "3" },
  { id: "manual",   name: "Manual processing",   color: "#2f9e6e", key: "4" },
  { id: "hanging",  name: "Hanging processing",  color: "#8a5cc9", key: "5" },
  { id: "hangstore", name: "Hanging storage",    color: "#26a6c2", key: "6" },
  { id: "storage",  name: "Storage",             color: "#cf5f34", key: "7" },
  { id: "despatch", name: "Despatch",            color: "#c93a6a", key: "8" }
];
const Z = Object.fromEntries(ZONES.map(z => [z.id, z]));

/* =========================================================================
   Site elements (metres). Origin: floor, centre of footprint.
   ========================================================================= */
const M = {
  steel: std("#9aa3aa", { metalness: 0.6, roughness: 0.4 }),
  frame: std("#3d4a57", { metalness: 0.5, roughness: 0.5 }),
  benchTop: std("#222529", { metalness: 0.2, roughness: 0.5 }),   // benches are black
  benchFrame: std("#121417", { metalness: 0.4, roughness: 0.5 }),
  black: std("#1b1e21", { roughness: 0.5 }),
  screen: std("#33424f", { roughness: 0.2, metalness: 0.3, emissive: "#18242e" }),
  rackBlue: std("#2f5d9e", { metalness: 0.4, roughness: 0.5 }),
  rackOrange: std("#e2711d", { roughness: 0.5 }),
  rubber: std("#26292c", { roughness: 0.85 }),
  doorPanel: std("#8f9aa3", { metalness: 0.4, roughness: 0.45 }),
  leveller: std("#4a5056", { metalness: 0.5, roughness: 0.6 }),
  yellow: std("#f2b705", { roughness: 0.5 }),
  label: std("#f4f4f1", { roughness: 0.7 }),
  belt: std("#0d0f11", { roughness: 0.8 }),                         // matches the library conveyor
  convFrame: std("#5f6a73", { metalness: 0.5, roughness: 0.45 }),
  leg: std("#4b545b", { metalness: 0.5, roughness: 0.5 }),
  card: std("#93673e", { roughness: 0.85 }),                        // vendor sort bins (cardboard)
  cardDark: std("#7a5534", { roughness: 0.9 }),
  cardFill: std("#7d6a58", { roughness: 0.9 })
};
const STRIPE = canvasTex(64, 256, (g, w, h) => {
  g.fillStyle = "#f2b705"; g.fillRect(0, 0, w, h); g.fillStyle = "#16181b";
  for (let y = -w; y < h + w; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w); g.lineTo(w, y + w + 22); g.lineTo(0, y + 22); g.fill(); }
});
M.stripe = std("#ffffff", { map: STRIPE, roughness: 0.5 });
const GARMENT_COLOURS = ["#1f2a44", "#151617", "#e6dfcf", "#7a1f2b", "#5b6b3a", "#3d5a80", "#8a8d91", "#c7a27c"];
const garmentMats = {};

const SITE = {
  /* Pack bench: operator stands on the +Z side. */
  bench() {
    const g = new T.Group();
    g.add(bx(1.8, 0.04, 0.8, M.benchTop, 0, 0.88, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.05, 0.86, 0.05, M.benchFrame, sx * 0.85, 0.43, sz * 0.35));
    g.add(bx(1.72, 0.025, 0.7, M.benchTop, 0, 0.25, 0));
    for (const sx of [-1, 1]) g.add(bx(0.04, 0.72, 0.04, M.benchFrame, sx * 0.85, 1.26, -0.38));
    g.add(bx(1.8, 0.03, 0.3, M.benchTop, 0, 1.5, -0.25));
    g.add(bx(0.5, 0.31, 0.03, M.screen, 0.45, 1.2, -0.3));
    g.add(bx(0.04, 0.2, 0.04, M.black, 0.45, 0.98, -0.31));
    g.add(bx(0.14, 0.05, 0.09, M.black, -0.2, 0.925, 0.15));   // scanner
    return g;
  },
  /* Gravity chute: starts at the belt edge (z=0) and runs out along +Z to a
     wide tray spanning the benches it feeds. */
  chute(p) {
    const g = new T.Group(), L = p.L || 1.6, h1 = p.h1, h2 = p.h2, trayW = p.trayW;
    const ang = Math.atan2(h1 - h2, L), len = Math.hypot(L, h1 - h2);
    const slide = new T.Group();
    slide.add(bx(0.6, 0.02, len, M.steel));
    for (const sx of [-1, 1]) slide.add(bx(0.02, 0.12, len, M.steel, sx * 0.31, 0.06, 0));
    slide.rotation.x = ang; slide.position.set(0, (h1 + h2) / 2, L / 2); g.add(slide);
    g.add(bx(trayW, 0.025, 0.5, M.steel, 0, h2, L + 0.25));
    g.add(bx(trayW, 0.1, 0.02, M.yellow, 0, h2 + 0.05, L + 0.5));
    for (const sx of [-1, 1]) g.add(bx(0.02, 0.1, 0.5, M.steel, sx * trayW / 2, h2 + 0.05, L + 0.25));
    for (const sx of [-1, 1]) { g.add(bx(0.04, h2, 0.04, M.frame, sx * (trayW / 2 - 0.1), h2 / 2, L + 0.3)); g.add(bx(0.04, h1 - 0.1, 0.04, M.frame, sx * 0.27, (h1 - 0.1) / 2, 0.2)); }
    return g;
  },
  /* Vendor sort bin: open-fronted cardboard bulk bin (no pallet), front faces +Z with a
     low middle panel so items can be dropped in; contents rise with p.fill (0-1). */
  vendorBin(p) {
    const g = new T.Group(), W = 1.14, D = 0.94, H = 1.2, t = 0.02, f = p.fill || 0;
    g.add(bx(W, t, D, M.cardDark, 0, t / 2, 0));
    g.add(bx(W, H, t, M.card, 0, H / 2, -D / 2 + t / 2));
    for (const sx of [-1, 1]) {
      g.add(bx(t, H, D, M.card, sx * (W / 2 - t / 2), H / 2, 0));
      g.add(bx(0.24, H, t, M.card, sx * (W / 2 - 0.12), H / 2, D / 2 - t / 2));
    }
    g.add(bx(W - 0.48, 0.52, t, M.card, 0, 0.26, D / 2 - t / 2));
    if (f > 0) g.add(bx(W - 0.06, f * (H - 0.1), D - 0.06, M.cardFill, 0, t + f * (H - 0.1) / 2, 0));
    return g;
  },
  /* Status beacon pole: thin post with a base plate and a lamp housing on top. */
  ragPole(p) {
    const g = new T.Group(), h = p.h;
    g.add(bx(0.18, 0.02, 0.18, M.frame, 0, 0.01, 0));
    g.add(bx(0.045, h, 0.045, M.frame, 0, h / 2, 0));
    g.add(bx(0.13, 0.05, 0.13, M.black, 0, h + 0.025, 0));
    return g;
  },
  /* Curved belt section. Centre at origin, centreline radius p.r, running from
     angle p.a0 through p.angle (radians), point = (r cos a, r sin a) in X/Z. */
  curve(p) {
    const g = new T.Group(), n = Math.max(6, Math.round(Math.abs(p.angle) / (PI / 16))), w = p.w, h = p.h;
    const seg = (r, a, b, wd, ht, y, mat) => {
      const x1 = r * Math.cos(a), z1 = r * Math.sin(a), x2 = r * Math.cos(b), z2 = r * Math.sin(b);
      const m = bx(Math.hypot(x2 - x1, z2 - z1) + 0.02, ht, wd, mat, (x1 + x2) / 2, y, (z1 + z2) / 2);
      m.rotation.y = Math.atan2(-(z2 - z1), x2 - x1); g.add(m);
    };
    for (let i = 0; i < n; i++) {
      const a = p.a0 + p.angle * i / n, b = p.a0 + p.angle * (i + 1) / n;
      seg(p.r, a, b, w, 0.012, h - 0.006, M.belt);
      for (const s of [-1, 1]) { seg(p.r + s * (w / 2 + 0.02), a, b, 0.04, 0.13, h - 0.055, M.convFrame); seg(p.r + s * (w / 2 + 0.004), a, b, 0.008, 0.04, h + 0.055, M.yellow); }
    }
    for (let i = 0; i <= n; i += Math.max(2, Math.round(n / 4))) {
      const a = p.a0 + p.angle * i / n;
      for (const s of [-1, 1]) { const r = p.r + s * (w / 2 + 0.02); g.add(bx(0.05, h - 0.12, 0.05, M.leg, r * Math.cos(a), (h - 0.12) / 2, r * Math.sin(a))); }
    }
    return g;
  },
  /* Inclined belt running along +X from height h1 (x=0) to h2 (x=len). */
  incline(p) {
    const g = new T.Group(), L = p.len, w = p.w, ang = Math.atan2(p.h2 - p.h1, L), sl = Math.hypot(L, p.h2 - p.h1);
    const run = new T.Group();
    run.add(bx(sl, 0.012, w, M.belt, 0, -0.006, 0));
    for (const s of [-1, 1]) { run.add(bx(sl, 0.13, 0.04, M.convFrame, 0, -0.055, s * (w / 2 + 0.02))); run.add(bx(sl, 0.04, 0.008, M.yellow, 0, 0.055, s * (w / 2 + 0.004))); }
    run.rotation.z = ang; run.position.set(L / 2, (p.h1 + p.h2) / 2, 0); g.add(run);
    const nl = Math.max(2, Math.ceil(L / 2.5));
    for (let i = 0; i <= nl; i++) {
      const x = 0.2 + (L - 0.4) * i / nl, y = p.h1 + (p.h2 - p.h1) * x / L - 0.12;
      for (const s of [-1, 1]) g.add(bx(0.05, y, 0.05, M.leg, x, y / 2, s * (w / 2 + 0.02)));
    }
    return g;
  },
  /* Gravity roller conveyor section along X, rollers at 100 mm pitch. */
  roller(p) {
    const g = new T.Group(), L = p.len, w = 0.6, h = 0.75;
    for (const s of [-1, 1]) g.add(bx(L, 0.1, 0.04, M.leg, 0, h - 0.05, s * (w / 2 + 0.02)));
    for (let x = -L / 2 + 0.05; x < L / 2; x += 0.1) g.add(cy(0.024, w, M.steel, "z", x, h - 0.03, 0, 8));
    for (const x of [-L / 2 + 0.15, L / 2 - 0.15]) for (const s of [-1, 1]) g.add(bx(0.05, h - 0.1, 0.05, M.leg, x, (h - 0.1) / 2, s * (w / 2 + 0.02)));
    return g;
  },
  /* Low-poly closed tote for stacks on pallets and rollers (inside is never seen). */
  toteLow(p) {
    const c = { black: "#141618", red: "#c4272f", pink: "#ec72ab" }[p.colour] || "#141618";
    garmentMats["tote" + c] = garmentMats["tote" + c] || std(c, { roughness: 0.5 });
    const m = garmentMats["tote" + c], g = new T.Group();
    g.add(bx(0.58, 0.284, 0.38, m, 0, 0.142, 0));
    g.add(bx(0.624, 0.016, 0.424, m, 0, 0.292, 0));
    for (const s of [-1, 1]) g.add(bx(0.012, 0.035, 0.12, M.black, s * 0.291, 0.24, 0));
    return g;
  },
  /* Low-poly bagged parcel for the layout (the library bag is ~3,000 triangles,
     too heavy for thousands of copies). Same sizes and colours. */
  bagLow(p) {
    const S = { small: [0.35, 0.25, 0.06], medium: [0.45, 0.35, 0.1] }[p.size], [L, W, Hh] = S;
    const geo = new T.BoxGeometry(1, 1, 1, 6, 1, 4), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i) * 2, nz = pos.getZ(i) * 2, top = pos.getY(i) > 0;
      const f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(nx), 4)), 0.55) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(nz), 4)), 0.55);
      pos.setXYZ(i, nx * L / 2, top ? 0.002 + (Hh - 0.002) * f : 0.004 * f, nz * W / 2);
    }
    geo.computeVertexNormals();
    garmentMats["bag" + p.colour] = garmentMats["bag" + p.colour] || std(p.colour === "white" ? "#dfe2e4" : "#5a6167", { roughness: 0.55 });
    const g = new T.Group(); g.add(new T.Mesh(geo, garmentMats["bag" + p.colour]));
    g.add(bx(Math.min(0.15, L * 0.4), 0.002, Math.min(0.1, W * 0.3), M.label, L * 0.08, Hh + 0.001, W * 0.06));
    return g;
  },
  /* One bay of pallet racking, 2.7 m wide x 1.1 m deep. Beam tops at p.levels. */
  rack(p) {
    const g = new T.Group(), H = p.height;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.08, H, 0.08, M.rackBlue, sx * 1.35, H / 2, sz * 0.55));
    for (const sx of [-1, 1]) {
      for (const y of [0.3, H / 2, H - 0.15]) g.add(bx(0.04, 0.04, 1.1, M.rackBlue, sx * 1.35, y, 0));
      const d = bx(0.03, Math.hypot(1.1, H / 2 - 0.3), 0.03, M.rackBlue, sx * 1.35, (H / 2 + 0.3) / 2, 0);
      d.rotation.x = Math.atan2(1.1, H / 2 - 0.3); g.add(d);
    }
    for (const y of p.levels) for (const sz of [-1, 1]) g.add(bx(2.62, 0.12, 0.05, M.rackOrange, 0, y - 0.06, sz * 0.55));
    return g;
  },
  /* 3 m section of garment rail at 2.3 m. */
  rail() {
    const g = new T.Group();
    g.add(cy(0.022, 3.0, M.steel, "x", 0, 2.3, 0));
    for (const sx of [-1, 1]) {
      g.add(bx(0.06, 2.36, 0.06, M.frame, sx * 1.5, 1.18, 0));
      g.add(bx(0.3, 0.012, 0.3, M.frame, sx * 1.5, 0.006, 0));
    }
    return g;
  },
  /* Garment on a hanger, hanging off a rail at 2.3 m. Thin along X (the rail). */
  garment(p) {
    const g = new T.Group();
    garmentMats[p.colour] = garmentMats[p.colour] || std(p.colour, { roughness: 0.85 });
    g.add(bx(0.01, 0.08, 0.01, M.steel, 0, 2.27, 0));
    g.add(bx(0.015, 0.02, 0.42, M.black, 0, 2.22, 0));
    g.add(bx(0.05, 0.9, 0.44, garmentMats[p.colour], 0, 1.76, 0));
    return g;
  },
  /* Dock door portal in the south wall; outside faces +Z. */
  door(p) {
    const g = new T.Group(), w = p.w, h = p.h;
    for (const sx of [-1, 1]) g.add(bx(0.3, h + 0.5, 0.35, M.stripe, sx * (w / 2 + 0.15), (h + 0.5) / 2, 0));
    g.add(bx(w + 0.6, 0.5, 0.35, M.frame, 0, h + 0.25, 0));
    g.add(cy(0.24, w, M.doorPanel, "x", 0, h - 0.05, -0.25));
    g.add(bx(w, h * 0.4, 0.05, M.doorPanel, 0, h - h * 0.2, 0.05));
    for (let i = 1; i < 6; i++) g.add(bx(w, 0.015, 0.06, M.frame, 0, h - i * h * 0.4 / 6, 0.06));
    g.add(bx(w - 0.2, 0.05, 2.2, M.leveller, 0, 0.025, -1.3));
    for (const sx of [-1, 1]) g.add(bx(0.25, 0.4, 0.15, M.rubber, sx * (w / 2 - 0.35), 1.15, 0.25));
    const sign = new T.Mesh(new T.PlaneGeometry(1.4, 0.4), std("#ffffff", { map: canvasTex(280, 80, (c, cw, ch) => {
      c.fillStyle = p.kind === "in" ? "#3b7fc4" : "#c93a6a"; c.fillRect(0, 0, cw, ch);
      c.fillStyle = "#fff"; c.font = "800 44px Archivo, Arial, sans-serif"; c.textBaseline = "middle"; c.fillText("D" + p.n, 14, ch / 2 + 2);
      c.font = "600 22px Inter, Arial, sans-serif"; c.textAlign = "right"; c.fillText(p.kind === "in" ? "INBOUND" : "DESPATCH", cw - 12, ch / 2 + 1);
    }), roughness: 0.6 }));
    sign.position.set(0, h + 0.25, 0.18); g.add(sign);
    return g;
  }
};

/* =========================================================================
   Instancing: each element variant is flattened to one geometry per
   material, then drawn as InstancedMesh per zone.
   ========================================================================= */
const templates = new Map(), ticks = [];
function sliceGeo(g, start, count) {
  const out = new T.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes))
    out.setAttribute(name, new T.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  return out;
}
function mergeGeos(gs) {
  let n = 0; for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of gs) {
    const a = g.attributes, c = a.position.count;
    pos.set(a.position.array, o * 3);
    if (a.normal) nor.set(a.normal.array, o * 3);
    if (a.uv) uv.set(a.uv.array, o * 2);
    o += c;
  }
  const m = new T.BufferGeometry();
  m.setAttribute("position", new T.BufferAttribute(pos, 3));
  m.setAttribute("normal", new T.BufferAttribute(nor, 3));
  m.setAttribute("uv", new T.BufferAttribute(uv, 2));
  return m;
}
function template(key, p = {}) {
  const id = key + JSON.stringify(p);
  if (templates.has(id)) return templates.get(id);
  const obj = SITE[key] ? SITE[key](p) : ASC.make(key, p);
  obj.updateMatrixWorld(true);
  const byMat = new Map();
  const add = (mat, g) => { if (!byMat.has(mat)) byMat.set(mat, []); byMat.get(mat).push(g); };
  obj.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (Array.isArray(o.material)) {
      if (g.groups.length) for (const gr of g.groups) add(o.material[gr.materialIndex], sliceGeo(g, gr.start, gr.count));
      else add(o.material[0], g);
    } else add(o.material, g);
  });
  const t = { id, parts: [...byMat].map(([mat, gs]) => ({ mat, geo: mergeGeos(gs) })) };
  if (obj.userData.tick) ticks.push(obj.userData.tick);
  templates.set(id, t);
  return t;
}

const world = new T.Group();
const zoneGroups = {}, zoneMats = {}, zoneMatCache = new Map(), buckets = new Map(), counts = {};
ZONES.forEach(z => { zoneGroups[z.id] = new T.Group(); zoneMats[z.id] = []; counts[z.id] = {}; world.add(zoneGroups[z.id]); });
function zoneMat(zone, mat) {
  const k = zone + mat.uuid;
  if (!zoneMatCache.has(k)) {
    const m = mat.clone();
    zoneMatCache.set(k, m);
    zoneMats[zone].push({ mat: m, color: m.color.clone(), map: m.map, emissive: m.emissive ? m.emissive.clone() : null });
  }
  return zoneMatCache.get(k);
}
const _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(1, 1, 1);
function put(zone, key, p, x, y, z, ry = 0) {
  const t = template(key, p), k = zone + "|" + t.id;
  if (!buckets.has(k)) buckets.set(k, { zone, t, list: [] });
  _q.setFromEuler(_e.set(0, ry, 0));
  const list = buckets.get(k).list;
  list.push(new T.Matrix4().compose(new T.Vector3(x, y, z), _q, _s));
  if (collecting) collecting.push({ k, i: list.length - 1 });
  counts[zone][key] = (counts[zone][key] || 0) + 1;
}
/* Group the instances placed between beginItem() and endItem() so one item
   (a cage and everything in it) can be lifted as a unit later. */
let collecting = null;
const beginItem = () => { collecting = []; };
const endItem = () => { const c = collecting; collecting = null; return c; };
function addStatic(zone, mesh) {
  mesh.material = zoneMat(zone, mesh.material);
  mesh.receiveShadow = true;
  zoneGroups[zone].add(mesh);
}
function flushInstances() {
  for (const b of buckets.values()) for (const part of b.t.parts) {
    const { zone, t, list } = b;
    const im = new T.InstancedMesh(part.geo, zoneMat(zone, part.mat), list.length);
    (b.meshes = b.meshes || []).push(im);
    im.userData.tid = t.id.slice(0, 40);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;       // r147 has no per-instance bounds
    zoneGroups[zone].add(im);
  }
}
function floorPaint(zone, w, d, x, z, color, map) {
  const m = new T.Mesh(new T.PlaneGeometry(w, d), std(color, { map: map || null, roughness: 0.8 }));
  m.rotation.x = -PI / 2; m.position.set(x, 0.006, z);
  addStatic(zone, m);
}

/* ---------- Load helpers ---------- */
const H = { tote: 0.3, parcelS: 0.16, parcelM: 0.46, os: 0.6, bagS: 0.06, bagM: 0.1 };
const TOTES = ["black", "red", "pink"];
function loose(zone, kind, x, y, z, ry = 0) {
  if (kind === "tote") put(zone, "tote", { colour: pick(TOTES) }, x, y, z, ry);
  else if (kind === "parcelS") put(zone, "parcel", { size: "small" }, x, y, z, ry);
  else if (kind === "parcelM") put(zone, "parcel", { size: "medium" }, x, y, z, ry);
  else if (kind === "os") put(zone, "parcel", { size: "oversized" }, x, y, z, ry);
  else if (kind === "bagS") put(zone, "bagLow", { size: "small", colour: R() < 0.6 ? "grey" : "white" }, x, y, z, ry);
  else if (kind === "bagM") put(zone, "bagLow", { size: "medium", colour: R() < 0.6 ? "grey" : "white" }, x, y, z, ry);
}
const rot = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c]; };
/* A UK pallet (1.2 x 1.0) with goods stacked in layers, up to maxH tall. */
function palletLoad(zone, x, y, z, ry, kind, maxH) {
  put(zone, "pallet", { type: "uk" }, x, y, z, ry);
  const at = rot(x, z, ry);
  const grid = { tote: [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]], parcelM: [[-0.305, -0.23], [0.305, -0.23], [-0.305, 0.23], [0.305, 0.23]],
                 parcelS: [[-0.23, -0.19], [0.23, -0.19], [-0.23, 0.19], [0.23, 0.19]], bagM: [[-0.23, -0.19], [0.23, -0.19], [-0.23, 0.19], [0.23, 0.19]], os: [[0, 0]] }[kind];
  const h = H[kind], layers = Math.max(1, Math.floor(maxH / h)), full = Math.max(1, Math.round(layers * (0.45 + R() * 0.55)));
  let top = y + 0.144;
  for (let l = 0; l < full; l++) {
    const n = l === full - 1 ? 1 + Math.floor(R() * grid.length) : grid.length;
    const colour = pick(TOTES);
    for (let i = 0; i < n; i++) {
      const [px, pz] = at(grid[i][0], grid[i][1]), jit = kind === "bagM" ? (R() - 0.5) * 0.3 : 0;
      if (kind === "tote") put(zone, "toteLow", { colour }, px, top, pz, ry);
      else loose(zone, kind, px, top, pz, ry + jit);
    }
    top += h;
  }
}
/* Despatch pallet: exactly `count` totes, 4 per layer (24 = 6 layers, 1.94 m). */
function totePallet(zone, x, z, ry, colour, count) {
  put(zone, "pallet", { type: "uk" }, x, 0, z, ry);
  const at = rot(x, z, ry), grid = [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]];
  for (let i = 0; i < count; i++) {
    const [px, pz] = at(grid[i % 4][0], grid[i % 4][1]);
    put(zone, "toteLow", { colour }, px, 0.144 + Math.floor(i / 4) * 0.3, pz, ry);
  }
  return 0.144 + Math.ceil(count / 4) * 0.3 + 0.01;
}
/* Roll cage with some parcels and bags inside. Gates face +Z rotated by ry. */
function loadedCage(zone, x, z, ry, fill = R()) {
  put(zone, "cage", {}, x, 0, z, ry);
  const at = rot(x, z, ry);
  let y = 0.165;
  const layers = Math.floor(fill * 7);
  for (let l = 0; l < layers; l++) {
    const [ax, az] = at(-0.12, 0.14), [bx_, bz] = at(0.17, -0.2);
    loose(zone, "parcelS", ax, y, az, ry + PI / 2);
    loose(zone, R() < 0.5 ? "bagS" : "bagM", bx_, y, bz, ry + PI / 2 + (R() - 0.5) * 0.4);
    y += 0.17;
  }
}
/* Bench plus what is sitting on it. */
function dressedBench(zone, x, z, ry, style) {
  put(zone, "bench", {}, x, 0, z, ry);
  const at = rot(x, z, ry), top = 0.9;
  let [px, pz] = at(-0.5, -0.05);
  if (R() < 0.85) put(zone, "tote", { colour: style === "pack" ? pick(["black", "red"]) : pick(TOTES) }, px, top, pz, ry);
  [px, pz] = at(0.35, 0.12);
  const k = R();
  if (style === "hanging") loose(zone, "bagM", px, top, pz, ry + 0.2);
  else if (k < 0.4) loose(zone, "parcelS", px, top, pz, ry + (R() - 0.5) * 0.4);
  else if (k < 0.75) loose(zone, pick(["bagS", "bagM"]), px, top, pz, ry + (R() - 0.5) * 0.6);
  [px, pz] = at(0, 0);
  if (R() < 0.6) put(zone, "tote", { colour: "black" }, px, 0.265, pz, ry);
}
/* Garment rail run of `len` metres along X at z, filled in clusters. */
function railRun(zone, x0, len, z, fill) {
  const nSec = Math.ceil(len / 3); len = nSec * 3;
  for (let s = 0; s < nSec; s++) put(zone, "rail", {}, x0 + 1.5 + s * 3, 0, z);
  let on = R() < fill, n = 0;
  for (let x = x0 + 0.15; x < x0 + len - 0.15; x += 0.13) {
    if (R() < 0.06) on = R() < fill;
    if (!on) continue;
    put(zone, "garment", { colour: pick(GARMENT_COLOURS) }, x, 0, z + (R() - 0.5) * 0.03, (R() - 0.5) * 0.12); n++;
  }
  return n;
}

/* Things the pointer can hover: { kind, rec, zone, x, y, z, w, h, d } in building coordinates. */
const hoverables = [];
const DATA = Object.assign({ inboundCages: [], despatchPallets: [], benchOutput: [], routes: [] }, window.ASC_DATA || {});
DATA.stock = Object.assign({ vendors: [] }, DATA.stock);
DATA.stock.racking = Object.assign({ pallets: [] }, DATA.stock.racking);
DATA.stock.hanging = Object.assign({ garments: [] }, DATA.stock.hanging);
/* Aged flags (Jack, 4 Dec): inbound cages waiting over 6 h, despatch pallets over 10 h get a
   red marker above them in 3D, an age row on their cards, and Smart insights. */
const AGE_LIMIT = { cage: 6, pallet: 10 };
const ageOf = t => t ? (new Date(DATA.asOf || Date.now()) - new Date(t)) / 36e5 : 0;
const itemAge = (kind, r) => kind === "cage" ? ageOf(r.deliveredAt) : kind === "pallet" ? ageOf(r.builtAt) : 0;
const isAged = (kind, r) => AGE_LIMIT[kind] != null && itemAge(kind, r) > AGE_LIMIT[kind];
const AGED_MARKS = [];
const BENCH_DATA = Object.fromEntries(DATA.benchOutput.map(b => [String(b.bench), b]));
/* Chute RAG status: green open, amber nearly full, red closed. Unlisted chutes are open. */
const RAG = { open: { c: "#2fd27a", label: "Open" }, full: { c: "#f2a93b", label: "Nearly full" }, closed: { c: "#f0566b", label: "Closed" } };
const RAG_POLE = 3.1, CHUTE_LAMPS = [];
const CHUTE_DATA = {};
for (let n = 1; n <= C.conveyor.chutes; n++) {
  const s = (DATA.chutes || []).find(c => +c.chute === n) || { chute: n, status: "open" };
  const st = RAG[s.status] ? s.status : "open";
  const fill = st === "closed" ? 100 : Math.max(0, Math.min(100, +(s.fill ?? (DATA.chuteFill || {})[n] ?? 0)));
  CHUTE_DATA[n] = { ...s, status: st, fill, benches: DATA.benchOutput.filter(b => +b.chute === n) };
}

/* =========================================================================
   Layout (Jack's remap, 25 Nov):
     west wall (all bay doors) | middle                      | east
     Inbound (north)           | Hanging processing (north)  | Hanging storage (north)
                               | Conveyor processing         | Manual processing
     Despatch (south)          | Racking storage (south)     |
   Sizes come from the config counts.
   ========================================================================= */
const D = C.bayDoors, CV = C.conveyor, DS = C.despatch, IN = C.inbound, MN = C.manual, HG = C.hanging, ST = C.storage;
const doorsIn = Math.min(D.inbound, D.count), doorsOut = Math.max(0, D.count - doorsIn);

/* Conveyor: induction belt → 180° turn → incline → elevated loop sorter; chutes
   off both straights to pack benches; floor roller takeaway to a palletising comb. */
const perSide = [Math.ceil(CV.chutes / 2), Math.floor(CV.chutes / 2)];
const loopR = 1.3, loopLen = perSide[0] * CV.chuteSpacing + 2;
const chuteRun = 2.4;
const edgeOff = loopR + CV.beltWidth / 2 + 0.06;
const benchPairs = Math.ceil(CV.benchesPerChute / 2);                      // benches stand back to back in pairs
const benchOff = edgeOff + chuteRun + 0.5 + 0.9;                          // loop centre → first bench pair centre
const takeOff = benchOff + (benchPairs - 1) * 1.9 + 0.9 + 1.2 + 0.35;
const turnR = 2.5;
const convW = 1 + 2 * turnR + CV.inclineLength + loopR + loopLen + loopR + 3;

const inLane = 1.25, inSlot = 0.88, inApron = 4.5;            // inbound cage lanes run east from the west wall
const dsLane = 1.5, dsSlot = 1.35, dsApron = 5;               // despatch pallet lanes, same direction
const rackDepth = 1.1, rackB2B = 0.1, rackAisle = 3.2, rackWallAisle = 2.0;   // back-to-back pairs of rack rows
const rackPairs = Math.ceil(ST.rackRows / 2), bayW = 2.75;
const margin = 1.5, gapX = 4, gapZ = 3;
const VS = (window.ASC_DATA && window.ASC_DATA.vendorSort) || { bins: [], hours: [] };
/* Vendor list (real, from Jack): brand -> supplier, status, category, annual returns. */
const VMETA = new Map(((window.ASC_DATA && window.ASC_DATA.vendors) || []).map(v => [v.brand, v]));
const vCat = v => v ? (v.master === v.category ? v.category : `${v.master} · ${v.category}`) : null;
const vBrands = b => b.brands ? b.brands.length : b.vendor ? 1 : 0;
const VS_BIN = 1.0, VS_LABEL = 0.7, VS_AISLE = 2.8, VS_EDGE = 0.9, VS_PITCH = 1.4, VS_WALK = 2.0;   // three long rows of bins and an end row

const bay0 = Math.max(1, Math.min(ST.bays, ST.firstShownBay || 1)), shownBays = ST.bays - bay0 + 1;   // bays drawn in 3D
const midW0 = Math.max(convW, 20);
const dims = {
  inbound:  { w: inApron + IN.cagesPerLane * inSlot + 1.5, d: Math.max(IN.lanes * inLane + 2, doorsIn * 5.5) },
  despatch: { w: dsApron + DS.palletsPerLine * dsSlot + 1.5, d: Math.max(DS.lines * dsLane + 2, doorsOut * 5.5) },
  hangProc: { w: midW0, d: 3 + HG.rails * 1.8 + 1 },
  conveyor: { w: convW, d: takeOff * 2 + 1.5 },
  vendor:   { w: midW0, d: VS_EDGE * 2 + VS_BIN * 3 + (VS_LABEL + VS_AISLE) * 2 },
  storage:  { w: shownBays * bayW + 2, d: rackWallAisle * 2 + rackPairs * (rackDepth * 2 + rackB2B) + (rackPairs - 1) * rackAisle },
  hangStor: { w: HG.storageRailLength + 4, d: HG.storageRails * 1.1 + 2 },
  manual:   { w: MN.benchesPerRow * 2.5 + 6, d: MN.rows * 3.4 + 3 }
};
const westW = Math.max(dims.inbound.w, dims.despatch.w), midW = midW0, eastW = Math.max(dims.hangStor.w, dims.manual.w);
const BW = margin + westW + gapX + midW + gapX + eastW + margin;
const BD = margin * 2 + Math.max(dims.inbound.d + gapZ + dims.despatch.d,
                                 dims.hangProc.d + dims.conveyor.d + Math.max(dims.vendor.d, dims.storage.d) + gapZ * 2,
                                 dims.hangStor.d + dims.manual.d + gapZ);
const xW = margin, xM = xW + westW + gapX, xE = xM + midW + gapX;
const zN = -BD + margin, zS = -margin;                          // usable north and south edges
const R_ = (x0, w, z0, d) => ({ x0, x1: x0 + w, z0, z1: z0 + d });
const AREAS = {
  inbound:  R_(xW, westW, zN, dims.inbound.d),
  despatch: R_(xW, westW, zS - dims.despatch.d, dims.despatch.d),
  hangProc: R_(xM, midW, zN, dims.hangProc.d),
  storage:  R_(xM + midW - dims.storage.w, dims.storage.w, zS - Math.max(dims.vendor.d, dims.storage.d), Math.max(dims.vendor.d, dims.storage.d)),   // east of vendor sort
  hangStor: R_(xE, eastW, zN, dims.hangStor.d),
  manual:   R_(xE, eastW, zN + dims.hangStor.d + gapZ, zS - (zN + dims.hangStor.d + gapZ))
};
// vendor sort sits just north of the racking, its west edge in line with the start of the conveyor
// (Jack, 4 Dec); the area is only as wide as the bins.
const VS_ROWS = (() => { const n = k => VS.bins.filter(b => (b.location || "").slice(3, 4) === k).length;
  const per = Math.max(n("A"), n("B"), n("C")), rowLen = per * VS_PITCH;
  return { per, rowLen, runW: rowLen + 0.8 + VS_BIN }; })();
{
  const convX0 = xM + (midW - convW) / 2 + 1;      // west end of the induction turn
  AREAS.vendor = R_(convX0 - 1, VS_ROWS.runW + 2, AREAS.storage.z0, AREAS.storage.z1 - AREAS.storage.z0);   // same band as the racking
}
{
  const top = AREAS.hangProc.z1 + gapZ, bot = Math.min(AREAS.vendor.z0, AREAS.storage.z0) - gapZ, d = Math.max(dims.conveyor.d, bot - top);
  AREAS.conveyor = R_(xM, midW, top, d);
}
const rects = {
  inbound: [AREAS.inbound], despatch: [AREAS.despatch], conveyor: [AREAS.conveyor],
  vendor: [AREAS.vendor], manual: [AREAS.manual], hanging: [AREAS.hangProc], hangstore: [AREAS.hangStor], storage: [AREAS.storage]
};
/* Door centres along the west wall (z), inbound doors first. */
const doorZ = [];
for (let i = 0; i < doorsIn; i++) doorZ.push(AREAS.inbound.z0 + (i + 0.5) * (AREAS.inbound.z1 - AREAS.inbound.z0) / doorsIn);
for (let i = 0; i < doorsOut; i++) doorZ.push(AREAS.despatch.z0 + (i + 0.5) * (AREAS.despatch.z1 - AREAS.despatch.z0) / doorsOut);

function fmtTime(s) { const d = new Date(s); return isNaN(d) ? s : d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }

/* ---------- Inbound: roll cages only, lanes running in from the doors ---------- */
function buildInbound() {
  const r = AREAS.inbound, z = "inbound";
  for (let i = 0; i < doorsIn; i++) put(z, "door", { w: D.width, h: D.height, n: i + 1, kind: "in" }, 0, 0, doorZ[i], -PI / 2);
  const laneX0 = r.x0 + inApron, laneLen = IN.cagesPerLane * inSlot + 0.3, lz0 = (r.z0 + r.z1) / 2 - IN.lanes * inLane / 2;
  for (let i = 0; i <= IN.lanes; i++) floorPaint(z, laneLen, 0.05, laneX0 + laneLen / 2, lz0 + i * inLane, "#f2b705");
  const cap = IN.lanes * IN.cagesPerLane, cages = DATA.inboundCages.slice(0, cap);
  cages.forEach((rec, i) => {
    const lane = Math.floor(i / IN.cagesPerLane), k = i % IN.cagesPerLane;
    const x = laneX0 + 0.15 + (k + 0.5) * inSlot, zz = lz0 + (lane + 0.5) * inLane;
    beginItem();
    loadedCage(z, x, zz, -PI / 2, 0.35 + R() * 0.65);           // gates face the doors
    hoverables.push({ kind: "cage", rec, zone: z, x, y: 0.85, z: zz, w: 0.86, h: 1.72, d: 0.76, parts: endItem(), lift: true });
    if (isAged("cage", rec)) AGED_MARKS.push({ zone: z, x, y: 1.72, z: zz, s: 0.5, hi: hoverables.length - 1 });   // smaller over cages (Jack, 4 Dec)
  });
  return [["Bay doors", doorsIn], ["Cages in", cages.length], ["Cage spaces", cap], ["Lanes", IN.lanes], ["Aged over " + AGE_LIMIT.cage + "h", cages.filter(c => isAged("cage", c)).length]];
}

/* ---------- Conveyor processing ---------- */
function buildConveyor() {
  const r = AREAS.conveyor, z = "conveyor", zc = (r.z0 + r.z1) / 2, Hs = CV.sorterHeight, Hi = CV.inductHeight, bw = CV.beltWidth;
  const belt = (len, h) => ({ length: Math.round(len * 1000), belt: String(Math.round(bw * 1000)), height: Math.round(h * 1000), running: CV.animateBelts && !reduceMotion ? "on" : "off" });
  const curve = (cx, cz, rad, a0, angle, h) => put(z, "curve", { r: rad, a0, angle, w: bw, h }, cx, 0, cz);
  const x00 = r.x0 + (r.x1 - r.x0 - convW) / 2;
  const xi0 = x00 + 1 + turnR, xi1 = xi0 + CV.inclineLength;
  const lx0 = xi1 + loopR, lx1 = lx0 + loopLen;
  const zSo = zc + loopR, zNo = zc - loopR, zInd = zc - 2 * turnR;      // induction on the north side, nearest inbound
  const indLen = Math.min(CV.inductLength, lx0 - xi0 - 0.5);
  put(z, "conveyor", belt(indLen, Hi), xi0 + indLen / 2, 0, zInd);
  let cages = 0;
  for (let i = 0; i < Math.floor(indLen / 1.6); i++) { loadedCage(z, xi0 + 0.9 + i * 1.6, zInd - 1.5, 0, 0.4 + R() * 0.6); cages++; }
  for (let x = xi0 + 0.6; x < xi0 + indLen - 0.4; x += 1 + R() * 1.6) loose(z, pick(["parcelS", "bagS", "bagM"]), x, Hi, zInd, (R() - 0.5) * 0.4);
  curve(xi0, zc - turnR, turnR, PI / 2, PI, Hi);
  put(z, "incline", { len: CV.inclineLength, h1: Hi, h2: Hs, w: bw }, xi0, 0, zc);
  const nSec = Math.max(1, Math.round(loopLen / CV.sectionLength)), secL = loopLen / nSec;
  for (let i = 0; i < nSec; i++) for (const zz of [zSo, zNo]) put(z, "conveyor", belt(secL, Hs), lx0 + (i + 0.5) * secL, 0, zz);
  curve(lx0, zc, loopR, PI / 2, PI, Hs);
  curve(lx1, zc, loopR, -PI / 2, PI, Hs);
  for (const zz of [zSo, zNo]) for (let x = lx0 + 0.6; x < lx1 - 0.6; x += 1.4 + R() * 2.4) loose(z, pick(["parcelS", "bagS", "bagM", "parcelS"]), x, Hs, zz, (R() - 0.5) * 0.3);
  const nb = CV.benchesPerChute, trayW = 1.0;
  let chutes = 0, benches = 0;
  [1, -1].forEach((side, si) => {
    for (let k = 0; k < perSide[si]; k++) {
      const x = lx0 + 1 + (k + 0.5) * CV.chuteSpacing, ry = side > 0 ? 0 : PI, edge = zc + side * edgeOff;
      put(z, "chute", { L: chuteRun, h1: Hs - 0.02, h2: 0.86, trayW }, x, 0, edge, ry); chutes++;
      { // RAG beacon on a pole at the tray end of the chute (Jack, 1 Dec)
        const n = si * perSide[0] + k + 1, px = x + trayW / 2 + 0.12, pz = edge + side * (chuteRun + 0.45);
        put(z, "ragPole", { h: RAG_POLE }, px, 0, pz);
        const rec = CHUTE_DATA[n];
        CHUTE_LAMPS.push({ n, x: px, z: pz, rec });
        hoverables.push({ kind: "chute", rec, zone: z, x: px, y: RAG_POLE / 2 + 0.2, z: pz, w: 0.5, h: RAG_POLE + 0.4, d: 0.5, lift: false });
      }
      for (let j = 0; j < nb; j++) {
        // back to back along the chute line: bench A faces west, bench B east, operators either side
        const face = j % 2 ? 1 : -1, bxp = x + face * 0.42, bzp = zc + side * (benchOff + Math.floor(j / 2) * 1.9);
        const id = (si * perSide[0] + k + 1) + String.fromCharCode(65 + j);
        dressedBench(z, bxp, bzp, face * PI / 2, "pack"); benches++;
        const rec = BENCH_DATA[id] || { bench: id, missing: true };
        hoverables.push({ kind: "bench", rec, zone: z, x: bxp, y: 0.8, z: bzp, w: 0.86, h: 1.6, d: 1.86, lift: false });
      }
      if (R() < 0.7) loose(z, pick(["parcelS", "bagS", "bagM"]), x + (R() - 0.5) * trayW * 0.6, 0.875, edge + side * (chuteRun + 0.25), R() * PI);
    }
  });
  const tx0 = lx0 + 0.3, tx1 = lx1 + loopR + 2, rl = 3;
  const rollerRun = (xa, xb, zz, ry, totes) => {
    const n = Math.max(1, Math.round(Math.abs(xb - xa) / rl)), L = Math.abs(xb - xa) / n;
    for (let i = 0; i < n; i++) {
      const t = xa + Math.sign(xb - xa) * (i + 0.5) * L;
      const [px, pz] = ry ? [zz, t] : [t, zz];
      put(z, "roller", { len: +L.toFixed(3) }, px, 0, pz, ry);
    }
    if (totes) for (let t = Math.min(xa, xb) + 0.5; t < Math.max(xa, xb) - 0.5; t += 0.8 + R() * 2.5) { const [px, pz] = ry ? [zz, t] : [t, zz]; put(z, "toteLow", { colour: pick(TOTES) }, px, 0.75, pz, ry ? 0 : PI / 2); }
  };
  /* Tote out (Jack, 25 Nov): sits in the south-west corner of the zone, facing despatch.
     Flow: north takeaway runs east, drops down the east end, the south takeaway runs
     west to a manifold, and spurs run west towards despatch with a pallet at each end. */
  const zT = zc + takeOff, spurLen = 5, mx = x00 + 1 + 1.3 + spurLen + 0.35;
  const pitch = Math.min(2.0, (takeOff - 1.6) / Math.max(1, CV.combSpurs));
  rollerRun(tx0, tx1, zc - takeOff, 0, true);
  rollerRun(zc - takeOff + 0.35, zT - 0.35, tx1 + 0.35, PI / 2, true);
  rollerRun(mx - 0.35, tx1 + 0.7, zT, 0, true);
  rollerRun(zT - 0.35, zT - 0.35 - pitch * (CV.combSpurs - 0.5), mx, PI / 2, true);
  let pallets = 0;
  for (let s = 0; s < CV.combSpurs; s++) {
    const sz = zT - 0.35 - pitch * (s + 0.5);
    rollerRun(mx - 0.35, mx - 0.35 - spurLen, sz, 0, true);
    if (R() < 0.85) { palletLoad(z, mx - 0.35 - spurLen - 0.75, 0, sz, 0, "tote", 1.4); pallets++; }
  }
  const loopLength = Math.round(2 * loopLen + 2 * PI * loopR);
  const rag = Object.values(CHUTE_DATA).reduce((o, c) => (o[c.status]++, o), { open: 0, full: 0, closed: 0 });
  return [["Chutes open", rag.open + rag.full], ["Chutes closed", rag.closed], ["Pack benches", benches], ["Sorter loop", loopLength + " m"]];
}

/* ---------- Despatch: pallets of 24 totes in lanes off the west-wall doors ---------- */
/* ---------- Vendor sort: dropship returns sorted into one cardboard bin per vendor ----------
   Two rows face a central aisle (row A north, row B south), split by a cross aisle. Each bin
   sits on a pallet with a floor label in front and a "how busy" bar above it. */
const VBIN_LAMPS = [], VS_BAR_W = 1.1;
const vsBusyCol = v => v >= 0.85 ? "#f2a93b" : v >= 0.45 ? "#4f86ff" : "#7d8fb3";
function setVsRange(k, quiet) {
  if (!VS_RANGES[k]) return;
  vsRange = k;
  if (!quiet) { try { localStorage.setItem("asc-vs-range", k); } catch (e) {} }
  const of = VS_RANGES[k].of, max = vsMax(k);
  for (const L of VBIN_LAMPS) {
    if (!L.fill) continue;
    const v = of(L.b) / max;
    L.fill.visible = v > 0;
    // fill overhangs the track ends by 8 mm so no faces are coplanar (they z-fought and flickered)
    const fl = VS_BAR_W * Math.max(0.06, v) + 0.016;
    L.fill.scale.set(fl, 1.2, 1.2); L.fill.position.x = -VS_BAR_W / 2 - 0.008 + fl / 2;
    L.fill.material.color.set(vsBusyCol(v)).convertSRGBToLinear();
  }
  if (!quiet) invalidate();
}
const vsLabelTex = canvasTex(128, 80, (g, w, h) => {
  g.fillStyle = "#121417"; g.fillRect(0, 0, w, h); g.fillStyle = "#f4f4f1"; g.fillRect(8, 8, w - 16, h - 16);
  g.fillStyle = "#2a2d31"; g.fillRect(16, 18, 34, 10); g.fillRect(16, 36, w - 32, 6); g.fillRect(16, 50, w - 52, 6);
});
const vsBusy = b => (b.hourly && b.hourly.length > 1 ? b.hourly[b.hourly.length - 2] : 0);   // last full hour
/* Busy-bar range (Jack, 4 Dec): last hour, today or the last 7 days; default 7 days, remembered per viewer. */
const VS_RANGES = { hour: { label: "Last hour", of: vsBusy }, today: { label: "Today", of: b => b.unitsToday || 0 }, week: { label: "7 days", of: b => (b.daily || []).reduce((a, v) => a + (+v || 0), 0) } };
let vsRange = "week";
try { const v = localStorage.getItem("asc-vs-range"); if (VS_RANGES[v]) vsRange = v; } catch (e) {}
const vsMax = k => Math.max(1, ...VS.bins.map(VS_RANGES[k].of));
const vsLevel = (b, k = vsRange) => { const v = VS_RANGES[k].of(b), m = vsMax(k); return v >= 0.85 * m ? "Very busy" : v >= 0.45 * m ? "Busy" : v > 0 ? "Quiet" : "Idle"; };
/* ---------- Vendor slots and smart shuffle (Jack, 4 Dec) ----------
   VS_SLOTS are the fixed floor locations. Each bin (one per vendor, plus spares) can sit in any slot;
   the location -> vendor map is saved per viewer and can be edited in the panel. Smart shuffle previews
   the busiest vendors over the last 7 days in the slots nearest the aisle entrances, then applies or reverts. */
const VS_SLOTS = [], VS_KEY = "asc-vs-slots";
let vsSaved = null, vsPreview = false, vsAnim = null, vsSlotsOpen = false;
function vsLoadMap() {
  const home = VS_SLOTS.map(s => VS.bins.find(b => b.homeLoc === s.loc));
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(VS_KEY) || "null"); } catch (e) {}
  if (!saved || typeof saved !== "object") return home;
  const out = new Array(VS_SLOTS.length).fill(null), used = new Set();
  VS_SLOTS.forEach((s, si) => {
    const v = saved[s.loc]; if (!v) return;
    const b = VS.bins.find(x => x.vendor === v && !used.has(x));
    if (b) { out[si] = b; used.add(b); }
  });
  const rest = home.filter(b => b && !used.has(b)), spares = rest.filter(b => !b.vendor), vend = rest.filter(b => b.vendor);
  // saved spare slots take spare bins first, then any bin left over fills the gaps
  VS_SLOTS.forEach((s, si) => { if (!out[si] && s.loc in saved && !saved[s.loc] && spares.length) out[si] = spares.shift(); });
  const left = [...vend, ...spares];
  VS_SLOTS.forEach((s, si) => { if (!out[si]) out[si] = left.shift(); });
  return out;
}
const vsWeek = b => VS_RANGES.week.of(b);
// trips a week to a bin: 7-day units over today's units per drop (8 a drop when there is no drop data)
const vsTrips = b => { const per = b.drops && b.unitsToday ? b.unitsToday / b.drops : 8; return vsWeek(b) / Math.max(1, per); };
const vsAssign = () => { const a = []; for (const L of VBIN_LAMPS) a[L.slot] = L; return a; };
const vsWalk = a => a.reduce((t, L, si) => t + VS_SLOTS[si].cost * vsTrips(L.b), 0);   // metres a week walked into the loop before each drop
function vsOptimal() {
  const slots = VS_SLOTS.map((s, si) => si).sort((p, q) => VS_SLOTS[p].cost - VS_SLOTS[q].cost || p - q);
  const bins = [...VBIN_LAMPS].sort((p, q) => vsTrips(q.b) - vsTrips(p.b) || (q.b.vendor ? 1 : 0) - (p.b.vendor ? 1 : 0) || p.slot - q.slot);
  const a = []; slots.forEach((si, j) => { a[si] = bins[j]; }); return a;
}
function vsSave() {
  vsSaved = vsAssign();
  const m = {}; vsSaved.forEach((L, si) => { m[VS_SLOTS[si].loc] = L.b.vendor || null; });
  const isHome = vsSaved.every((L, si) => L.b.homeLoc === VS_SLOTS[si].loc);
  try { if (isHome) localStorage.removeItem(VS_KEY); else localStorage.setItem(VS_KEY, JSON.stringify(m)); } catch (e) {}
}
function vsWrite(L, x, y, z, ry) {
  const F = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z), h = hoverables[L.hi];
  L.parts.forEach(({ k, i }, j) => buckets.get(k).list[i].multiplyMatrices(F, L.locals[j]));
  if (h.bar) { h.bar.g.position.x = x; h.bar.g.position.z = z; h.bar.g.rotation.y = ry; }
  h.arc = y;
  applyLift(L.hi, (lifts.get(L.hi) || {}).cur || 0);
}
function vsSettle(L) {
  const s = VS_SLOTS[L.slot], h = hoverables[L.hi];
  Object.assign(L, { x: s.x, z: s.z, ry: s.ry });
  Object.assign(h, { x: s.x, z: s.z, w: s.dir[0] ? 1.05 : 1.2, d: s.dir[0] ? 1.2 : 1.05, arc: 0 });
  L.b.location = s.loc;
  vsWrite(L, s.x, 0, s.z, s.ry);
  if (hitMesh) { hitMesh.setMatrixAt(L.hi, _m4.compose(new T.Vector3(h.x, h.y, h.z), new T.Quaternion(), new T.Vector3(h.w, h.h, h.d))); hitMesh.instanceMatrix.needsUpdate = true; }
}
function vsMoveTo(a) {
  if (vsAnim) { vsAnim.moves.forEach(m => vsSettle(m.L)); vsAnim = null; }
  closeCard(); setHover(-1);
  const moves = [];
  a.forEach((L, si) => { if (L.slot !== si) { moves.push({ L, f: { x: L.x, z: L.z, ry: L.ry } }); L.slot = si; } });
  if (reduceMotion || !moves.length) { moves.forEach(m => vsSettle(m.L)); vsDone(); return; }
  moves.sort((p, q) => VS_SLOTS[p.L.slot].cost - VS_SLOTS[q.L.slot].cost).forEach((m, j) => { m.delay = j * 0.03; });
  vsAnim = { moves, t: 0 };
  invalidate();
}
function stepVsAnim(dt) {
  const A = vsAnim; A.t += Math.min(dt, 0.1);
  let live = false;
  for (const m of A.moves) {
    const p = Math.max(0, Math.min(1, (A.t - m.delay) / 1.1)), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
    if (p < 1) live = true;
    const s = VS_SLOTS[m.L.slot];
    let dr = s.ry - m.f.ry; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    vsWrite(m.L, m.f.x + (s.x - m.f.x) * e, Math.sin(PI * p) * 1.2, m.f.z + (s.z - m.f.z) * e, m.f.ry + dr * e);
  }
  if (!live) { A.moves.forEach(m => vsSettle(m.L)); vsAnim = null; vsDone(); }
  return true;
}
function vsDone() {
  INDEX = buildIndex();
  INSIGHTS = buildInsights(); renderInsights();
  vsRefresh(); invalidate();
}
const vsKm = m => m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
function vsShuffleHTML() {
  const cur = vsAssign(), base = vsPreview ? vsSaved : cur, best = vsOptimal();
  const wNow = vsWalk(base), wBest = vsWalk(best), wCur = vsWalk(cur);
  const moved = vsPreview ? cur.filter((L, si) => vsSaved[si] !== L).length : 0;
  const pct = w => Math.round(100 * (wNow - w) / Math.max(1, wNow));
  const gain = pct(wBest) >= 1;
  const trips = Math.max(1, cur.reduce((t, L) => t + vsTrips(L.b), 0)), per = w => (w / trips).toFixed(1) + " m";
  const walk = vsPreview
    ? `<div class="vs-walk"><b>${per(wNow)} → ${per(wCur)}</b><span>average walk to the drop · <em>${pct(wCur) > 0 ? "−" + pct(wCur) : 0}%</em> · ${moved} bins move</span><span>${vsKm(wNow)} → ${vsKm(wCur)} a week along the loop</span></div>`
    : `<div class="vs-walk"><b>${per(wNow)}</b><span>average walk to the drop${gain ? ` · shuffle saves about <em>${pct(wBest)}%</em>` : " · already in the best order"}</span><span>${vsKm(wNow)} a week along the loop</span></div>`;
  const btns = vsPreview
    ? `<button class="btn vs-go" data-vs="apply">Apply layout</button><button class="btn vs-alt" data-vs="revert">Revert</button>`
    : `<button class="btn vs-go" data-vs="preview"${gain ? "" : " disabled"}>Preview shuffle</button>`;
  const vendors = VS.bins.filter(b => b.vendor).map(b => b.vendor).sort((p, q) => p.localeCompare(q));
  const opts = sel => `<option value=""${sel ? "" : " selected"}>Spare</option>` + vendors.map(v => `<option${v === sel ? " selected" : ""}>${esc(v)}</option>`).join("");
  const rows = VS_SLOTS.map((s, si) => ({ s, si })).sort((p, q) => p.s.loc.localeCompare(q.s.loc)).map(({ s, si }) => {
    const b = cur[si].b;
    return `<label class="vs-slot"><span>${esc(s.loc)}</span><select data-slot="${si}" aria-label="Vendor in ${esc(s.loc)}"${vsPreview ? " disabled" : ""}>${opts(b.vendor)}</select><em>${n0(vsWeek(b))}</em></label>`;
  }).join("");
  const custom = cur.some((L, si) => L.b.homeLoc !== VS_SLOTS[si].loc);
  return `<div class="vs-shuf"><h3>Smart shuffle</h3>
    <p class="vs-note">Puts the vendors with the most units over the last 7 days earliest on the one-way walk: in along the top aisle, round the end row and back out along the bottom aisle.</p>
    ${walk}<div class="vs-btns">${btns}</div></div>
    <details class="vs-slots"${vsSlotsOpen ? " open" : ""}><summary>Slot layout <span>${VS_SLOTS.length} slots</span></summary>
    <p class="vs-note">Pick the vendor in each slot when bins are moved on the floor. Picking a vendor that is already placed swaps the two bins. Units are the last 7 days.</p>
    <div class="vs-list">${rows}</div>
    ${custom ? `<button class="btn vs-alt" data-vs="reset"${vsPreview ? " disabled" : ""}>Reset to the original layout</button>` : ""}</details>`;
}
function vsRefresh() {
  const el = panel.querySelector("#vs-shuf"); if (!el) return;
  const sc = el.querySelector(".vs-list") ? el.querySelector(".vs-list").scrollTop : 0;
  el.innerHTML = vsShuffleHTML();
  if (el.querySelector(".vs-list")) el.querySelector(".vs-list").scrollTop = sc;
  el.querySelector(".vs-slots").addEventListener("toggle", e => { vsSlotsOpen = e.target.open; });
  el.querySelectorAll("[data-vs]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.vs;
    if (k === "preview") { vsSaved = vsAssign(); vsPreview = true; vsMoveTo(vsOptimal()); }
    else if (k === "apply") { vsPreview = false; vsSave(); vsRefresh(); }
    else if (k === "revert") { vsPreview = false; vsMoveTo(vsSaved); }
    else if (k === "reset") { const a = vsAssign(); VBIN_LAMPS.forEach(L => { a[VS_SLOTS.findIndex(s => s.loc === L.b.homeLoc)] = L; }); vsMoveTo(a); vsSave(); }
    vsRefresh();
  }));
  el.querySelectorAll("select[data-slot]").forEach(sel => sel.addEventListener("change", () => {
    const si = +sel.dataset.slot, a = vsAssign(), here = a[si], v = sel.value;
    const there = v ? VBIN_LAMPS.find(L => L.b.vendor === v) : VBIN_LAMPS.filter(L => !L.b.vendor).sort((p, q) => VS_SLOTS[q.slot].cost - VS_SLOTS[p.slot].cost)[0];
    if (!there || there === here) return;
    a[si] = there; a[there.slot] = here;
    vsMoveTo(a); vsSave(); vsRefresh();
  }));
}
function buildVendor() {
  /* Layout copied from Jack's photo (4 Dec): three continuous rows running east-west.
     Row A (north) faces south into aisle 1, row B (middle) faces north into the same aisle,
     row C (south) faces north into aisle 2. Row D closes the east end of both aisles, facing west. */
  const r = AREAS.vendor, z = "vendor";
  const rowsOf = k => VS.bins.filter(b => (b.location || "").slice(3, 4) === k);
  const A = rowsOf("A"), B = rowsOf("B"), Cc = rowsOf("C"), Dd = rowsOf("D");
  // row B: a walkway through it before its last pallet (Jack, 4 Dec), so it runs one pallet past A and C
  const { rowLen } = VS_ROWS, x0 = r.x0 + 1, xEnd = x0 + rowLen + 0.8 + VS_BIN / 2;
  const zA = r.z0 + VS_EDGE + VS_BIN / 2;
  const a1 = [zA + VS_BIN / 2, zA + VS_BIN / 2 + VS_LABEL * 2 + VS_AISLE];       // aisle 1 span (labels both sides)
  const zB = a1[1] + VS_BIN / 2;
  const a2 = [zB + VS_BIN / 2, zB + VS_BIN / 2 + VS_LABEL + VS_AISLE];
  const zC = a2[1] + VS_BIN / 2 + 0.05;
  const labelMat = std("#ffffff", { map: vsLabelTex, roughness: 0.7 });
  let units = 0, drops = 0;
  /* Slots are fixed floor positions (labels stay put); bins belong to a vendor and move between them,
     taking their history with them (Jack, 4 Dec).
     The walk is a one-way loop (Jack, 4 Dec): in at the west end of aisle 1, east along it, round the
     east end past row D, back west along aisle 2 and out. A slot's cost is how far along that loop it sits. */
  const rowX = k => x0 + (k + 0.5) * VS_PITCH;
  const aZ = [(a1[0] + a1[1]) / 2, (a2[0] + a2[1]) / 2], ex = r.x0;
  const xT = xEnd - VS_BIN / 2 - VS_LABEL / 2;          // where the loop turns, in front of row D
  const leg1 = xT - ex, turn = aZ[1] - aZ[0];
  const slot = (loc, x, zz, dir, leg) => {
    const fx = x + dir[0] * (VS_BIN / 2 + VS_LABEL / 2), fz = zz + dir[1] * (VS_BIN / 2 + VS_LABEL / 2);
    const cost = leg === 0 ? fx - ex : leg === 1 ? leg1 + Math.max(0, Math.min(turn, fz - aZ[0])) : leg1 + turn + (xT - fx);
    VS_SLOTS.push({ loc, x, z: zz, dir, ry: Math.atan2(dir[0], dir[1]), cost: Math.max(0, cost) });
  };
  A.forEach((b, k) => slot(b.location, rowX(k), zA, [0, 1], 0));
  B.forEach((b, k) => slot(b.location, rowX(k), zB, [0, -1], 0));
  Cc.forEach((b, k) => slot(b.location, rowX(k), zC, [0, -1], 2));
  // end row D across the east end, all facing west (Jack, 4 Dec), spread evenly between rows A and C
  const dz0 = zA + VS_BIN / 2 + 0.9, dz1 = zC - VS_BIN / 2 - 0.9;
  Dd.forEach((b, k) => slot(b.location, xEnd, Dd.length > 1 ? dz0 + (dz1 - dz0) * k / (Dd.length - 1) : (dz0 + dz1) / 2, [-1, 0], 1));
  VS.bins.forEach(b => { b.homeLoc = b.location; });
  const map = vsLoadMap();
  VS_SLOTS.forEach((s, si) => {
    const b = map[si], { x, z: zz, dir, ry } = s;
    b.location = s.loc;
    const fill = Math.min(1, (b.inBin || 0) / (b.capacity || 1));
    beginItem();
    put(z, "pallet", { type: "uk" }, x, 0, zz, ry + PI / 2);
    put(z, "vendorBin", { fill: Math.round(fill * 10) / 10 }, x, 0.15, zz, ry);
    const parts = endItem();
    const inv = new T.Matrix4().makeRotationY(ry).setPosition(x, 0, zz).invert();
    const lab = new T.Mesh(new T.PlaneGeometry(0.62, 0.38), labelMat);
    lab.rotation.set(-PI / 2, 0, ry); lab.position.set(x + dir[0] * (VS_BIN / 2 + VS_LABEL / 2), 0.007, zz + dir[1] * (VS_BIN / 2 + VS_LABEL / 2));
    addStatic(z, lab);
    const hi = hoverables.length;
    VBIN_LAMPS.push({ x, z: zz, b, ry, hi, slot: si, parts, locals: parts.map(({ k, i }) => inv.clone().multiply(buckets.get(k).list[i])) });
    hoverables.push({ kind: "vbin", rec: b, zone: z, x, y: 0.8, z: zz, w: dir[0] ? 1.05 : 1.2, h: 1.6, d: dir[0] ? 1.2 : 1.05, parts, lift: true });
    units += b.unitsToday || 0; drops += b.drops || 0;
  });
  vsSaved = vsAssign();
  const brands = VS.bins.reduce((t, b) => t + vBrands(b), 0);
  return [["Vendor bins", VS.bins.length], ["Brands", brands], ["Units today", units], ["Drops today", drops]];
}
function buildDespatch() {
  const r = AREAS.despatch, z = "despatch";
  for (let i = 0; i < doorsOut; i++) put(z, "door", { w: D.width, h: D.height, n: doorsIn + i + 1, kind: "out" }, 0, 0, doorZ[doorsIn + i], -PI / 2);
  const laneX0 = r.x0 + dsApron, laneLen = DS.palletsPerLine * dsSlot + 0.3, lz0 = (r.z0 + r.z1) / 2 - DS.lines * dsLane / 2;
  for (let i = 0; i <= DS.lines; i++) floorPaint(z, laneLen, 0.06, laneX0 + laneLen / 2, lz0 + i * dsLane, "#f2b705");
  floorPaint(z, 0.08, DS.lines * dsLane, laneX0 - 0.02, lz0 + DS.lines * dsLane / 2, "#f2b705");
  const used = new Array(DS.lines).fill(0);
  let shown = 0;
  for (let i = 0; i < DS.lines; i++) {
    const zz = lz0 + (i + 0.5) * dsLane;
    const tex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#f2b705"; g.font = "800 84px Archivo, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), w / 2, h / 2 + 4); });
    const lbl = new T.Mesh(new T.PlaneGeometry(1.0, 1.0), std("#ffffff", { map: tex, transparent: true, roughness: 0.8 }));
    lbl.rotation.x = -PI / 2; lbl.rotation.z = -PI / 2; lbl.position.set(laneX0 - 0.65, 0.01, zz); addStatic(z, lbl);
  }
  for (const rec of DATA.despatchPallets) {
    const li = (rec.lane | 0) - 1;
    if (li < 0 || li >= DS.lines || used[li] >= DS.palletsPerLine) continue;
    const k = used[li]++, x = laneX0 + 0.15 + (k + 0.5) * dsSlot, zz = lz0 + (li + 0.5) * dsLane;
    beginItem();
    const h = totePallet(z, x, zz, 0, TOTES.includes(rec.toteColour) ? rec.toteColour : "black", Math.min(rec.totes || DS.totesPerPallet, 32));
    hoverables.push({ kind: "pallet", rec, zone: z, x, y: h / 2, z: zz, w: 1.26, h, d: 1.06, parts: endItem(), lift: true });
    if (isAged("pallet", rec)) AGED_MARKS.push({ zone: z, x, y: h, z: zz, hi: hoverables.length - 1 });
    shown++;
  }
  const totes = DATA.despatchPallets.reduce((a, p) => a + (p.totes || 0), 0);
  return [["Despatch lines", DS.lines], ["Bay doors", doorsOut], ["Pallets staged", shown], ["Totes staged", totes], ["Pallet spaces", DS.lines * DS.palletsPerLine], ["Aged over " + AGE_LIMIT.pallet + "h", DATA.despatchPallets.filter(p => isAged("pallet", p)).length]];
}

/* ---------- Manual processing ---------- */
function buildManual() {
  const r = AREAS.manual, z = "manual", cx = (r.x0 + r.x1) / 2;
  let benches = 0;
  for (let row = 0; row < MN.rows; row++) {
    const zz = r.z0 + 2 + row * 3.4, ry = row % 2 ? PI : 0;
    for (let c = 0; c < MN.benchesPerRow; c++) { dressedBench(z, cx + (c - (MN.benchesPerRow - 1) / 2) * 2.5, zz, ry, "manual"); benches++; }
    loadedCage(z, r.x0 + 1.2, zz, PI / 2, R());
    palletLoad(z, r.x1 - 1.4, 0, zz, PI / 2, row % 2 ? "os" : "parcelM", 1.0);
  }
  return [["Benches", benches], ["Rows", MN.rows], ["Feed cages", MN.rows], ["Oversize pallets", MN.rows]];
}

/* ---------- Hanging processing: rails along the back wall with benches ---------- */
function buildHanging() {
  const z = "hanging", p = AREAS.hangProc;
  const len = Math.floor((p.x1 - p.x0 - 4) / 3) * 3, x0 = p.x0 + (p.x1 - p.x0 - len) / 2;
  let garments = 0;
  for (let i = 0; i < HG.rails; i++) garments += railRun(z, x0, len, p.z0 + 1.2 + i * 1.8, HG.fill);
  for (let b = 0; b < HG.benches; b++) dressedBench(z, p.x0 + 3 + (b + 0.5) * (p.x1 - p.x0 - 6) / HG.benches, p.z1 - 1.1, 0, "hanging");
  return [["Processing rails", HG.rails], ["Benches", HG.benches], ["Garments in process", garments], ["Rail length", HG.rails * len + " m"]];
}

/* ---------- Hanging storage: one garment per slot, placed from the stock data ---------- */
const HSTOCK = DATA.stock.hanging, slotPitch = 0.13;
const hangSlots = Math.floor((Math.floor(HG.storageRailLength / 3) * 3 - 0.3) / slotPitch);
function buildHangStore() {
  const z = "hangstore", s = AREAS.hangStor, rails = HSTOCK.rails || HG.storageRails, perRail = HSTOCK.slotsPerRail || hangSlots;
  const sl = Math.floor(HG.storageRailLength / 3) * 3, sx0 = s.x0 + (s.x1 - s.x0 - sl) / 2;
  const railZ = i => s.z0 + 1 + i * 1.1;
  for (let i = 0; i < rails; i++) for (let k = 0; k < sl / 3; k++) put(z, "rail", {}, sx0 + 1.5 + k * 3, 0, railZ(i));
  let shown = 0;
  for (const g of HSTOCK.garments) {
    const m = /HS-R(\d+)-S(\d+)/.exec(g.location || ""); if (!m) continue;
    const ri_ = +m[1] - 1, si = +m[2] - 1;
    if (ri_ < 0 || ri_ >= rails || si < 0 || si >= Math.min(perRail, hangSlots)) continue;
    const x = sx0 + 0.15 + si * slotPitch, zz = railZ(ri_);
    put(z, "garment", { colour: GARMENT_COLOURS[(+m[2] * 7 + ri_ * 3) % GARMENT_COLOURS.length] }, x, 0, zz, (R() - 0.5) * 0.12);
    hoverables.push({ kind: "garment", rec: g, zone: z, x, y: 1.25, z: zz, w: 0.12, h: 1.1, d: 0.5, lift: false });
    shown++;
  }
  const cap = rails * Math.min(perRail, hangSlots);
  return [["Storage rails", rails], ["Garment slots", cap], ["Garments stored", shown], ["In use", Math.round(100 * shown / cap) + "%"]];
}

/* ---------- Pallet racking along the south wall, placed from the stock data ----------
   Location IDs: R<row>-B<bay>-L<level>-<A|B>. Rows come in back-to-back pairs;
   row 1 is nearest the south wall. Level L0 is the floor. */
const RSTOCK = DATA.stock.racking;
const STOCK_COL = { consumables: "#b98a52", jobber: "#d64545", dropship: "#e86aa6" };
const STOCK_NAME = { consumables: "Consumables", jobber: "Jobber (grade C)", dropship: "Dropship" };
function rackRowZ(row) {   // row 1-based -> { z, face } (face = +1 opens to the south, -1 to the north)
  const r = AREAS.storage, p = Math.floor((row - 1) / 2), south = (row - 1) % 2 === 0;
  const pairC = r.z1 - rackWallAisle - rackDepth - rackB2B / 2 - p * (rackDepth * 2 + rackB2B + rackAisle);
  return { z: pairC + (south ? 1 : -1) * (rackDepth + rackB2B) / 2, face: south ? 1 : -1 };
}
function rackBayX(bay) { return AREAS.storage.x0 + 1 + (bay - bay0 + 0.5) * bayW; }
function stockPallet(zone, rec, x, y, zz, maxH) {
  put(zone, "pallet", { type: "uk" }, x, y, zz, PI / 2);
  const at = rot(x, zz, PI / 2);
  if (rec.type === "consumables") {
    const grid = [[-0.305, -0.23], [0.305, -0.23], [-0.305, 0.23], [0.305, 0.23]], layers = Math.max(1, Math.min(2, Math.floor(maxH / H.parcelM)));
    for (let l = 0; l < layers; l++) for (const [gx, gz] of grid) { const [px, pz] = at(gx, gz); loose(zone, "parcelM", px, y + 0.144 + l * H.parcelM, pz, PI / 2); }
    return 0.144 + layers * H.parcelM;
  }
  const n = Math.min((rec.totes || []).length || 12, 4 * Math.floor((maxH - 0.15) / 0.3)), grid = [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]];
  for (let i = 0; i < n; i++) { const [px, pz] = at(grid[i % 4][0], grid[i % 4][1]); put(zone, "toteLow", { colour: rec.toteColour || (rec.type === "jobber" ? "red" : "pink") }, px, y + 0.144 + Math.floor(i / 4) * 0.3, pz, PI / 2); }
  return 0.144 + Math.ceil(n / 4) * 0.3;
}
function buildStorage() {
  const r = AREAS.storage, z = "storage";
  const levels = [0, ...ST.beamLevels], height = ST.beamLevels[ST.beamLevels.length - 1] + 1.4;
  const rows = ST.rackRows, bays = ST.bays, cap = rows * bays * levels.length * 2;
  for (let row = 1; row <= rows; row++) for (let b = bay0; b <= bays; b++) put(z, "rack", { levels: ST.beamLevels, height: +height.toFixed(2) }, rackBayX(b), 0, rackRowZ(row).z);
  // painted location labels on the aisle floor every 5 bays
  let used = 0;
  for (const rec of RSTOCK.pallets) {
    const m = /R(\d+)-B(\d+)-L(\d+)-([AB])/.exec(rec.location || ""); if (!m) continue;
    const row = +m[1], bay = +m[2], li = +m[3], pos = m[4];
    if (row < 1 || row > rows || bay < 1 || bay > bays || li >= levels.length) continue;
    used++;                                   // stats count every pallet, drawn or not
    if (bay < bay0) continue;                 // bays before bay0 are not drawn
    const { z: zz, face } = rackRowZ(row), x = rackBayX(bay) + (pos === "A" ? -0.66 : 0.66), y = levels[li];
    const clear = (li + 1 < levels.length ? levels[li + 1] - 0.15 : y + 1.4) - y - 0.2;
    beginItem();
    const h = stockPallet(z, rec, x, y, zz, clear);
    hoverables.push({ kind: "stock", rec, zone: z, x, y: y + h / 2, z: zz, w: 1.06, h, d: 1.22, parts: endItem(), lift: true, slide: face });
  }
  ZONE_STATS_EXTRA.storage = { capacity: cap, used };
  return [["Rack rows", rows], ["Bays", rows * bays], ["Pallet spaces", cap], ["In use", used], ["Free", cap - used], ["Occupied", Math.round(100 * used / cap) + "%"]];
}
const ZONE_STATS_EXTRA = {};

const BUILD = { inbound: buildInbound, conveyor: buildConveyor, vendor: buildVendor, manual: buildManual, hanging: buildHanging, hangstore: buildHangStore, storage: buildStorage, despatch: buildDespatch };
const ZONE_TEXT = {   // kept to one or two lines in the panel
  inbound: "Roll cages arriving through the west-wall inbound doors.",
  conveyor: `Induction belt feeding a ${CV.sorterHeight} m loop sorter, ${CV.chutes} chutes and ${CV.chutes * CV.benchesPerChute} pack benches.`,
  vendor: "Dropship returns sorted into one bin per vendor. Bars show how busy each bin is.",
  manual: "Benches for oversized, damaged or hard-to-grade returns.",
  hanging: "Garment rails along the back wall with processing benches.",
  hangstore: "Dense garment rails. Each garment has an ID and a slot (HS-R03-S041).",
  storage: "Racking for consumables, Jobber (red) and dropship (pink) tote pallets. Locations read row, bay, level, position (R03-B12-L2-A).",
  despatch: `${DS.lines} despatch lanes off the west-wall doors, ${DS.totesPerPallet} totes per pallet.`
};

/* =========================================================================
   Viewer
   ========================================================================= */
const viewport = document.getElementById("viewport");
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputEncoding = T.sRGBEncoding;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;           // the scene is static: shadows are drawn once
viewport.appendChild(renderer.domElement);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(38, 1, 2, 1000)   // near plane at 2 m: more depth precision for floor paint;
const controls = new T.OrbitControls(camera, renderer.domElement);
controls.enabled = false;                       // locked by default; the "Free camera" button unlocks it
// Orbit mode (Jack, 4 Dec): left-drag orbits, middle-click (scroll wheel) drag pans left/right/up/down,
// right-drag pans too, and the wheel still zooms.
controls.enablePan = true; controls.screenSpacePanning = true;
controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.PAN };
renderer.domElement.addEventListener("mousedown", e => { if (e.button === 1 && controls.enabled) e.preventDefault(); });   // no browser autoscroll
controls.enableDamping = true; controls.dampingFactor = 0.1; controls.maxPolarAngle = PI * 0.47; controls.minDistance = 4; controls.maxDistance = 450;
scene.add(new T.HemisphereLight(0xffffff, 0x8a8f94, 0.7));
const sun = new T.DirectionalLight(0xffffff, 0.85);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
scene.add(world);

/* Render only when something changed. */
let dirty = true;
const invalidate = () => { dirty = true; };
controls.addEventListener("change", invalidate);

let hitMesh = null, hoverBox = null, selBox = null;
function build() {
  const stats = {};
  for (const z of ZONES) stats[z.id] = BUILD[z.id]();
  flushInstances();
  // Chute beacons: unlit lamps with a soft halo so open/closed reads from the eagle-eye view,
  // and they keep their colour when the conveyor is dimmed.
  const lampGeo = new T.CylinderGeometry(0.13, 0.13, 0.26, 16), haloGeo = new T.SphereGeometry(0.34, 16, 12);
  for (const L of CHUTE_LAMPS) {
    const col = new T.Color(RAG[L.rec.status].c).convertSRGBToLinear();   // unlit, so match the CSS colour
    const lamp = new T.Mesh(lampGeo, new T.MeshBasicMaterial({ color: col, toneMapped: false }));
    const halo = new T.Mesh(haloGeo, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }));
    lamp.position.set(L.x, RAG_POLE + 0.18, L.z); halo.position.copy(lamp.position);
    zoneGroups.conveyor.add(lamp, halo);
  }
  // Aged markers (Jack, 4 Dec: keep it discreet): a small red dot floating just above each aged cage or pallet
  const dotGeo = new T.SphereGeometry(0.14, 16, 12);
  const dotMat = new T.MeshBasicMaterial({ color: new T.Color("#f0566b").convertSRGBToLinear(), toneMapped: false });
  const agedHaloGeo = new T.SphereGeometry(0.34, 16, 12);
  for (const a of AGED_MARKS) {
    // the dot rides up with its cage or pallet on hover, rises a little further and gains a glow
    const g = new T.Group(); g.scale.setScalar(a.s || 1);
    g.add(new T.Mesh(dotGeo, dotMat));
    const halo = new T.Mesh(agedHaloGeo, new T.MeshBasicMaterial({ color: dotMat.color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    halo.visible = false; g.add(halo);
    const baseY = a.y + 0.35 * (a.s || 1);
    g.position.set(a.x, baseY, a.z);
    zoneGroups[a.zone].add(g);
    if (hoverables[a.hi]) hoverables[a.hi].mark = { g, halo, baseY, s: a.s || 1 };
  }
  // Vendor bins: a "how busy" bar floating above each bin, length = units in the last full hour
  // against the busiest bin; colour steps from quiet slate to blue, amber for the busiest.
  const trackGeo = new T.BoxGeometry(1, 0.16, 0.16), trackMat = new T.MeshBasicMaterial({ color: new T.Color("#141a26").convertSRGBToLinear(), transparent: true, opacity: 0.75, toneMapped: false });
  for (const L of VBIN_LAMPS) {
    const y = 0.15 + 1.2 + 0.55;
    const g = new T.Group(); g.position.set(L.x, y, L.z); g.rotation.y = L.ry || 0;
    const tr = new T.Mesh(trackGeo, trackMat); tr.scale.x = VS_BAR_W; g.add(tr);
    L.fill = new T.Mesh(trackGeo, new T.MeshBasicMaterial({ toneMapped: false })); g.add(L.fill);
    zoneGroups.vendor.add(g);
    if (hoverables[L.hi]) hoverables[L.hi].bar = { g, baseY: y };   // rides up with its bin on hover
  }
  setVsRange(vsRange, true);
  const floorTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(0,0,0,0.07)"; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(BW / 6, BD / 6);
  const floorMat = std(css("--floor"), { map: floorTex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
  const floor = new T.Mesh(new T.PlaneGeometry(BW, BD), floorMat);
  floor.rotation.x = -PI / 2; floor.position.set(BW / 2, 0, -BD / 2); floor.receiveShadow = true; world.add(floor);
  // Site ground: a faint grid that runs to the screen edges and fades into the background,
  // so the scene sits behind the glass panels instead of floating on a flat colour.
  const groundMat = new T.ShaderMaterial({
    uniforms: { uBase: { value: new T.Color() }, uLine: { value: new T.Color() }, uBg: { value: new T.Color() }, uOff: { value: new T.Vector2(BW / 2, BD / 2) }, uR: { value: new T.Vector2(Math.max(BW, BD) * 0.55, Math.max(BW, BD) * 2.4) } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uBase, uLine, uBg; uniform vec2 uOff, uR; varying vec2 vP;
      float grid(vec2 p, float s, float w){ vec2 g = abs(fract(p / s - 0.5) - 0.5) * s / fwidth(p); return 1.0 - min(min(g.x, g.y) / w, 1.0); }
      void main(){ vec2 p = vP + uOff;
        float l = max(grid(p, 4.0, 1.0) * 0.28, grid(p, 20.0, 1.3) * 0.75);
        vec3 c = mix(uBase, uLine, l);
        c = mix(c, uBg, smoothstep(uR.x, uR.y, length(vP)));
        gl_FragColor = vec4(c, 1.0); }`,
    depthWrite: true, polygonOffset: true, polygonOffsetFactor: 8, polygonOffsetUnits: 8
  });
  const groundMesh = new T.Mesh(new T.PlaneGeometry(1600, 1600), groundMat);
  groundMesh.rotation.x = -PI / 2; groundMesh.position.set(BW / 2, -0.1, -BD / 2); world.add(groundMesh);
  const wallMat = std(css("--wall"), { roughness: 0.9 }), wh = C.site.wallHeight, t = 0.3;
  const wall = (w, h, d, x, y, z) => { const m = bx(w, h, d, wallMat, x, y, z); m.receiveShadow = true; world.add(m); };
  wall(BW + t * 2, wh, t, BW / 2, wh / 2, -BD - t / 2);            // north
  wall(t, wh, BD, BW + t / 2, wh / 2, -BD / 2);                     // east
  wall(BW + t * 2, 1.2, t, BW / 2, 0.6, t / 2);                     // south, cut away so the view can see in
  // west wall with openings at the doors (header above each)
  const gaps = doorZ.map(z => [z - D.width / 2 - 0.3, z + D.width / 2 + 0.3]).sort((a, b) => a[0] - b[0]);
  let z = -BD;
  for (const [a, b] of [...gaps, [t, t]]) {
    if (a > z) wall(t, wh, a - z, -t / 2, wh / 2, (a + z) / 2);
    if (b > a) wall(t, wh - D.height - 0.5, b - a, -t / 2, (wh + D.height + 0.5) / 2, (a + b) / 2);
    z = Math.max(z, b);
  }
  // aisle lines between the three columns
  for (const x of [xM - gapX / 2, xE - gapX / 2]) { const m = new T.Mesh(new T.PlaneGeometry(0.1, BD - 3), M.yellow); m.rotation.x = -PI / 2; m.position.set(x, 0.008, -BD / 2); world.add(m); }
  // Area outlines are a faint neutral line; hovering or selecting an area gives it a blue outline and a mild blue wash.
  const AREA_BLUE = "#4f86ff", AREA_EDGE = "#8e9cb8";
  for (const zdef of ZONES) {
    zdef.tints = []; zdef.lines = [];
    for (const r of rects[zdef.id]) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0;
      const tint = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color: AREA_BLUE, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      // polygonOffset keeps the tint just behind painted aprons and lane lines, so they never fight for the same pixels
      tint.rotation.x = -PI / 2; tint.position.set(r.x0 + w / 2, 0.004, r.z0 + d / 2); tint.renderOrder = -1; world.add(tint);
      const pts = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([a, b]) => new T.Vector3(a, 0.03, b));
      const line = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: AREA_EDGE, transparent: true, opacity: 0.35 }));
      world.add(line); zdef.tints.push(tint); zdef.lines.push(line);
      // Glowing outline shown when the area is hovered or focused: four thin blue strips
      zdef.glowMat = zdef.glowMat || new T.MeshBasicMaterial({ color: AREA_BLUE, transparent: true, opacity: 0, depthWrite: false });
      const t = 0.35, y = 0.06;
      for (const [sx, sz, cx, cz] of [[w + t, t, r.x0 + w / 2, r.z0], [w + t, t, r.x0 + w / 2, r.z1], [t, d + t, r.x0, r.z0 + d / 2], [t, d + t, r.x1, r.z0 + d / 2]]) {
        const g = new T.Mesh(new T.BoxGeometry(sx, 0.04, sz), zdef.glowMat); g.position.set(cx, y, cz); g.renderOrder = 2; g.visible = false; world.add(g);
        (zdef.glow = zdef.glow || []).push(g);
      }
    }
    zdef.stats = stats[zdef.id];
  }
  world.position.set(-BW / 2, 0, BD / 2);
  for (const zdef of ZONES) {
    const rs = rects[zdef.id];
    zdef.box = { x0: Math.min(...rs.map(r => r.x0)) - BW / 2, x1: Math.max(...rs.map(r => r.x1)) - BW / 2, z0: Math.min(...rs.map(r => r.z0)) + BD / 2, z1: Math.max(...rs.map(r => r.z1)) + BD / 2 };
    const r0 = rs[0]; zdef.anchorAt = [(r0.x0 + r0.x1) / 2 - BW / 2, (r0.z0 + r0.z1) / 2 + BD / 2];
  }
  // hover targets: one invisible box per hoverable item, all in one instanced mesh
  if (hoverables.length) {
    hitMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ visible: false }), hoverables.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion();
    hoverables.forEach((h, i) => hitMesh.setMatrixAt(i, m4.compose(new T.Vector3(h.x, h.y, h.z), q, new T.Vector3(h.w, h.h, h.d))));
    hitMesh.frustumCulled = false; world.add(hitMesh);
    hitMesh.updateMatrixWorld(true);
    hoverBox = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial({ color: 0xf2b705, depthTest: false, transparent: true }));
    hoverBox.renderOrder = 10; hoverBox.visible = false; world.add(hoverBox);
    selBox = new T.LineSegments(hoverBox.geometry, new T.LineBasicMaterial({ color: 0xf2b705, depthTest: false, transparent: true }));
    selBox.renderOrder = 11; selBox.visible = false; world.add(selBox);
  }
  const e = Math.max(BW, BD) * 0.62;
  Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 400 }); sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(-BW * 0.25, 90, BD * 0.6); sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true;
  return { groundMat, floorMat, wallMat };
}

/* ---------- Framing: eagle-eye view from the south side, angled down ---------- */
const EL = 50 * PI / 180, AZ = -12 * PI / 180;
const ALL = { x0: -BW / 2, x1: BW / 2, z0: -BD / 2, z1: BD / 2, zoom: 0.95 };   // zoom < 1 frames the whole site a little closer
/* The glass panels cover the edges of the canvas, so framing uses the free area between them. */
let inset = { l: 0, r: 0, b: 0 };
const WIDE = new Set(["storage", "hangstore"]);       // sections whose detail panel opens wide
let pendingWide = null;
function expandWide() {
  if (!pendingWide || pendingWide !== current) return;
  pendingWide = null;
  document.querySelector(".app").classList.add("wide");
  renderPanel();
}
function hudInsets() {
  const dk = document.getElementById("dock"), sd = document.getElementById("dock-stock");
  if (!dk || getComputedStyle(dk).position !== "absolute" && getComputedStyle(sd).position !== "absolute") return { l: 0, r: 0, b: 0 };
  // Measured from layout sizes, not live rectangles, so a panel mid-transition can't skew the framing.
  // Storage sections frame their area in the space left of the half-width pop-out, above the stock cards.
  const st = viewport.getBoundingClientRect(), L = document.getElementById("rail").getBoundingClientRect(), gap = 16;
  // The menu strip expands over the scene on hover, so frame against its collapsed width.
  const l = getComputedStyle(document.getElementById("rail")).position === "absolute" ? parseFloat(css("--rail-w")) + gap : Math.max(0, L.right - st.left);
  // Hanging storage frames its area left of the half-width pop-out; Storage zooms in as usual and the pop-out covers it.
  if (current === "hangstore") return { l, r: Math.round(viewport.clientWidth / 2) + gap, b: sd.offsetHeight + gap };
  if (current === "storage") return { l, r: parseFloat(css("--right-w")) + 2 * gap, b: sd.offsetHeight + gap };
  return { l, r: parseFloat(css("--right-w")) + 2 * gap, b: dk.offsetHeight + gap };
}
function viewFor(b) {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, sx = b.x1 - b.x0, sz = b.z1 - b.z0;
  const vw = Math.max(1, viewport.clientWidth), vh = Math.max(1, viewport.clientHeight);
  const fw = Math.max(0.3, (vw - inset.l - inset.r) / vw), fh = Math.max(0.3, (vh - inset.b) / vh);
  const fov = camera.fov * PI / 180, tanV = Math.tan(fov / 2) * fh, tanH = Math.tan(fov / 2) * camera.aspect * fw;
  const halfV = ((sz / 2) * Math.abs(Math.cos(AZ)) + (sx / 2) * Math.abs(Math.sin(AZ))) * Math.sin(EL) + 3 * Math.cos(EL), halfH = (sx / 2) * Math.abs(Math.cos(AZ)) + (sz / 2) * Math.abs(Math.sin(AZ));
  const dist = (Math.max(halfV / tanV, halfH / tanH) * 1.1 + (sz / 2) * Math.cos(EL) * 0.35) * (b.zoom || 1);
  const target = new T.Vector3(cx, 0, cz);
  const dir = new T.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));
  return { target, pos: target.clone().addScaledVector(dir, dist) };
}
/* The camera holds a framed view (base) and only drifts a little with the pointer.
   "Free camera" hands it back to orbit controls. */
let tween = null, freeCam = false;
const base = { pos: new T.Vector3(), target: new T.Vector3() };
const par = { x: 0, y: 0, tx: 0, ty: 0 }, PAR_AZ = 0.06, PAR_EL = 0.04;   // radians at the screen edge (~3.4° and ~2.3°)
const _sph = new T.Spherical(), _off = new T.Vector3();
function applyCam() {
  if (freeCam) { camera.position.copy(base.pos); controls.target.copy(base.target); controls.update(); return; }
  _off.subVectors(base.pos, base.target); _sph.setFromVector3(_off);
  _sph.theta -= par.x * PAR_AZ; _sph.phi = Math.min(PI * 0.47, Math.max(0.1, _sph.phi + par.y * PAR_EL));
  camera.position.copy(base.target).add(_off.setFromSpherical(_sph));
  controls.target.copy(base.target); camera.lookAt(base.target);
}
function flyTo(b, instant) {
  const v = viewFor(b);
  if (freeCam) { base.pos.copy(camera.position); base.target.copy(controls.target); }
  if (instant || reduceMotion) { base.pos.copy(v.pos); base.target.copy(v.target); tween = null; applyCam(); invalidate(); return; }
  tween = { t: 0, p0: base.pos.clone(), t0: base.target.clone(), p1: v.pos, t1: v.target, o0: { ...offCur } };
  invalidate();
}

/* ---------- Focus / dimming (colour only, so no shader recompiles) ---------- */
let current = "all", greyCol = new T.Color(), shell;
function setFocus(id, instant) {
  current = id;
  // Storage sections: zoom in first, then the wide panel expands (see expandWide)
  const app = document.querySelector(".app");
  app.classList.remove("wide"); setMini(false);
  pendingWide = WIDE.has(id) ? id : null;
  // Storage sections swap the bottom cards for their stockholding cards (left of the pop-out)
  app.classList.toggle("stockmode", WIDE.has(id));
  if (WIDE.has(id)) renderStockDock(id);
  animOff = !instant && !reduceMotion;
  resize();
  recolour();
  dispatchEvent(new CustomEvent("asc-map-focus", { detail: id }));
  hideTip();
  flyTo(id === "all" ? ALL : Z[id].box, instant);
  if (!animOff) { offCur = { ...offTo }; applyOffset(); }
  animOff = false;
  if (pendingWide && (instant || reduceMotion)) expandWide();
  document.querySelectorAll("#sections button").forEach(b => { const on = b.dataset.id === id; b.setAttribute("aria-pressed", String(on)); if (on && !instant) b.scrollIntoView({ block: "nearest", inline: "nearest" }); });
  renderPanel();
  moveNavInd();
  dockEl.querySelectorAll(".kpi").forEach(k => k.classList.toggle("on", k.dataset.id === id));
  try { history.replaceState(null, "", id === "all" ? location.pathname + location.search : "#" + id); } catch (e) {}
  invalidate();
}
/* Grey out every zone except the focused one (colour only, keeps the camera where it is). */
let hoverZone = null;
function recolour() {
  const id = current;
  for (const z of ZONES) {
    const on = z.id === id, hot = z.id === hoverZone && !on, dim = id !== "all" && !on;
    for (const r of zoneMats[z.id]) {
      const m = r.mat;
      if (dim) { m.color.copy(r.color).lerp(greyCol, hot ? 0.35 : r.map ? 0.65 : 0.8); if (r.emissive) m.emissive.setRGB(0, 0, 0); }
      else { m.color.copy(r.color); if (hot) m.color.multiplyScalar(1.18); if (r.emissive) m.emissive.copy(r.emissive); }
    }
    z.tints.forEach(t => t.material.opacity = hot ? 0.14 : on ? 0.1 : 0);
    z.lines.forEach(l => l.material.opacity = hot || on ? 0 : dim ? 0.12 : 0.35);
    z.glowMat.opacity = hot ? 0.9 : on ? 0.75 : 0;
    z.glow.forEach(g => g.visible = hot || on);
    z.label.classList.toggle("dim", dim && !hot);
    z.label.classList.toggle("hot", hot);
    z.label.classList.toggle("on", on);
  }
  invalidate();
}
function setHoverZone(id) {
  if (id === hoverZone) return;
  hoverZone = id; recolour();
}

/* ---------- UI ---------- */
const dockEl = document.getElementById("dock"), sectionsEl = document.getElementById("sections"), panel = document.getElementById("panel"), labelsEl = document.getElementById("labels"), tip = document.getElementById("tip");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/* Line icons for the collapsed menu strip. */
const NAV_ICON = {
  all: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  inbound: '<path d="M3 12h11M10 8l4 4-4 4"/><path d="M17 4h2.5A1.5 1.5 0 0 1 21 5.5v13a1.5 1.5 0 0 1-1.5 1.5H17"/>',
  conveyor: '<rect x="2.5" y="8" width="19" height="8" rx="4"/><circle cx="6.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="17.5" cy="12" r="1.3"/>',
  vendor: '<path d="M4 6h4.5l3.5 5 3.5-5H20v12H4z"/><path d="M3 20.5h18"/>',
  manual: '<path d="M3 10h18M5 10v9M19 10v9"/><rect x="8" y="5" width="8" height="5" rx="1"/>',
  hanging: '<path d="M12 7a2 2 0 1 1 2-2"/><path d="M12 7v1.5L3.5 15a1.2 1.2 0 0 0 .8 2h15.4a1.2 1.2 0 0 0 .8-2L12 8.5"/>',
  hangstore: '<path d="M3 5h18M3 12h18"/><path d="M6 5v4M9.5 5v4M13 5v4M16.5 5v4M6 12v5M9.5 12v5M13 12v5M16.5 12v5"/>',
  storage: '<path d="M4 3v18M20 3v18M4 9h16M4 15h16"/><rect x="7" y="5" width="4" height="4"/><rect x="13" y="11" width="4" height="4"/>',
  despatch: '<path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7"/><circle cx="6.5" cy="17.5" r="1.7"/><circle cx="17" cy="17.5" r="1.7"/>'
};
function renderSections() {
  const btn = (id, name, color, key) => `<button data-id="${id}" aria-pressed="false" title="${name} (key ${key})" aria-label="${name}" style="--c:${color || "var(--accent)"}"><svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" aria-hidden="true">${NAV_ICON[id]}</svg><span class="lbl">${name}</span><kbd>${key}</kbd></button>`;
  sectionsEl.innerHTML = `<span class="nav-ind" aria-hidden="true"></span>` + btn("all", "View all", null, "0") + ZONES.map(z => btn(z.id, z.name, z.color, z.key)).join("");
  sectionsEl.addEventListener("click", e => { const b = e.target.closest("button"); if (b) setFocus(b.dataset.id); });
}
/* Sliding highlight behind the active section. */
function moveNavInd() {
  const b = sectionsEl.querySelector('button[aria-pressed="true"]'), ind = sectionsEl.querySelector(".nav-ind");
  if (!b || !ind) return;
  ind.style.transform = `translateY(${b.offsetTop}px)`; ind.style.height = b.offsetHeight + "px";
  ind.style.setProperty("--c", "var(--main-hi)");
}
/* Chute fill-level grid (Jack, 1 Dec): one tile per chute, filling from the bottom with how
   full its tray is; colour is the RAG status. Lives in its own card under the section panel. */
function renderChutes() {
  const el = document.getElementById("chutes"); if (!el) return;
  const show = current === "conveyor" && !document.querySelector(".app").classList.contains("wide");
  el.hidden = !show; if (!show) return;
  const list = Object.values(CHUTE_DATA), n = st => list.filter(c => c.status === st).length;
  el.innerHTML = `<div class="ch-h"><h3>Chute status</h3><span class="ch-c"><i style="--rag:${RAG.open.c}"></i>${n("open") + n("full")} open</span><span class="ch-c"><i style="--rag:${RAG.closed.c}"></i>${n("closed")} closed</span></div>
    <div class="ch-grid" role="list">${list.map(c => `<button role="listitem" class="ch ${c.status}" style="--rag:${RAG[c.status].c};--f:${c.fill}%" data-n="${c.chute}" aria-label="Chute ${c.chute}: ${RAG[c.status].label}, ${c.fill}% full"><span class="tk"><span class="fl"></span></span><b>${c.chute}</b></button>`).join("")}</div>
    <div class="ch-key">${["open", "full", "closed"].map(st => `<span><i style="--rag:${RAG[st].c}"></i>${RAG[st].label}${st === "full" ? " (85%+)" : ""}</span>`).join("")}</div>
    <div class="ch-tip" hidden></div>`;
  const tip = el.querySelector(".ch-tip");
  el.querySelectorAll(".ch").forEach(b => {
    const c = CHUTE_DATA[b.dataset.n];
    const showTip = () => {
      tip.innerHTML = `<div class="ct-h"><b>Chute ${c.chute}</b>${ragTag(c.status)}</div><div class="ct-r"><span>Fill</span><b>${c.status === "closed" ? "Closed" : c.fill + "%"}</b></div>${c.since ? `<div class="ct-r"><span>Since</span><b>${hhmm(c.since)}</b></div>` : ""}${c.reason ? `<div class="ct-m">${esc(c.reason)}</div>` : ""}<div class="ct-m">Benches ${c.benches.map(x => x.bench + " " + (x.status || "").toLowerCase()).join(", ")}</div>`;
      tip.hidden = false;
      const er = el.getBoundingClientRect(), br = b.getBoundingClientRect(), tw = tip.offsetWidth;
      tip.style.left = Math.max(6, Math.min(er.width - tw - 6, br.left - er.left + br.width / 2 - tw / 2)) + "px";
      tip.style.bottom = (er.bottom - br.top + 6) + "px";
    };
    b.addEventListener("pointerenter", showTip); b.addEventListener("focus", showTip);
    b.addEventListener("pointerleave", () => { tip.hidden = true; }); b.addEventListener("blur", () => { tip.hidden = true; });
    b.addEventListener("click", () => { const i = hoverables.findIndex(h => h.kind === "chute" && h.rec.chute == c.chute); if (i >= 0) openCard(i); });
  });
}
function vsRangeHTML() {
  return `<div><h3>Busy bars</h3><div class="vs-range" role="group" aria-label="Busy bars show">${Object.entries(VS_RANGES).map(([k, r]) => `<button class="chip" data-r="${k}" aria-pressed="${k === vsRange}">${r.label}</button>`).join("")}</div>
    <p class="vs-note">Each bar shows units dropped in the bin over this period, against the busiest bin. Amber marks the busiest.</p></div>`;
}
function renderPanel() {
  if (current === "all") {
    const sx = ZONE_STATS_EXTRA.storage || {};
    const totals = [["Bay doors", D.count], ["Despatch lines", DS.lines], ["Chutes", CV.chutes], ["Pack benches", CV.chutes * CV.benchesPerChute], ["Pallet spaces", sx.capacity || 0], ["Pallets stored", sx.used || 0]];
    panel.innerHTML = `<div><div class="kicker">Whole site</div><h2>${esc(C.site.name)}</h2>
      <p class="blurb">Single floor, about ${Math.round(BW)} × ${Math.round(BD)} m, bay doors on the west wall.</p></div>
      <div><h3>Headline counts</h3><div class="stats">${totals.map(([l, v]) => `<div class="stat"><b data-count="${v}">${v}</b><span>${l}</span></div>`).join("")}</div></div>`;
  } else if (WIDE.has(current) && document.querySelector(".app").classList.contains("wide")) {
    panel.innerHTML = stockPanelHTML(current);
    wireStockPanel(current);
  } else {
    const z = Z[current];
    panel.innerHTML = `<button class="btn back" id="back-all">← Back to view all</button>
      <div><div class="kicker"><span class="swatch" style="background:${z.color};color:${z.color}"></span>Section</div><h2>${z.name}</h2><p class="blurb">${ZONE_TEXT[current]}</p></div>
      <div><h3>In this section</h3><div class="stats">${z.stats.map(([l, v]) => `<div class="stat"><b${typeof v === "number" ? ` data-count="${v}"` : ""}>${v}</b><span>${l}</span></div>`).join("")}</div></div>${current === "vendor" ? vsRangeHTML() + `<div id="vs-shuf"></div>` : ""}`;
    panel.querySelector("#back-all").addEventListener("click", () => setFocus("all"));
    panel.querySelectorAll(".vs-range .chip").forEach(c => c.addEventListener("click", () => {
      setVsRange(c.dataset.r);
      panel.querySelectorAll(".vs-range .chip").forEach(x => x.setAttribute("aria-pressed", x === c));
      if (selected >= 0 && hoverables[selected].kind === "vbin") card.innerHTML = fullHTML(hoverables[selected]);
    }));
    vsRefresh();
  }
  renderChutes();
  [...panel.children].forEach((c, i) => c.style.setProperty("--i", i));
  panel.scrollTop = 0;
  countUp(panel);
}
/* ---------- Wide stock panel for Storage and Hanging storage ----------
   Cards with total stockholding, split charts, then a searchable table of every SKU line. */
const fmtShort = s => { const d = new Date(s); return isNaN(d) ? (s || "") : d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }); };
const daysIn = s => Math.max(0, Math.floor((new Date(DATA.stock.asOf || DATA.asOf || Date.now()) - new Date(s)) / 864e5));
const AGE = [["0–7", 7], ["8–14", 14], ["15–30", 30], ["31–60", 60], ["61–90", 90], ["90+", 1e9]];
const tally = (list, key, val = () => 1) => { const o = {}; for (const x of list) { const k = key(x); if (k != null) o[k] = (o[k] || 0) + val(x); } return o; };
function rankBars(o, colour) {
  const rows = Object.entries(o).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...rows.map(r => r[1])), total = rows.reduce((a, r) => a + r[1], 0);
  return `<ul class="bars"${colour ? ` style="--bar:${colour}"` : ""}>${rows.map(([n, v], j) => `<li style="--j:${j}" title="${esc(n)}: ${n0(v)} (${pct(v, total)})"><span class="bn">${esc(n)}</span><span class="bt"><span style="width:${(100 * v / max).toFixed(1)}%"></span></span><b>${n0(v)}</b></li>`).join("")}</ul>`;
}
function plainCols(labels, values, unit, what) {
  const max = Math.max(1, ...values);
  return `<div class="cols tall" role="img" aria-label="${what}: ${labels.map((l, j) => `${l} ${values[j]}`).join(", ")}">${values.map((v, j) => `<span class="${v === max ? "top" : ""}" style="--j:${j}" title="${labels[j]}: ${v}" data-r="${labels[j]} · ${n0(v)} ${unit}"><i style="height:${(100 * v / max).toFixed(1)}%"></i></span>`).join("")}</div>
    <div class="axis labels">${labels.map(x => `<span>${x}</span>`).join("")}</div><div class="axis"><span></span><span class="read" aria-live="polite"></span><span></span></div>`;
}
const stockCache = {};
function stockModel(kind) {
  if (stockCache[kind]) return stockCache[kind];
  const rows = [];
  let m;
  if (kind === "storage") {
    const P = RSTOCK.pallets, cap = (ZONE_STATS_EXTRA.storage || {}).capacity || 1000;
    for (const p of P) {
      const base = { type: p.type, owner: owner(p), pallet: p.id, loc: p.location, delivered: p.deliveredAt, scanned: p.scannedAt, ref: p.id };
      if (p.totes) for (const t of p.totes) for (const l of t.lines) rows.push({ ...base, sku: l.sku, desc: l.description, qty: l.qty, tote: t.id });
      else for (const l of p.lines || []) rows.push({ ...base, sku: l.sku, desc: l.description, qty: l.qty, tote: "" });
    }
    const by = t => P.filter(p => p.type === t), totes = list => list.reduce((a, p) => a + (p.totes ? p.totes.length : 0), 0), units = list => list.reduce((a, p) => a + stockUnits(p), 0);
    const J = by("jobber"), Dp = by("dropship"), Cn = by("consumables"), vendors = new Set(Dp.map(p => p.vendor)).size;
    const ages = AGE.map(() => 0); for (const p of P) { const d = daysIn(p.scannedAt); ages[AGE.findIndex(a => d <= a[1])]++; }
    const lines = list => list.flatMap(p => p.totes ? p.totes.flatMap(t => t.lines) : p.lines || []);
    m = {
      rows, ownerTypes: ["jobber", "dropship", "consumables"], idLabel: "Pallet", hasTote: true,
      cards: [
        { t: "jobber", label: "Jobber", big: units(J), unit: "units", sub: `grade C · <b>${J.length}</b> red tote pallets · <b>${n0(totes(J))}</b> totes` },
        { t: "dropship", label: "Dropship vendors", big: units(Dp), unit: "units", sub: `<b>${Dp.length}</b> pink tote pallets · <b>${n0(totes(Dp))}</b> totes · <b>${vendors}</b> vendors` },
        { t: "consumables", label: "Consumables", big: units(Cn), unit: "cases", sub: `<b>${Cn.length}</b> pallets · <b>${new Set(lines(Cn).map(l => l.sku)).size}</b> product lines` },
        { t: "cap", label: "Racking capacity", big: P.length, of: cap, unit: "pallets", segs: [["jobber", J.length], ["dropship", Dp.length], ["consumables", Cn.length]], sub: `<b>${pct(P.length, cap)}</b> full · <b>${n0(cap - P.length)}</b> free spaces` }
      ],
      charts: [
        { title: "Dropship units by vendor", body: rankBars(tally(Dp, p => p.vendor, stockUnits), STOCK_COL.dropship), scroll: true, wide: true },
        { title: "Jobber units by category", body: rankBars(tally(lines(J), l => l.category, l => +l.qty || 0), STOCK_COL.jobber) },
        { title: "Consumables cases by item", body: rankBars(tally(lines(Cn), l => (l.description || "").replace(/ \(.*/, ""), l => +l.qty || 0), STOCK_COL.consumables), scroll: true },
        { title: "Pallets by days in location", body: plainCols(AGE.map(a => a[0]), ages, "pallets", "Pallets by days since scanned into location") }
      ]
    };
  } else {
    const G = HSTOCK.garments, cap = (HSTOCK.rails || HG.storageRails) * Math.min(HSTOCK.slotsPerRail || hangSlots, hangSlots);
    for (const g of G) rows.push({ type: g.type, owner: owner(g), pallet: g.id, loc: g.location, delivered: g.deliveredAt, scanned: g.scannedAt, ref: g.id, sku: g.sku, desc: g.description, qty: 1, tote: "" });
    const J = G.filter(g => g.type === "jobber"), Dp = G.filter(g => g.type === "dropship"), vendors = new Set(Dp.map(g => g.vendor)).size;
    const rails = HSTOCK.rails || HG.storageRails, perRail = Array(rails).fill(0);
    for (const g of G) { const k = /HS-R(\d+)/.exec(g.location); if (k && +k[1] <= rails) perRail[+k[1] - 1]++; }
    const ages = AGE.map(() => 0); for (const g of G) { const d = daysIn(g.scannedAt); ages[AGE.findIndex(a => d <= a[1])]++; }
    m = {
      rows, ownerTypes: ["jobber", "dropship"], idLabel: "Garment ID", hasTote: false,
      cards: [
        { t: "jobber", label: "Jobber", big: J.length, unit: "garments", sub: `grade C · <b>${new Set(J.map(g => g.sku)).size}</b> SKUs` },
        { t: "dropship", label: "Dropship vendors", big: Dp.length, unit: "garments", sub: `<b>${vendors}</b> vendors · <b>${new Set(Dp.map(g => g.sku)).size}</b> SKUs` },
        { t: "total", label: "Total hanging stock", big: G.length, unit: "garments", sub: `on <b>${rails}</b> rails` },
        { t: "cap", label: "Rail capacity", big: G.length, of: cap, unit: "slots", segs: [["jobber", J.length], ["dropship", Dp.length]], sub: `<b>${pct(G.length, cap)}</b> full · <b>${n0(cap - G.length)}</b> free slots` }
      ],
      charts: [
        { title: "Dropship garments by vendor", body: rankBars(tally(Dp, g => g.vendor), STOCK_COL.dropship), scroll: true, wide: true },
        { title: "Jobber garments by category", body: rankBars(tally(J, g => g.category), STOCK_COL.jobber) },
        { title: "Garments by rail", body: plainCols(perRail.map((_, i) => "R" + (i + 1)), perRail, "garments", "Garments per storage rail") },
        { title: "Garments by days in location", body: plainCols(AGE.map(a => a[0]), ages, "garments", "Garments by days since scanned into location") }
      ]
    };
  }
  return (stockCache[kind] = m);
}
/* Stockholding cards along the bottom, left of the pop-out, in the same format as the home cards. */
const stockDockEl = document.getElementById("dock-stock");
let stockDockFor = null;
function renderStockDock(kind) {
  if (stockDockFor === kind) return;
  stockDockFor = kind;
  const z = Z[kind], m = stockModel(kind);
  stockDockEl.innerHTML = m.cards.map((c, i) => {
    const col = STOCK_COL[c.t] || z.color;
    const seg = c.segs ? `<div class="seg-bar cap" role="img" aria-label="${c.segs.map(([t, v]) => `${STOCK_NAME[t]} ${v}`).join(", ")}, free ${c.of - c.big}">${c.segs.map(([t, v]) => v ? `<span style="flex:${v};background:${STOCK_COL[t]}" title="${STOCK_NAME[t]}: ${v}"></span>` : "").join("")}<span class="free" style="flex:${Math.max(0, c.of - c.big)}"></span></div>` : "";
    return `<div class="kpi glass" role="button" tabindex="0" style="--c:${col};--i:${i}"><div class="kh"><span class="dot"></span>${c.label}</div>
      <div><b class="big" data-count="${c.big}">${n0(c.big)}</b>${c.of ? `<span class="of"> / ${n0(c.of)}</span>` : ""}</div>
      <div class="sub">${c.unit}${c.sub ? " · " + c.sub : ""}</div>${seg}</div>`;
  }).join("");
  countUp(stockDockEl);
}
stockDockEl.addEventListener("click", e => {
  const k = e.target.closest(".kpi"); if (!k) return;
  const part = e.target.closest(".seg-bar span");
  if (part) selectPart(k, part); else replay(k);
});
function stockPanelHTML(kind) {
  const z = Z[kind], m = stockModel(kind);
  const chips = [["all", "All"], ...m.ownerTypes.map(t => [t, STOCK_NAME[t]])];
  const cols = [["sku", "SKU"], ["desc", "Description"], ["qty", "Qty"], ["owner", "Stock"], ...(m.hasTote ? [["tote", "Tote ID"]] : []), ["pallet", m.idLabel], ["loc", "Location"], ["delivered", "Delivered to site"], ["scanned", "Scanned into location"]];
  return `<div class="sp-bar"><button class="btn back" id="back-all">← Back to view all</button><button class="btn back" id="sp-min" title="Hide the panel and keep the zoomed view">Minimise panel →</button></div>
    <div class="sp-head"><div><div class="kicker"><span class="swatch" style="background:${z.color};color:${z.color}"></span>Section</div><h2>${z.name}</h2><p class="blurb">${ZONE_TEXT[kind]}</p></div>
      <p class="notes">${esc(DATA.source || "Sample data")}${DATA.stock.asOf ? `, as of ${esc(fmtTime(DATA.stock.asOf))}` : ""}. From <code>js/sample-stock.js</code>.</p></div>
    <div class="sp-charts">${m.charts.map(c => `<div class="cbox${c.wide ? " wide" : ""}" style="--c:${z.color}"><h3>${c.title}</h3><div class="${/class="cols/.test(c.body) ? "" : "scroll"}">${c.body}</div></div>`).join("")}</div>
    <div class="sp-table">
      <div class="sp-tools"><h3>Stock detail</h3>
        <input type="search" id="sp-q" placeholder="Search SKU, item, ID, location or vendor" aria-label="Search stock">
        <div class="chips" role="group" aria-label="Filter by stock">${chips.map(([t, n], i) => `<button class="chip" data-t="${t}" aria-pressed="${i === 0}">${n}</button>`).join("")}</div>
        <span class="count" id="sp-count"></span></div>
      <table class="stock"><thead><tr>${cols.map(([k, n]) => `<th data-k="${k}"${k === "qty" ? ' class="num"' : ""}><button>${n}</button></th>`).join("")}</tr></thead><tbody id="sp-body"></tbody></table>
      <button class="btn more" id="sp-more" hidden>Show more</button>
    </div>`;
}
const tableState = {}, PREVIEW_ROWS = 12;   // the table shows a preview until it is expanded
function wireStockPanel(kind) {
  const m = stockModel(kind), st = tableState[kind] = tableState[kind] || { q: "", t: "all", k: "loc", dir: 1, limit: 150, open: false };
  const body = panel.querySelector("#sp-body"), q = panel.querySelector("#sp-q"), more = panel.querySelector("#sp-more"), count = panel.querySelector("#sp-count");
  q.value = st.q;
  panel.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.t === st.t)));
  const draw = () => {
    const needle = st.q.trim().toLowerCase();
    let rows = m.rows.filter(r => (st.t === "all" || r.type === st.t) && (!needle || `${r.sku} ${r.desc} ${r.owner} ${r.tote} ${r.pallet} ${r.loc}`.toLowerCase().includes(needle)));
    const k = st.k; rows = rows.slice().sort((a, b) => (k === "qty" ? a[k] - b[k] : String(a[k]).localeCompare(String(b[k]))) * st.dir);
    const shown = rows.slice(0, st.open ? st.limit : PREVIEW_ROWS);
    body.innerHTML = shown.map(r => `<tr data-ref="${esc(r.ref)}" tabindex="0"><td class="mono">${esc(r.sku)}</td><td title="${esc(r.desc)}">${esc(r.desc)}</td><td class="num">${n0(r.qty)}</td><td><span class="own" style="--c:${STOCK_COL[r.type]}"></span>${esc(r.owner)}</td>${m.hasTote ? `<td class="mono">${esc(r.tote || "–")}</td>` : ""}<td class="mono">${esc(r.pallet)}</td><td class="mono">${esc(r.loc)}</td><td>${esc(fmtShort(r.delivered))}</td><td>${esc(fmtShort(r.scanned))}</td></tr>`).join("")
      || `<tr><td colspan="9" class="empty">No stock matches.</td></tr>`;
    count.textContent = `${n0(shown.length)} of ${n0(rows.length)} lines`;
    more.hidden = rows.length <= (st.open ? st.limit : PREVIEW_ROWS);
    more.textContent = st.open ? "Show 300 more" : `Expand table (${n0(rows.length)} lines)`;
    panel.querySelectorAll("th").forEach(th => th.setAttribute("aria-sort", th.dataset.k === st.k ? (st.dir > 0 ? "ascending" : "descending") : "none"));
  };
  q.addEventListener("input", () => { st.q = q.value; st.limit = 150; draw(); });
  panel.querySelector(".chips").addEventListener("click", e => { const c = e.target.closest(".chip"); if (!c) return; st.t = c.dataset.t; st.limit = 150; panel.querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", String(x === c))); draw(); });
  panel.querySelector("thead").addEventListener("click", e => { const th = e.target.closest("th"); if (!th) return; st.dir = st.k === th.dataset.k ? -st.dir : 1; st.k = th.dataset.k; draw(); });
  more.addEventListener("click", () => { if (st.open) st.limit += 300; else st.open = true; draw(); });
  const openRef = tr => { const i = HOVER_BY_REF.get(tr.dataset.ref); if (i != null) openCard(i); };
  body.addEventListener("click", e => { const tr = e.target.closest("tr[data-ref]"); if (tr) openRef(tr); });
  body.addEventListener("keydown", e => { const tr = e.target.closest("tr[data-ref]"); if (tr && e.key === "Enter") openRef(tr); });
  draw();
  panel.querySelector("#back-all").addEventListener("click", () => setFocus("all"));
  panel.querySelector("#sp-min").addEventListener("click", () => setMini(true));
}
/* Minimise: hide the pop-out but stay zoomed into the storage area. */
function setMini(on) {
  document.querySelector(".app").classList.toggle("mini", on);
  document.getElementById("btn-panel").hidden = !on;
  if (on) document.getElementById("btn-panel").focus();
}
document.getElementById("btn-panel").addEventListener("click", () => setMini(false));
const HOVER_BY_REF = new Map();

/* Charts animate again when clicked. A click on one column, bar or grade picks it out and shows its value. */
function restartAnim(el) { if (!el) return; el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }
function clearSel(k) { k.classList.remove("has-sel"); k.querySelectorAll(".sel").forEach(x => x.classList.remove("sel")); const r = k.querySelector(".read"); if (r) r.textContent = ""; }
function flash(k) { k.classList.remove("flash"); void k.offsetWidth; k.classList.add("flash"); }
function replay(k) {
  clearSel(k); flash(k);
  k.querySelectorAll(".cols i, .bt span, .seg-bar, .ring .arc").forEach(restartAnim);
  countUp(k);
}
function selectPart(k, part) {
  const was = part.classList.contains("sel");
  clearSel(k);
  if (was) return;
  k.classList.add("has-sel"); part.classList.add("sel");
  const g = part.dataset.g;
  if (g) k.querySelectorAll(`[data-g="${g}"]`).forEach(x => x.classList.add("sel"));
  if (part.matches(".cols span")) { restartAnim(part.querySelector("i")); const r = k.querySelector(".read"); if (r) r.textContent = part.dataset.r || ""; }
  else if (part.matches("ul.bars li")) restartAnim(part.querySelector(".bt span"));
  else k.querySelectorAll(".seg-bar .sel, .ring .arc.sel").forEach(restartAnim);
  flash(k);
}
/* Numbers count up from zero when a card appears. */
function countUp(root) {
  const els = [...root.querySelectorAll("[data-count]")];
  if (reduceMotion || !els.length) return;
  const t0 = performance.now(), D_MS = 900;
  els.forEach(el => el.textContent = "0");
  const step = now => {
    const k = Math.min(1, (now - t0) / D_MS), e = 1 - (1 - k) ** 3;
    for (const el of els) el.textContent = n0(Math.round(+el.dataset.count * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
/* Arrivals per hour as small columns. */
function hourly(times) {
  const asOf = new Date(DATA.asOf || Date.now()), hrs = times.map(t => new Date(t)).filter(d => !isNaN(d)).map(d => d.getHours());
  const to = asOf.getHours(), from = Math.min(to, ...hrs), a = Array(to - from + 1).fill(0);
  for (const h of hrs) if (h >= from && h <= to) a[h - from]++;
  return { a, from, to };
}
function colsHTML({ a, from, to }, what, unit) {
  const max = Math.max(1, ...a), hh = h => String(h).padStart(2, "0") + ":00";
  return `<div class="cols" role="img" aria-label="${what} per hour, ${hh(from)} to ${hh(to)}, peak ${max}">${a.map((v, j) => `<span class="${v === max ? "top" : ""}" style="--j:${j}" title="${hh(from + j)}: ${v}" data-r="${hh(from + j)} · ${v} ${unit}"><i style="height:${(100 * v / max).toFixed(1)}%"></i></span>`).join("")}</div>
    <div class="axis"><span>${hh(from)}</span><span class="read" aria-live="polite"></span><span>${hh(to)}</span></div>`;
}
/* Bottom dock: today's numbers for inbound, conveyor output (grade and route) and despatch. */
function renderDock() {
  const cages = DATA.inboundCages, pals = DATA.despatchPallets, benches = DATA.benchOutput;
  const units = list => list.reduce((a, r) => a + (r.skus || []).reduce((b, s) => b + (+s.qty || 0), 0), 0);
  const skus = new Set(cages.flatMap(c => (c.skus || []).map(s => s.sku))).size;
  const lastIn = cages.map(c => c.deliveredAt).sort().pop();
  const g = { A: 0, B: 0, C: 0 }, r = {};
  let open = 0;
  for (const b of benches) {
    for (const k in g) g[k] += +(b.grades || {})[k] || 0;
    for (const [n, v] of Object.entries(b.routes || {})) r[n] = (r[n] || 0) + (+v || 0);
    if (b.status && b.status !== "Closed") open++;
  }
  const totes = pals.reduce((a, p) => a + (+p.totes || 0), 0), lanes = new Set(pals.map(p => p.lane)).size;
  const hm = s => s ? esc(fmtTime(s).split(", ").pop()) : "–";
  const card = (id, cls, c, label, body) => `<div class="kpi glass ${cls}" role="button" tabindex="0" data-id="${id}" style="--c:${c}" aria-label="${label}: open ${Z[id].name}">
      <div class="kh"><span class="dot"></span>${label}<span class="t">Today</span></div>${body}</div>`;
  const cards = [
    card("inbound", "", Z.inbound.color, "Inbound", `<b class="big" data-count="${cages.length}">${n0(cages.length)}</b>
      <div class="sub">cages received · <b>${n0(units(cages))}</b> units · <b>${n0(skus)}</b> SKUs · last at <b>${hm(lastIn)}</b></div>
      ${colsHTML(hourly(cages.map(c => c.deliveredAt)), "Cages delivered", "cages")}`),
    card("conveyor", "", Z.conveyor.color, "Conveyor output", benches.length ? gradeRings(g, true) : `<div class="sub">No bench output data loaded.</div>`),
    card("conveyor", "routes", Z.conveyor.color, "Output by despatch route", routeBlock(r)),
    card("despatch", "", Z.despatch.color, "Despatch", `<b class="big" data-count="${pals.length}">${n0(pals.length)}</b>
      <div class="sub">pallets built · <b>${n0(totes)}</b> totes · <b>${n0(units(pals))}</b> units · <b>${lanes}</b> of ${DS.lines} lanes</div>
      ${colsHTML(hourly(pals.map(p => p.builtAt)), "Pallets built", "pallets")}`)
  ];
  dockEl.innerHTML = cards.join("");
  [...dockEl.children].forEach((c, i) => c.style.setProperty("--i", i));
  dockEl.querySelectorAll("ul.bars li").forEach((li, j) => li.style.setProperty("--j", j));
  dockEl.addEventListener("click", e => {
    const k = e.target.closest(".kpi"); if (!k) return;
    const part = e.target.closest(".cols span, ul.bars li, ul.rows li, ul.legend li, .seg-bar span, .ring .arc");
    if (part) selectPart(k, part); else replay(k);
    if (k.dataset.id !== current) setFocus(k.dataset.id);
  });
  dockEl.addEventListener("keydown", e => { const k = e.target.closest(".kpi"); if (k && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setFocus(k.dataset.id); } });
  countUp(dockEl);
}
function makeLabels() {
  for (const z of ZONES) {
    const el = document.createElement("div");
    el.className = "zlabel"; el.style.setProperty("--zc", z.color);
    el.innerHTML = z.name + (C[z.id] && C[z.id].guess ? `<span class="g">guess</span>` : "");
    el.addEventListener("click", () => setFocus(z.id));
    labelsEl.appendChild(el); z.label = el;
    z.anchor = new T.Vector3(z.anchorAt[0], 4.5, z.anchorAt[1]);
  }
}
const _v = new T.Vector3();
function placeLabels() {
  if (labelsEl.hidden) return;
  const w = viewport.clientWidth, h = viewport.clientHeight;
  for (const z of ZONES) {
    _v.copy(z.anchor).project(camera);
    const vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
    z.label.style.display = vis ? "" : "none";
    if (vis) z.label.style.transform = `translate(${(_v.x + 1) / 2 * w}px, ${(1 - _v.y) / 2 * h}px) translate(-50%, -100%)`;
  }
}

/* ---------- Hover and click on cages, pallets and benches ----------
   Hover: the item lifts slightly and a compact card follows the pointer.
   Click: the item pops out (lifts higher) and the full card opens beside it. */
const ray = new T.Raycaster(), ndc = new T.Vector2(), card = document.getElementById("card");
const LIFT_HOVER = 0.25, LIFT_OPEN = 1.1;
let hovered = -1, selected = -1;
const lifts = new Map();                       // hoverable index -> { cur, target }
const _m4 = new T.Matrix4();
function setLift(i, target) {
  const h = hoverables[i]; if (!h || !h.lift || !h.parts) return;
  const s = lifts.get(i) || { cur: 0, target: 0 }; s.target = target; lifts.set(i, s); invalidate();
}
function applyLift(i, y) {
  const bar = hoverables[i].bar;
  if (bar) bar.g.position.y = bar.baseY + y + (hoverables[i].arc || 0);
  const mk = hoverables[i].mark;
  if (mk) {
    const t = Math.min(1, y / LIFT_HOVER);
    mk.g.position.y = mk.baseY + y + 0.35 * t * mk.s;
    mk.g.scale.setScalar(mk.s * (1 + 0.35 * t));
    mk.halo.visible = t > 0.01; mk.halo.material.opacity = 0.32 * t;
  }
  for (const { k, i: idx } of hoverables[i].parts) {
    const b = buckets.get(k), h = hoverables[i]; _m4.copy(b.list[idx]);
    if (h.slide) _m4.elements[14] += y * h.slide; else _m4.elements[13] += y;   // rack pallets slide out into the aisle
    for (const im of b.meshes) { im.setMatrixAt(idx, _m4); im.instanceMatrix.needsUpdate = true; }
  }
}
function stepLifts(dt) {
  let moving = false;
  for (const [i, s] of lifts) {
    const d = s.target - s.cur;
    s.cur = Math.abs(d) < 0.003 || reduceMotion ? s.target : s.cur + d * Math.min(1, dt * 12);
    applyLift(i, s.cur);
    if (s.cur !== s.target) moving = true; else if (s.target === 0) lifts.delete(i);
  }
  return moving;
}
const liftOf = i => (lifts.get(i) || { cur: 0 }).cur;
function frameBox(box, i, pad) {
  const h = hoverables[i];
  const l = liftOf(i);
  box.position.set(h.x, h.y + (h.slide ? 0 : l), h.z + (h.slide ? l * h.slide : 0)); box.scale.set(h.w + pad, h.h + pad, h.d + pad); box.visible = true;
}

const sum = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
const n0 = v => Number(v || 0).toLocaleString("en-GB");
const pct = (v, t) => t ? Math.round(100 * v / t) + "%" : "–";
/* Grade split: thin segmented bar + one row per grade with swatch, units and share. */
function gradeBlock(g) {
  const total = sum(g), keys = ["A", "B", "C"];
  return `<div class="seg-bar" role="img" aria-label="Grade split: ${keys.map(k => `${k} ${pct(g[k], total)}`).join(", ")}">${keys.map(k => g[k] ? `<span class="g${k}" data-g="${k}" style="flex:${g[k]}" title="Grade ${k}: ${n0(g[k])}"></span>` : "").join("")}</div>
    <ul class="rows">${keys.map(k => `<li data-g="${k}"><span class="sw g${k}"></span><span>Grade ${k}</span><b>${n0(g[k])}</b><span class="pc">${pct(g[k], total)}</span></li>`).join("")}</ul>`;
}
/* Grade split on the home card: concentric rings (one per grade, arc = share) with a legend beside them. */
function gradeRings(g, main) {
  const total = sum(g), keys = ["A", "B", "C"], R = [42, 33, 24];
  const short = total >= 1e4 ? (total / 1e3).toFixed(1) + "k" : n0(total);
  return `<div class="grades${main ? " main" : ""}"><svg class="ring" viewBox="0 0 100 100" role="img" aria-label="Grade split: ${keys.map(k => `${k} ${pct(g[k], total)}`).join(", ")}">
      ${keys.map((k, i) => `<circle class="trk" cx="50" cy="50" r="${R[i]}" pathLength="100"/><circle class="arc g${k}" data-g="${k}" cx="50" cy="50" r="${R[i]}" pathLength="100" style="--p:${total ? (100 * g[k] / total).toFixed(1) : 0};--j:${i}"><title>Grade ${k}: ${n0(g[k])} units</title></circle>`).join("")}
      <text x="50" y="50" class="rv">${short}</text><text x="50" y="59" class="rl">units</text></svg>
    <ul class="legend">${keys.map(k => `<li data-g="${k}" title="Grade ${k}: ${n0(g[k])} units"><span class="ln"><span class="sw g${k}"></span>Grade ${k}</span><b>${pct(g[k], total)}</b><span class="lu">${n0(g[k])} units</span></li>`).join("")}</ul></div>`;
}
/* Routes: ranked horizontal bars, one hue, largest first, figures beside each. */
function routeBlock(r) {
  const names = DATA.routes.length ? DATA.routes : Object.keys(r || {});
  const rows = names.map(n => [n, +(r || {})[n] || 0]).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...rows.map(x => x[1])), total = sum(r);
  return `<ul class="bars">${rows.map(([n, v], j) => `<li class="${j === 0 && v ? "top" : ""}" title="${esc(n)}: ${n0(v)} units (${pct(v, total)})"><span class="bn">${esc(n)}</span><span class="bt"><span style="width:${(100 * v / max).toFixed(1)}%"></span></span><b>${n0(v)}</b></li>`).join("")}</ul>`;
}
function skuTable(skus, limit) {
  const show = limit ? skus.slice(0, limit) : skus;
  return `<table class="skus">${show.map(s => `<tr><td class="sku">${esc(s.sku)}</td><td>${esc(s.description || "")}</td><td class="q">×${esc(s.qty)}</td></tr>`).join("")}</table>
    ${skus.length > show.length ? `<div class="tip-more">+ ${skus.length - show.length} more SKUs</div>` : ""}`;
}
const KIND = { vbin: "Vendor bin", chute: "Chute", cage: "Inbound cage", pallet: "Despatch pallet", bench: "Pack bench", stock: "Storage pallet", garment: "Hanging garment" };
const owner = r => r.type === "dropship" ? r.vendor || "Dropship" : r.type === "jobber" ? "Jobber (grade C)" : "Consumables";
const stockUnits = r => r.totes ? r.totes.reduce((a, t) => a + t.lines.reduce((b, l) => b + (+l.qty || 0), 0), 0) : (r.lines || []).reduce((a, l) => a + (+l.qty || 0), 0);
function head(h, closable) {
  const r = h.rec, id = h.kind === "bench" ? "Bench " + r.bench : h.kind === "chute" ? "Chute " + r.chute : h.kind === "vbin" ? r.location : (r.id || "No ID");
  return `<div class="tip-h"><span class="tip-k">${KIND[h.kind]}</span><b>${esc(id)}</b>${closable ? `<button class="x" aria-label="Close" data-close>×</button>` : ""}</div>`;
}
const dl = rows => `<dl>${rows.filter(([, v]) => v != null && v !== "").map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
const ragTag = st => `<span class="rag-tag" style="--rag:${RAG[st].c}"><i></i>${RAG[st].label}</span>`;
function chuteHTML(h, full) {
  const r = h.rec, b = r.benches || [];
  const rows = [["Fill", r.status === "closed" ? "Closed" : r.fill + "%"], ["Since", r.since ? hhmm(r.since) : null], ["Reason", r.reason], ["Benches", b.map(x => x.bench + " " + (x.status || "").toLowerCase()).join(", ")]];
  if (full) rows.push(["Units today", n0(b.reduce((a, x) => a + (+x.units || 0), 0))]);
  return head(h, full).replace("</b>", "</b>" + ragTag(r.status)) + dl(rows) + (full ? "" : `<div class="tip-hint">Click for details</div>`);
}
function vbinHours(labels, vals) {
  const max = Math.max(1, ...vals), top = vals.indexOf(Math.max(...vals));
  return `<div class="vb-hrs" role="img" aria-label="Units dropped per hour: ${labels.map((l, j) => `${l}:00 ${vals[j]}`).join(", ")}">${vals.map((v, j) => `<span class="${j === top ? "top" : ""}" title="${labels[j]}:00 · ${v} units"><em>${v}</em><i style="height:${Math.max(3, 100 * v / max).toFixed(1)}%"></i><b>${labels[j]}</b></span>`).join("")}</div>`;
}
const VS_TOTAL = Math.max(1, [...VMETA.values()].reduce((t, v) => t + (v.annualUnits || 0), 0));
function vbinHTML(h, full) {
  const r = h.rec, fill = Math.round(100 * (r.inBin || 0) / (r.capacity || 1)), R = VS_RANGES[vsRange];
  const m = VMETA.get(r.vendor);
  const who = r.brands ? [["Brands", `${r.brands.length} smaller brands share this bin`]]
    : [["Category", vCat(m)], ["Status", m ? m.status : null]];
  const rows = [["Vendor", r.vendor || "Spare bin"], ...who, ["In the bin", `${n0(r.inBin)} units · ${fill}% full`], ["Dropped today", `${n0(r.unitsToday)} units · ${n0(r.drops)} drops`],
    [R.label, `${n0(R.of(r))} units · ${vsLevel(r)}`]];
  if (full && vsRange !== "hour") rows.push(["Last hour", `${n0(vsBusy(r))} units`]);
  if (!full) return head(h) + dl(rows.filter(([k]) => k !== "Status" || (m && m.status !== "Live"))) + `<div class="tip-hint">Click for hourly volume</div>`;
  if (m) rows.splice(1, 0, ["Supplier", m.supplier]);
  const annual = m ? m.annualUnits : r.brands ? r.brands.reduce((t, n) => t + ((VMETA.get(n) || {}).annualUnits || 0), 0) : 0;
  if (r.vendor) rows.push(["Returns a year", annual ? `${n0(annual)} units · ${(100 * annual / VS_TOTAL).toFixed(1)}% of mix` : "None yet"]);
  rows.push(["Last drop", r.lastDropAt ? hhmm(r.lastDropAt) : null], ["Last emptied", r.emptiedAt ? hhmm(r.emptiedAt) : null], ["Bin ID", r.id]);
  const hrs = (VS.hours || []).map(t => t.slice(0, 2));
  return head(h, true) + `<div class="vb-fill" style="--f:${fill}%"><span></span></div>` + dl(rows)
    + `<div class="tip-s">Units dropped per hour, today</div>` + vbinHours(hrs, r.hourly || [])
    + (r.daily ? `<div class="tip-s">Units dropped per day, last 7 days</div>` + vbinHours((VS.days || []).map(d => new Date(d).toLocaleDateString("en-GB", { weekday: "short" }).slice(0, 2)), r.daily) : "")
    + (r.brands ? `<div class="tip-s">Brands in this bin</div><p class="vb-brands">${r.brands.map(n => { const v = VMETA.get(n); return `<span title="${esc(v ? v.supplier + " · " + v.status : "")}">${esc(n)}${v ? ` <em>${n0(v.annualUnits)}</em>` : ""}</span>`; }).join("")}</p>` : "");
}
function ageText(h) {
  const a = itemAge(h.kind, h.rec); if (!a) return null;
  const t = a >= 1 ? `${Math.floor(a)}h ${String(Math.round((a % 1) * 60)).padStart(2, "0")}m` : `${Math.round(a * 60)}m`;
  return isAged(h.kind, h.rec) ? `${t} · aged (over ${AGE_LIMIT[h.kind]}h)` : t;
}
function compactHTML(h) {
  const r = h.rec;
  if (h.kind === "vbin") return vbinHTML(h, false);
  if (h.kind === "chute") return chuteHTML(h, false);
  if (h.kind === "stock") return head(h) + dl([[r.type === "dropship" ? "Vendor" : "Stock", owner(r)], ["Location", r.location], [r.totes ? "Totes" : "Units", r.totes ? r.totes.length : n0(stockUnits(r))]]) + `<div class="tip-hint">Click for totes and SKUs</div>`;
  if (h.kind === "garment") return head(h) + dl([["SKU", r.sku], ["Location", r.location], ["Stock", owner(r)]]) + `<div class="tip-hint">Click for details</div>`;
  const rows = h.kind === "cage" ? [["From", r.origin], ["Delivered", fmtTime(r.deliveredAt)], ["Waiting", ageText(h)]]
    : h.kind === "pallet" ? [["Route", r.route || r.destination], ["Lane", r.lane], ["Waiting", ageText(h)]]
    : r.missing ? [["Output", "No data"]] : [["Today", n0(r.units) + " units"], ["Status", r.status]];
  return head(h) + dl(rows) + `<div class="tip-hint">Click for ${h.kind === "bench" ? "output" : "SKUs and details"}</div>`;
}
function fullHTML(h) {
  const r = h.rec, skus = Array.isArray(r.skus) ? r.skus : [], units = skus.reduce((a, s) => a + (+s.qty || 0), 0);
  if (h.kind === "chute") return chuteHTML(h, true);
  if (h.kind === "vbin") return vbinHTML(h, true);
  if (h.kind === "bench") {
    if (r.missing) return head(h, true) + `<p class="tip-hint">No output data for this bench.</p>`;
    return head(h, true) + dl([["Chute", r.chute], ["Operator", r.operator], ["Status", r.status], ["Units today", n0(r.units)], ["Units per hour", r.unitsPerHour], ["Last item", r.lastItemAt ? fmtTime(r.lastItemAt) : null]])
      + `<div class="tip-s">By grade</div>${gradeBlock(r.grades || {})}<div class="tip-s">By despatch route</div>${routeBlock(r.routes)}`;
  }
  if (h.kind === "garment") return head(h, true) + dl([["SKU", r.sku], ["Item", r.description], ["Stock", owner(r)], ["Vendor status", r.type === "dropship" && VMETA.get(r.vendor) ? VMETA.get(r.vendor).status : null], ["Category", r.category], ["Location", r.location], ["Delivered", fmtTime(r.deliveredAt)], ["Scanned in", fmtTime(r.scannedAt)]]);
  if (h.kind === "stock") {
    const lines = r.totes ? r.totes.flatMap(t => t.lines.map(l => ({ ...l, tote: t.id }))) : (r.lines || []);
    const vm = r.type === "dropship" ? VMETA.get(r.vendor) : null;
    return head(h, true) + dl([[r.type === "dropship" ? "Vendor" : "Stock", owner(r)], ["Supplier", vm && vm.supplier], ["Vendor status", vm && vm.status], ["Location", r.location], ["Delivered", fmtTime(r.deliveredAt)], ["Scanned in", fmtTime(r.scannedAt)], ["Totes", r.totes ? r.totes.length + " (" + (r.toteColour || "") + ")" : null]])
      + `<div class="tip-s">${lines.length} SKU line${lines.length === 1 ? "" : "s"} · ${n0(stockUnits(r))} ${r.type === "consumables" ? "cases" : "units"}</div>
      <table class="skus">${lines.map(l => `<tr>${l.tote ? `<td class="sku">${esc(l.tote)}</td>` : ""}<td class="sku">${esc(l.sku)}</td><td>${esc(l.description || "")}</td><td class="q">×${esc(l.qty)}</td></tr>`).join("")}</table>`;
  }
  const rows = h.kind === "cage"
    ? [["From", r.origin], ["Delivered", fmtTime(r.deliveredAt)], ["Waiting", ageText(h)], ["Trailer", r.trailer], ["Door", r.door != null ? "D" + r.door : null]]
    : [["Route", r.route || r.destination], ["Lane", r.lane], ["Built", fmtTime(r.builtAt)], ["Waiting", ageText(h)], ["Packed at", r.packedAt], ["Totes", r.totes]];
  return head(h, true) + dl(rows) + `<div class="tip-s">${skus.length} SKU${skus.length === 1 ? "" : "s"} · ${n0(units)} units</div>` + skuTable(skus);
}

function pickAt(cx, cy) {
  if (!hitMesh) return -1;
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const hit of ray.intersectObject(hitMesh, false)) { const h = hoverables[hit.instanceId]; if (current === "all" || current === h.zone) return hit.instanceId; }
  return -1;
}
const ground = new T.Plane(new T.Vector3(0, 1, 0), 0), _g = new T.Vector3();
function zoneAt(cx, cy) {
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(ground, _g)) return null;
  world.worldToLocal(_g);
  for (const z of ZONES) for (const r of rects[z.id]) if (_g.x >= r.x0 && _g.x <= r.x1 && _g.z >= r.z0 && _g.z <= r.z1) return z.id;
  return null;
}
function setHover(i, cx, cy) {
  if (i !== hovered) {
    if (hovered >= 0 && hovered !== selected) setLift(hovered, 0);
    hovered = i;
    if (i >= 0) {
      if (i !== selected) setLift(i, LIFT_HOVER);
      tip.innerHTML = compactHTML(hoverables[i]); tip.hidden = i === selected;
      renderer.domElement.style.cursor = "pointer";
    } else { tip.hidden = true; hoverBox.visible = false; renderer.domElement.style.cursor = ""; }
    invalidate();
  }
  if (i >= 0 && !tip.hidden) {
    const sr = viewport.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = cx - sr.left + 16, y = cy - sr.top + 16;
    if (x + tw > sr.width - 8) x = cx - sr.left - tw - 16;
    if (y + th > sr.height - 8) y = Math.max(8, sr.height - th - 8);
    tip.style.transform = `translate(${Math.max(8, x)}px, ${y}px)`;
  }
}
function openCard(i) {
  if (selected >= 0 && selected !== i) setLift(selected, 0);
  selected = i; tip.hidden = true;
  setLift(i, LIFT_OPEN);
  clearTimeout(cardOutT); card.classList.remove("out");
  card.innerHTML = fullHTML(hoverables[i]); card.hidden = false; card.scrollTop = 0;
  // replay the morph-in from the item just clicked
  card.classList.remove("morph"); placeCard(); void card.offsetWidth; card.classList.add("morph");
  invalidate();
}
function closeCard() {
  if (selected < 0) return;
  setLift(selected, selected === hovered ? LIFT_HOVER : 0);
  selected = -1; selBox.visible = false; invalidate();
  // shrink back towards the item, then hide
  if (reduceMotion || card.hidden) { card.hidden = true; return; }
  card.classList.remove("morph"); card.classList.add("out");
  clearTimeout(cardOutT); cardOutT = setTimeout(() => { card.hidden = true; card.classList.remove("out"); }, 170);
}
function hideTip() { setHover(-1); closeCard(); }
card.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeCard(); });
const _a = new T.Vector3();
let cardOutT = 0;
function placeCard() {
  if (hovered >= 0) frameBox(hoverBox, hovered, 0.06);
  if (selected < 0) return;
  frameBox(selBox, selected, 0.1);
  const h = hoverables[selected];
  const l = liftOf(selected);
  _a.set(h.x, h.y + h.h / 2 + (h.slide ? 0 : l), h.z + (h.slide ? l * h.slide : 0)); world.localToWorld(_a); _a.project(camera);
  const w = viewport.clientWidth, ht = viewport.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight;
  const px = (_a.x + 1) / 2 * w, py = (1 - _a.y) / 2 * ht;
  let x = px + 24; if (x + cw > w - 8) x = px - cw - 24;
  const y = Math.min(Math.max(8, py - 40), Math.max(8, ht - ch - 8));
  // position with left/top so the open animation (a scale from the clicked item) can own transform
  const cx = Math.max(8, Math.min(x, w - cw - 8));
  card.style.left = cx + "px"; card.style.top = y + "px";
  card.style.transformOrigin = `${(px - cx).toFixed(0)}px ${(py - y).toFixed(0)}px`;
}

let pending = null;
renderer.domElement.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse") return;
  if (!e.buttons) pending = [e.clientX, e.clientY];
  invalidate();
});
// The camera drifts with the pointer anywhere on the page, including over the glass panels.
addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || reduceMotion) return;
  par.tx = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
  par.ty = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
  invalidate();
});
document.documentElement.addEventListener("pointerleave", () => { par.tx = par.ty = 0; invalidate(); });
renderer.domElement.addEventListener("pointerleave", () => { pending = null; setHover(-1); setHoverZone(null); invalidate(); });
let downAt = null;
renderer.domElement.addEventListener("pointerdown", e => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener("pointerup", e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  const i = pickAt(e.clientX, e.clientY);
  if (i >= 0 && i !== selected) return openCard(i);
  closeCard();
  // Clicking the floor of another area opens that section
  const zid = i < 0 ? zoneAt(e.clientX, e.clientY) : null;
  if (zid && zid !== current) setFocus(zid);
});
controls.addEventListener("start", () => setHover(-1));

function applyTheme() {
  // Dark mode reads its navy tones as screen colours (sRGB) so they stay deep after lighting.
  const col = n => { const c = new T.Color(css(n)); return isDark() ? c.convertSRGBToLinear().multiplyScalar(1.6) : c; };
  scene.background = col("--scene");
  greyCol.copy(col("--dim"));
  if (shell) { const u = shell.groundMat.uniforms; u.uBg.value.copy(scene.background); u.uBase.value.set(css("--ground")); u.uLine.value.set(css("--grid")); }
  if (shell) { shell.floorMat.color.copy(col("--floor")); shell.wallMat.color.copy(col("--wall")); }
  if (shell) recolour();
  dispatchEvent(new CustomEvent("asc-map-theme"));
  const dark = isDark();
  const b = document.getElementById("btn-theme");
  b.textContent = dark ? "Light mode" : "Dark mode"; b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  invalidate();
}
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h);
  inset = hudInsets();
  offTo = { x: (inset.r - inset.l) / 2, y: inset.b / 2 };
  if (!animOff) offCur = { ...offTo };          // during a section change the offset glides with the camera instead
  applyOffset();
  moveNavInd(); invalidate();
}
/* The screen-space shift that centres the view in the free area between the panels. */
let offCur = { x: 0, y: 0 }, offTo = { x: 0, y: 0 }, animOff = false;
function applyOffset() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (offCur.x || offCur.y) camera.setViewOffset(w, h, offCur.x, offCur.y, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

/* ---------- Smart insights ----------
   Alerts worked out from the data: cages receipted but not inducted, benches grading
   everything C or sending it for investigation, and despatch pallets that are aged or
   were left behind when their route was collected. Tick to mark actioned, or escalate.
   Their state is kept in this browser only (localStorage) until a real feed takes over. */
const insEl = document.getElementById("ins-list"), insN = document.getElementById("ins-n");
const INS_KEY = "asc-map-insights";
let insState = {}, insFilter = "open", INSIGHTS = [];
try { insState = JSON.parse(localStorage.getItem(INS_KEY) || "{}") || {}; } catch (e) { insState = {}; }
const saveIns = () => { try { localStorage.setItem(INS_KEY, JSON.stringify(insState)); } catch (e) {} };
const hoursAgo = t => (new Date(DATA.asOf || Date.now()) - new Date(t)) / 36e5;
const hm2 = h => h >= 1 ? `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, "0")}m` : `${Math.round(h * 60)}m`;
const hhmm = t => esc(fmtTime(t).split(", ").pop());
function buildInsights() {
  const out = [], idx = new Map();
  hoverables.forEach((h, i) => { if (h.kind === "chute") idx.set("CH" + h.rec.chute, i); else if (h.kind === "vbin") idx.set("VB" + h.rec.id, i); else if (h.rec && (h.rec.id || h.rec.bench)) idx.set(h.kind === "bench" ? "B" + h.rec.bench : h.rec.id, i); });
  const add = o => out.push({ ...o, at: o.ref != null ? idx.get(o.ref) : undefined });
  // Inbound: cages receipted but still waiting to go onto the conveyor
  const CAGE_H = AGE_LIMIT.cage;
  const old = DATA.inboundCages.map(c => [c, hoursAgo(c.deliveredAt)]).filter(([, h]) => h > CAGE_H).sort((a, b) => b[1] - a[1]);
  old.slice(0, 3).forEach(([c, h]) => add({ id: "cage-" + c.id, sev: "high", area: "inbound", ref: c.id, t: c.deliveredAt,
    title: `Cage ${c.id} not processed`, msg: `Receipted ${hhmm(c.deliveredAt)} off ${esc(c.trailer || "trailer")} at door D${c.door}, still not inducted onto the conveyor after ${hm2(h)}.` }));
  if (old.length > 3) add({ id: "cage-more", sev: "med", area: "inbound", ref: old[3][0].id, t: old[3][0].deliveredAt,
    title: `${old.length - 3} more cages waiting over ${CAGE_H}h`, msg: `Receipted between ${hhmm(old[old.length - 1][0].deliveredAt)} and ${hhmm(old[3][0].deliveredAt)} and not yet on the conveyor.` });
  // Benches: grading nearly everything C, or sending a large share for investigation
  for (const b of DATA.benchOutput) {
    const g = b.grades || {}, tot = sum(g); if (tot < 50) continue;
    const c = (+g.C || 0) / tot, inv = (+b.investigate || 0) / Math.max(1, b.units || tot);
    if (c >= 0.6) add({ id: "bench-c-" + b.bench, sev: "high", area: "conveyor", ref: "B" + b.bench, t: b.lastItemAt,
      title: `Bench ${b.bench} grading ${Math.round(c * 100)}% as C`, msg: `${n0(g.C)} of ${n0(tot)} units graded C today${b.operator ? " by " + esc(b.operator) : ""}. Site average is ${pct(INS_AVG_C, 1)}. Check grading.` });
    if (inv >= 0.25) add({ id: "bench-inv-" + b.bench, sev: "med", area: "conveyor", ref: "B" + b.bench, t: b.lastItemAt,
      title: `Bench ${b.bench} sending ${Math.round(inv * 100)}% for investigation`, msg: `${n0(b.investigate)} of ${n0(b.units)} units sent for further investigation today${b.operator ? " by " + esc(b.operator) : ""}.` });
  }
  // Vendor sort: bins that need emptying
  for (const b of VS.bins) {
    const f = (b.inBin || 0) / (b.capacity || 1);
    if (b.vendor && f >= 0.85) add({ id: "vbin-full-" + b.id, sev: f >= 1 ? "high" : "med", area: "vendor", ref: "VB" + b.id, t: b.lastDropAt,
      title: `${esc(b.vendor)} bin ${f >= 1 ? "full" : Math.round(f * 100) + "% full"}`, msg: `${b.location} holds ${n0(b.inBin)} of ${n0(b.capacity)} units. Swap the bin before drops back up at vendor sort.` });
  }
  // Vendor sort: brands that are exiting still have a bin on the floor
  for (const b of VS.bins) {
    const m = VMETA.get(b.vendor);
    if (m && m.status === "Exiting") add({ id: "vbin-exit-" + b.id, sev: "info", area: "vendor", ref: "VB" + b.id, t: b.lastDropAt,
      title: `${esc(b.vendor)} is exiting`, msg: `${esc(m.supplier)} is leaving. ${b.location} holds ${n0(b.inBin)} units; plan the last return and free the slot.` });
  }
  // Conveyor: chutes closed or nearly full (RAG beacons)
  for (const c of Object.values(CHUTE_DATA)) {
    if (c.status === "closed") add({ id: "chute-closed-" + c.chute, sev: "med", area: "conveyor", ref: "CH" + c.chute, t: c.since,
      title: `Chute ${c.chute} closed`, msg: `Closed since ${c.since ? hhmm(c.since) : "earlier"}${c.reason ? ". " + esc(c.reason) : ""}. Items for it recirculate on the sorter.` });
    if (c.status === "full") add({ id: "chute-full-" + c.chute, sev: "med", area: "conveyor", ref: "CH" + c.chute, t: c.since,
      title: `Chute ${c.chute} nearly full`, msg: `${c.reason ? esc(c.reason) + ". " : ""}Clear the tray before it closes and sends items round again.` });
  }
  // Despatch: pallets left behind when their route was collected
  const left = new Set();
  for (const col of DATA.collections || []) {
    const behind = DATA.despatchPallets.filter(p => p.route === col.route && new Date(p.builtAt) < new Date(col.collectedAt));
    if (!behind.length) continue;
    behind.forEach(p => left.add(p.id));
    behind.sort((a, b) => a.builtAt.localeCompare(b.builtAt));
    add({ id: "left-" + col.trailer, sev: "high", area: "despatch", ref: behind[0].id, t: col.collectedAt,
      title: `${behind.length} pallet${behind.length > 1 ? "s" : ""} missed ${esc(col.route)} collection`, msg: `${esc(col.trailer)} collected ${col.pallets} pallets at ${hhmm(col.collectedAt)}, but ${behind.slice(0, 3).map(p => `${p.id} (lane ${p.lane})`).join(", ")}${behind.length > 3 ? " and others" : ""} built before then are still in the lanes.` });
  }
  // Despatch: aged pallets still waiting in the lanes
  const AGED_H = AGE_LIMIT.pallet;
  DATA.despatchPallets.filter(p => !left.has(p.id)).map(p => [p, hoursAgo(p.builtAt)]).filter(([, h]) => h > AGED_H).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .forEach(([p, h]) => add({ id: "aged-" + p.id, sev: "med", area: "despatch", ref: p.id, t: p.builtAt,
      title: `Pallet ${p.id} aged ${hm2(h)}`, msg: `Built ${hhmm(p.builtAt)} for ${esc(p.route)}, still in lane ${p.lane} waiting for collection.` }));
  // Benches: running slow, or idle on a break for a long time
  const packing = DATA.benchOutput.filter(b => b.status === "Packing" && b.unitsPerHour > 0);
  const avgUph = packing.reduce((a, b) => a + b.unitsPerHour, 0) / Math.max(1, packing.length);
  packing.filter(b => b.unitsPerHour < avgUph * 0.6).sort((a, b) => a.unitsPerHour - b.unitsPerHour).slice(0, 2)
    .forEach(b => add({ id: "bench-slow-" + b.bench, sev: "info", area: "conveyor", ref: "B" + b.bench, t: b.lastItemAt,
      title: `Bench ${b.bench} running slow`, msg: `${b.unitsPerHour} units an hour against a floor average of ${Math.round(avgUph)}${b.operator ? ". Operator " + esc(b.operator) : ""}.` }));
  DATA.benchOutput.filter(b => b.status === "On break" && b.lastItemAt && hoursAgo(b.lastItemAt) > 0.75).sort((a, b) => a.lastItemAt.localeCompare(b.lastItemAt)).slice(0, 2)
    .forEach(b => add({ id: "bench-idle-" + b.bench, sev: "info", area: "conveyor", ref: "B" + b.bench, t: b.lastItemAt,
      title: `Bench ${b.bench} idle ${hm2(hoursAgo(b.lastItemAt))}`, msg: `On break since its last item at ${hhmm(b.lastItemAt)}. Its chute may be backing up.` }));
  // Despatch: lanes that are full or nearly full
  const perLane = {}; for (const p of DATA.despatchPallets) perLane[p.lane] = (perLane[p.lane] || 0) + 1;
  Object.entries(perLane).filter(([, n]) => n >= DS.palletsPerLine - 1).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([lane, n]) => {
    const p = DATA.despatchPallets.find(x => String(x.lane) === lane);
    add({ id: "lane-full-" + lane, sev: n >= DS.palletsPerLine ? "med" : "info", area: "despatch", ref: p.id, t: null,
      title: `Lane ${lane} ${n >= DS.palletsPerLine ? "full" : "nearly full"}`, msg: `${n} of ${DS.palletsPerLine} pallet spaces used for ${esc(p.route)}. Book a collection or open another lane.` });
  });
  // Storage: aged stock and capacity
  const rp = (DATA.stock.racking || {}).pallets || [];
  const agedS = rp.filter(p => daysIn(p.scannedAt) > 90);
  if (agedS.length) add({ id: "stock-aged", sev: "info", area: "storage", ref: null, t: null, go: () => goStock("storage", ""),
    title: `${agedS.length} storage pallets over 90 days`, msg: `${agedS.filter(p => p.type === "jobber").length} Jobber, ${agedS.filter(p => p.type === "dropship").length} dropship and ${agedS.filter(p => p.type === "consumables").length} consumables pallets have sat in location for more than 90 days. Review for clearance or return to vendor.` });
  const jd = rp.filter(p => p.type !== "consumables").length;
  if (jd >= 90) add({ id: "stock-cap", sev: jd >= 100 ? "high" : "med", area: "storage", ref: null, t: null, go: () => goStock("storage", ""),
    title: `Jobber and dropship at ${jd} of 100 pallets`, msg: `Close to the agreed limit for red and pink tote pallets. Plan a Jobber collection or vendor returns.` });
  const rank = { high: 0, med: 1, info: 2 };
  return out.sort((a, b) => rank[a.sev] - rank[b.sev] || String(a.t).localeCompare(String(b.t)));
}
let INS_AVG_C = 0;
function renderInsights() {
  const st = id => insState[id] || {};
  const list = INSIGHTS.filter(a => insFilter === "all" || !st(a.id).done);
  const open = INSIGHTS.filter(a => !st(a.id).done).length;
  insN.textContent = open ? `${open} open` : "All clear";
  insN.classList.toggle("ok", !open);
  insEl.innerHTML = list.map((a, j) => {
    const s = st(a.id);
    return `<li class="ins ${a.sev}${s.done ? " done" : ""}${s.esc ? " esc" : ""}" data-id="${a.id}" style="--j:${j}">
      <button class="ins-tick" data-act="done" aria-pressed="${!!s.done}" title="${s.done ? "Mark as open" : "Mark as actioned"}" aria-label="${s.done ? "Mark as open" : "Mark as actioned"}"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="ins-b" role="button" tabindex="0" data-act="go" title="Show on the map">
        <div class="ins-t"><span class="ins-dot"></span><b>${a.title}</b>${s.esc ? `<span class="ins-tag">Escalated</span>` : ""}</div>
        <p>${a.msg}</p>
        <div class="ins-m"><span>${Z[a.area].name}${a.t ? " · " + hhmm(a.t) : ""}${s.done ? ` · actioned ${esc(s.done)}` : ""}${s.esc ? ` · escalated ${esc(s.esc)}` : ""}</span>
          <button class="btn ins-esc" data-act="esc" aria-pressed="${!!s.esc}" title="${s.esc ? "Remove escalation" : "Escalate to a manager"}">${s.esc ? "Escalated" : "Escalate"}</button></div>
      </div></li>`;
  }).join("") || `<li class="ins-empty">${INSIGHTS.length ? "Everything here has been actioned. Pick All to see it." : "No alerts right now."}</li>`;
}
function wireInsights() {
  const g = { A: 0, B: 0, C: 0 }; for (const b of DATA.benchOutput) for (const k in g) g[k] += +(b.grades || {})[k] || 0;
  INS_AVG_C = g.C / Math.max(1, sum(g));
  INSIGHTS = buildInsights();
  renderInsights();
  const now = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const act = (li, what) => {
    const a = INSIGHTS.find(x => x.id === li.dataset.id); if (!a) return;
    const s = insState[a.id] = insState[a.id] || {};
    if (what === "done") s.done = s.done ? null : now();
    else if (what === "esc") s.esc = s.esc ? null : now();
    else if (what === "go") { if (a.go) a.go(); else if (a.at != null) goItem(a.at); else setFocus(a.area); return; }
    if (!s.done && !s.esc) delete insState[a.id];
    saveIns();
    if (what === "done" && s.done && insFilter === "open") { li.classList.add("done", "leaving"); setTimeout(renderInsights, 900); }
    else renderInsights();
  };
  insEl.addEventListener("click", e => { const b = e.target.closest("[data-act]"), li = e.target.closest("li.ins"); if (b && li) act(li, b.dataset.act); });
  insEl.addEventListener("keydown", e => { const b = e.target.closest(".ins-b"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); act(b.closest("li.ins"), "go"); } });
  document.querySelector(".ins-f").addEventListener("click", e => {
    const c = e.target.closest(".chip"); if (!c) return;
    insFilter = c.dataset.f; document.querySelectorAll(".ins-f .chip").forEach(x => x.setAttribute("aria-pressed", String(x === c))); renderInsights();
  });
}

/* ---------- Search ----------
   One box for sections, headline stats, routes, vendors, SKUs, trailers and every tracked ID.
   Picking a result opens its section and then the item card, chart or filtered stock table. */
const searchEl = document.getElementById("search"), searchIn = document.getElementById("search-q"), searchList = document.getElementById("search-list");
let INDEX = [], hits = [], active = -1;
function whenSettled(fn) { const tick = () => tween ? requestAnimationFrame(tick) : setTimeout(fn, 80); tick(); }
function goItem(i) { closeCard(); setFocus(hoverables[i].zone); whenSettled(() => openCard(i)); }
function goStock(kind, q) {
  tableState[kind] = { q, t: "all", k: "loc", dir: 1, limit: 150, open: true };
  if (current === kind && document.querySelector(".app").classList.contains("wide")) { setMini(false); renderPanel(); }
  else { setMini(false); setFocus(kind); }
}
function goDock(section, sel) {
  setFocus(section);
  whenSettled(() => {
    const part = sel && dockEl.querySelector(sel), k = part ? part.closest(".kpi") : dockEl.querySelector(`.kpi[data-id="${section}"]`);
    if (!k) return;
    if (part) selectPart(k, part); else { replay(k); }
  });
}
function buildIndex() {
  const out = [], add = (t, label, sub, go, extra = "") => out.push({ t, label, sub, go, key: (label + " " + extra).toLowerCase() });
  add("Section", "View all", "Whole site", () => setFocus("all"), "whole site overview");
  for (const z of ZONES) add("Section", z.name, "Open section", () => setFocus(z.id));
  // headline stats
  const sx = ZONE_STATS_EXTRA.storage || {}, g = { A: 0, B: 0, C: 0 }, r = {};
  for (const b of DATA.benchOutput) { for (const k in g) g[k] += +(b.grades || {})[k] || 0; for (const [n, v] of Object.entries(b.routes || {})) r[n] = (r[n] || 0) + (+v || 0); }
  const tot = sum(g);
  [["Bay doors", D.count], ["Despatch lines", DS.lines], ["Chutes", CV.chutes], ["Pack benches", CV.chutes * CV.benchesPerChute], ["Pallet spaces", sx.capacity || 0], ["Pallets stored", sx.used || 0]]
    .forEach(([l, v]) => add("Stat", l, n0(v) + " · whole site", () => setFocus("all")));
  add("Stat", "Cages received today", n0(DATA.inboundCages.length) + " · Inbound", () => goDock("inbound"), "inbound cages");
  add("Stat", "Conveyor output today", n0(tot) + " units · Conveyor", () => goDock("conveyor"), "units packed output");
  for (const k of ["A", "B", "C"]) add("Stat", "Grade " + k, `${n0(g[k])} units · ${pct(g[k], tot)}`, () => goDock("conveyor", `ul.legend li[data-g="${k}"]`), "grade");
  add("Stat", "Pallets built today", n0(DATA.despatchPallets.length) + " · Despatch", () => goDock("despatch"), "despatch pallets");
  for (const k of ["jobber", "dropship", "consumables"]) add("Stat", STOCK_NAME[k] + " stock", "Storage", () => goStock("storage", ""), "stockholding");
  // routes
  DATA.routes.forEach(n => add("Route", n, n0(r[n] || 0) + " units today", () => goDock("conveyor", `.kpi.routes ul.bars li[title^="${n.replace(/"/g, "")}:"]`)));
  // vendors
  for (const v of DATA.stock.vendors || []) add("Vendor", v, "Dropship stock", () => goStock("storage", v));
  // trailers
  const trl = new Map();
  hoverables.forEach((h, i) => { if (h.kind === "cage" && h.rec.trailer) { const e = trl.get(h.rec.trailer) || { i, n: 0, door: h.rec.door }; e.n++; trl.set(h.rec.trailer, e); } });
  for (const [t, e] of trl) add("Trailer", t, `${e.n} cage${e.n > 1 ? "s" : ""}${e.door ? " · door D" + e.door : ""}`, () => goItem(e.i));
  // tracked items: cages, despatch pallets, benches, stock pallets, garments; plus SKUs inside cages and pallets
  const skus = new Map();
  hoverables.forEach((h, i) => {
    const rc = h.rec;
    if (h.kind === "cage") add("Cage", rc.id, (rc.origin || "Inbound") + (rc.trailer ? " · " + rc.trailer : ""), () => goItem(i));
    else if (h.kind === "pallet") add("Pallet", rc.id, rc.route + " · lane " + rc.lane, () => goItem(i));
    else if (h.kind === "vbin") add("Vendor bin", rc.location, (rc.vendor || "Spare bin") + " · " + n0(rc.unitsToday) + " units today", () => goItem(i), [rc.vendor || "", rc.id, (VMETA.get(rc.vendor) || {}).supplier || "", ...(rc.brands || [])].join(" "));
    else if (h.kind === "chute") add("Chute", "Chute " + rc.chute, RAG[rc.status].label + (rc.reason ? " · " + rc.reason : ""), () => goItem(i), rc.status);
    else if (h.kind === "bench") add("Bench", "Bench " + rc.bench, (rc.status || "") + (rc.operator ? " · " + rc.operator : ""), () => goItem(i), rc.operator || "");
    else if (h.kind === "stock") add("Pallet", rc.id, owner(rc) + " · " + rc.location, () => goStock("storage", rc.id), rc.location);
    else if (h.kind === "garment") add("Garment", rc.id, (rc.description || "") + " · " + rc.location, () => goStock("hangstore", rc.id), rc.location + " " + (rc.sku || ""));
    if ((h.kind === "cage" || h.kind === "pallet") && rc.skus) for (const sk of rc.skus) { const e = skus.get(sk.sku) || { desc: sk.description, at: [] }; e.at.push(i); skus.set(sk.sku, e); }
  });
  for (const [sku, e] of skus) add("SKU", sku, `${e.desc || ""} · in ${hoverables[e.at[0]].rec.id}${e.at.length > 1 ? ` +${e.at.length - 1} more` : ""}`, () => goItem(e.at[0]), e.desc || "");
  // stock SKUs, totes and locations
  for (const kind of ["storage", "hangstore"]) {
    const seen = new Set();
    for (const row of stockModel(kind).rows) {
      if (!seen.has(row.sku)) { seen.add(row.sku); if (!skus.has(row.sku)) add("SKU", row.sku, `${row.desc} · ${Z[kind].name}`, () => goStock(kind, row.sku), row.desc); }
      if (row.tote && !seen.has(row.tote)) { seen.add(row.tote); add("Tote", row.tote, `${row.owner} · ${row.loc}`, () => goStock(kind, row.tote)); }
      if (kind === "storage" && row.loc && !seen.has(row.loc)) { seen.add(row.loc); add("Location", row.loc, `${row.pallet} · ${row.owner}`, () => goStock(kind, row.loc)); }
    }
  }
  return out;
}
const TYPE_RANK = { Section: 0, Stat: 1, Route: 2, Vendor: 3, Trailer: 4, Pallet: 5, Cage: 5, Bench: 5, Tote: 6, Location: 6, Garment: 7, SKU: 7 };
function runSearch(q) {
  const n = q.trim().toLowerCase();
  if (!n) { searchList.hidden = true; searchIn.setAttribute("aria-expanded", "false"); hits = []; return; }
  const scored = [];
  for (const e of INDEX) {
    const lab = e.label.toLowerCase(), at = lab.indexOf(n);
    const s = lab === n ? 0 : at === 0 ? 1 : at > 0 ? 2 : e.key.includes(n) ? 3 : -1;
    if (s >= 0) scored.push([s * 10 + (TYPE_RANK[e.t] || 9), e]);
    if (scored.length > 4000) break;
  }
  scored.sort((a, b) => a[0] - b[0]);
  hits = scored.slice(0, 8).map(x => x[1]); active = hits.length ? 0 : -1;
  const hl = s => { const i = s.toLowerCase().indexOf(n); return i < 0 ? esc(s) : esc(s.slice(0, i)) + "<mark>" + esc(s.slice(i, i + n.length)) + "</mark>" + esc(s.slice(i + n.length)); };
  searchList.innerHTML = hits.length
    ? hits.map((e, i) => `<li role="option" id="sr-${i}" data-i="${i}" aria-selected="${i === active}"><span class="st">${e.t}</span><span class="sl">${hl(e.label)}</span><span class="ss">${esc(e.sub || "")}</span></li>`).join("")
    : `<li class="none">Nothing in the dashboard matches “${esc(q.trim())}”.</li>`;
  searchList.hidden = false; searchIn.setAttribute("aria-expanded", "true");
  searchIn.setAttribute("aria-activedescendant", active >= 0 ? "sr-" + active : "");
}
function pickHit(i) {
  const e = hits[i]; if (!e) return;
  searchList.hidden = true; searchIn.value = e.label; searchIn.blur();
  e.go();
}
function moveActive(d) {
  if (!hits.length) return;
  active = (active + d + hits.length) % hits.length;
  searchList.querySelectorAll("li[data-i]").forEach(li => li.setAttribute("aria-selected", String(+li.dataset.i === active)));
  searchIn.setAttribute("aria-activedescendant", "sr-" + active);
}
function wireSearch() {
  INDEX = buildIndex();
  searchIn.addEventListener("input", () => runSearch(searchIn.value));
  searchIn.addEventListener("focus", () => { if (searchIn.value) runSearch(searchIn.value); });
  searchIn.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveActive(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveActive(-1); }
    else if (e.key === "Enter") { e.preventDefault(); pickHit(active); }
    else if (e.key === "Escape") { searchList.hidden = true; searchIn.blur(); }
  });
  searchList.addEventListener("mousedown", e => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); pickHit(+li.dataset.i); } });
  document.addEventListener("pointerdown", e => { if (!searchEl.contains(e.target)) searchList.hidden = true; });
  addEventListener("keydown", e => { if (e.key === "/" && !(e.target.closest && e.target.closest("input, textarea"))) { e.preventDefault(); searchIn.focus(); searchIn.select(); } });
}

/* ---------- Start ---------- */
renderSections();
requestAnimationFrame(() => {
  shell = build();
  makeLabels();
  renderDock();
  hoverables.forEach((h, i) => { if (h.kind === "stock" || h.kind === "garment") HOVER_BY_REF.set(h.rec.id, i); });
  wireSearch();
  wireInsights();
  panel.addEventListener("click", e => {
    const k = e.target.closest(".cbox, .scard"); if (!k) return;
    const part = e.target.closest(".cols span, ul.bars li, .seg-bar span");
    if (part) selectPart(k, part); else replay(k);
  });
  resize();
  applyTheme();
  const start = location.hash.slice(1);
  // Opens on Conveyor processing (site.startSection in layout-config.js); a #section link, or #all, overrides it.
  const first = C.site.startSection || "conveyor";
  setFocus(Z[start] || start === "all" ? start : Z[first] ? first : "all", true);
  document.getElementById("loading").hidden = true;
  Object.assign(window.ASC_MAP, { ready: true, current: () => current });
  dispatchEvent(new CustomEvent("asc-map-ready"));
  const animate = CV.animateBelts && !reduceMotion && ticks.length;
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 0.9);
      const k = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
      base.pos.lerpVectors(tween.p0, tween.p1, k); base.target.lerpVectors(tween.t0, tween.t1, k);
      offCur = { x: tween.o0.x + (offTo.x - tween.o0.x) * k, y: tween.o0.y + (offTo.y - tween.o0.y) * k }; applyOffset();
      if (tween.t >= 1) { tween = null; setTimeout(expandWide, 60); }
      applyCam(); dirty = true;
    }
    if (freeCam) controls.update();                     // fires "change" while damping settles
    else if (Math.abs(par.tx - par.x) > 1e-4 || Math.abs(par.ty - par.y) > 1e-4) {
      const k = reduceMotion ? 1 : Math.min(1, dt * 3);
      par.x += (par.tx - par.x) * k; par.y += (par.ty - par.y) * k;
      applyCam(); dirty = true;
    }
    if (pending) {
      const [x, y] = pending; pending = null;
      const i = pickAt(x, y); setHover(i, x, y);
      const zid = i >= 0 ? hoverables[i].zone : zoneAt(x, y);
      setHoverZone(zid);
      if (i < 0) renderer.domElement.style.cursor = zid && zid !== current ? "pointer" : "";
    }
    if (lifts.size && stepLifts(dt)) dirty = true;
    if (vsAnim && stepVsAnim(dt)) dirty = true;
    if (animate) { ticks.forEach(f => f(dt)); dirty = true; }
    if (!dirty) return;
    dirty = false;
    placeCard();
    renderer.render(scene, camera);
    placeLabels();
  });
});
new ResizeObserver(() => { resize(); }).observe(viewport);
if (document.fonts) document.fonts.ready.then(() => { resize(); if (shell) flyTo(current === "all" ? ALL : Z[current].box, true); });
/* Light / dark toggle. Follows the system until the viewer picks one; the pick is remembered on this device. */
const darkMQ = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : darkMQ.matches; };
try { const saved = localStorage.getItem("asc-map-theme"); if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved; } catch (e) {}
darkMQ.addEventListener("change", applyTheme);
document.getElementById("btn-theme").addEventListener("click", () => {
  const next = isDark() ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("asc-map-theme", next); } catch (e) {}
  applyTheme();
});
applyTheme();
document.getElementById("btn-reset").addEventListener("click", () => flyTo(current === "all" ? ALL : Z[current].box));
document.getElementById("btn-free").addEventListener("click", e => {
  freeCam = e.currentTarget.getAttribute("aria-pressed") !== "true";
  e.currentTarget.setAttribute("aria-pressed", String(freeCam));
  controls.enabled = freeCam;
  if (freeCam) { controls.target.copy(base.target); controls.update(); }
  else { base.pos.copy(camera.position); base.target.copy(controls.target); par.x = par.y = 0; flyTo(current === "all" ? ALL : Z[current].box); }
  invalidate();
});
document.getElementById("btn-labels").addEventListener("click", e => {
  const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
  e.currentTarget.setAttribute("aria-pressed", String(on)); labelsEl.hidden = !on; invalidate();
});
addEventListener("keydown", e => {
  if (e.target.closest && e.target.closest("input, textarea")) return;
  if (e.key === "Escape") return hideTip();
  if (e.key === "0") setFocus("all");
  const z = ZONES.find(z => z.key === e.key); if (z) setFocus(z.id);
});
window.ASC_MAP = { setFocus, zones: ZONES, rects, scene, camera, controls, renderer, hoverables, invalidate, world, sun, all: ALL, flyTo, size: { BW, BD }, doorZ, doorsIn, doors: D, css };
})();
