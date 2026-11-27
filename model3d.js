/* =====================================================
   model3d.js  -  small 3D engine (no libraries needed)
   Builds each wonder from simple shapes and draws it on a
   canvas. Drag to rotate, scroll / pinch to zoom.
   ===================================================== */
(function () {
  'use strict';

  /* ---------- tiny helpers ---------- */
  let seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function jit(c, a) {                       // slightly vary a color so surfaces don't look flat
    const k = 1 + (rnd() - 0.5) * a;
    return [c[0] * k, c[1] * k, c[2] * k];
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  function Mesh() { this.f = []; this.g = []; this.b = []; }          // f = solid faces, g = ground faces (drawn first)
  Mesh.prototype.face = function (pts, col, ground) { (ground === 'b' ? this.b : ground ? this.g : this.f).push({ p: pts, c: col }); };

  function rot(x, z, a) { const c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, -x * s + z * c]; }

  // box standing on y (cy = bottom), turned by ry around its center
  function box(m, cx, cy, cz, w, h, d, col, ry) {
    ry = ry || 0;
    const hw = w / 2, hd = d / 2, P = [];
    [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].forEach(function (q) {
      const r = rot(q[0], q[1], ry);
      P.push([cx + r[0], cz + r[1]]);
    });
    const lo = function (i) { return [P[i][0], cy, P[i][1]]; };
    const hi = function (i) { return [P[i][0], cy + h, P[i][1]]; };
    m.face([hi(0), hi(1), hi(2), hi(3)], jit(col, 0.08));
    m.face([lo(0), lo(1), hi(1), hi(0)], jit(col, 0.08));
    m.face([lo(1), lo(2), hi(2), hi(1)], jit(col, 0.08));
    m.face([lo(2), lo(3), hi(3), hi(2)], jit(col, 0.08));
    m.face([lo(3), lo(0), hi(0), hi(3)], jit(col, 0.08));
  }

  // triangular roof / gable: base w x d, ridge runs along d
  function gable(m, cx, cy, cz, w, h, d, col, ry) {
    ry = ry || 0;
    const pt = function (x, y, z) { const r = rot(x, z, ry); return [cx + r[0], cy + y, cz + r[1]]; };
    const hw = w / 2, hd = d / 2;
    m.face([pt(-hw, 0, -hd), pt(0, h, -hd), pt(0, h, hd), pt(-hw, 0, hd)], jit(col, 0.08));
    m.face([pt(hw, 0, -hd), pt(hw, 0, hd), pt(0, h, hd), pt(0, h, -hd)], jit(col, 0.08));
    m.face([pt(-hw, 0, -hd), pt(hw, 0, -hd), pt(0, h, -hd)], jit(col, 0.08));
    m.face([pt(-hw, 0, hd), pt(0, h, hd), pt(hw, 0, hd)], jit(col, 0.08));
  }

  // shape of revolution: profile = [[radius, height], ...] from bottom to top
  function lathe(m, cx, cy, cz, profile, seg, col, o) {
    o = o || {};
    const rt = o.rot || 0, sx = o.sx || 1, sz = o.sz || 1;
    const ring = function (r, y, k) {
      const a = rt + (k / seg) * Math.PI * 2;
      return [cx + Math.cos(a) * r * sx, cy + y, cz + Math.sin(a) * r * sz];
    };
    for (let i = 0; i < profile.length - 1; i++) {
      const a = profile[i], b = profile[i + 1];
      const c = typeof col === 'function' ? col(i, profile.length) : col;
      for (let k = 0; k < seg; k++) {
        const f = [ring(a[0], a[1], k), ring(b[0], b[1], k), ring(b[0], b[1], k + 1), ring(a[0], a[1], k + 1)];
        m.face(f, jit(c, o.jit === undefined ? 0.06 : o.jit));
      }
    }
  }
  function cyl(m, cx, cy, cz, r, h, seg, col, r2, o) {
    lathe(m, cx, cy, cz, [[0, 0], [r, 0], [r2 === undefined ? r : r2, h], [0, h]], seg, col, o);
  }
  function dome(m, cx, cy, cz, r, col, sy, seg) {
    const p = [];
    for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r * (sy || 1)]); }
    lathe(m, cx, cy, cz, p, seg || 12, col);
  }
  function blob(m, cx, cy, cz, r, col, sy) {   // small tree / bush
    const p = [[0, -r * (sy || 1)], [r * 0.8, -r * 0.5 * (sy || 1)], [r, 0], [r * 0.7, r * 0.6 * (sy || 1)], [0, r * (sy || 1)]];
    lathe(m, cx, cy + r * (sy || 1), cz, p, 7, col, { jit: 0.2 });
  }
  function tree(m, x, y, z, s, col) {
    cyl(m, x, y, z, 0.12 * s, 0.7 * s, 5, [90, 62, 40]);
    cyl(m, x, y + 0.6 * s, z, 0.7 * s, 1.8 * s, 7, col || [40, 96, 52], 0.05 * s, { jit: 0.2 });
  }

  // a landscape from a height function
  function terrain(m, x0, z0, sx, sz, nx, nz, H, colFn) {
    const gx = [], dx = sx / nx, dz = sz / nz;
    for (let i = 0; i <= nx; i++) { gx[i] = []; for (let j = 0; j <= nz; j++) { const x = x0 + i * dx, z = z0 + j * dz; gx[i][j] = [x, H(x, z), z]; } }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const a = gx[i][j], b = gx[i + 1][j], c = gx[i + 1][j + 1], d = gx[i][j + 1];
        m.face([a, d, c, b], jit(colFn((a[0] + c[0]) / 2, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + c[2]) / 2), 0.1), true);
      }
    }
  }
  function disc(m, y, r, col, seg) {
    const p = [];
    for (let k = 0; k < (seg || 24); k++) { const a = k / (seg || 24) * Math.PI * 2; p.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    m.face(p, col, 'b');
  }

  /* ---------- the seven models ---------- */
  const builders = {};

  builders['great-wall'] = function (m) {
    const pz = function (x) { return 5 * Math.sin(x * 0.13); };
    const ph = function (x) { return 7 + 3 * Math.sin(x * 0.2) + 2 * Math.sin(x * 0.07 + 1); };
    const H = function (x, z) {
      const dz = z - pz(x);
      return Math.max(0, ph(x) - 0.018 * dz * dz - Math.abs(dz) * 0.15 + 1.2 * Math.sin(x * 0.4 + z * 0.3));
    };
    terrain(m, -34, -26, 68, 52, 46, 36, H, function (x, y) {
      return y > 8 ? mix([120, 130, 80], [150, 150, 110], Math.min(1, (y - 8) / 6)) : mix([46, 90, 50], [92, 120, 60], y / 8);
    });
    const n = 64, step = 60 / n;
    for (let i = 0; i < n; i++) {
      const x = -30 + i * step, z = pz(x), y = H(x, z);
      const ang = Math.atan2(pz(x + step) - z, step);
      box(m, x, y - 1.4, z, step * 1.25, 3.2, 1.2, [168, 160, 146], -ang);
      if (i % 2 === 0) { box(m, x, y + 1.8, z - 0.5 * Math.cos(ang), step * 0.8, 0.5, 0.3, [150, 142, 128], -ang); box(m, x, y + 1.8, z + 0.5 * Math.cos(ang), step * 0.8, 0.5, 0.3, [150, 142, 128], -ang); }
      if (i % 8 === 4) {
        box(m, x, y - 1.2, z, 2.6, 5.4, 2.6, [150, 140, 126], -ang);
        box(m, x, y + 4.2, z, 3.0, 0.5, 3.0, [130, 120, 108], -ang);
        box(m, x, y + 4.7, z, 1.8, 0.9, 1.8, [120, 70, 55], -ang);
        box(m, x, y + 0.8, z + 1.31, 0.8, 1.4, 0.1, [40, 34, 30], -ang);
      }
    }
    for (let i = 0; i < 26; i++) {
      const x = -30 + rnd() * 60, z = (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 14);
      tree(m, x, H(x, z), z, 0.7 + rnd() * 0.6, [34 + rnd() * 20, 86 + rnd() * 30, 46]);
    }
  };

  builders.petra = function (m) {
    const sand = [196, 118, 86], deep = [168, 92, 66], pale = [222, 150, 112];
    disc(m, 0, 40, [150, 96, 70], 30);
    // canyon walls around the Treasury
    for (let i = 0; i < 14; i++) {
      const s = i < 7 ? -1 : 1, k = i % 7;
      box(m, s * (11 + rnd() * 1.5), 0, 3 - k * 3.2, 4 + rnd() * 2, 8 + rnd() * 6, 4 + rnd() * 1.5, jit(deep, 0.2), rnd() * 0.4);
    }
    for (let i = 0; i < 6; i++) box(m, -8 + i * 3.2, 0, -7 + rnd(), 3.6, 17 + rnd() * 4, 3, jit(deep, 0.2), rnd() * 0.3);
    box(m, 0, 0, -3.6, 15, 16, 4.4, sand);                         // the cliff face
    box(m, 0, 16, -3.8, 11, 2, 3.4, deep);
    // lower level: columns and a door
    box(m, 0, 0, 0.1, 10.6, 0.5, 3.4, pale);
    for (let i = 0; i < 6; i++) {
      const x = -3.9 + i * 1.56;
      cyl(m, x, 0.5, 1.3, 0.38, 5, 10, pale, 0.34);
      box(m, x, 5.4, 1.3, 0.95, 0.25, 0.95, pale);
    }
    box(m, 0, 5.6, 0.9, 9.4, 0.7, 2.2, pale);
    box(m, 0, 6.3, 0.6, 9.8, 0.35, 1.8, sand);
    gable(m, 0, 6.65, 1.3, 7.2, 1.5, 1.2, pale, Math.PI / 2);
    box(m, 0, 0.5, -1.35, 2.2, 4.3, 0.4, [60, 34, 28]);
    box(m, 0, 4.8, -1.35, 2.4, 0.3, 0.5, pale);
    // upper level: the round tholos and two half pediments
    cyl(m, 0, 6.6, 0.1, 1.9, 5.6, 16, pale, 1.8);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; cyl(m, Math.cos(a) * 1.95, 6.7, 0.1 + Math.sin(a) * 1.95, 0.16, 4.6, 6, sand); }
    cyl(m, 0, 12.2, 0.1, 2.1, 0.5, 16, pale);
    lathe(m, 0, 12.7, 0.1, [[1.7, 0], [1.4, 0.7], [0.8, 1.5], [0.2, 2.3], [0, 2.4]], 16, pale);
    blob(m, 0, 15.0, 0.1, 0.3, pale);
    [-1, 1].forEach(function (s) {
      box(m, s * 3.5, 6.6, 0.2, 2.6, 3.8, 1.4, pale);
      gable(m, s * 3.5, 10.4, 0.2, 2.9, 1.3, 1.5, deep, Math.PI / 2);
      cyl(m, s * 3.5, 7.6, 1.0, 0.25, 1.2, 6, sand);
    });
    for (let i = 0; i < 4; i++) box(m, 0, i * 0.3, 3 + (3 - i) * 0.8, 6.4 - i * 0.4, 0.3, 0.8, pale);
    for (let i = 0; i < 12; i++) box(m, -8 + rnd() * 16, 0, 5 + rnd() * 12, 0.7 + rnd(), 0.5 + rnd() * 0.8, 0.7 + rnd(), jit(sand, 0.2), rnd() * 3);
  };

  builders.taj = function (m) {
    const white = [244, 240, 230], red = [172, 76, 56], grass = [68, 124, 70];
    disc(m, 0, 44, [150, 160, 118], 30);
    box(m, 0, 0.02, 12, 15, 0.1, 20, grass);
    box(m, 0, 0.1, 13, 2.6, 0.12, 15, [110, 170, 210]);               // reflecting pool
    box(m, 0, 0.1, 13, 0.4, 0.14, 19, [235, 230, 220]);
    for (let i = 0; i < 6; i++) { [-1, 1].forEach(function (s) { tree(m, s * 5.5, 0, 8 + i * 2.8, 0.9, [32, 90, 52]); }); }
    box(m, 0, 0, 0, 17, 3.0, 17, [230, 224, 210]);                    // plinth
    box(m, 0, 3.0, 0, 15.6, 0.3, 15.6, white);
    cyl(m, 0, 3.3, 0, 5.4, 6.8, 8, white, 5.4, { rot: Math.PI / 8 });  // octagonal main building
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      const px = Math.cos(a) * 5.0, pz = Math.sin(a) * 5.0;
      box(m, px, 3.8, pz, a % Math.PI === 0 ? 0.5 : 3.0, 5.4, a % Math.PI === 0 ? 3.0 : 0.5, white);
      box(m, px * 1.04, 4.4, pz * 1.04, a % Math.PI === 0 ? 0.4 : 1.7, 3.8, a % Math.PI === 0 ? 1.7 : 0.4, [60, 70, 90]);
      gable(m, px * 1.0, 9.2, pz * 1.0, a % Math.PI === 0 ? 0.8 : 3.0, 0.8, a % Math.PI === 0 ? 3.0 : 0.8, white, 0);
    }
    cyl(m, 0, 10.1, 0, 2.9, 1.8, 16, white);
    lathe(m, 0, 11.9, 0, [[2.2, 0], [3.0, 0.9], [3.35, 2.0], [3.0, 3.3], [2.1, 4.5], [1.0, 5.5], [0.35, 6.2], [0.12, 6.4]], 20, white, { jit: 0.03 });
    cyl(m, 0, 18.1, 0, 0.1, 1.6, 6, [220, 190, 90]);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      cyl(m, q[0] * 4.4, 10.1, q[1] * 4.4, 0.5, 1.4, 8, white);
      dome(m, q[0] * 4.4, 11.5, q[1] * 4.4, 0.7, white, 1.2, 8);
      cyl(m, q[0] * 7.4, 3.3, q[1] * 7.4, 0.75, 9.2, 8, white, 0.6);   // minarets
      for (let b = 0; b < 3; b++) cyl(m, q[0] * 7.4, 5.6 + b * 2.6, q[1] * 7.4, 0.95, 0.25, 8, [230, 226, 214]);
      cyl(m, q[0] * 7.4, 12.5, q[1] * 7.4, 0.95, 0.3, 8, white);
      cyl(m, q[0] * 7.4, 12.8, q[1] * 7.4, 0.55, 0.9, 8, white);
      dome(m, q[0] * 7.4, 13.7, q[1] * 7.4, 0.65, white, 1.1, 8);
    });
    [-1, 1].forEach(function (s) {                                    // mosque and guest house
      box(m, s * 15.5, 0, 0, 6, 4.6, 12, red);
      box(m, s * 15.5, 4.6, 0, 6.4, 0.4, 12.4, [200, 120, 90]);
      for (let k = -1; k <= 1; k++) { cyl(m, s * 15.5, 5, k * 3.6, 0.95, 0.6, 10, white); dome(m, s * 15.5, 5.6, k * 3.6, 1.3, white, 0.95, 10); }
      box(m, s * 12.4, 0.8, 0, 0.2, 3, 8, [50, 40, 40]);
    });
  };

  builders.christ = function (m) {
    const stone = [226, 228, 220];
    const H = function (x, z) {
      const r2 = x * x + z * z;
      return 9 * Math.exp(-r2 / 55) + 1.4 * Math.exp(-((x - 12) * (x - 12) + (z + 6) * (z + 6)) / 30) + 0.5 * Math.sin(x * 0.7) * Math.cos(z * 0.6);
    };
    terrain(m, -28, -28, 56, 56, 34, 34, H, function (x, y) {
      return y > 7 ? [120, 124, 112] : mix([30, 96, 52], [70, 130, 70], y / 7);
    });
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.28, r = 4 + rnd() * 18; const x = Math.cos(a) * r, z = Math.sin(a) * r; tree(m, x, H(x, z), z, 0.7 + rnd() * 0.5, [30 + rnd() * 20, 88 + rnd() * 30, 48]); }
    const y0 = 9.1;
    cyl(m, 0, y0 - 0.5, 0, 3.4, 1.0, 12, [150, 150, 140]);
    cyl(m, 0, y0, 0, 2.6, 0.9, 4, [200, 198, 190], 2.4, { rot: Math.PI / 4 });
    cyl(m, 0, y0 + 0.9, 0, 2.2, 3.6, 4, [208, 206, 198], 1.5, { rot: Math.PI / 4 });
    const b = y0 + 4.5;
    lathe(m, 0, b, 0, [[0, 0], [1.55, 0], [1.4, 1.8], [1.05, 4.2], [0.85, 6.8], [0.9, 7.6], [0, 7.7]], 14, stone, { jit: 0.04 });
    box(m, 0, b + 6.5, 0, 9.6, 0.62, 0.62, stone);                    // outstretched arms
    box(m, -3.2, b + 6.38, 0, 3.4, 0.86, 0.8, stone);
    box(m, 3.2, b + 6.38, 0, 3.4, 0.86, 0.8, stone);
    [-1, 1].forEach(function (s) {
      box(m, s * 4.95, b + 6.5, 0, 0.5, 0.5, 0.5, stone);
      lathe(m, s * 1.1, b + 5.2, 0, [[0.5, 0], [0.4, -1.4]], 6, stone);   // sleeves drape down
      box(m, s * 3.2, b + 5.6, 0, 2.8, 0.9, 0.5, mix(stone, [190, 192, 184], 0.5));
    });
    cyl(m, 0, b + 7.7, 0, 0.36, 0.5, 8, stone);
    lathe(m, 0, b + 8.2, 0, [[0.4, 0], [0.5, 0.45], [0.42, 0.9], [0.18, 1.1], [0, 1.15]], 10, stone);
  };

  builders.colosseum = function (m) {
    const stone = [214, 190, 148], dark = [158, 134, 100], shadow = [66, 52, 40];
    const A = 11, B = 8.6, N = 54;
    disc(m, 0, 34, [142, 150, 104], 28);
    const pos = function (t, k) { return [A * k * Math.cos(t), B * k * Math.sin(t)]; };
    const broken = function (t) { const d = Math.atan2(Math.sin(t - 1.6), Math.cos(t - 1.6)); return Math.abs(d); };
    // outer wall: three arcade floors and the attic
    const tiers = [[0, 2.5], [2.5, 2.5], [5.0, 2.5], [7.5, 2.4]];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2, t2 = ((i + 1) / N) * Math.PI * 2;
      const p = pos(t, 1), q = pos(t2, 1);
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), ang = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      const cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2;
      const d = broken(t + 0.05);
      tiers.forEach(function (T, k) {
        let top = T[1];
        if (d < 1.15 && k >= 3) return;                                // collapsed attic
        if (d < 0.6 && k >= 2) return;
        if (d < 0.25 && k >= 1) top = T[1] * (0.3 + 0.7 * d / 0.25);
        if (k < 3) {
          box(m, cx, T[0], cz, len * 0.46, top - 0.3, 1.3, jit(stone, 0.12), ang);
          box(m, cx, T[0] + top - 0.3, cz, len * 1.04, 0.3, 1.4, dark, ang);
          const ex = Math.cos(t) * 0.4 / A * A, ez = Math.sin(t) * 0.4;
          box(m, cx - ex * 0.8, T[0], cz - ez * 0.8, len * 0.56, top * 0.62, 0.15, shadow, ang);   // dark arch openings
        } else {
          box(m, cx, T[0], cz, len * 1.04, T[1], 1.2, jit(stone, 0.1), ang);
          if (i % 2 === 0) box(m, cx, T[0] + 0.7, cz, len * 0.28, 1.0, 1.3, shadow, ang);
        }
      });
    }
    // seating (stepped rings) and the arena floor
    const rings = [[0.62, 0.5], [0.7, 1.6], [0.78, 2.9], [0.86, 4.2], [0.93, 5.6], [0.97, 6.6]];
    for (let r = 0; r < rings.length - 1; r++) {
      const a = rings[r], b = rings[r + 1];
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2, t2 = ((i + 1) / N) * Math.PI * 2;
        const p0 = pos(t, a[0]), p1 = pos(t2, a[0]), q0 = pos(t, b[0]), q1 = pos(t2, b[0]);
        const c = (r % 2 ? [190, 164, 124] : [206, 182, 140]);
        m.face([[p0[0], a[1], p0[1]], [p1[0], a[1], p1[1]], [q1[0], b[1], q1[1]], [q0[0], b[1], q0[1]]], jit(c, 0.12));
      }
    }
    const fl = [];
    for (let i = 0; i < N; i++) { const p = pos((i / N) * Math.PI * 2, 0.62); fl.push([p[0], 0.5, p[1]]); }
    m.face(fl, [196, 170, 112]);
    for (let i = -3; i <= 3; i++) {
      box(m, i * 1.4, 0.5, 0, 0.18, 0.12, 8.2 * Math.sqrt(Math.max(0.1, 1 - (i * 1.4 / 6.6) * (i * 1.4 / 6.6))), [120, 96, 66]);
    }
    box(m, 0, 0.5, 0, 13, 0.12, 0.18, [120, 96, 66]);
  };

  builders.chichen = function (m) {
    const lime = [214, 202, 168], lite = [232, 222, 190];
    disc(m, 0, 40, [58, 112, 62], 28);
    box(m, 0, 0.02, 0, 34, 0.1, 34, [128, 150, 90]);
    const sizes = [12.4, 11.4, 10.4, 9.4, 8.4, 7.4, 6.4, 5.6, 4.9];
    const th = 1.15;
    sizes.forEach(function (s, i) { box(m, 0, i * th, 0, s, th, s, i % 2 ? lime : lite); });
    const top = sizes.length * th;
    // four staircases
    for (let side = 0; side < 4; side++) {
      const ry = side * Math.PI / 2;
      const pt = function (x, y, z) { const r = rot(x, z, ry); return [r[0], y, r[1]]; };
      const z0 = sizes[0] / 2 + 0.05, z1 = sizes[8] / 2 + 0.05, w = 2.5, steps = 26;
      for (let k = 0; k < steps; k++) {
        const u = k / steps, v = (k + 1) / steps;
        const za = z0 + (z1 - z0) * u, zb = z0 + (z1 - z0) * v, ya = top * u, yb = top * v;
        const c = k % 2 ? [248, 240, 214] : [222, 210, 178];
        m.face([pt(-w / 2, ya, za), pt(w / 2, ya, za), pt(w / 2, yb, zb), pt(-w / 2, yb, zb)], c);
        [-1, 1].forEach(function (sd) {
          const x = sd * (w / 2 + 0.3);
          m.face([pt(x - 0.3, ya, za), pt(x + 0.3, ya, za), pt(x + 0.3, yb + 0.4, zb), pt(x - 0.3, yb + 0.4, zb)], lime);
        });
      }
      box(m, 0, 0, 0, 0.01, 0.01, 0.01, lime);
      const h = rot(0, z0 + 0.8, ry);
      box(m, h[0], 0, h[1], 1.3, 0.9, 1.3, [122, 140, 96], ry);        // serpent head at the base
    }
    box(m, 0, top, 0, 4.0, 2.4, 4.0, lite);                          // temple on top
    box(m, 0, top + 2.4, 0, 4.5, 0.5, 4.5, lime);
    box(m, 0, top + 2.9, 0, 3.2, 0.7, 3.2, lite);
    for (let side = 0; side < 4; side++) {
      const ry = side * Math.PI / 2, r = rot(0, 2.02, ry);
      box(m, r[0], top, r[1], 1.5, 1.7, 0.12, [54, 44, 36], ry);
    }
    for (let i = 0; i < 22; i++) {
      const a = rnd() * 6.28, r = 12 + rnd() * 9;
      tree(m, Math.cos(a) * r, 0, Math.sin(a) * r, 1 + rnd() * 0.8, [30 + rnd() * 20, 90 + rnd() * 30, 48]);
    }
  };

  builders.machu = function (m) {
    const gauss = function (x, z, cx, cz, w, h) { return h * Math.exp(-((x - cx) * (x - cx) + (z - cz) * (z - cz)) / w); };
    const raw = function (x, z) {
      let h = gauss(x, z, 0, -11, 14, 17) + gauss(x, z, 15, -3, 26, 10) + gauss(x, z, -16, -2, 26, 9) + gauss(x, z, 0, 14, 60, 4.5)
        + gauss(x, z, 0, 2, 70, 7);
      h += 0.6 * Math.sin(x * 0.5) * Math.cos(z * 0.4);
      return h;
    };
    const step = 0.85;
    const H = function (x, z) { const h = raw(x, z); return h > 2 ? Math.round(h / step) * step : h; };
    terrain(m, -30, -26, 60, 56, 50, 46, H, function (x, y, z) {
      if (y > 12) return mix([110, 120, 100], [150, 150, 140], Math.min(1, (y - 12) / 6));
      const band = Math.round(y / step) % 2;
      return band ? [90, 140, 70] : [74, 120, 60];
    });
    // stone houses with thatched roofs on the central ridge
    for (let i = 0; i < 18; i++) {
      const x = -6 + (i % 6) * 2.4 + rnd() * 0.5, z = -2 + Math.floor(i / 6) * 3.2 + rnd() * 0.6;
      const y = H(x, z), w = 1.5 + rnd() * 0.6, d = 1.9 + rnd() * 0.6, ry = (rnd() - 0.5) * 0.3;
      box(m, x, y - 0.3, z, w, 1.4, d, [172, 166, 150], ry);
      gable(m, x, y + 1.1, z, w + 0.3, 0.95, d + 0.3, [196, 172, 96], ry);
    }
    box(m, 0, H(0, 5) - 0.1, 5.5, 4.5, 0.15, 3, [96, 150, 74]);        // the main plaza
    cyl(m, 3.4, H(3.4, 0.8), 0.8, 0.6, 1.6, 6, [150, 146, 134]);       // sun temple
    for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = 12 + rnd() * 10; const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9; if (H(x, z) < 11) tree(m, x, H(x, z), z, 0.9 + rnd() * 0.6, [40 + rnd() * 20, 92 + rnd() * 30, 56]); }
  };

  /* per-wonder camera and sky settings */
  const settings = {
    'great-wall': { target: [0, 6, 0], dist: 62, pitch: 0.5, yaw: 0.5, ground: [40, 78, 44], sky: ['#33444d', '#546138'] },
    petra: { target: [0, 6, 0], dist: 50, pitch: 0.2, yaw: 0.35, ground: [150, 96, 70], sky: ['#5c3123', '#8a4427'] },
    taj: { target: [0, 5, 4], dist: 50, pitch: 0.28, yaw: 0.6, ground: [150, 160, 118], sky: ['#2f3f66', '#c98a72'] },
    christ: { target: [0, 14, 0], dist: 40, pitch: 0.2, yaw: 0.4, ground: [30, 90, 50], sky: ['#1d3550', '#4f7d8c'] },
    colosseum: { target: [0, 4, 0], dist: 40, pitch: 0.55, yaw: 0.4, ground: [142, 150, 104], sky: ['#3d2c3d', '#a66a4a'] },
    chichen: { target: [0, 6, 0], dist: 34, pitch: 0.38, yaw: 0.7, ground: [58, 112, 62], sky: ['#233c34', '#54703a'] },
    machu: { target: [0, 6, -2], dist: 46, pitch: 0.4, yaw: 0.5, ground: [60, 96, 60], sky: ['#2b4650', '#6e8f7e'] }
  };
  const cache = {};
  function getModel(id) {
    if (!cache[id]) { seed = 7; const m = new Mesh(); disc(m, -0.06, 26, settings[id].ground, 36); builders[id](m); cache[id] = m; }
    return cache[id];
  }

  /* ---------- the viewer (draws, rotates, zooms) ---------- */
  function create(canvas, id, opts) {
    opts = opts || {};
    const S = settings[id], mesh = getModel(id), ctx = canvas.getContext('2d');
    const Y0 = S.yaw + Math.PI;           // start looking at the front of the wonder
    const light = norm([-0.5, 0.9, 0.6]);
    const state = { yaw: Y0, pitch: S.pitch, dist: S.dist, vy: 0, vp: 0, auto: opts.autoRotate !== false, running: false, w: 0, h: 0, dpr: 1, down: false, idle: 0 };
    let raf = 0, last = 0;
    const pointers = {};
    let pinch = 0;

    function norm(v) { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
    function resize() {
      const r = canvas.getBoundingClientRect();
      state.dpr = Math.min(window.devicePixelRatio || 1, opts.preview ? 1.5 : 2);
      state.w = Math.max(1, Math.round(r.width * state.dpr));
      state.h = Math.max(1, Math.round(r.height * state.dpr));
      canvas.width = state.w; canvas.height = state.h;
    }

    function draw() {
      const w = state.w, h = state.h;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, S.sky[0]); bg.addColorStop(1, S.sky[1]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      // ground colour below the horizon, fading into haze at the horizon line
      const hz = Math.min(h, Math.max(0, h * 0.56 - Math.tan(state.pitch) * Math.min(w, h * 0.95) * 1.25));
      if (hz < h) {
        const gc = S.ground, gr = ctx.createLinearGradient(0, hz, 0, h);
        gr.addColorStop(0, S.sky[1]);
        gr.addColorStop(0.25, 'rgb(' + (gc[0] * 0.55 | 0) + ',' + (gc[1] * 0.55 | 0) + ',' + (gc[2] * 0.55 | 0) + ')');
        gr.addColorStop(1, 'rgb(' + (gc[0] * 0.4 | 0) + ',' + (gc[1] * 0.4 | 0) + ',' + (gc[2] * 0.4 | 0) + ')');
        ctx.fillStyle = gr; ctx.fillRect(0, hz, w, h - hz);
      }

      const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw), cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
      const f = Math.min(w, h * 0.95) * 1.25;
      const T = S.target;
      const view = function (p) {
        const x = p[0] - T[0], y = p[1] - T[1], z = p[2] - T[2];
        const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
        const y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp;
        return [x1, y2, z2 + state.dist];
      };
      const toScreen = function (v) { return [w / 2 + v[0] / v[2] * f, h * 0.56 - v[1] / v[2] * f]; };

      function render(list, sort) {
        const out = [];
        for (let i = 0; i < list.length; i++) {
          const fc = list[i], vs = [];
          let zs = 0, ok = true;
          for (let k = 0; k < fc.p.length; k++) { const v = view(fc.p[k]); if (v[2] < 1) { ok = false; break; } vs.push(v); zs += v[2]; }
          if (!ok) continue;
          // face normal in view space, flipped to face the camera
          const a = vs[0], b = vs[1], c = vs[2];
          let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
          let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
          let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          if (nx * a[0] + ny * a[1] + nz * a[2] > 0) { nx = -nx; ny = -ny; nz = -nz; }
          // light direction into view space
          const lx = light[0] * cy - light[2] * sy, lz1 = light[0] * sy + light[2] * cy;
          const ly = light[1] * cp + lz1 * sp, lz = -light[1] * sp + lz1 * cp;
          const d = Math.max(0, nx * lx + ny * ly + nz * lz);
          out.push({ vs: vs, z: zs / vs.length, s: 0.42 + d * 0.62, c: fc.c });
        }
        if (sort) out.sort(function (p, q) { return q.z - p.z; });
        for (let i = 0; i < out.length; i++) {
          const o = out[i];
          const fog = Math.min(0.5, Math.max(0, (o.z - state.dist * 0.9) / (state.dist * 2.6)));
          const r = Math.min(255, o.c[0] * o.s) | 0, g = Math.min(255, o.c[1] * o.s) | 0, bl = Math.min(255, o.c[2] * o.s) | 0;
          const col = 'rgb(' + ((r + (150 - r) * fog) | 0) + ',' + ((g + (160 - g) * fog) | 0) + ',' + ((bl + (170 - bl) * fog) | 0) + ')';
          ctx.beginPath();
          for (let k = 0; k < o.vs.length; k++) { const p = toScreen(o.vs[k]); if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
          ctx.closePath();
          ctx.fillStyle = col; ctx.fill();
          ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.stroke();   // hides hairline gaps between faces
        }
      }
      render(mesh.b, false);
      render(mesh.g, true);
      render(mesh.f, true);
    }

    function frame(now) {
      if (!state.running) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      if (!state.down) {
        state.yaw += state.vy; state.pitch = Math.max(-0.05, Math.min(1.35, state.pitch + state.vp));
        state.vy *= 0.94; state.vp *= 0.94;
        if (state.auto) state.yaw += dt * 0.35;
      }
      draw();
      raf = requestAnimationFrame(frame);
    }

    function start() { if (state.running) return; state.running = true; last = performance.now(); resize(); raf = requestAnimationFrame(frame); }
    function stop() { state.running = false; cancelAnimationFrame(raf); }

    function onResize() { resize(); if (!state.running) draw(); }
    window.addEventListener('resize', onResize);

    let io = null;
    if (window.IntersectionObserver) {
      io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) start(); else stop(); });
      io.observe(canvas);
    }

    if (opts.interactive) {
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', function (e) {
        canvas.setPointerCapture(e.pointerId);
        pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
        state.down = true; state.auto = false; state.vy = 0; state.vp = 0;
        if (opts.onInteract) opts.onInteract();
      });
      canvas.addEventListener('pointermove', function (e) {
        const p = pointers[e.pointerId]; if (!p) return;
        const ids = Object.keys(pointers);
        if (ids.length === 2) {
          pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
          const a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch) zoom(pinch / d);
          pinch = d; return;
        }
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
        state.yaw -= dx * 0.0085; state.pitch = Math.max(-0.05, Math.min(1.35, state.pitch + dy * 0.006));
        state.vy = -dx * 0.0016; state.vp = dy * 0.001;
      });
      const up = function (e) { delete pointers[e.pointerId]; pinch = 0; if (!Object.keys(pointers).length) state.down = false; };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('wheel', function (e) { e.preventDefault(); zoom(1 + e.deltaY * 0.0012); }, { passive: false });
      canvas.setAttribute('tabindex', '0');
      canvas.addEventListener('keydown', function (e) {
        const k = e.key;
        if (k === 'ArrowLeft') { state.yaw += 0.12; state.auto = false; }
        else if (k === 'ArrowRight') { state.yaw -= 0.12; state.auto = false; }
        else if (k === 'ArrowUp') { state.pitch = Math.min(1.35, state.pitch + 0.08); }
        else if (k === 'ArrowDown') { state.pitch = Math.max(-0.05, state.pitch - 0.08); }
        else if (k === '+' || k === '=') zoom(0.9);
        else if (k === '-') zoom(1.1);
        else return;
        e.preventDefault();
      });
    }
    function zoom(f) { state.dist = Math.max(S.dist * 0.35, Math.min(S.dist * 1.8, state.dist * f)); }

    return {
      start: start, stop: stop, zoom: zoom,
      toggleAuto: function () { state.auto = !state.auto; return state.auto; },
      isAuto: function () { return state.auto; },
      reset: function () { state.yaw = Y0; state.pitch = S.pitch; state.dist = S.dist; state.vy = state.vp = 0; },
      destroy: function () { stop(); window.removeEventListener('resize', onResize); if (io) io.disconnect(); }
    };
  }

  window.Model3D = { create: create, ids: Object.keys(builders) };
})();
