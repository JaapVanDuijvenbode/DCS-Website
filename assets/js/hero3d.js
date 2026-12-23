/* =====================================================================
   Dutch Cloud Solutions: 3D hero scenes
   A small canvas renderer (no libraries): perspective camera, shaded
   boxes and prisms, lines, glow sprites and labels, painter-sorted.
   Each page picks a scene with <canvas data-hero-scene="name">.
   Scenes: home, gtm, microsoft, pm, software, usecase.
   Respects prefers-reduced-motion (one still frame) and the hero pause
   button (event "dcs:hero-pause"). Stops drawing when off screen.
   ===================================================================== */
(function () {
  'use strict';
  var canvas = document.querySelector('[data-hero-scene]');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var hero = canvas.closest('.hero') || canvas.parentNode;
  var sceneName = canvas.getAttribute('data-hero-scene');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Color ---------- */
  var C = {
    blue: '#4a8fd9', blueDeep: '#1d5fa8', teal: '#3ccbb5', tealDeep: '#0f9d8a',
    orange: '#f28c28', amber: '#f5b700', ice: '#e6edf5', slate: '#6a88a8',
    tiers: ['#4a8fd9', '#45a0d1', '#41b0c8', '#3ebebf', '#3ccbb5']
  };
  var rgbCache = {};
  function rgb(hex) {
    if (rgbCache[hex]) return rgbCache[hex];
    var n = parseInt(hex.slice(1), 16);
    return (rgbCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  function rgba(hex, a, k) {
    var c = rgb(hex); k = k == null ? 1 : k;
    return 'rgba(' + Math.min(255, c[0] * k | 0) + ',' + Math.min(255, c[1] * k | 0) + ',' + Math.min(255, c[2] * k | 0) + ',' + a.toFixed(3) + ')';
  }

  /* ---------- Math ---------- */
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function frac(v) { return v - Math.floor(v); }
  function bump(x, c, w) { var d = (x - c) / w; return Math.exp(-d * d); }

  /* ---------- Camera ---------- */
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, scale = 1, wide = true;
  var cam = { yaw: 0.6, pitch: 0.45, dist: 17, tx: 0, ty: 0.8, tz: 0 };
  var camPos = [0, 0, 0];
  var cyw, syw, cpt, spt;
  var light = (function () { var v = [-0.45, 1, -0.3], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();

  function setCamera() {
    cyw = Math.cos(cam.yaw); syw = Math.sin(cam.yaw); cpt = Math.cos(cam.pitch); spt = Math.sin(cam.pitch);
    var d = cam.dist;
    camPos = [cam.tx - syw * cpt * d, cam.ty + spt * d, cam.tz - cyw * cpt * d];
  }
  function project(p) {
    var x = p[0] - cam.tx, y = p[1] - cam.ty, z = p[2] - cam.tz;
    var x1 = x * cyw - z * syw, z1 = x * syw + z * cyw;
    var y2 = y * cpt + z1 * spt, z2 = -y * spt + z1 * cpt;
    var depth = cam.dist + z2;
    var f = scale / Math.max(depth, 0.5);
    return { x: cx + x1 * f, y: cy - y2 * f, d: depth, f: f };
  }

  /* ---------- Draw list ---------- */
  var list = [], labels = [];
  function push(d, fn) { list.push({ d: d, fn: fn }); }

  function poly(pts3, fill, stroke, lw) {
    var pts = pts3.map(project), d = 0;
    for (var i = 0; i < pts.length; i++) d += pts[i].d;
    push(d / pts.length, function () {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
    });
  }
  function faceVisible(center, normal) {
    return (camPos[0] - center[0]) * normal[0] + (camPos[1] - center[1]) * normal[1] + (camPos[2] - center[2]) * normal[2] > 0;
  }
  function shadeK(n) { var l = n[0] * light[0] + n[1] * light[1] + n[2] * light[2]; return 0.42 + 0.7 * Math.max(0, l); }

  // Box: (x, z) is the center of the footprint, y is the bottom.
  function box(x, y, z, w, h, d, col, o) {
    o = o || {};
    var a = o.alpha == null ? 0.92 : o.alpha, edgeA = o.edge == null ? 0.55 : o.edge;
    var x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    var faces = [
      { n: [0, 1, 0], p: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]] },
      { n: [0, -1, 0], p: [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]] },
      { n: [1, 0, 0], p: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]] },
      { n: [-1, 0, 0], p: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]] },
      { n: [0, 0, 1], p: [[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]] },
      { n: [0, 0, -1], p: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]] }
    ];
    for (var i = 0; i < faces.length; i++) {
      var f = faces[i], c = [(f.p[0][0] + f.p[2][0]) / 2, (f.p[0][1] + f.p[2][1]) / 2, (f.p[0][2] + f.p[2][2]) / 2];
      if (!faceVisible(c, f.n)) continue;
      var k = shadeK(f.n) * (o.bright || 1);
      poly(f.p, rgba(col, a, k), edgeA > 0 ? rgba(o.edgeColor || col, edgeA, 1.35) : null, 1);
    }
    if (o.glow) glow([x, y + h + 0.05, z], col, o.glow * Math.max(w, d) * 1.4, o.glowA == null ? 0.55 : o.glowA);
  }

  // Upright n-sided prism centered on (x, z).
  function prism(n, r, x, y, z, h, col, o) {
    o = o || {};
    var a = o.alpha == null ? 0.9 : o.alpha, rot = o.rot || 0, top = [], bot = [];
    for (var i = 0; i < n; i++) {
      var ang = rot + i / n * TAU;
      top.push([x + Math.cos(ang) * r, y + h, z + Math.sin(ang) * r]);
      bot.push([x + Math.cos(ang) * r, y, z + Math.sin(ang) * r]);
    }
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n, mid = rot + (i + 0.5) / n * TAU, nr = [Math.cos(mid), 0, Math.sin(mid)];
      var c = [x + nr[0] * r, y + h / 2, z + nr[2] * r];
      if (!faceVisible(c, nr)) continue;
      poly([bot[i], bot[j], top[j], top[i]], rgba(col, a, shadeK(nr)), rgba(col, 0.5, 1.35), 1);
    }
    if (faceVisible([x, y + h, z], [0, 1, 0])) poly(top, rgba(col, a, shadeK([0, 1, 0]) * 1.05), rgba(o.rim || col, 0.9, 1.4), 1.4);
  }

  function line(a, b, col, alpha, width, dash) {
    var p = project(a), q = project(b);
    push((p.d + q.d) / 2 + (dash ? 0.4 : 0), function () {
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
      ctx.strokeStyle = rgba(col, alpha); ctx.lineWidth = width || 1;
      if (dash) ctx.setLineDash(dash);
      ctx.stroke();
      if (dash) ctx.setLineDash([]);
    });
  }
  function path(pts, col, alpha, width, dash) {
    for (var i = 0; i < pts.length - 1; i++) line(pts[i], pts[i + 1], col, alpha, width, dash);
  }

  /* Glow sprites, one per color, drawn additively. */
  var sprites = {};
  function sprite(col) {
    if (sprites[col]) return sprites[col];
    var s = document.createElement('canvas'), n = 64; s.width = s.height = n;
    var g = s.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, rgba('#ffffff', 1)); gr.addColorStop(0.18, rgba(col, 0.9)); gr.addColorStop(0.5, rgba(col, 0.25)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
    return (sprites[col] = s);
  }
  function glow(p3, col, r, alpha) {
    var p = project(p3);
    if (alpha <= 0.01) return;
    push(p.d - 0.3, function () {
      var s = r * p.f;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(sprite(col), p.x - s, p.y - s, s * 2, s * 2);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    });
  }
  function label(p3, text, col, o) {
    o = o || {};
    var p = project(p3);
    labels.push({ x: p.x, y: p.y, f: p.f, text: text, col: col || C.ice, a: o.alpha == null ? 0.92 : o.alpha, size: o.size || 13, align: o.align || 'center', weight: o.weight || 550 });
  }

  function floor(size, step, col, alpha, y) {
    y = y || 0;
    for (var v = -size; v <= size + 1e-6; v += step) {
      var fade = 1 - Math.abs(v) / (size + step);
      line([v, y, -size], [v, y, size], col, alpha * fade, 1);
      line([-size, y, v], [size, y, v], col, alpha * fade, 1);
    }
  }
  // Floor lines are drawn first, under everything else.
  function floorFirst(size, step, col, alpha) {
    var mark = list.length;
    floor(size, step, col, alpha);
    var fl = list.splice(mark);
    for (var i = 0; i < fl.length; i++) fl[i].d = 1e6;
    Array.prototype.push.apply(list, fl);
  }

  /* ---------- Scenes ---------- */
  var scenes = {};

  // Home: three practice lanes run through the four phase gates into one outcome.
  scenes.home = {
    cam: { yaw: 0.62, pitch: 0.5, dist: 19, tx: 0.4, ty: 0.6 },
    layout: { x: 0.75, y: 0.72, s: 0.78 },
    sway: 0.16,
    draw: function (t) {
      floorFirst(7, 1, C.blue, 0.16);
      var lanes = [
        { z: -2.1, c: C.orange, n: 'Go-to-market', s: 0.085 },
        { z: 0, c: C.teal, n: 'Projects', s: 0.07 },
        { z: 2.1, c: C.blue, n: 'Software', s: 0.078 }
      ];
      var gates = [{ x: -3.1, n: 'Assess' }, { x: -1.0, n: 'Design' }, { x: 1.1, n: 'Launch' }, { x: 3.2, n: 'Operate' }];
      var gateHeat = [0, 0, 0, 0], hubHeat = [0, 0, 0];
      lanes.forEach(function (L, li) {
        box(-0.4, 0, L.z, 10.4, 0.06, 1.0, L.c, { alpha: 0.28, edge: 0.45 });
        label([-5.9, 0.15, L.z], L.n, L.c, { align: 'right', size: 13 });
        for (var k = 0; k < 3; k++) {
          var ph = frac(t * L.s + k / 3 + li * 0.21);
          var x = -5.4 + ph * 10.6;
          var lift = 0;
          gates.forEach(function (g, gi) { var b = bump(x, g.x, 0.35); lift += b * 0.45; gateHeat[gi] = Math.max(gateHeat[gi], b); });
          var fade = clamp((5.2 - x) / 0.5, 0, 1) * clamp((x + 5.4) / 0.6, 0, 1);
          hubHeat[li] = Math.max(hubHeat[li], bump(x, 5.0, 0.4));
          if (fade > 0.02) box(x, 0.06 + lift, L.z, 0.46, 0.46, 0.46, L.c, { alpha: 0.95 * fade, edge: 0.7 * fade, glow: 0.9, glowA: 0.35 * fade });
        }
      });
      gates.forEach(function (g, gi) {
        var hot = gateHeat[gi], col = hot > 0.3 ? C.amber : C.ice, a = 0.35 + hot * 0.55;
        box(g.x, 0, -3.0, 0.1, 2.4, 0.1, col, { alpha: a, edge: a });
        box(g.x, 0, 3.0, 0.1, 2.4, 0.1, col, { alpha: a, edge: a });
        box(g.x, 2.4, 0, 0.1, 0.1, 6.1, col, { alpha: a, edge: a });
        if (hot > 0.2) glow([g.x, 2.45, 0], C.amber, 1.2, hot * 0.5);
        label([g.x, 2.85, 0], g.n, hot > 0.3 ? C.amber : C.ice, { alpha: 0.6 + hot * 0.4 });
      });
      // Outcome tower
      var cols = [C.orange, C.teal, C.blue];
      for (var i = 0; i < 3; i++) {
        box(5.9, i * 0.62, 0, 1.4, 0.56, 1.4, cols[i], { alpha: 0.9, edge: 0.6 + hubHeat[i] * 0.4, bright: 1 + hubHeat[i] * 0.5 });
      }
      glow([5.9, 2.0, 0], C.amber, 1.6, 0.35 + 0.25 * Math.sin(t * 1.6));
      label([5.9, 2.55, 0], 'Outcomes', C.ice);
    }
  };

  // GTM: five motions feed one RevOps hub, which feeds qualified pipeline.
  scenes.gtm = {
    cam: { yaw: 0.5, pitch: 0.48, dist: 18, tx: 1.0, ty: 0.9 },
    sway: 0.18,
    draw: function (t) {
      floorFirst(7, 1, C.teal, 0.14);
      var hx = -1.2, hz = 0.2, R = 3.0;
      var srcs = [
        { c: C.orange, n: 'Outbound' }, { c: C.teal, n: 'Partners' }, { c: C.blue, n: 'Content' },
        { c: C.amber, n: 'Marketplace' }, { c: C.tealDeep, n: 'Product signals' }
      ];
      for (var a = 0; a < 48; a++) {
        var a0 = a / 48 * TAU, a1 = (a + 1) / 48 * TAU;
        line([hx + Math.cos(a0) * R, 0.03, hz + Math.sin(a0) * R], [hx + Math.cos(a1) * R, 0.03, hz + Math.sin(a1) * R], C.ice, 0.22, 1);
      }
      srcs.forEach(function (s, k) {
        var ang = k / 5 * TAU + t * 0.12 + 0.6;
        var sx = hx + Math.cos(ang) * R, sz = hz + Math.sin(ang) * R;
        var pulse = 0.5 + 0.5 * Math.sin(t * 2 + k);
        box(sx, 0, sz, 0.7, 0.7, 0.7, s.c, { alpha: 0.95, edge: 0.8, glow: 0.9, glowA: 0.25 + pulse * 0.25 });
        label([sx, 1.15, sz], s.n, s.c);
        for (var j = 0; j < 6; j++) {
          var p = frac(t * 0.32 + j / 6 + k * 0.13);
          var an = ang + p * 1.1, rr = lerp(R, 1.0, ease(p));
          var y = 0.35 + p * 1.0 + Math.sin(p * Math.PI) * 0.9;
          glow([hx + Math.cos(an) * rr, y, hz + Math.sin(an) * rr], s.c, 0.32, Math.sin(p * Math.PI) * 0.95);
        }
      });
      prism(8, 0.95, hx, 0, hz, 1.7, C.blueDeep, { rim: C.teal, rot: t * 0.2 });
      glow([hx, 1.8, hz], C.teal, 1.5, 0.55 + 0.2 * Math.sin(t * 2.2));
      label([hx, 3.15, hz], 'RevOps and signals', C.ice);
      // Output stream to pipeline bars
      var bars = [0.7, 1.15, 1.6, 2.15, 2.8], grow = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t * 0.55));
      for (var m = 0; m < 7; m++) {
        var q = frac(t * 0.45 + m / 7);
        glow([lerp(hx + 1.0, 2.2, q), 0.5 + Math.sin(q * Math.PI) * 0.4, lerp(hz, -0.1, q)], C.orange, 0.26, Math.sin(q * Math.PI));
      }
      bars.forEach(function (h, i) {
        var hh = h * (i === bars.length - 1 ? grow : lerp(0.85, 1, grow));
        box(2.7 + i * 0.75, 0, -0.1, 0.55, hh, 0.9, i === bars.length - 1 ? C.amber : C.orange, { alpha: 0.92, edge: 0.7 });
      });
      glow([2.7 + 4 * 0.75, 2.8 * grow + 0.1, -0.1], C.amber, 0.9, 0.5);
      label([4.2, 3.55, -0.1], 'Qualified pipeline', C.amber);
    }
  };

  // Microsoft co-sell: a product climbs the three co-sell statuses.
  scenes.microsoft = {
    cam: { yaw: 0.72, pitch: 0.42, dist: 18, tx: 0.2, ty: 1.4 },
    sway: 0.14,
    draw: function (t) {
      floorFirst(7, 1, C.blue, 0.16);
      var steps = [
        { x: -3.1, z: 1.4, h: 0.7, c: C.blue, n: 'In market' },
        { x: 0, z: 0, h: 1.7, c: C.teal, n: 'Co-sell ready' },
        { x: 3.1, z: -1.4, h: 2.9, c: C.orange, n: 'Azure IP co-sell eligible' }
      ];
      steps.forEach(function (s, i) {
        box(s.x, 0, s.z, 2.3, s.h, 2.3, s.c, { alpha: 0.88, edge: 0.6 });
        label([s.x, s.h + (i === 2 ? 2.75 : 1.25), s.z], s.n, s.c, { size: 14 });
        if (i < steps.length - 1) {
          var n = steps[i + 1], pts = [];
          for (var u = 0; u <= 12; u++) {
            var v = u / 12;
            pts.push([lerp(s.x, n.x, v), lerp(s.h, n.h, v) + Math.sin(v * Math.PI) * 1.1 + 0.3, lerp(s.z, n.z, v)]);
          }
          path(pts, C.ice, 0.3, 1, [4, 5]);
        }
      });
      // Climber: sit, hop, sit, hop, sit, then start again.
      var cyc = frac(t / 7.5) * 6, pos, fade = 1;
      function at(i) { var s = steps[i]; return [s.x, s.h + 0.3, s.z]; }
      function hop(i, v) {
        var a = at(i), b = at(i + 1), e = ease(v);
        return [lerp(a[0], b[0], e), lerp(a[1], b[1], e) + Math.sin(e * Math.PI) * 1.1, lerp(a[2], b[2], e)];
      }
      if (cyc < 1) { pos = at(0); fade = clamp(cyc * 3, 0, 1); }
      else if (cyc < 2) pos = hop(0, cyc - 1);
      else if (cyc < 3) pos = at(1);
      else if (cyc < 4) pos = hop(1, cyc - 3);
      else { pos = at(2); fade = clamp((6 - cyc) * 2, 0, 1); }
      box(pos[0], pos[1] - 0.3, pos[2], 0.6, 0.6, 0.6, C.ice, { alpha: 0.95 * fade, edge: 0.9 * fade, edgeColor: C.amber, glow: 1.1, glowA: 0.5 * fade });
      // Benefits orbit the top status
      var top = steps[2], oc = [top.x, top.h + 0.75, top.z];
      for (var k = 0; k < 16; k++) {
        var an = k / 16 * TAU + t * 0.6;
        var p = [oc[0] + Math.cos(an) * 1.7, oc[1] + Math.sin(an) * 0.35, oc[2] + Math.sin(an) * 1.7];
        glow(p, k % 4 === 0 ? C.amber : C.orange, 0.2, 0.55 + 0.4 * (k % 4 === 0));
      }
      for (var r = 0; r < 4; r++) {
        var q = frac(t * 0.22 + r / 4);
        box(top.x + Math.cos(r * 1.9) * 0.6, top.h + 0.6 + q * 1.5, top.z + Math.sin(r * 1.9) * 0.6, 0.22, 0.22, 0.22, C.amber, { alpha: 0.9 * Math.sin(q * Math.PI), edge: 0.8 * Math.sin(q * Math.PI) });
      }
    }
  };

  // Project management: work items move across the four phase columns, past gates.
  scenes.pm = {
    cam: { yaw: 0.5, pitch: 0.62, dist: 19, tx: 0.3, ty: 0.2 },
    sway: 0.14,
    draw: function (t) {
      floorFirst(7, 1, C.teal, 0.12);
      var cols = [
        { x: -3.6, c: C.blue, n: 'Assess' }, { x: -1.2, c: C.teal, n: 'Design' },
        { x: 1.2, c: C.amber, n: 'Launch' }, { x: 3.6, c: C.orange, n: 'Operate' }
      ];
      cols.forEach(function (c) {
        box(c.x, 0, -0.3, 2.15, 0.06, 4.6, c.c, { alpha: 0.22, edge: 0.5 });
        label([c.x, 0.1, 2.45], c.n, c.c, { size: 14 });
      });
      [-2.4, 0, 2.4].forEach(function (gx, gi) {
        var a = 0.5 + 0.3 * Math.sin(t * 1.4 + gi);
        box(gx, 0, -2.5, 0.08, 1.5, 0.08, C.ice, { alpha: a, edge: a });
        box(gx, 0, 1.9, 0.08, 1.5, 0.08, C.ice, { alpha: a, edge: a });
        box(gx, 1.5, -0.3, 0.08, 0.08, 4.48, C.ice, { alpha: a, edge: a });
      });
      var lanesZ = [-1.9, -0.85, 0.2, 1.25];
      for (var i = 0; i < 8; i++) {
        var p = frac(t * 0.055 + i / 8) * 4.2, ci = Math.floor(p), u = p - ci, x, y = 0.08;
        if (ci >= 4) { ci = 3; u = 1; }
        var c0 = cols[ci].x;
        if (u < 0.62 || ci === 3) x = c0 + (ci === 3 ? (u - 0.5) * 0.6 : 0);
        else {
          var v = ease((u - 0.62) / 0.38);
          x = lerp(c0, cols[Math.min(ci + 1, 3)].x, v); y += Math.sin(v * Math.PI) * 0.7;
        }
        var fade = clamp((4.2 - p) * 2.5, 0, 1) * clamp(p * 5, 0, 1);
        var colr = cols[clamp(Math.round((x + 3.6) / 2.4), 0, 3)].c;
        box(x, y, lanesZ[i % 4], 1.1, 0.14, 0.7, colr, { alpha: 0.95 * fade, edge: 0.8 * fade, bright: 1.15, glow: y > 0.2 ? 0.7 : 0, glowA: 0.3 * fade });
      }
      // Milestone rail
      box(0, 0, 3.4, 9.8, 0.05, 0.14, C.ice, { alpha: 0.4, edge: 0.4 });
      var mk = -4.9 + frac(t * 0.055) * 9.8;
      [-2.4, 0, 2.4, 4.8].forEach(function (mx) {
        var hot = bump(mk, mx, 0.4);
        box(mx, 0.05, 3.4, 0.22, 0.22, 0.22, hot > 0.3 ? C.amber : C.ice, { alpha: 0.7 + hot * 0.3, edge: 0.8 });
      });
      glow([mk, 0.15, 3.4], C.amber, 0.7, 0.8);
      // Weekly briefing stack
      var n = 1 + Math.floor(frac(t / 14) * 6);
      for (var s = 0; s < n; s++) box(5.6, s * 0.12, -2.4, 1.0, 0.08, 1.3, C.ice, { alpha: 0.85, edge: 0.5, edgeColor: C.teal });
      label([5.6, n * 0.12 + 0.55, -2.4], 'Weekly briefing', C.ice);
    }
  };

  // Software development: the AI-integrated lifecycle orbits an AI core.
  var ICO = (function () {
    var p = (1 + Math.sqrt(5)) / 2, v = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]];
    var e = [];
    for (var i = 0; i < 12; i++) for (var j = i + 1; j < 12; j++) {
      var d = Math.hypot(v[i][0] - v[j][0], v[i][1] - v[j][1], v[i][2] - v[j][2]);
      if (Math.abs(d - 2) < 0.01) e.push([i, j]);
    }
    var n = Math.hypot(1, p);
    return { v: v.map(function (a) { return [a[0] / n, a[1] / n, a[2] / n]; }), e: e };
  })();
  scenes.software = {
    cam: { yaw: 0.3, pitch: 0.5, dist: 17, tx: 0, ty: 0.9 },
    spin: 0.07,
    draw: function (t) {
      floorFirst(7, 1, C.blue, 0.14);
      var R = 3.7, core = [0, 1.9, 0];
      var stages = [
        { n: 'Plan', c: C.blue }, { n: 'Design', c: C.teal }, { n: 'Build', c: C.tealDeep },
        { n: 'Test', c: C.amber }, { n: 'Release', c: C.orange }, { n: 'Operate', c: C.blueDeep }
      ];
      for (var a = 0; a < 60; a++) {
        var a0 = a / 60 * TAU, a1 = (a + 1) / 60 * TAU;
        line([Math.cos(a0) * R, 0.04, Math.sin(a0) * R], [Math.cos(a1) * R, 0.04, Math.sin(a1) * R], C.teal, 0.35, 1.2);
      }
      var active = frac(t / 9) * 6, ai = Math.floor(active), au = active - ai;
      stages.forEach(function (s, i) {
        var ang = i / 6 * TAU - Math.PI / 2, x = Math.cos(ang) * R, z = Math.sin(ang) * R;
        var on = i === ai ? Math.sin(Math.min(au * 1.6, 1) * Math.PI) : 0, lift = on * 0.35;
        box(x, 0, z, 1.0, 0.5 + lift, 1.0, s.c, { alpha: 0.92, edge: 0.6 + on * 0.4, bright: 1 + on * 0.4, glow: on > 0.05 ? 1.2 : 0, glowA: on * 0.6 });
        label([x, 1.35 + lift, z], s.n, i === ai ? C.amber : C.ice, { alpha: 0.7 + on * 0.3 });
        if (on > 0.05) {
          var top = [x, 0.55 + lift, z];
          line(core, top, s.c, 0.25 + on * 0.5, 1.6);
          var q = frac(au * 2.2);
          glow([lerp(core[0], top[0], q), lerp(core[1], top[1], q), lerp(core[2], top[2], q)], s.c, 0.35, on);
        }
      });
      for (var k = 0; k < 12; k++) {
        var an = k / 12 * TAU + t * (0.35 + (k % 3) * 0.06);
        glow([Math.cos(an) * R, 0.12, Math.sin(an) * R], k % 2 ? C.teal : C.blue, 0.22, 0.8);
      }
      // AI core: rotating icosahedron
      var ry = t * 0.5, rx = 0.4 + Math.sin(t * 0.3) * 0.2, s = 1.05 + 0.05 * Math.sin(t * 2);
      var verts = ICO.v.map(function (v) {
        var x = v[0] * Math.cos(ry) - v[2] * Math.sin(ry), z = v[0] * Math.sin(ry) + v[2] * Math.cos(ry);
        var y = v[1] * Math.cos(rx) - z * Math.sin(rx); z = v[1] * Math.sin(rx) + z * Math.cos(rx);
        return [core[0] + x * s, core[1] + y * s, core[2] + z * s];
      });
      ICO.e.forEach(function (e) { line(verts[e[0]], verts[e[1]], C.teal, 0.75, 1.3); });
      verts.forEach(function (v, i) { glow(v, i % 3 ? C.teal : C.amber, 0.16, 0.9); });
      glow(core, C.teal, 1.9, 0.45 + 0.15 * Math.sin(t * 1.7));
      label([0, 3.55, 0], 'AI in every stage', C.ice);
    }
  };

  // Use case: workloads leave the estate and land on a Sovereignty Spectrum tier; AI reads them through MCP.
  scenes.usecase = {
    cam: { yaw: 0.55, pitch: 0.4, dist: 19, tx: 0.6, ty: 2.1 },
    layout: { s: 1.08 },
    sway: 0.14,
    draw: function (t) {
      floorFirst(7, 1, C.blue, 0.14);
      var src = [];
      for (var r = 0; r < 3; r++) for (var q = 0; q < 4; q++) src.push([-4.6 + q * 0.75, -1.1 + r * 0.9]);
      var tx = 2.3, tz = 0, gap = 0.92;
      for (var k = 0; k < 5; k++) {
        box(tx, k * gap, tz, 3.0, 0.07, 2.6, C.tiers[k], { alpha: 0.32, edge: 0.75 });
        label([tx + 1.75, k * gap + 0.05, tz - 1.55], 'Tier ' + k, C.tiers[k], { align: 'left', size: 12 });
      }
      // Moving workloads
      var placed = [];
      for (var i = 0; i < 12; i++) {
        var s = src[i], cyc = frac(t / 11 + i / 12), tier = (i * 7) % 5;
        var dest = [tx - 1.0 + (i % 4) * 0.65, tier * gap + 0.07, tz - 0.8 + Math.floor(i / 4) * 0.8];
        var from = [s[0], 0, s[1]], p, fade = 1, c = C.slate;
        if (cyc < 0.35) { p = from; }
        else if (cyc < 0.6) {
          var v = ease((cyc - 0.35) / 0.25);
          p = [lerp(from[0], dest[0], v), lerp(from[1], dest[1], v) + Math.sin(v * Math.PI) * 2.2, lerp(from[2], dest[2], v)];
          c = C.tiers[tier];
        } else { p = dest; c = C.tiers[tier]; fade = clamp((1 - cyc) * 6, 0, 1); placed.push({ p: dest, c: c, a: fade }); }
        box(p[0], p[1], p[2], 0.42, 0.42, 0.42, c, { alpha: 0.95 * fade, edge: 0.7 * fade });
        if (cyc >= 0.6) box(from[0], 0, from[2], 0.42, 0.06, 0.42, C.slate, { alpha: 0.3, edge: 0.3 });
      }
      // MCP node and AI core above the tiers
      var mcp = [tx, 5.6, tz];
      box(mcp[0], mcp[1] - 0.25, mcp[2], 0.9, 0.5, 0.9, C.amber, { alpha: 0.95, edge: 0.8, glow: 1.4, glowA: 0.45 });
      label([mcp[0] + 0.8, mcp[1] + 0.15, mcp[2]], 'AI through MCP', C.amber, { align: 'left', size: 14 });
      placed.forEach(function (pl, j) {
        var up = frac(t * 0.5 + j * 0.37);
        glow([lerp(pl.p[0], mcp[0], up), lerp(pl.p[1] + 0.4, mcp[1] - 0.3, up), lerp(pl.p[2], mcp[2], up)], pl.c, 0.22, pl.a * Math.sin(up * Math.PI));
      });
      label([-3.5, 0.2, 2.1], 'Data estate', C.ice, { size: 13 });
    }
  };

  var scene = scenes[sceneName] || scenes.home;

  /* ---------- Layout ---------- */
  function resize() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    wide = W >= 900;
    var L = scene.layout || {};
    if (wide) {
      var narrow = W < 1200;
      cx = W * Math.max(L.x || 0.7, narrow ? 0.75 : 0); cy = H * (L.y || 0.56);
      scale = Math.min(H * 1.15, W * 0.62) * (L.s || 1) * (narrow ? 0.85 : 1);
    }
    else { var stage = 300; cx = W * 0.5; cy = H - stage * 0.52; scale = Math.min(W * 1.4, stage * 2.4) * (L.s || 1); }
    if (!running) frame(lastT);
  }

  /* ---------- Pointer parallax ---------- */
  var pt = { x: 0, y: 0 }, ps = { x: 0, y: 0 };
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      pt.x = (e.clientX - r.left) / r.width - 0.5; pt.y = (e.clientY - r.top) / r.height - 0.5;
    });
    hero.addEventListener('pointerleave', function () { pt.x = 0; pt.y = 0; });
  }

  /* ---------- Render ---------- */
  var lastT = 6, running = false, raf = 0, prev = 0, visible = true, userPaused = false;
  function frame(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ps.x += (pt.x - ps.x) * 0.05; ps.y += (pt.y - ps.y) * 0.05;
    var base = scene.cam;
    cam.dist = base.dist * (wide ? 1 : 1.08); cam.tx = base.tx; cam.ty = base.ty; cam.tz = 0;
    cam.yaw = base.yaw + (scene.spin ? t * scene.spin : Math.sin(t * 0.13) * (scene.sway || 0)) + ps.x * 0.25;
    cam.pitch = base.pitch + ps.y * 0.08;
    setCamera();
    list.length = 0; labels.length = 0;
    scene.draw(t);
    list.sort(function (a, b) { return b.d - a.d; });
    for (var i = 0; i < list.length; i++) list[i].fn();
    // Labels on top; on wide screens fade those that drift under the headline.
    ctx.textBaseline = 'middle';
    for (i = 0; wide && i < labels.length; i++) {
      var L = labels[i], a = L.a;
      if (wide) a *= clamp((L.x - W * 0.47) / (W * 0.07), 0, 1);
      if (a < 0.02) continue;
      var size = clamp(L.size * L.f / (scale / cam.dist), 10, 17);
      ctx.font = L.weight + ' ' + size.toFixed(1) + 'px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.textAlign = L.align;
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(7,24,43,' + (0.5 * a).toFixed(3) + ')';
      ctx.strokeText(L.text, L.x, L.y);
      ctx.fillStyle = rgba(L.col, a, 1.25);
      ctx.fillText(L.text, L.x, L.y);
    }
  }
  function loop(now) {
    if (!running) return;
    var dt = prev ? Math.min((now - prev) / 1000, 0.05) : 0;
    prev = now; lastT += dt;
    frame(lastT);
    raf = requestAnimationFrame(loop);
  }
  function update() {
    var should = !reduce && !userPaused && visible && !document.hidden;
    if (should && !running) { running = true; prev = 0; raf = requestAnimationFrame(loop); }
    else if (!should && running) { running = false; cancelAnimationFrame(raf); }
  }

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas); else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; update(); }, { threshold: 0 }).observe(hero);
  }
  document.addEventListener('visibilitychange', update);
  document.addEventListener('dcs:hero-pause', function (e) { userPaused = !!(e.detail && e.detail.paused); update(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!running) frame(lastT); });
  resize();
  frame(lastT);
  canvas.classList.add('is-ready');
  update();

  // Test hook: render a given time without the loop.
  window.__dcsHeroFrame = function (t) { running = false; cancelAnimationFrame(raf); lastT = t; frame(t); };
})();
