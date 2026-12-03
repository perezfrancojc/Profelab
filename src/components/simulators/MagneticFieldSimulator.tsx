'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Tab = 'charge' | 'wires';
type PK = 'electron' | 'proton' | 'deuteron' | 'alpha';
type Pm = { name: string; q: number; m: number; c: string };

const E0 = 1.602e-19;
const PARTS: Record<PK, Pm> = {
  electron: { name: 'Electrón', q: -E0, m: 9.109e-31, c: '#7c3aed' },
  proton: { name: 'Protón', q: E0, m: 1.673e-27, c: '#dc2626' },
  deuteron: { name: 'Deuterón', q: E0, m: 3.344e-27, c: '#16a34a' },
  alpha: { name: 'Partícula α', q: 2 * E0, m: 6.645e-27, c: '#D2560F' },
};
const MU = 4 * Math.PI * 1e-7;
const W = 720, H = 460;
const SCW = 30; // px por cm en la escena de hilos (24 x 18 cm)
const WH = 540;

const texSci = (x: number) => {
  if (x === 0 || !Number.isFinite(x)) return '0';
  const [m, e] = x.toExponential(2).split('e');
  return `${m}\\cdot 10^{${parseInt(e, 10)}}`;
};
const fmtLen = (m: number) => (m >= 1 ? `${fmt(m)} m` : m >= 0.01 ? `${fmt(m * 100)} cm` : m >= 1e-5 ? `${fmt(m * 1e3)} mm` : `${fmt(m * 1e6)} µm`);
const niceLen = (m: number) => { const p = Math.pow(10, Math.floor(Math.log10(m))), k = m / p; return (k < 2 ? 1 : k < 5 ? 2 : 5) * p; };

// Movimiento en E (eje y) y B (eje z): solución analítica
const motion = (p: Pm, v0: number, E: number, B: number, t: number) => {
  if (Math.abs(B) < 1e-9) { const ay = (p.q * E) / p.m; return { x: v0 * t, y: 0.5 * ay * t * t, vx: v0, vy: ay * t }; }
  const w = (p.q * B) / p.m, vd = E / B, ux = v0 - vd;
  return { x: vd * t + (ux * Math.sin(w * t)) / w, y: (ux * (Math.cos(w * t) - 1)) / w, vx: vd + ux * Math.cos(w * t), vy: -ux * Math.sin(w * t) };
};

const PRESETS = [
  { label: 'Solo B: círculo', k: 'proton' as PK, v: 5, B: 50, E: 0, cmp: false },
  { label: 'Selector de velocidades', k: 'proton' as PK, v: 10, B: 10, E: 10, cmp: false },
  { label: 'Cicloide (v₀ = 0)', k: 'proton' as PK, v: 0, B: 20, E: 20, cmp: false },
  { label: 'Solo E: parábola', k: 'proton' as PK, v: 10, B: 0, E: 20, cmp: false },
  { label: 'Comparar iones', k: 'proton' as PK, v: 5, B: 50, E: 0, cmp: true },
];

const Q1 = [
  { q: 'Con solo B, duplica la velocidad. ¿Cambia el radio? ¿Y el periodo?', a: 'El radio se duplica (r = mv/(qB)) pero el periodo NO cambia (T = 2πm/(qB)): una partícula más rápida recorre una circunferencia mayor en el mismo tiempo.' },
  { q: '¿Por qué el campo magnético no cambia la energía cinética de la partícula?', a: 'La fuerza magnética es siempre perpendicular a la velocidad, así que no realiza trabajo: solo cambia la dirección de v, no su módulo.' },
  { q: 'Cambia de protón a electrón. ¿Qué diferencias ves en el sentido de giro y en el radio?', a: 'Gira en sentido contrario (carga negativa) y con un radio unas 1836 veces menor (a igual v y B) porque su masa es mucho menor.' },
  { q: 'En el selector de velocidades, ¿qué pasa si cambias la partícula pero mantienes v = E/B?', a: 'Sigue yendo recta: la condición qE = qvB no depende de la carga ni de la masa. Por eso el selector deja pasar partículas de cualquier tipo con esa velocidad.' },
  { q: 'En «Comparar iones», ¿por qué el deuterón y la partícula α describen la misma circunferencia?', a: 'El radio depende de m/q: deuterón 2u/e y α 4u/2e dan el mismo cociente. El espectrómetro de masas no los distingue por separado.' },
  { q: 'En el cicloide (v₀ = 0), ¿hacia dónde deriva la partícula?', a: 'Con velocidad media E/B perpendicular a ambos campos (deriva E×B), igual para cualquier carga. La partícula sale hacia E y el campo magnético la curva.' },
];
const Q2 = [
  { q: 'Pon dos corrientes iguales del mismo sentido. ¿Se atraen o se repelen?', a: 'Se atraen. Si van en sentidos contrarios se repelen. Cada hilo crea un campo en el otro y la fuerza F = I·L×B los empuja uno hacia el otro (o los separa).' },
  { q: 'Duplica una de las corrientes. ¿Cómo cambia la fuerza por unidad de longitud?', a: 'Se duplica: F/L = μ₀I₁I₂/(2πd) es proporcional al producto de las corrientes. Y es inversamente proporcional a la distancia.' },
  { q: 'Pon la sonda en el punto medio de dos corrientes iguales del mismo sentido. ¿Cuánto vale B?', a: 'Cero: los campos tienen sentidos opuestos en el punto medio y se anulan. Con corrientes opuestas, en cambio, se suman.' },
  { q: '¿Cómo son las líneas del campo magnético de un hilo?', a: 'Circunferencias concéntricas alrededor del hilo, sin principio ni fin. El sentido sale de la regla de la mano derecha: pulgar en el sentido de la corriente, dedos curvados siguiendo B.' },
  { q: 'Aleja la sonda del hilo. ¿Cómo disminuye B?', a: 'Como 1/r (B = μ₀I/(2πr)): al duplicar la distancia el campo se reduce a la mitad.' },
];

function Arrow({ x, y, ux, uy, len, color, w = 3 }: { x: number; y: number; ux: number; uy: number; len: number; color: string; w?: number }) {
  const ex = x + ux * len, ey = y + uy * len;
  return (
    <g stroke={color} fill={color} strokeLinecap="round">
      <line x1={x} y1={y} x2={ex - ux * 7} y2={ey - uy * 7} strokeWidth={w} />
      <polygon points={`${ex},${ey} ${ex - ux * 12 - uy * 6},${ey - uy * 12 + ux * 6} ${ex - ux * 12 + uy * 6},${ey - uy * 12 - ux * 6}`} stroke="none" />
    </g>
  );
}

export default function MagneticFieldSimulator() {
  const [tab, setTab] = useState<Tab>('charge');
  const [pk, setPk] = useState<PK>('proton');
  const [v5, setV5] = useState(5);
  const [Bm, setBm] = useState(50);
  const [Ek, setEk] = useState(0);
  const [cmp, setCmp] = useState(false);
  const [s, setS] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const sRef = useRef(0);
  const spRef = useRef(1);
  spRef.current = speed;

  // Hilos
  const [I1, setI1] = useState(10);
  const [I2, setI2] = useState(10);
  const [dcm, setDcm] = useState(6);
  const [probe, setProbe] = useState({ x: 12, y: 14 });
  const dragP = useRef(false);

  useEffect(() => {
    if (tab !== 'charge' || !playing) return;
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      const n = sRef.current + ((now - prev) / 1000 / 6) * spRef.current;
      prev = now;
      sRef.current = n >= 1 ? 0 : n;
      setS(sRef.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tab, playing]);

  const apply = (p: (typeof PRESETS)[number]) => {
    setPk(p.k); setV5(p.v); setBm(p.B); setEk(p.E); setCmp(p.cmp);
    sRef.current = 0; setS(0); setPlaying(true);
  };

  /* ---------- Partícula en campos ---------- */
  const v0 = v5 * 1e5, B = Bm * 1e-3, E = cmp ? 0 : Ek * 1e3;
  const list: Pm[] = cmp ? [PARTS.proton, PARTS.deuteron, PARTS.alpha] : [PARTS[pk]];
  const p0 = PARTS[pk];
  let Tend: number;
  if (Math.abs(B) >= 1e-9) Tend = Math.max(...list.map((p) => (2 * Math.PI * p.m) / (Math.abs(p.q) * Math.abs(B)))) * (E !== 0 ? 2.5 : 1.1);
  else {
    const a = Math.max(...list.map((p) => Math.abs((p.q * E) / p.m)));
    Tend = a > 0 && v0 > 0 ? (2 * v0) / a : 1e-6;
  }

  const samples = list.map((p) => Array.from({ length: 241 }, (_, i) => motion(p, v0, E, B, (Tend * i) / 240)));
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
  samples.flat().forEach((q) => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
  let bw = x1 - x0, bh = y1 - y0;
  const mx = Math.max(bw, bh, 1e-12);
  bw = Math.max(bw, 0.3 * mx); bh = Math.max(bh, 0.3 * mx);
  const sc = Math.min((W * 0.78) / bw, (H * 0.72) / bh);
  const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  const SX = (x: number) => W / 2 + (x - xm) * sc;
  const SY = (y: number) => H / 2 - (y - ym) * sc;
  const barM = niceLen(130 / sc);

  const w = (p0.q * B) / p0.m;
  const Tper = Math.abs(B) > 1e-9 ? (2 * Math.PI) / Math.abs(w) : Infinity;
  const vd = Math.abs(B) > 1e-9 ? E / B : 0;
  const ux0 = v0 - vd;
  const rc = Math.abs(B) > 1e-9 ? (p0.m * Math.abs(ux0)) / (Math.abs(p0.q) * Math.abs(B)) : Infinity;
  const KEeV = (0.5 * p0.m * v0 * v0) / E0;
  const straight = Math.abs(B) > 1e-9 && E !== 0 && v0 > 0 && vd > 0 && Math.abs(v0 - vd) <= 0.03 * vd;

  const tNow = s * Tend;
  const cur = motion(p0, v0, E, B, tNow);
  const Fx = p0.q * cur.vy * B, Fy = p0.q * (E - cur.vx * B);
  const vm = Math.hypot(cur.vx, cur.vy) || 1, Fm = Math.hypot(Fx, Fy);

  /* ---------- Hilos ---------- */
  const wires = [{ x: 12 - dcm / 2, y: 9, I: I1 }, { x: 12 + dcm / 2, y: 9, I: I2 }];
  const Bat = (x: number, y: number) => {
    let bx = 0, by = 0;
    for (const wi of wires) {
      const dx = (x - wi.x) / 100, dy = (y - wi.y) / 100, r2 = dx * dx + dy * dy + 1e-8;
      const k = (MU * wi.I) / (2 * Math.PI * r2);
      bx += k * -dy; by += k * dx;
    }
    return [bx, by];
  };
  const [pBx, pBy] = Bat(probe.x, probe.y);
  const pB = Math.hypot(pBx, pBy);
  const dm = dcm / 100;
  const FL = I1 * I2 !== 0 ? (2e-7 * Math.abs(I1 * I2)) / dm : 0;
  const attract = I1 * I2 > 0;
  const dist1 = Math.hypot(probe.x - wires[0].x, probe.y - wires[0].y);
  const dist2 = Math.hypot(probe.x - wires[1].x, probe.y - wires[1].y);
  const wY = (y: number) => WH - y * SCW;

  const wToWorld = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 24, 0.3, 23.7), y: clamp(18 - ((e.clientY - r.top) / r.height) * 18, 0.3, 17.7) };
  };

  const near = (p: number, q: number, t: number) => Math.abs(p - q) <= t;
  const chCharge: Challenge[] = [
    { id: 'r5', title: 'Radio de 5 cm', text: 'Con un protón y solo campo magnético (E = 0), consigue una circunferencia de radio 5 cm (±0,5 cm).', hint: 'r = mv/(qB). Prueba B = 60 mT y v = 3·10⁵ m/s.', solved: tab === 'charge' && !cmp && pk === 'proton' && Ek === 0 && B !== 0 && near(rc, 0.05, 0.005), live: Number.isFinite(rc) ? `r = ${fmtLen(rc)}` : 'sin campo B' },
    { id: 'sel', title: 'Selector de velocidades', text: 'Consigue que la partícula siga una trayectoria recta con E y B a la vez (v = E/B, con un 3 % de error).', hint: 'Con B = 10 mT y E = 10 kV/m, la velocidad que pasa recta es 1·10⁶ m/s (v = 10).', solved: tab === 'charge' && !cmp && straight, live: Math.abs(B) > 1e-9 && E ? `E/B = ${fmt(vd / 1e5)}·10⁵ m/s, v = ${fmt(v5)}·10⁵` : 'pon E y B distintos de 0' },
    { id: 'cyc', title: 'Cicloide', text: 'Suelta la partícula con v₀ = 0 en campos E y B perpendiculares.', hint: 'Pon v = 0, E y B distintos de 0.', solved: tab === 'charge' && !cmp && v5 === 0 && Ek !== 0 && Bm !== 0, live: `v₀ = ${fmt(v5)}·10⁵ m/s` },
    { id: 'opp', title: 'Giro contrario', text: 'Con un electrón y solo campo magnético, mira cómo gira al revés que el protón.', hint: 'Elige electrón, E = 0, B ≠ 0 y v > 0.', solved: tab === 'charge' && !cmp && pk === 'electron' && Ek === 0 && Bm !== 0 && v5 > 0 },
    { id: 'cmp', title: 'Espectrómetro de masas', text: 'Activa «Comparar iones» con campo magnético y observa los tres radios.', hint: 'Pulsa el ejemplo «Comparar iones».', solved: tab === 'charge' && cmp && Bm !== 0 && v5 > 0 },
  ];
  const chWires: Challenge[] = [
    { id: 'att', title: 'Se atraen', text: 'Consigue que los dos hilos se atraigan (corrientes del mismo sentido y no nulas).', hint: 'Mismo signo en I₁ e I₂.', solved: tab === 'wires' && attract, live: I1 * I2 === 0 ? 'una corriente es cero' : attract ? 'se atraen' : 'se repelen' },
    { id: 'rep', title: 'Se repelen', text: 'Consigue que los hilos se repelan.', hint: 'Corrientes de signo opuesto.', solved: tab === 'wires' && I1 * I2 < 0 },
    { id: 'null', title: 'Campo nulo', text: 'Coloca la sonda donde B sea casi cero (< 3 µT), entre los hilos y con corrientes de 5 A o más.', hint: 'Con corrientes iguales y del mismo sentido, el campo se anula en el punto medio.', solved: tab === 'wires' && I1 >= 5 && I2 >= 5 && pB * 1e6 < 3 && Math.abs(probe.y - 9) < 4, live: `|B| = ${fmt(pB * 1e6)} µT` },
    { id: 'force', title: 'Cuatro diezmilésimas', text: 'Consigue una fuerza de 4·10⁻⁴ N/m (±5 %) entre los hilos.', hint: 'F/L = 2·10⁻⁷·I₁I₂/d. Con I₁ = I₂ = 10 A y d = 5 cm sale justo eso.', solved: tab === 'wires' && near(FL, 4e-4, 2e-5), live: `F/L = ${fmt(FL * 1e4)}·10⁻⁴ N/m` },
    { id: 'solo', title: 'Un solo hilo', text: 'Con I₂ = 0 e I₁ = 10 A, coloca la sonda a 2 cm del hilo 1: el campo debe ser de unos 100 µT.', hint: 'B = μ₀I/(2πr) = 2·10⁻⁷·10/0,02 = 10⁻⁴ T.', solved: tab === 'wires' && I2 === 0 && I1 === 10 && near(dist1, 2, 0.15), live: `r = ${fmt(dist1)} cm, B = ${fmt(pB * 1e6)} µT` },
  ];
  const chIt = tab === 'charge' ? chCharge : chWires;

  return (
    <div className="space-y-8">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'charge', label: 'Partícula en campos E y B' }, { id: 'wires', label: 'Corrientes: campo y fuerzas' }]} />

      {tab === 'charge' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-xl select-none" role="img" aria-label="Trayectoria de una partícula cargada en campos eléctrico y magnético" style={{ background: '#f8fafc' }}>
              {Math.abs(B) >= 1e-9 && Array.from({ length: 11 * 7 }, (_, k) => {
                const gx = 40 + (k % 11) * 64, gy = 40 + Math.floor(k / 11) * 62;
                return (
                  <g key={k} stroke="#94a3b8" fill="none" strokeWidth={1.6} opacity={0.65}>
                    <circle cx={gx} cy={gy} r={8} />
                    {B > 0 ? <circle cx={gx} cy={gy} r={2.2} fill="#94a3b8" /> : <path d={`M${gx - 5},${gy - 5} L${gx + 5},${gy + 5} M${gx + 5},${gy - 5} L${gx - 5},${gy + 5}`} />}
                  </g>
                );
              })}
              {E !== 0 && Array.from({ length: 6 }, (_, k) => (
                <g key={k} opacity={0.55}>
                  <Arrow x={18} y={E > 0 ? 400 - k * 64 : 60 + k * 64} ux={0} uy={E > 0 ? -1 : 1} len={34} color="#D2560F" w={3} />
                  <Arrow x={W - 18} y={E > 0 ? 400 - k * 64 : 60 + k * 64} ux={0} uy={E > 0 ? -1 : 1} len={34} color="#D2560F" w={3} />
                </g>
              ))}

              {samples.map((sm, i) => {
                const n = Math.min(240, Math.max(2, Math.round(s * 240)));
                return (
                  <g key={i}>
                    <path d={sm.map((q, k) => `${k ? 'L' : 'M'}${SX(q.x).toFixed(1)},${SY(q.y).toFixed(1)}`).join(' ')} fill="none" stroke={list[i].c} strokeWidth={1.6} strokeDasharray="5 5" opacity={0.45} />
                    <path d={sm.slice(0, n + 1).map((q, k) => `${k ? 'L' : 'M'}${SX(q.x).toFixed(1)},${SY(q.y).toFixed(1)}`).join(' ')} fill="none" stroke={list[i].c} strokeWidth={3.4} strokeLinecap="round" />
                    <circle cx={SX(sm[n].x)} cy={SY(sm[n].y)} r={9} fill={list[i].c} stroke="#fff" strokeWidth={2.5} />
                  </g>
                );
              })}
              <circle cx={SX(0)} cy={SY(0)} r={4} fill="#0f172a" />
              <text x={SX(0) + 8} y={SY(0) - 8} fontSize="11" fontWeight="700" fill="#334155">inicio</text>

              {!cmp && (
                <g>
                  <Arrow x={SX(cur.x)} y={SY(cur.y)} ux={cur.vx / vm} uy={-cur.vy / vm} len={50} color="#16a34a" w={3.5} />
                  {Fm > 1e-30 && <Arrow x={SX(cur.x)} y={SY(cur.y)} ux={Fx / Fm} uy={-Fy / Fm} len={50} color="#dc2626" w={3.5} />}
                </g>
              )}
              <line x1={W - 160} y1={H - 22} x2={W - 160 + barM * sc} y2={H - 22} stroke="#0f172a" strokeWidth={3} />
              <text x={W - 160 + (barM * sc) / 2} y={H - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">{fmtLen(barM)}</text>
              <text x={14} y={H - 8} fontSize="11" fill="#64748b">{B > 0 ? '⊙ B sale del plano' : B < 0 ? '⊗ B entra en el plano' : 'sin campo B'}{E !== 0 ? ` · E ${E > 0 ? '↑' : '↓'}` : ''}</text>
            </svg>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-600 mt-2">
              {cmp
                ? list.map((p) => <span key={p.name} className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: p.c }} /> {p.name}</span>)
                : <>
                    <span className="inline-flex items-center gap-1.5"><i className="w-4 h-1 rounded inline-block bg-green-600" /> velocidad v</span>
                    <span className="inline-flex items-center gap-1.5"><i className="w-4 h-1 rounded inline-block bg-red-600" /> fuerza F = q(E + v×B)</span>
                  </>}
            </div>

            <div className="flex flex-wrap items-center gap-2 px-2 pt-3">
              <button type="button" onClick={() => setPlaying((p) => !p)} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2 rounded-xl transition">{playing ? '⏸ Pausa' : '▶ Seguir'}</button>
              <button type="button" onClick={() => { sRef.current = 0; setS(0); }} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2 rounded-xl transition">Reiniciar</button>
              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-bold ml-auto">
                {[0.5, 1, 2].map((v) => <button key={v} type="button" onClick={() => setSpeed(v)} className={`px-2.5 py-1.5 rounded-md transition ${speed === v ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>{v}×</button>)}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => <button key={p.label} type="button" onClick={() => apply(p)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">{p.label}</button>)}
              </div>
              {!cmp && <Tabs value={pk} onChange={setPk} items={(Object.keys(PARTS) as PK[]).map((k) => ({ id: k, label: PARTS[k].name }))} />}
              <Slider label="v_0" value={v5} onChange={setV5} min={0} max={50} step={0.5} unit="·10⁵ m/s" color={BLUE} />
              <Slider label="B" value={Bm} onChange={setBm} min={-200} max={200} step={1} unit="mT" color={BLUE} />
              {!cmp && <Slider label="E" value={Ek} onChange={setEk} min={-50} max={50} step={1} unit="kV/m" color={BLUE} />}
              <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
                <input type="checkbox" checked={cmp} onChange={(e) => setCmp(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
                Comparar protón, deuterón y α (E = 0)
              </label>
              <p className="text-[11px] text-slate-500">v₀ va en el eje x. B &gt; 0 sale del plano, B &lt; 0 entra. E &gt; 0 apunta hacia arriba.</p>
            </div>

            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              {!cmp ? (
                <>
                  <p className="font-black text-slate-900">{p0.name} · Ec = {fmt(KEeV / 1000)} keV</p>
                  {Math.abs(B) >= 1e-9 ? (
                    <>
                      <div className="overflow-x-auto"><MathText text={`$\\omega = \\frac{|q|B}{m} = ${texSci(Math.abs(w))}\\ \\text{rad/s}$`} /></div>
                      <div className="overflow-x-auto"><MathText text={`$T = \\frac{2\\pi m}{|q|B} = ${texSci(Tper)}\\ \\text{s}$`} /></div>
                      {E === 0 && <div className="overflow-x-auto"><MathText text={`$r = \\frac{mv}{|q|B} = ${fmtLen(rc)}$`} /></div>}
                      {E !== 0 && (
                        <p><span className="font-bold text-slate-900">Velocidad de deriva E/B: </span>{fmt(Math.abs(vd) / 1e5)}·10⁵ m/s {straight ? '→ ¡v = E/B: trayectoria recta!' : v5 === 0 ? '(cicloide)' : `· radio de la parte circular ${fmtLen(rc)}`}</p>
                      )}
                    </>
                  ) : E !== 0 ? (
                    <div className="overflow-x-auto"><MathText text={`$a = \\frac{|q|E}{m} = ${texSci(Math.abs((p0.q * E) / p0.m))}\\ \\text{m/s}^2$`} /></div>
                  ) : <p>Sin campos: movimiento rectilíneo uniforme.</p>}
                </>
              ) : (
                <>
                  <p className="font-black text-slate-900">Mismo v y B, distinta masa/carga</p>
                  <table className="w-full text-xs">
                    <thead className="text-slate-500"><tr><th className="text-left font-bold py-1">Ion</th><th className="text-right font-bold">m/q (u/e)</th><th className="text-right font-bold">r</th></tr></thead>
                    <tbody>
                      {list.map((p) => (
                        <tr key={p.name} className="border-t border-slate-100">
                          <td className="py-1 font-bold" style={{ color: p.c }}>{p.name}</td>
                          <td className="text-right">{fmt(p.m / 1.673e-27 / (p.q / E0))}</td>
                          <td className="text-right tabular-nums">{Math.abs(B) > 1e-9 ? fmtLen((p.m * v0) / (Math.abs(p.q) * Math.abs(B))) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              <div className="overflow-x-auto pt-2 border-t border-slate-100"><MathText text="$\vec{F} = q\,(\vec{E} + \vec{v} \times \vec{B})$" /></div>
            </div>
          </div>
        </div>
      )}

      {tab === 'wires' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <svg
              viewBox={`0 0 720 ${WH}`}
              className="w-full h-auto rounded-xl cursor-crosshair select-none"
              role="img"
              aria-label="Campo magnético de dos hilos con corriente"
              style={{ background: '#f8fafc', touchAction: 'none' }}
              onPointerDown={(e) => { dragP.current = true; e.currentTarget.setPointerCapture(e.pointerId); setProbe(wToWorld(e)); }}
              onPointerMove={(e) => dragP.current && setProbe(wToWorld(e))}
              onPointerUp={() => (dragP.current = false)}
              onPointerCancel={() => (dragP.current = false)}
            >
              {/* Circunferencias de referencia */}
              {wires.map((wi, i) => wi.I !== 0 && [2, 4, 6, 8].map((r) => (
                <circle key={`${i}-${r}`} cx={wi.x * SCW} cy={wY(wi.y)} r={r * SCW} fill="none" stroke="#cbd5e1" strokeDasharray="4 5" />
              )))}

              {/* Rejilla de flechas coloreadas por intensidad */}
              {Array.from({ length: 24 * 18 }, (_, k) => {
                const gx = (k % 24) + 0.5, gy = Math.floor(k / 24) + 0.5;
                if (wires.some((wi) => wi.I !== 0 && Math.hypot(wi.x - gx, wi.y - gy) < 0.9)) return null;
                const [bx, by] = Bat(gx, gy), m = Math.hypot(bx, by);
                if (m < 1e-9) return null;
                const hue = 220 - clamp(Math.log10(m * 1e6) / 3, 0, 1) * 220;
                return (
                  <g key={k} transform={`translate(${gx * SCW} ${wY(gy)}) rotate(${(Math.atan2(-by, bx) * 180) / Math.PI})`}>
                    <path d="M-7 0 L7 0 M7 0 L2 -3.5 M7 0 L2 3.5" stroke={`hsl(${hue} 80% 45%)`} strokeWidth={1.8} fill="none" strokeLinecap="round" opacity={0.85} />
                  </g>
                );
              })}

              {/* Distancia entre hilos */}
              <line x1={wires[0].x * SCW} y1={wY(9) + 62} x2={wires[1].x * SCW} y2={wY(9) + 62} stroke="#0f172a" strokeWidth={2} />
              <line x1={wires[0].x * SCW} y1={wY(9) + 55} x2={wires[0].x * SCW} y2={wY(9) + 69} stroke="#0f172a" strokeWidth={2} />
              <line x1={wires[1].x * SCW} y1={wY(9) + 55} x2={wires[1].x * SCW} y2={wY(9) + 69} stroke="#0f172a" strokeWidth={2} />
              <text x={12 * SCW} y={wY(9) + 86} textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">d = {fmt(dcm)} cm</text>

              {/* Hilos */}
              {wires.map((wi, i) => (
                <g key={i}>
                  <circle cx={wi.x * SCW} cy={wY(wi.y)} r={16} fill="#fff" stroke={wi.I > 0 ? '#dc2626' : wi.I < 0 ? '#2563eb' : '#94a3b8'} strokeWidth={4} />
                  {wi.I > 0 && <circle cx={wi.x * SCW} cy={wY(wi.y)} r={4.5} fill="#dc2626" />}
                  {wi.I < 0 && <path d={`M${wi.x * SCW - 7},${wY(wi.y) - 7} L${wi.x * SCW + 7},${wY(wi.y) + 7} M${wi.x * SCW + 7},${wY(wi.y) - 7} L${wi.x * SCW - 7},${wY(wi.y) + 7}`} stroke="#2563eb" strokeWidth={3} />}
                  <text x={wi.x * SCW} y={wY(wi.y) - 26} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">I{i + 1} = {fmt(wi.I)} A</text>
                </g>
              ))}

              {/* Fuerzas entre los hilos */}
              {FL > 0 && wires.map((wi, i) => {
                const toward = (i === 0) === attract ? 1 : -1;
                return <Arrow key={i} x={wi.x * SCW + toward * 20} y={wY(wi.y)} ux={toward} uy={0} len={46} color="#16a34a" w={4} />;
              })}
              {FL > 0 && <text x={12 * SCW} y={wY(9) - 56} textAnchor="middle" fontSize="13" fontWeight="900" fill="#16a34a">{attract ? 'se atraen' : 'se repelen'}</text>}

              {/* Sonda */}
              {pB > 1e-12 && (
                <Arrow x={probe.x * SCW} y={wY(probe.y)} ux={pBx / pB} uy={-pBy / pB} len={clamp(Math.log10(1 + pB * 1e6) * 26, 14, 80)} color="#16a34a" w={4} />
              )}
              <circle cx={probe.x * SCW} cy={wY(probe.y)} r={10} fill="rgba(255,255,255,0.92)" stroke="#0f172a" strokeWidth={3} />
              <path d={`M${probe.x * SCW - 5},${wY(probe.y)} L${probe.x * SCW + 5},${wY(probe.y)} M${probe.x * SCW},${wY(probe.y) - 5} L${probe.x * SCW},${wY(probe.y) + 5}`} stroke="#0f172a" strokeWidth={2.5} />
            </svg>
            <p className="text-[11px] text-slate-500 text-center mt-2">Toca o arrastra para mover la sonda. Escena de 24 × 18 cm. Rojo con punto = corriente que sale del plano · azul con aspa = corriente que entra. El color de las flechas va de azul (campo débil) a rojo (fuerte).</p>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Slider label="I_1" value={I1} onChange={setI1} min={-20} max={20} step={1} unit="A" color={BLUE} />
              <Slider label="I_2" value={I2} onChange={setI2} min={-20} max={20} step={1} unit="A" color={BLUE} />
              <Slider label="d" value={dcm} onChange={setDcm} min={2} max={12} step={0.5} unit="cm" color={BLUE} />
              <div className="flex flex-wrap gap-1.5">
                {[['Misma dirección', 10, 10], ['Direcciones opuestas', 10, -10], ['Un solo hilo', 10, 0]].map(([lb, a, b]) => (
                  <button key={lb as string} type="button" onClick={() => { setI1(a as number); setI2(b as number); }} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">{lb as string}</button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">Signo positivo = sale del plano; negativo = entra.</p>
            </div>

            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              <p className="text-sm font-black text-slate-900">Sonda en ({fmt(probe.x)}, {fmt(probe.y)}) cm</p>
              <p><span className="font-bold text-slate-900">|B| = </span><span className="font-black" style={{ color: BLUE }}>{fmt(pB * 1e6)} µT</span> · ángulo {fmt((Math.atan2(pBy, pBx) * 180) / Math.PI)}°</p>
              <p className="text-xs text-slate-500">Distancia al hilo 1: {fmt(dist1)} cm · al hilo 2: {fmt(dist2)} cm</p>
              <div className="overflow-x-auto"><MathText text="$B = \frac{\mu_0 I}{2\pi r}$ (cada hilo), y el campo total es la suma vectorial." /></div>
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <p className="font-bold text-slate-900">Fuerza entre los hilos</p>
                <div className="overflow-x-auto"><MathText text={`$\\frac{F}{L} = \\frac{\\mu_0 I_1 I_2}{2\\pi d} = ${texSci(FL)}\\ \\text{N/m}$`} /></div>
                <p className="font-semibold" style={{ color: '#16a34a' }}>
                  {I1 * I2 === 0 ? 'Con una corriente nula no hay fuerza.' : attract ? 'Corrientes del mismo sentido: se atraen.' : 'Corrientes de sentido contrario: se repelen.'}
                </p>
              </div>
              <p className="text-[11px] text-slate-500">Regla de la mano derecha: pulgar en el sentido de la corriente, los dedos curvados indican el sentido de B.</p>
            </div>
          </div>
        </div>
      )}

      <ChallengePanel simId={tab === 'charge' ? 'campo-magnetico' : 'campo-magnetico-hilos'} items={chIt} color={BLUE} />
      <GuidedQuestions items={tab === 'charge' ? Q1 : Q2} />
    </div>
  );
}