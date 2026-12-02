'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type RId = 'haber' | 'n2o4' | 'hi';
type Sp = { f: string; nu: number; color: string; r: number; n0: number };
type Rx = {
  id: RId; label: string; eq: string; sp: Sp[]; dH: number; T0: number; K0: number;
  Tmin: number; Tmax: number; V0: number; S: number; note: string;
};
type Part = { x: number; y: number; vx: number; vy: number; s: number; flash: number };
type Ev = { t: number; label: string; key: string };
type Sim = {
  n: number[]; t: number; parts: Part[]; hist: { t: number; c: number[] }[]; evs: Ev[];
  flags: Set<string>; pend: boolean; lastHist: number; explain: string;
};

const RG = 8.314;
const BOTTOM = 352, XL = 56, XR = 340;

const RXS: Record<RId, Rx> = {
  haber: {
    id: 'haber', label: 'N₂ + 3 H₂ ⇌ 2 NH₃', eq: '\\text{N}_2 + 3\\,\\text{H}_2 \\rightleftharpoons 2\\,\\text{NH}_3 + \\text{calor}',
    sp: [
      { f: 'N₂', nu: -1, color: '#3b82f6', r: 6, n0: 4 },
      { f: 'H₂', nu: -3, color: '#94a3b8', r: 4.2, n0: 12 },
      { f: 'NH₃', nu: 2, color: '#f97316', r: 6.5, n0: 0 },
    ],
    dH: -92, T0: 500, K0: 1.1, Tmin: 400, Tmax: 700, V0: 10, S: 7,
    note: 'Proceso de Haber-Bosch, base de los fertilizantes: exotérmica y con menos moles de gas en los productos (4 → 2).',
  },
  n2o4: {
    id: 'n2o4', label: 'N₂O₄ ⇌ 2 NO₂', eq: '\\text{N}_2\\text{O}_4 + \\text{calor} \\rightleftharpoons 2\\,\\text{NO}_2',
    sp: [
      { f: 'N₂O₄ (incoloro)', nu: -1, color: '#cbd5e1', r: 6.8, n0: 4 },
      { f: 'NO₂ (marrón)', nu: 2, color: '#92400e', r: 5.2, n0: 0 },
    ],
    dH: 57, T0: 373, K0: 0.36, Tmin: 300, Tmax: 480, V0: 10, S: 14,
    note: 'Endotérmica y con más moles de gas en los productos (1 → 2). El NO₂ es marrón: el color del recipiente indica cuánto hay.',
  },
  hi: {
    id: 'hi', label: 'H₂ + I₂ ⇌ 2 HI', eq: '\\text{H}_2 + \\text{I}_2 \\rightleftharpoons 2\\,\\text{HI} + \\text{calor}',
    sp: [
      { f: 'H₂', nu: -1, color: '#94a3b8', r: 4.2, n0: 5 },
      { f: 'I₂', nu: -1, color: '#7c3aed', r: 7, n0: 5 },
      { f: 'HI', nu: 2, color: '#ec4899', r: 5.8, n0: 0 },
    ],
    dH: -9.6, T0: 723, K0: 50, Tmin: 500, Tmax: 900, V0: 10, S: 10,
    note: 'Mismo número de moles de gas a los dos lados (2 → 2): cambiar el volumen no desplaza el equilibrio. Es ligeramente exotérmica.',
  },
};

const sci = (x: number) => (x >= 1000 || x < 0.01 ? x.toExponential(2).replace('e+', '·10^').replace('e-', '·10^-') : fmt(x));
const Kof = (rx: Rx, T: number) => rx.K0 * Math.exp((-(rx.dH * 1000) / RG) * (1 / T - 1 / rx.T0));

// Desplazamiento δ que lleva el estado actual al equilibrio (ln Q(δ) = ln K)
function eqDelta(rx: Rx, n: number[], V: number, K: number): number {
  let lo = -Infinity, hi = Infinity;
  rx.sp.forEach((s, i) => {
    if (s.nu > 0) lo = Math.max(lo, -n[i] / s.nu);
    else hi = Math.min(hi, n[i] / -s.nu);
  });
  if (!Number.isFinite(lo)) lo = -1e3;
  if (!Number.isFinite(hi)) hi = 1e3;
  lo += 1e-9; hi -= 1e-9;
  if (hi <= lo) return 0;
  const lnK = Math.log(K);
  const g = (d: number) => rx.sp.reduce((s, sp, i) => s + sp.nu * Math.log(Math.max(1e-12, n[i] + sp.nu * d) / V), 0) - lnK;
  for (let it = 0; it < 70; it++) { const mid = (lo + hi) / 2; if (g(mid) > 0) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}
const lnQ = (rx: Rx, n: number[], V: number) => rx.sp.reduce((s, sp, i) => s + sp.nu * Math.log(Math.max(1e-9, n[i]) / V), 0);
const dn = (rx: Rx) => rx.sp.reduce((s, sp) => s + sp.nu, 0);

function reconcile(parts: Part[], desired: number[], top: number) {
  const have: number[][] = desired.map(() => []);
  parts.forEach((p, i) => have[p.s].push(i));
  const surplus: number[] = [];
  desired.forEach((d, s) => { while (have[s].length > d) surplus.push(have[s].pop()!); });
  desired.forEach((d, s) => {
    while (have[s].length < d) {
      const idx = surplus.pop();
      if (idx !== undefined) { parts[idx].s = s; parts[idx].flash = 0.6; have[s].push(idx); }
      else {
        const a = Math.random() * 2 * Math.PI;
        parts.push({ x: XL + 10 + Math.random() * (XR - XL - 20), y: top + 10 + Math.random() * Math.max(5, BOTTOM - top - 20), vx: Math.cos(a), vy: Math.sin(a), s, flash: 0.6 });
        have[s].push(parts.length - 1);
      }
    }
  });
  surplus.sort((a, b) => b - a).forEach((i) => parts.splice(i, 1));
}

const QUESTIONS = [
  { q: 'En el equilibrio, añade más reactivo. ¿Qué hace el sistema y cómo lo ves en la gráfica?', a: 'Q baja por debajo de K, y el sistema consume parte del reactivo añadido para volver a Q = K: las concentraciones de productos suben. Es el principio de Le Châtelier: el sistema se opone a la perturbación.' },
  { q: 'Reduce el volumen en el equilibrio de Haber (N₂ + 3H₂ ⇌ 2NH₃). ¿Hacia dónde se desplaza y por qué?', a: 'Hacia el NH₃: al comprimir sube la presión y el sistema la reduce yendo al lado con menos moles de gas (2 frente a 4).' },
  { q: 'Repite el cambio de volumen con H₂ + I₂ ⇌ 2HI. ¿Qué ocurre?', a: 'Nada: hay 2 moles de gas a cada lado, así que cambiar la presión no favorece a ninguno. Las concentraciones cambian por el volumen, pero la proporción de moles se mantiene.' },
  { q: 'Calienta la reacción de Haber. ¿Por qué baja el rendimiento de NH₃?', a: 'Es exotérmica (libera calor). Al calentar, el sistema se opone absorbiendo calor: favorece el sentido endotérmico (hacia reactivos) y K disminuye.' },
  { q: 'Activa el catalizador cuando el sistema está en equilibrio. ¿Cambia el equilibrio?', a: 'No: el catalizador acelera la reacción directa e inversa por igual. Se llega antes al equilibrio, pero la composición final y K son los mismos.' },
];

export default function LeChatelierSimulator() {
  const [rid, setRid] = useState<RId>('haber');
  const [V, setV] = useState(10);
  const [T, setT] = useState(500);
  const [cat, setCat] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [, setFrame] = useState(0);

  const rx = RXS[rid];
  const mk = (r: Rx): Sim => ({ n: r.sp.map((s) => s.n0), t: 0, parts: [], hist: [], evs: [], flags: new Set(), pend: false, lastHist: -1, explain: '' });
  const sim = useRef<Sim>(mk(RXS.haber));
  const par = useRef({ rx, V, T, cat, speed });
  par.current = { rx, V, T, cat, speed };

  const logEv = (key: string, label: string, explain: string, pend = true) => {
    const s = sim.current;
    const last = s.evs[s.evs.length - 1];
    if (last && last.key === key && s.t - last.t < 1.2) { last.label = label; last.t = s.t; }
    else s.evs.push({ t: s.t, label, key });
    s.explain = explain;
    if (pend) s.pend = true;
  };

  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000) * par.current.speed;
      prev = now;
      const { rx: r, V: vol, T: temp, cat: c } = par.current;
      const s = sim.current;
      const K = Kof(r, temp);

      const d = eqDelta(r, s.n, vol, K);
      const f = 1 - Math.exp(-(c ? 2.4 : 0.6) * dt);
      s.n = s.n.map((x, i) => Math.max(0, x + r.sp[i].nu * d * f));
      s.t += dt;

      const q = lnQ(r, s.n, vol) - Math.log(K);
      if (Math.abs(q) < 0.03) {
        s.flags.add('eq');
        if (s.pend) { s.flags.add('reeq'); s.pend = false; if (c && s.flags.has('cat')) s.flags.add('catEq'); }
      }

      if (s.t - s.lastHist >= 0.2) {
        s.lastHist = s.t;
        s.hist.push({ t: s.t, c: s.n.map((x) => x / vol) });
        if (s.hist.length > 400) s.hist.shift();
      }

      // Partículas
      const top = BOTTOM - clamp(15 * vol, 45, 300);
      const desired = s.n.map((x) => Math.max(0, Math.round(x * r.S)));
      reconcile(s.parts, desired, top);
      const v0 = 5.5 * Math.sqrt(temp);
      for (const p of s.parts) {
        const rad = r.sp[p.s].r;
        p.x += p.vx * v0 * dt; p.y += p.vy * v0 * dt;
        if (p.x < XL + rad) { p.x = XL + rad; p.vx = Math.abs(p.vx); } else if (p.x > XR - rad) { p.x = XR - rad; p.vx = -Math.abs(p.vx); }
        if (p.y < top + rad) { p.y = top + rad; p.vy = Math.abs(p.vy); } else if (p.y > BOTTOM - rad) { p.y = BOTTOM - rad; p.vy = -Math.abs(p.vy); }
        if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
      }

      setFrame((x) => (x + 1) % 100000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const reset = (id: RId) => {
    const r = RXS[id];
    sim.current = mk(r);
    setV(r.V0); setT(r.T0); setCat(false);
  };
  const changeRx = (id: RId) => { setRid(id); reset(id); };

  const addAmt = (i: number, d: number) => {
    const s = sim.current;
    const sp = rx.sp[i];
    if (d < 0 && s.n[i] <= 0) return;
    s.n[i] = Math.max(0, s.n[i] + d);
    const react = sp.nu < 0;
    const toProd = (react && d > 0) || (!react && d < 0);
    s.flags.add(react ? (d > 0 ? 'addR' : 'remR') : d > 0 ? 'addP' : 'remP');
    logEv(`sp${i}${d > 0 ? '+' : '-'}`, `${d > 0 ? '+' : '−'} ${sp.f.split(' ')[0]}`,
      `${d > 0 ? 'Añades' : 'Quitas'} ${sp.f.split(' ')[0]}: ${d > 0 ? 'su concentración sube y el sistema intenta consumirlo' : 'su concentración baja y el sistema intenta reponerlo'}. Se desplaza hacia ${toProd ? 'los productos →' : '← los reactivos'}.`);
  };

  const onV = (v: number) => {
    const dir = v < V ? 'menor' : 'mayor';
    const dnn = dn(rx);
    const txt = dnn === 0
      ? `Cambias el volumen (${dir}): hay los mismos moles de gas a cada lado, así que NO hay desplazamiento. Solo cambian las concentraciones.`
      : (v < V) === (dnn < 0)
      ? `${v < V ? 'Menos volumen = más presión' : 'Más volumen = menos presión'}: el sistema se desplaza al lado con ${v < V ? 'menos' : 'más'} moles de gas, hacia los productos →.`
      : `${v < V ? 'Menos volumen = más presión' : 'Más volumen = menos presión'}: el sistema se desplaza al lado con ${v < V ? 'menos' : 'más'} moles de gas, ← hacia los reactivos.`;
    sim.current.flags.add('pressure');
    logEv('V', `V = ${fmt(v)} L`, txt);
    setV(v);
  };

  const onT = (v: number) => {
    const up = v > T;
    const toProd = (up && rx.dH > 0) || (!up && rx.dH < 0);
    sim.current.flags.add('temp');
    logEv('T', `T = ${fmt(v)} K`, `${up ? 'Calientas' : 'Enfrías'}: el sistema se opone ${up ? 'absorbiendo calor' : 'liberando calor'}, favoreciendo el sentido ${rx.dH > 0 ? (up ? 'endotérmico' : 'exotérmico') : up ? 'endotérmico' : 'exotérmico'}, hacia ${toProd ? 'los productos →' : '← los reactivos'}. K(T) cambia: ${toProd ? 'aumenta' : 'disminuye'}.`);
    setT(v);
  };

  const onCat = (v: boolean) => {
    sim.current.flags.add('cat');
    logEv('cat', v ? 'catalizador ON' : 'catalizador OFF', 'El catalizador acelera la reacción directa e inversa por igual: NO desplaza el equilibrio, solo se alcanza antes.', false);
    setCat(v);
  };

  const s = sim.current;
  const K = Kof(rx, T);
  const lq = lnQ(rx, s.n, V) - Math.log(K);
  const eqNow = Math.abs(lq) < 0.05;
  const top = BOTTOM - clamp(15 * V, 45, 300);
  const dNu = dn(rx);
  const hue = 220 - ((T - rx.Tmin) / (rx.Tmax - rx.Tmin)) * 220;

  const brown = rx.id === 'n2o4' ? clamp((s.n[1] / (rx.sp[0].n0 * 2)) * 0.9, 0, 0.9) : 0;
  const bgBox = rx.id === 'n2o4' ? `rgba(146,64,14,${brown * 0.55})` : `hsl(${Math.round(hue)} 90% 96%)`;

  // Gráfica
  const GW = 520, GH = 230, GL = 46, GR = 12, GT = 18, GB = 30;
  const tEnd = Math.max(s.t, 30), tStart = tEnd - 30;
  const win = s.hist.filter((h) => h.t >= tStart);
  const cmax = Math.max(0.5, ...win.flatMap((h) => h.c)) * 1.1;
  const gx = (t: number) => GL + ((t - tStart) / 30) * (GW - GL - GR);
  const gy = (c: number) => GH - GB - (c / cmax) * (GH - GB - GT);

  // Medidor Q frente a K
  const gauge = clamp(lq, -4, 4);
  const dirTxt = eqNow ? 'Equilibrio: Q = K' : lq < 0 ? 'Q < K → la reacción avanza hacia los productos →' : 'Q > K → la reacción retrocede ← hacia los reactivos';

  const nProd = (i: number) => s.n[i];
  const hasFlag = (k: string) => s.flags.has(k);

  const challenges: Challenge[] = [
    { id: 'eq1', title: 'Primer equilibrio', text: 'Deja que la reacción llegue al equilibrio (Q = K) desde la mezcla inicial.', hint: 'Solo espera: las concentraciones dejan de cambiar y el medidor se centra.', solved: hasFlag('eq'), live: `ln(Q/K) = ${fmt(lq)}` },
    { id: 'perturb', title: 'Perturbar y recuperar', text: 'Perturba el equilibrio (añade, quita, cambia V o T) y espera a que se restablezca.', hint: 'Cualquier cambio sacará a Q de K. Espera a que el medidor vuelva al centro.', solved: hasFlag('reeq'), live: eqNow ? 'en equilibrio' : 'fuera del equilibrio' },
    { id: 'cat', title: 'Catalizador', text: 'Activa el catalizador, perturba el equilibrio y comprueba que se restablece (más rápido) en la misma K.', hint: 'Activa el catalizador y añade o quita una sustancia: llegará antes al equilibrio.', solved: hasFlag('catEq') },
    { id: 'nh3', title: 'Rendimiento de amoníaco', text: 'En la reacción de Haber, consigue 6 mol o más de NH₃ (máximo posible: 8).', hint: 'Baja la temperatura y comprime (volumen pequeño): ambos favorecen al NH₃.', solved: rid === 'haber' && nProd(2) >= 6, live: rid === 'haber' ? `${fmt(s.n[2])} mol de NH₃` : 'elige la reacción de Haber' },
    { id: 'nopress', title: 'La presión no influye', text: 'En H₂ + I₂ ⇌ 2HI, comprime el recipiente (V ≤ 6 L) y mantén el equilibrio.', hint: 'Con los mismos moles de gas a cada lado, el equilibrio no se desplaza al cambiar el volumen.', solved: rid === 'hi' && V <= 6 && eqNow, live: rid === 'hi' ? `V = ${fmt(V)} L` : 'elige H₂ + I₂ ⇌ 2HI' },
  ];

  return (
    <div className="space-y-8">
      <Tabs value={rid} onChange={changeRx} items={(Object.keys(RXS) as RId[]).map((k) => ({ id: k, label: RXS[k].label }))} />

      <div className={`${CARD} space-y-1`}>
        <div className="overflow-x-auto text-base"><MathText text={`$${rx.eq}$`} /></div>
        <p className="text-xs text-slate-600">
          ΔH = {rx.dH > 0 ? '+' : ''}{rx.dH} kJ/mol ({rx.dH < 0 ? 'exotérmica' : 'endotérmica'}) · Δn de gas = {dNu > 0 ? '+' : ''}{dNu} · {rx.note}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <div className={`${CARD} sm:p-3`}>
            <svg viewBox="0 0 380 392" className="w-full h-auto rounded-xl select-none" role="img" aria-label="Partículas reaccionando en un recipiente con émbolo">
              <rect width={380} height={392} fill="#f8fafc" />
              <rect x={XL} y={top} width={XR - XL} height={BOTTOM - top} fill={bgBox} />
              {s.parts.map((p, i) => {
                const sp = rx.sp[p.s];
                return (
                  <g key={i}>
                    {p.flash > 0 && <circle cx={p.x} cy={p.y} r={sp.r + 4 + (0.6 - p.flash) * 14} fill="none" stroke="#facc15" strokeWidth={2} opacity={p.flash / 0.6} />}
                    <circle cx={p.x} cy={p.y} r={sp.r} fill={sp.color} stroke="#fff" strokeWidth={0.8} />
                  </g>
                );
              })}
              <path d={`M${XL},${top} V${BOTTOM} H${XR} V${top}`} fill="none" stroke="#334155" strokeWidth={5} strokeLinejoin="round" />
              <rect x={XL - 4} y={top - 12} width={XR - XL + 8} height={12} rx={3} fill="#64748b" />
              {top - 12 > 30 && <rect x={(XL + XR) / 2 - 5} y={24} width={10} height={top - 36} fill="#94a3b8" />}
              <rect x={(XL + XR) / 2 - 34} y={12} width={68} height={14} rx={5} fill="#475569" />

              <rect x={18} y={50} width={14} height={280} rx={7} fill="#e2e8f0" stroke="#94a3b8" />
              <rect x={21} y={330 - (280 * (T - rx.Tmin)) / (rx.Tmax - rx.Tmin)} width={8} height={(280 * (T - rx.Tmin)) / (rx.Tmax - rx.Tmin)} fill="#dc2626" />
              <circle cx={25} cy={340} r={11} fill="#dc2626" stroke="#fff" strokeWidth={2} />
              <text x={25} y={372} textAnchor="middle" fontSize="11" fontWeight="800" fill="#334155">{fmt(T)} K</text>
              <text x={(XL + XR) / 2} y={BOTTOM + 24} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">V = {fmt(V)} L</text>
              {cat && <text x={XR} y={BOTTOM + 24} textAnchor="end" fontSize="11" fontWeight="800" fill="#16a34a">catalizador</text>}
            </svg>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600 px-2">
              {rx.sp.map((sp) => <span key={sp.f} className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block border border-slate-300" style={{ background: sp.color }} /> {sp.f}</span>)}
              <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block border-2 border-yellow-400" /> reacciona</span>
            </div>
          </div>

          <div className={`${CARD} sm:p-4 space-y-2`}>
            <p className="text-sm font-black text-slate-900">Concentraciones frente al tiempo</p>
            <svg viewBox={`0 0 ${GW} ${GH}`} className="w-full h-auto" role="img" aria-label="Concentraciones de cada especie en el tiempo">
              {[0, 0.25, 0.5, 0.75, 1].map((q) => (
                <g key={q}>
                  <line x1={GL} y1={gy(cmax * q)} x2={GW - GR} y2={gy(cmax * q)} stroke="#e2e8f0" />
                  <text x={GL - 5} y={gy(cmax * q) + 4} textAnchor="end" fontSize="10.5" fill="#64748b">{fmt(cmax * q)}</text>
                </g>
              ))}
              <line x1={GL} y1={GH - GB} x2={GW - GR} y2={GH - GB} stroke="#475569" strokeWidth={1.4} />
              {[0, 10, 20, 30].map((q) => <text key={q} x={gx(tStart + q)} y={GH - 10} textAnchor="middle" fontSize="10.5" fill="#64748b">{Math.round(tStart + q)} s</text>)}
              <text x={12} y={GH / 2 - 8} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#334155" transform={`rotate(-90 12 ${GH / 2 - 8})`}>mol/L</text>

              {s.evs.filter((e) => e.t >= tStart).map((e, i) => (
                <g key={`${e.t}-${i}`}>
                  <line x1={gx(e.t)} y1={GT - 4} x2={gx(e.t)} y2={GH - GB} stroke="#94a3b8" strokeDasharray="4 4" />
                  <text x={gx(e.t) + 3} y={GT + 4 + (i % 3) * 11} fontSize="10" fontWeight="700" fill="#475569">{e.label}</text>
                </g>
              ))}

              {rx.sp.map((sp, k) => {
                const d = win.map((h, i) => `${i ? 'L' : 'M'}${gx(h.t).toFixed(1)},${gy(h.c[k]).toFixed(1)}`).join(' ');
                return <path key={sp.f} d={d} fill="none" stroke={sp.color === '#cbd5e1' ? '#94a3b8' : sp.color} strokeWidth={2.8} strokeLinejoin="round" />;
              })}
            </svg>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
              {rx.sp.map((sp) => <span key={sp.f} className="inline-flex items-center gap-1.5"><i className="w-4 h-1 rounded inline-block" style={{ background: sp.color === '#cbd5e1' ? '#94a3b8' : sp.color }} /> {sp.f}</span>)}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <div>
              <p className="text-xs font-bold text-slate-500 mb-1.5">Añadir o quitar sustancias (1 mol)</p>
              <div className="space-y-1.5">
                {rx.sp.map((sp, i) => (
                  <div key={sp.f} className="flex items-center gap-2 text-sm">
                    <i className="w-3.5 h-3.5 rounded-full inline-block border border-slate-300 shrink-0" style={{ background: sp.color }} />
                    <span className="font-bold text-slate-800 w-28 truncate">{sp.f.split(' ')[0]}</span>
                    <span className="tabular-nums text-slate-600 w-16">{fmt(s.n[i])} mol</span>
                    <button type="button" onClick={() => addAmt(i, 1)} className="ml-auto w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-800" aria-label={`Añadir ${sp.f}`}>+</button>
                    <button type="button" onClick={() => addAmt(i, -1)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-800" aria-label={`Quitar ${sp.f}`}>−</button>
                  </div>
                ))}
              </div>
            </div>
            <Slider label="V" value={V} onChange={onV} min={3} max={20} step={0.5} unit="L" color={BLUE} />
            <Slider label="T" value={T} onChange={onT} min={rx.Tmin} max={rx.Tmax} step={1} unit="K" color={BLUE} />
            <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
              <input type="checkbox" checked={cat} onChange={(e) => onCat(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
              Catalizador (acelera, no desplaza)
            </label>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-bold">
                {[0.5, 1, 2, 4].map((v) => (
                  <button key={v} type="button" onClick={() => setSpeed(v)} className={`px-2.5 py-1.5 rounded-md transition ${speed === v ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>{v}×</button>
                ))}
              </div>
              <button type="button" onClick={() => reset(rid)} className="ml-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-4 py-2 rounded-xl transition">Reiniciar</button>
            </div>
          </div>

          <div className={`${CARD} space-y-3 text-sm text-slate-700`}>
            <p className="text-sm font-black text-slate-900">Cociente de reacción Q frente a K</p>
            <div className="relative h-4 rounded-full bg-gradient-to-r from-orange-200 via-green-200 to-blue-200">
              <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-slate-700" />
              <div className="absolute -top-1 w-6 h-6 rounded-full border-2 border-white shadow" style={{ left: `calc(${((gauge + 4) / 8) * 100}% - 12px)`, background: eqNow ? '#16a34a' : BLUE, transition: 'left 0.15s' }} />
            </div>
            <div className="flex justify-between text-[11px] font-bold text-slate-500"><span>← reactivos (Q &gt; K)</span><span>K</span><span>productos → (Q &lt; K)</span></div>
            <p className="font-semibold" style={{ color: BLUE }}>{dirTxt}</p>
            <p><MathText text={`$K_c(${fmt(T)}\\ \\text{K}) = ${sci(K)}$`} /> · <MathText text={`$\\ln\\frac{Q}{K} = ${fmt(lq)}$`} /></p>
            <p className="text-xs text-slate-500">La K solo cambia con la temperatura. El volumen y las cantidades modifican Q, no K.</p>
          </div>

          <div className={`${CARD} space-y-1.5 text-sm text-slate-700`}>
            <p className="text-sm font-black text-slate-900">Última perturbación</p>
            <p className="leading-relaxed">{s.explain || 'Aún no has perturbado el sistema. Espera al equilibrio y cambia algo.'}</p>
          </div>

          <div className={`${CARD} sm:p-4 space-y-2`}>
            <p className="text-sm font-black text-slate-900">Composición ahora</p>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500"><tr><th className="text-left font-bold px-2.5 py-1.5">Especie</th><th className="text-right font-bold px-2.5 py-1.5">n (mol)</th><th className="text-right font-bold px-2.5 py-1.5">[ ] (mol/L)</th></tr></thead>
                <tbody>
                  {rx.sp.map((sp, i) => (
                    <tr key={sp.f} className="border-t border-slate-100 tabular-nums"><td className="px-2.5 py-1 font-semibold">{sp.f}</td><td className="px-2.5 py-1 text-right">{fmt(s.n[i])}</td><td className="px-2.5 py-1 text-right">{fmt(s.n[i] / V)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <ChallengePanel simId="le-chatelier" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}