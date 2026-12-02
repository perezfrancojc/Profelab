'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Move, Plus, RotateCw } from 'lucide-react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, fmt } from './shared/ui';

type V3 = number[];
type Mode = 'rpecv' | 'ideal' | 'compare';
type Pre = { f: string; sn: number; m: number; c: string; l: string; exp: string; ligMore: boolean; bo?: number; note?: string };
type Group = { i: number; j: number; color: string; ideal: number; relax: number };
type Cam = { yaw: number; pitch: number; zoom: number; px: number; py: number };
type Live = {
  ideal: V3[]; relaxed: V3[]; flags: boolean[]; blend: number; mode: Mode;
  cEl: string; lEl: string; len: number; bo: number;
  showDip: boolean; showAng: boolean; vib: boolean; auto: boolean; groups: Group[]; ligMore: boolean;
};

const W = 720, H = 540;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (u: V3, v: V3) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const norm = (v: V3) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => x / l); };
const angDeg = (u: V3, v: V3) => (Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) * 180) / Math.PI;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const SUB = ['₀', '₁', '₂', '₃', '₄', '₅', '₆'];
const PAL = ['#fbbf24', '#38bdf8', '#f472b6', '#4ade80', '#fb923c'];

const MAXLP: Record<number, number> = { 2: 0, 3: 1, 4: 2, 5: 3, 6: 2 };
const MOL_NAME: Record<string, string> = {
  '2-0': 'lineal', '3-0': 'trigonal plana', '3-1': 'angular', '4-0': 'tetraédrica', '4-1': 'piramidal trigonal', '4-2': 'angular',
  '5-0': 'bipirámide trigonal', '5-1': 'balancín (sube y baja)', '5-2': 'en forma de T', '5-3': 'lineal',
  '6-0': 'octaédrica', '6-1': 'pirámide cuadrada', '6-2': 'plana cuadrada',
};
const ELEC_NAME: Record<number, string> = { 2: 'lineal', 3: 'trigonal plana', 4: 'tetraédrica', 5: 'bipirámide trigonal', 6: 'octaédrica' };
const HYB: Record<number, string> = { 2: 'sp', 3: 'sp²', 4: 'sp³', 5: 'sp³d', 6: 'sp³d²' };
const IDEAL: Record<number, string> = { 2: '180°', 3: '120°', 4: '109,5°', 5: '90°, 120° y 180°', 6: '90° y 180°' };

const PRESETS: Pre[] = [
  { f: 'BeCl₂', sn: 2, m: 0, c: 'Be', l: 'Cl', exp: '180°', ligMore: true },
  { f: 'CO₂', sn: 2, m: 0, c: 'C', l: 'O', exp: '180°', ligMore: true, bo: 2, note: 'Cada doble enlace cuenta como un único dominio de electrones.' },
  { f: 'BF₃', sn: 3, m: 0, c: 'B', l: 'F', exp: '120°', ligMore: true },
  { f: 'SO₂', sn: 3, m: 1, c: 'S', l: 'O', exp: '119°', ligMore: true, bo: 2 },
  { f: 'CH₄', sn: 4, m: 0, c: 'C', l: 'H', exp: '109,5°', ligMore: false },
  { f: 'NH₃', sn: 4, m: 1, c: 'N', l: 'H', exp: '107°', ligMore: false },
  { f: 'H₂O', sn: 4, m: 2, c: 'O', l: 'H', exp: '104,5°', ligMore: false },
  { f: 'PCl₅', sn: 5, m: 0, c: 'P', l: 'Cl', exp: '90° y 120°', ligMore: true },
  { f: 'SF₄', sn: 5, m: 1, c: 'S', l: 'F', exp: '≈ 102° y 173°', ligMore: true },
  { f: 'ClF₃', sn: 5, m: 2, c: 'Cl', l: 'F', exp: '≈ 87,5°', ligMore: true },
  { f: 'XeF₂', sn: 5, m: 3, c: 'Xe', l: 'F', exp: '180°', ligMore: true },
  { f: 'SF₆', sn: 6, m: 0, c: 'S', l: 'F', exp: '90°', ligMore: true },
  { f: 'BrF₅', sn: 6, m: 1, c: 'Br', l: 'F', exp: '≈ 85°', ligMore: true },
  { f: 'XeF₄', sn: 6, m: 2, c: 'Xe', l: 'F', exp: '90°', ligMore: true },
];

const EL: Record<string, { color: string; text: string; r: number }> = {
  H: { color: '#e2e8f0', text: '#0f172a', r: 0.36 }, F: { color: '#4ade80', text: '#064e3b', r: 0.44 }, Cl: { color: '#22c55e', text: '#fff', r: 0.52 },
  O: { color: '#ef4444', text: '#fff', r: 0.47 }, C: { color: '#64748b', text: '#fff', r: 0.52 }, N: { color: '#3b82f6', text: '#fff', r: 0.52 },
  B: { color: '#f59e0b', text: '#0f172a', r: 0.52 }, S: { color: '#eab308', text: '#0f172a', r: 0.6 }, P: { color: '#f97316', text: '#fff', r: 0.58 },
  Be: { color: '#84cc16', text: '#0f172a', r: 0.52 }, Br: { color: '#b45309', text: '#fff', r: 0.62 }, Xe: { color: '#8b5cf6', text: '#fff', r: 0.64 },
  A: { color: '#64748b', text: '#fff', r: 0.57 }, X: { color: '#38bdf8', text: '#0c4a6e', r: 0.44 },
};
const el = (s: string) => EL[s] ?? EL.X;
const hexRgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const shade = (c: string, f: number) => { const [r, g, b] = hexRgb(c); return `rgb(${Math.min(255, Math.round(r * f))},${Math.min(255, Math.round(g * f))},${Math.min(255, Math.round(b * f))})`; };
const lighten = (c: string, t: number) => { const [r, g, b] = hexRgb(c); const m = (v: number) => Math.round(v + (255 - v) * t); return `rgb(${m(r)},${m(g)},${m(b)})`; };

function base(sn: number): { dirs: V3[]; lp: number[] } {
  const S3 = Math.sqrt(3) / 2;
  if (sn === 2) return { dirs: [[1, 0, 0], [-1, 0, 0]], lp: [] };
  if (sn === 3) return { dirs: [[1, 0, 0], [-0.5, S3, 0], [-0.5, -S3, 0]], lp: [2] };
  if (sn === 4) return { dirs: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(norm), lp: [3, 2] };
  if (sn === 5) return { dirs: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-0.5, S3, 0], [-0.5, -S3, 0]], lp: [2, 3, 4] };
  return { dirs: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], lp: [0, 1] };
}

// Repulsión entre dominios de electrones: par libre–par libre > par libre–enlace > enlace–enlace
function relax(start: V3[], flags: boolean[]): V3[] {
  let p = start.map((v) => v.slice());
  const wt = (a: boolean, b: boolean) => (a && b ? 1.6 : a || b ? 1.25 : 1);
  for (let it = 0; it < 700; it++) {
    const f = p.map(() => [0, 0, 0]);
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const d = [p[i][0] - p[j][0], p[i][1] - p[j][1], p[i][2] - p[j][2]];
      const r = Math.hypot(d[0], d[1], d[2]);
      if (r < 1e-6) continue;
      const s = wt(flags[i], flags[j]) / (r * r * r);
      for (let k = 0; k < 3; k++) { f[i][k] += d[k] * s; f[j][k] -= d[k] * s; }
    }
    p = p.map((v, i) => {
      const dp = dot(f[i], v);
      const t = [f[i][0] - v[0] * dp, f[i][1] - v[1] * dp, f[i][2] - v[2] * dp];
      return norm([v[0] + 0.03 * t[0], v[1] + 0.03 * t[1], v[2] + 0.03 * t[2]]);
    });
  }
  return p;
}

/* ---------------- Dibujo ---------------- */
function draw(g: CanvasRenderingContext2D, L: Live, cam: Cam, time: number) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#1e293b');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const k = (Math.min(W, H) / 2 / 3.9) * cam.zoom;
  const view = (x: number, y: number, z: number) => { const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return [x1, y1 * sp + z * cp, y1 * cp - z * sp]; };
  const P = (x: number, y: number, z: number) => { const [vx, vu, vd] = view(x, y, z); const s = k / (1 + 0.05 * vd); return { x: W / 2 + cam.px + vx * s, y: H / 2 + cam.py - vu * s, d: vd, s }; };
  const LV = norm([-0.4, 0.55, -0.73]);
  const lit = (n: V3) => { const v = view(n[0], n[1], n[2]); return 0.32 + 0.68 * Math.abs(dot(v, LV)); };

  const pos = L.ideal.map((a, i) => norm([0, 1, 2].map((c) => a[c] * (1 - L.blend) + L.relaxed[i][c] * L.blend)));
  const bIdx = pos.map((_, i) => i).filter((i) => !L.flags[i]);
  const lIdx = pos.map((_, i) => i).filter((i) => L.flags[i]);
  const stretch = (i: number) => 1 + (L.vib ? 0.04 * Math.sin(time * 6 + i * 1.9) : 0);
  const atom = (i: number) => pos[i].map((x) => x * L.len * stretch(i));
  const o = P(0, 0, 0);

  // Esqueleto ideal (modo comparar)
  if (L.mode === 'compare' && L.blend > 0.02) {
    g.save();
    g.setLineDash([7, 6]); g.lineWidth = 1.6; g.globalAlpha = 0.55 * Math.min(1, L.blend * 3);
    L.ideal.forEach((u, i) => {
      const len = L.flags[i] ? 1.9 : L.len;
      const p = P(u[0] * len, u[1] * len, u[2] * len);
      g.strokeStyle = L.flags[i] ? '#c4b5fd' : '#e2e8f0';
      g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(p.x, p.y); g.stroke();
      g.setLineDash([]); g.beginPath(); g.arc(p.x, p.y, L.flags[i] ? 5 : el(L.lEl).r * p.s * 0.55, 0, Math.PI * 2); g.stroke(); g.setLineDash([7, 6]);
    });
    g.restore();
  }

  type It = { d: number; paint: () => void };
  const items: It[] = [];

  const sphere = (x: number, y: number, z: number, r: number, color: string, label: string, tc: string, tag?: string) => {
    const p = P(x, y, z);
    items.push({
      d: p.d - 0.2,
      paint: () => {
        const rad = r * p.s;
        g.beginPath(); g.arc(p.x, p.y, rad, 0, Math.PI * 2); g.fillStyle = color; g.fill();
        const gr = g.createRadialGradient(p.x - rad * 0.38, p.y - rad * 0.42, rad * 0.05, p.x, p.y, rad);
        gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.34)');
        g.fillStyle = gr; g.fill();
        g.strokeStyle = 'rgba(15,23,42,0.7)'; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = tc; g.font = `800 ${Math.max(10, rad * 0.78)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(label, p.x, p.y + 1);
        if (tag) {
          g.font = `800 ${Math.max(10, rad * 0.5)}px sans-serif`; g.fillStyle = '#fff';
          g.strokeStyle = '#0f172a'; g.lineWidth = 3; g.strokeText(tag, p.x + rad * 0.95, p.y - rad * 0.95); g.fillText(tag, p.x + rad * 0.95, p.y - rad * 0.95);
        }
      },
    });
  };

  const cyl = (a: V3, b: V3, color: string, w: number) => {
    const pa = P(a[0], a[1], a[2]), pb = P(b[0], b[1], b[2]);
    const wp = w * (pa.s + pb.s) / 2;
    items.push({
      d: (pa.d + pb.d) / 2,
      paint: () => {
        g.lineCap = 'round';
        g.strokeStyle = shade(color, 0.6); g.lineWidth = wp; g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
        g.strokeStyle = color; g.lineWidth = wp * 0.72; g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
        g.strokeStyle = lighten(color, 0.55); g.lineWidth = wp * 0.2;
        g.beginPath(); g.moveTo(pa.x - wp * 0.14, pa.y - wp * 0.14); g.lineTo(pb.x - wp * 0.14, pb.y - wp * 0.14); g.stroke();
      },
    });
  };

  // Enlaces (mitad y mitad, con dobles enlaces)
  const cCol = el(L.cEl).color, lCol = el(L.lEl).color;
  bIdx.forEach((i) => {
    const A = atom(i);
    const mid = A.map((x) => x / 2);
    const ref = Math.abs(pos[i][2]) < 0.95 ? [0, 0, 1] : [1, 0, 0];
    const perp = norm(cross(pos[i], ref));
    const offs = L.bo >= 2 ? [-0.1, 0.1] : [0];
    const w = L.bo >= 2 ? 0.11 : 0.2;
    offs.forEach((s) => {
      const d = perp.map((x) => x * s);
      cyl(d, [mid[0] + d[0], mid[1] + d[1], mid[2] + d[2]], cCol, w);
      cyl([mid[0] + d[0], mid[1] + d[1], mid[2] + d[2]], [A[0] + d[0], A[1] + d[1], A[2] + d[2]], lCol, w);
    });
  });

  // Átomos
  sphere(0, 0, 0, el(L.cEl).r * 1.15, cCol, L.cEl, el(L.cEl).text);
  bIdx.forEach((i, n) => { const A = atom(i); sphere(A[0], A[1], A[2], el(L.lEl).r * 1.05, lCol, L.lEl, el(L.lEl).text, String(n + 1)); });

  // Pares libres: lóbulos opacos con iluminación
  const LATN = 10, LONN = 18;
  lIdx.forEach((i) => {
    const u = pos[i];
    const ref = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const e1 = norm(cross(u, ref));
    const e2 = cross(u, e1);
    const br = 1 + (L.vib ? 0.05 * Math.sin(time * 4 + i) : 0);
    const C0 = 1.35 * br, a = 0.98 * br, bb = 0.58 * br;
    const pts: V3[][] = [];
    for (let r = 0; r <= LATN; r++) {
      const row: V3[] = [];
      const th = (Math.PI * r) / LATN;
      for (let c = 0; c <= LONN; c++) {
        const ph = (2 * Math.PI * c) / LONN;
        const al = C0 + a * Math.cos(th), pe = bb * Math.sin(th);
        row.push([0, 1, 2].map((q) => u[q] * al + e1[q] * pe * Math.cos(ph) + e2[q] * pe * Math.sin(ph)));
      }
      pts.push(row);
    }
    for (let r = 0; r < LATN; r++) for (let c = 0; c < LONN; c++) {
      const q0 = pts[r][c], q1 = pts[r + 1][c], q3 = pts[r][c + 1], q2 = pts[r + 1][c + 1];
      const n = cross([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], [q3[0] - q0[0], q3[1] - q0[1], q3[2] - q0[2]]);
      if (Math.hypot(n[0], n[1], n[2]) < 1e-9) continue;
      const f = lit(norm(n));
      const fill = `rgb(${Math.round(190 * f)},${Math.round(140 * f)},${Math.round(255 * f)})`;
      const pr = [q0, q1, q2, q3].map((q) => P(q[0], q[1], q[2]));
      items.push({
        d: pr.reduce((s, q) => s + q.d, 0) / 4,
        paint: () => {
          g.beginPath(); g.moveTo(pr[0].x, pr[0].y); for (let t = 1; t < 4; t++) g.lineTo(pr[t].x, pr[t].y); g.closePath();
          g.fillStyle = fill; g.fill(); g.strokeStyle = fill; g.lineWidth = 0.8; g.stroke();
        },
      });
    }
  });

  items.sort((p, q) => q.d - p.d);
  for (const it of items) it.paint();

  // Ángulos con arcos y etiquetas
  if (L.showAng) {
    L.groups.forEach((gr, gi) => {
      const u = pos[gr.i], v = pos[gr.j];
      const th = (angDeg(u, v) * Math.PI) / 180;
      if (th < 1e-3) return;
      let ax = cross(u, v);
      if (Math.hypot(ax[0], ax[1], ax[2]) < 1e-3) ax = cross(u, Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
      const e = norm(ax);
      const w = cross(e, u);
      const rA = 1.05 + 0.2 * gi;
      const at = (ph: number, r: number) => P(...([0, 1, 2].map((q) => (u[q] * Math.cos(ph) + w[q] * Math.sin(ph)) * r)) as [number, number, number]);
      const arc = Array.from({ length: 29 }, (_, s) => at((th * s) / 28, rA));

      g.save();
      g.beginPath(); g.moveTo(o.x, o.y); arc.forEach((p) => g.lineTo(p.x, p.y)); g.closePath();
      g.globalAlpha = 0.2; g.fillStyle = gr.color; g.fill();
      g.globalAlpha = 1; g.strokeStyle = gr.color; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); arc.forEach((p, s) => (s ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();

      const lp = at(th / 2, rA + 0.62);
      const cur = `${fmt(angDeg(u, v))}°`;
      const sec = L.mode === 'compare' ? `sin RPECV: ${fmt(gr.ideal)}°` : '';
      g.font = '800 15px sans-serif';
      const w1 = g.measureText(cur).width;
      g.font = '600 11px sans-serif';
      const w2 = sec ? g.measureText(sec).width : 0;
      const bw = Math.max(w1, w2) + 16, bh = sec ? 40 : 26;
      g.fillStyle = 'rgba(15,23,42,0.88)'; g.strokeStyle = gr.color; g.lineWidth = 2;
      g.beginPath(); g.roundRect(lp.x - bw / 2, lp.y - bh / 2, bw, bh, 7); g.fill(); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; g.font = '800 15px sans-serif'; g.fillText(cur, lp.x, lp.y - (sec ? 8 : 0));
      if (sec) { g.fillStyle = '#cbd5e1'; g.font = '600 11px sans-serif'; g.fillText(sec, lp.x, lp.y + 10); }
      g.restore();
    });
  }

  // Momento dipolar
  if (L.showDip) {
    const sum = bIdx.reduce((s, i) => [s[0] + pos[i][0], s[1] + pos[i][1], s[2] + pos[i][2]], [0, 0, 0]);
    if (Math.hypot(sum[0], sum[1], sum[2]) > 0.1) {
      const d = norm(sum.map((x) => (L.ligMore ? x : -x)));
      const e = P(d[0] * 3.3, d[1] * 3.3, d[2] * 3.3);
      const dx = e.x - o.x, dy = e.y - o.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      g.save();
      g.strokeStyle = '#f87171'; g.fillStyle = '#f87171'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(e.x - ux * 10, e.y - uy * 10); g.stroke();
      g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x - ux * 17 - uy * 9, e.y - uy * 17 + ux * 9); g.lineTo(e.x - ux * 17 + uy * 9, e.y - uy * 17 - ux * 9); g.closePath(); g.fill();
      g.font = '800 16px sans-serif'; g.textAlign = 'center'; g.fillText('μ', e.x + uy * 15, e.y - ux * 15);
      g.restore();
    }
  }
}

const QUESTIONS = [
  { q: 'Compara CH₄, NH₃ y H₂O en modo «Comparar». ¿Por qué sus ángulos son distintos si los tres tienen 4 dominios?', a: 'Los pares libres ocupan espacio y repelen más que los de enlace: CH₄ (0 pares) 109,5°, NH₃ (1 par) 107°, H₂O (2 pares) 104,5°. El esqueleto discontinuo muestra el ideal y las etiquetas, cuánto se cierra el ángulo.' },
  { q: 'Mueve el deslizador de repulsión de 0 a 100 % en el agua. ¿Qué ocurre con el ángulo H–O–H?', a: 'Disminuye de forma continua desde el ideal tetraédrico (109,5°) hasta el valor con repulsión. Sin esa repulsión extra, los pares libres y de enlace serían equivalentes.' },
  { q: 'En la bipirámide trigonal, ¿por qué los pares libres se colocan en el plano ecuatorial?', a: 'Allí tienen solo 2 vecinos a 90°; en un eje tendrían 3. Cuantos menos vecinos cercanos, menos repulsión, así que ese lugar es más favorable.' },
  { q: 'XeF₂ y XeF₄ tienen pares libres. ¿Son polares?', a: 'No: los pares están colocados de forma simétrica y los momentos dipolares de los enlaces se anulan. Tener pares libres no implica polaridad; lo decide la simetría.' },
  { q: '¿Cómo cuenta el CO₂ sus dominios si tiene dobles enlaces?', a: 'Cada doble o triple enlace cuenta como un solo dominio. El CO₂ tiene 2 dominios: lineal y sp.' },
];

export default function MolecularGeometrySimulator() {
  const [sn, setSn] = useState(4);
  const [m, setM] = useState(2);
  const [pre, setPre] = useState<number | null>(6);
  const [mode, setMode] = useState<Mode>('compare');
  const [blend, setBlend] = useState(1);
  const [showDip, setShowDip] = useState(true);
  const [showAng, setShowAng] = useState(true);
  const [vib, setVib] = useState(false);
  const [auto, setAuto] = useState(false);
  const [tool, setTool] = useState<'rotate' | 'pan'>('rotate');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cam = useRef<Cam>({ yaw: 0.7, pitch: 0.3, zoom: 1, px: 0, py: 0 });
  const live = useRef<Live | null>(null);
  const target = useRef(1);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const toolRef = useRef(tool);
  const dragMode = useRef<'rotate' | 'pan'>('rotate');
  toolRef.current = tool;

  const mm = Math.min(m, MAXLP[sn]);
  const P0 = pre !== null ? PRESETS[pre] : null;
  const cEl = P0?.c ?? 'A', lEl = P0?.l ?? 'X';
  const ligMore = P0 ? P0.ligMore : true;
  const bo = P0?.bo ?? 1;
  const len = 1.15 + el(cEl).r * 1.2 + el(lEl).r * 1.15;

  const { ideal, relaxed, flags } = useMemo(() => {
    const b = base(sn);
    const set = new Set(b.lp.slice(0, mm));
    const fl = b.dirs.map((_, i) => set.has(i));
    return { ideal: b.dirs, relaxed: relax(b.dirs, fl), flags: fl };
  }, [sn, mm]);

  const bonded = ideal.map((_, i) => i).filter((i) => !flags[i]);
  const nb = bonded.length;

  const groups: Group[] = useMemo(() => {
    const map = new Map<number, { i: number; j: number }>();
    for (let a = 0; a < bonded.length; a++) for (let c = a + 1; c < bonded.length; c++) {
      const key = Math.round(angDeg(relaxed[bonded[a]], relaxed[bonded[c]]) * 2) / 2;
      if (!map.has(key)) map.set(key, { i: bonded[a], j: bonded[c] });
    }
    return [...map.entries()].sort((x, y) => x[0] - y[0]).slice(0, 5).map(([, p], gi) => ({
      i: p.i, j: p.j, color: PAL[gi],
      ideal: angDeg(ideal[p.i], ideal[p.j]), relax: angDeg(relaxed[p.i], relaxed[p.j]),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ideal, relaxed, flags]);

  const blended = ideal.map((a, i) => norm([0, 1, 2].map((c) => a[c] * (1 - blend) + relaxed[i][c] * blend)));
  const curAngle = (gr: Group) => angDeg(blended[gr.i], blended[gr.j]);
  const bnum = (i: number) => bonded.indexOf(i) + 1;

  const sumV = bonded.reduce((s, i) => [s[0] + blended[i][0], s[1] + blended[i][1], s[2] + blended[i][2]], [0, 0, 0]);
  const polar = Math.hypot(sumV[0], sumV[1], sumV[2]) > 0.1;
  const key = `${sn}-${mm}`;

  live.current = { ideal, relaxed, flags, blend, mode, cEl, lEl, len, bo, showDip, showAng, vib, auto, groups, ligMore };

  // Bucle de dibujo
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d');
    if (!g) return;
    let raf = 0, prev = performance.now(), time = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now; time += dt;
      const L = live.current;
      if (L) {
        if (L.auto) cam.current.yaw += dt * 0.45;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw(g, L, cam.current, time);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Transición suave ideal ↔ RPECV
  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      setBlend((b) => { const t = target.current; return Math.abs(b - t) < 0.004 ? t : b + (t - b) * Math.min(1, dt * 5); });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Rueda del ratón
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.current.zoom = clamp(cam.current.zoom * Math.exp(-e.deltaY * 0.0012), 0.4, 4);
    };
    cv.addEventListener('wheel', onWheel, { passive: false });
    return () => cv.removeEventListener('wheel', onWheel);
  }, []);

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMode.current = e.button === 2 || e.shiftKey || toolRef.current === 'pan' ? 'pan' : 'rotate';
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const prev = ptrs.current.get(e.pointerId);
    if (!prev) return;
    const k = W / e.currentTarget.getBoundingClientRect().width;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const c = cam.current;
    if (ptrs.current.size === 1) {
      const dx = (e.clientX - prev.x) * k, dy = (e.clientY - prev.y) * k;
      if (dragMode.current === 'pan') { c.px += dx; c.py += dy; }
      else { c.yaw += dx * 0.01; c.pitch = clamp(c.pitch + dy * 0.01, -1.45, 1.45); }
    } else if (ptrs.current.size === 2 && pinch.current) {
      const [a, b] = [...ptrs.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pinch.current.d > 0 && d > 0) c.zoom = clamp(c.zoom * (d / pinch.current.d), 0.4, 4);
      c.px += (mx - pinch.current.mx) * k; c.py += (my - pinch.current.my) * k;
      pinch.current = { d, mx, my };
    }
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => { ptrs.current.delete(e.pointerId); pinch.current = null; };

  const zoomBy = (f: number) => { cam.current.zoom = clamp(cam.current.zoom * f, 0.4, 4); };
  const resetCam = () => { cam.current = { yaw: 0.7, pitch: 0.3, zoom: 1, px: 0, py: 0 }; };

  const changeMode = (v: Mode) => { setMode(v); target.current = v === 'ideal' ? 0 : 1; };
  const setSN = (v: number) => { setSn(v); setM((q) => Math.min(q, MAXLP[v])); setPre(null); };
  const setLP = (v: number) => { setM(v); setPre(null); };
  const loadPre = (i: number) => { setPre(i); setSn(PRESETS[i].sn); setM(PRESETS[i].m); };

  const label = (gr: Group) => `${lEl}${SUB[bnum(gr.i)]}–${cEl}–${lEl}${SUB[bnum(gr.j)]}`;

  const challenges: Challenge[] = [
    { id: 'water', title: 'Como el agua', text: 'Construye una molécula angular con 2 pares libres (4 dominios, 2 pares libres).', hint: 'Pon 4 dominios y 2 pares libres, o pulsa H₂O.', solved: sn === 4 && mm === 2, live: `${sn} dominios, ${mm} pares libres` },
    { id: 'pyramid', title: 'Pirámide trigonal', text: 'Consigue una geometría piramidal trigonal.', hint: '4 dominios con un par libre (como el NH₃).', solved: sn === 4 && mm === 1 },
    { id: 'square', title: 'Plana cuadrada', text: 'Consigue una molécula plana cuadrada.', hint: 'Parte del octaedro (6 dominios) y añade 2 pares libres.', solved: sn === 6 && mm === 2 },
    { id: 'linear5', title: 'Lineal con 5 dominios', text: 'Consigue una molécula lineal con 5 dominios de electrones.', hint: 'Los 3 pares libres van al plano ecuatorial: XeF₂.', solved: sn === 5 && mm === 3 },
    { id: 'apolar', title: 'Pares libres y apolar', text: 'Encuentra una molécula con pares libres que sea apolar.', hint: 'Busca estructuras simétricas: XeF₂ o XeF₄.', solved: mm > 0 && !polar, live: mm > 0 ? (polar ? 'es polar' : 'es apolar') : 'añade pares libres' },
    { id: 'rpecv', title: 'El efecto de la repulsión', text: 'Con 4 dominios y 2 pares libres, deja la repulsión al 100 % y consigue un ángulo menor de 108°.', hint: 'Elige H₂O y el modo «Con RPECV» o «Comparar».', solved: sn === 4 && mm === 2 && blend > 0.95 && groups[0] ? curAngle(groups[0]) < 108 : false, live: groups[0] ? `ángulo actual ${fmt(curAngle(groups[0]))}°` : undefined },
  ];

  const btn = 'w-9 h-9 flex items-center justify-center rounded-lg bg-white/90 hover:bg-white border border-slate-200 text-slate-700 shadow-sm transition';

  return (
    <div className="space-y-8">
      <div className={`${CARD} space-y-3`}>
        <p className="text-xs font-bold text-slate-500">Moléculas de ejemplo</p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p, i) => (
            <button key={p.f} type="button" onClick={() => loadPre(i)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${pre === i ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={pre === i ? { backgroundColor: BLUE } : undefined}>{p.f}</button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          <div className="relative">
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`Geometría molecular ${MOL_NAME[key]}`}
              className="w-full h-auto rounded-xl cursor-grab active:cursor-grabbing select-none"
              style={{ touchAction: 'none', aspectRatio: `${W} / ${H}` }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onContextMenu={(e) => e.preventDefault()}
            />
            <div className="absolute top-2 right-2 flex flex-col gap-1.5">
              <button type="button" onClick={() => zoomBy(1.25)} className={btn} aria-label="Acercar" title="Acercar"><Plus className="w-4 h-4" /></button>
              <button type="button" onClick={() => zoomBy(0.8)} className={btn} aria-label="Alejar" title="Alejar"><Minus className="w-4 h-4" /></button>
              <button type="button" onClick={resetCam} className={btn} aria-label="Vista inicial" title="Vista inicial"><Maximize2 className="w-4 h-4" /></button>
              <button type="button" onClick={() => setTool((t) => (t === 'rotate' ? 'pan' : 'rotate'))} className={`${btn} ${tool === 'pan' ? 'ring-2 ring-blue-500' : ''}`} aria-label="Cambiar entre girar y mover" title={tool === 'pan' ? 'Modo: mover (pulsa para girar)' : 'Modo: girar (pulsa para mover)'}>
                {tool === 'pan' ? <Move className="w-4 h-4" /> : <RotateCw className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 text-center mt-2">
            Arrastra: {tool === 'pan' ? 'mover' : 'girar'} · rueda o pellizco: zoom · dos dedos, clic derecho o Mayús + arrastrar: mover · botón de la esquina: cambiar herramienta
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-600 mt-1">
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: '#a78bfa' }} /> Par libre</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block border border-slate-400" style={{ background: el(lEl).color }} /> Átomo enlazado ({lEl})</span>
            {mode === 'compare' && <span className="inline-flex items-center gap-1.5"><i className="w-4 border-t-2 border-dashed border-slate-400 inline-block" /> Geometría ideal</span>}
            {showDip && polar && <span className="inline-flex items-center gap-1.5"><i className="w-4 h-1 rounded inline-block bg-red-400" /> Momento dipolar μ</span>}
          </div>
          {P0?.note && <p className="text-xs text-slate-600 text-center mt-1">{P0.note}</p>}
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <div>
              <p className="text-xs font-bold text-slate-500 mb-1.5">Ángulos</p>
              <Tabs value={mode} onChange={changeMode} items={[{ id: 'rpecv', label: 'Con RPECV' }, { id: 'ideal', label: 'Sin RPECV' }, { id: 'compare', label: 'Comparar' }]} />
            </div>
            <Slider label="\text{Repulsión de pares libres}" value={Math.round(blend * 100)} onChange={(v) => { target.current = v / 100; setBlend(v / 100); }} min={0} max={100} step={1} unit="%" color={BLUE} />
            {mm === 0 && <p className="text-[11px] text-slate-500 -mt-2">Sin pares libres no hay distorsión: el ideal y el modelo coinciden.</p>}

            <Slider label="\text{Dominios}" value={sn} onChange={setSN} min={2} max={6} step={1} color={BLUE} />
            {MAXLP[sn] > 0 ? (
              <Slider label="\text{Pares libres}" value={mm} onChange={setLP} min={0} max={MAXLP[sn]} step={1} color={BLUE} />
            ) : (
              <p className="text-xs text-slate-500">Con 2 dominios no hay combinaciones con pares libres.</p>
            )}

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm font-bold text-slate-700">
              {[['Mostrar ángulos', showAng, setShowAng], ['Momento dipolar', showDip, setShowDip], ['Vibración', vib, setVib], ['Giro automático', auto, setAuto]].map(([lb, val, set]) => (
                <label key={lb as string} className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={val as boolean} onChange={(e) => (set as (v: boolean) => void)(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
                  {lb as string}
                </label>
              ))}
            </div>
          </div>

          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            <p className="text-base"><MathText text={`$${P0 ? P0.f : 'AX'}$`} /> {!P0 && <MathText text={`$AX_{${nb}}E_{${mm}}$`} />}</p>
            {P0 && <p><span className="font-bold text-slate-900">Notación: </span><MathText text={`$AX_{${nb}}E_{${mm}}$`} /></p>}
            <p><MathText text={`$\\text{Dominios} = ${nb}\\ \\text{enlaces} + ${mm}\\ \\text{pares libres} = ${sn}$`} /></p>
            <p><span className="font-bold text-slate-900">Geometría electrónica: </span>{ELEC_NAME[sn]}</p>
            <p><span className="font-bold" style={{ color: BLUE }}>Geometría molecular: </span><b>{MOL_NAME[key]}</b></p>
            <p><span className="font-bold text-slate-900">Hibridación: </span>{HYB[sn]}</p>
            <p><span className="font-bold text-slate-900">Ángulos ideales: </span>{IDEAL[sn]}</p>
            {P0 && <p><span className="font-bold text-slate-900">Experimental: </span>{P0.exp}</p>}
            <p className="pt-2 border-t border-slate-100 font-semibold" style={{ color: BLUE }}>
              {polar ? 'Polar (con enlaces iguales): los dipolos no se anulan.' : 'Apolar (con enlaces iguales): los dipolos se anulan por simetría.'}
            </p>
            <p className="text-[11px] text-slate-500">{ligMore ? 'Los átomos enlazados son más electronegativos: μ apunta hacia ellos.' : 'El átomo central es más electronegativo: μ apunta hacia él (lado de los pares libres).'}</p>
          </div>
        </div>
      </div>

      <div className={`${CARD} sm:p-5 space-y-3`}>
        <p className="text-sm font-black text-slate-900">Ángulos de enlace: sin RPECV y con RPECV</p>
        <div className="rounded-xl border border-slate-200 overflow-hidden overflow-x-auto">
          <table className="w-full text-sm min-w-[460px]">
            <thead className="bg-slate-50 text-slate-500 text-xs">
              <tr>
                <th className="text-left font-bold px-3 py-2">Ángulo</th>
                <th className="text-right font-bold px-3 py-2">Sin RPECV (ideal)</th>
                <th className="text-right font-bold px-3 py-2">Con RPECV</th>
                <th className="text-right font-bold px-3 py-2">Diferencia</th>
                <th className="text-right font-bold px-3 py-2">Ahora mismo</th>
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 && <tr><td colSpan={5} className="px-3 py-3 text-slate-500 text-xs">Se necesitan al menos 2 átomos enlazados.</td></tr>}
              {groups.map((gr) => {
                const d = gr.relax - gr.ideal;
                return (
                  <tr key={`${gr.i}-${gr.j}`} className="border-t border-slate-100 tabular-nums">
                    <td className="px-3 py-1.5 font-bold"><i className="w-3 h-3 rounded-full inline-block mr-2 align-middle" style={{ background: gr.color }} />{label(gr)}</td>
                    <td className="px-3 py-1.5 text-right">{fmt(gr.ideal)}°</td>
                    <td className="px-3 py-1.5 text-right font-bold" style={{ color: BLUE }}>{fmt(gr.relax)}°</td>
                    <td className="px-3 py-1.5 text-right" style={{ color: Math.abs(d) < 0.05 ? '#64748b' : d < 0 ? '#dc2626' : '#16a34a' }}>{Math.abs(d) < 0.05 ? '0°' : `${d > 0 ? '+' : ''}${fmt(d)}°`}</td>
                    <td className="px-3 py-1.5 text-right">{fmt(curAngle(gr))}°</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          <b>Sin RPECV</b> los dominios se reparten de forma regular, como si todos repelieran igual. <b>Con RPECV</b> los pares libres repelen más (par libre–par libre &gt; par libre–enlace &gt; enlace–enlace) y los ángulos entre átomos enlazados se cierran o se abren.
          El modelo es cualitativo: sirve para ver el sentido de la distorsión, no para dar el valor exacto{P0 ? ` (experimental: ${P0.exp})` : ''}.
        </p>
      </div>

      <ChallengePanel simId="geometria-molecular" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}