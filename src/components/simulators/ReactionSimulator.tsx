'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, fmt } from './shared/ui';

type RKey = 'sn2' | 'hh2' | 'proton';
type V3 = number[];
type Atom = { el: string; kf: V3[] };
type Bond = { a: number; b: number; ord: (x: number) => number; name: string };
type Rx = {
  label: string; title: string; eq: string; atoms: Atom[]; bonds: Bond[];
  dH: number; Ea: number; phases: { to: number; text: string; ts?: boolean }[];
  charges?: (x: number) => Record<number, number>; note: string;
};

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sm = (x: number) => smooth(0.2, 0.8, x);
const ONE = () => 1;

const R_H = 1.03;
const hKf = (ang: number): V3[] => [-0.36, -0.28, 0, 0.28, 0.36].map((x) => [x, R_H * Math.cos(ang), R_H * Math.sin(ang)]);
const line = (xs: number[], y = 0, z = 0): V3[] => xs.map((x) => [x, y, z]);

const RX: Record<RKey, Rx> = {
  sn2: {
    label: 'Sustitución SN2', title: 'OH⁻ + CH₃Br → CH₃OH + Br⁻', eq: '\\text{OH}^- + \\text{CH}_3\\text{Br} \\to \\text{CH}_3\\text{OH} + \\text{Br}^-',
    atoms: [
      { el: 'C', kf: line([0, 0, 0, 0, 0]) },
      { el: 'Br', kf: line([1.94, 1.97, 2.4, 3.2, 4.2]) },
      { el: 'O', kf: line([-4.2, -3.2, -2.3, -1.6, -1.43]) },
      { el: 'H', kf: [[-5.17, 0, 0], [-4.17, 0, 0], [-3.25, 0.25, 0], [-2.5, 0.65, 0], [-1.74, 0.92, 0]] },
      { el: 'H', kf: hKf(0) },
      { el: 'H', kf: hKf((2 * Math.PI) / 3) },
      { el: 'H', kf: hKf((4 * Math.PI) / 3) },
    ],
    bonds: [
      { a: 0, b: 1, ord: (x) => 1 - sm(x), name: 'C–Br' },
      { a: 0, b: 2, ord: (x) => sm(x), name: 'C–O' },
      { a: 2, b: 3, ord: ONE, name: 'O–H' },
      { a: 0, b: 4, ord: ONE, name: 'C–H' },
      { a: 0, b: 5, ord: ONE, name: 'C–H' },
      { a: 0, b: 6, ord: ONE, name: 'C–H' },
    ],
    dH: -100, Ea: 90,
    charges: (x) => ({ 2: -(1 - sm(x)), 1: -sm(x) }),
    phases: [
      { to: 0.2, text: 'Los reactivos se aproximan. El OH⁻ se acerca por el lado opuesto al bromo (ataque por la cara posterior), porque ahí la repulsión con el Br es mínima.' },
      { to: 0.45, text: 'El par de electrones del oxígeno empieza a formar el enlace C–O mientras el C–Br se debilita. Los tres H comienzan a aplanarse hacia el plano del carbono.' },
      { to: 0.55, ts: true, text: 'ESTADO DE TRANSICIÓN ‡: el carbono está pentacoordinado, con los tres H en un plano y O y Br alineados con él. Los dos enlaces parciales tienen orden 0,5 y la carga negativa se reparte entre O y Br (δ⁻). Es el punto de máxima energía y no se puede aislar.' },
      { to: 0.8, text: 'El enlace C–Br se rompe: el Br se lleva el par de electrones y sale. Los tres H pasan al otro lado del carbono, como un paraguas que se da la vuelta (inversión de Walden).' },
      { to: 1.01, text: 'Productos: metanol (CH₃OH) y ion bromuro (Br⁻) se separan. Los tres H quedan invertidos respecto al inicio.' },
    ],
    note: 'Valores de energía ilustrativos (reacción en disolución).',
  },
  hh2: {
    label: 'H + H₂ (intercambio)', title: 'H + H–H → H–H + H', eq: '\\text{H} + \\text{H}_2 \\to \\text{H}_2 + \\text{H}',
    atoms: [
      { el: 'H', kf: line([-3.4, -2.2, -0.94, -0.74, -0.74]) },
      { el: 'H', kf: line([0, 0, 0, 0, 0]) },
      { el: 'H', kf: line([0.74, 0.8, 0.94, 2.2, 3.4]) },
    ],
    bonds: [
      { a: 0, b: 1, ord: sm, name: 'Hₐ–H_b' },
      { a: 1, b: 2, ord: (x) => 1 - sm(x), name: 'H_b–H_c' },
    ],
    dH: 0, Ea: 40,
    phases: [
      { to: 0.25, text: 'Un átomo de hidrógeno se acerca a la molécula H₂ por su eje. Aún no hay interacción apreciable.' },
      { to: 0.45, text: 'El átomo que llega empieza a compartir electrones con H_b, y el enlace H_b–H_c se debilita.' },
      { to: 0.55, ts: true, text: 'ESTADO DE TRANSICIÓN ‡: complejo lineal H···H···H simétrico. Los dos enlaces tienen orden 0,5 y la misma longitud. Por simetría, ΔH = 0: la reacción acaba igual que empezó.' },
      { to: 0.8, text: 'El enlace H_b–H_c se rompe y el enlace Hₐ–H_b se consolida. El átomo H_c sale despedido.' },
      { to: 1.01, text: 'Una nueva molécula H₂ y un átomo libre: los reactivos y los productos son indistinguibles.' },
    ],
    note: 'Es la reacción más sencilla que existe y la primera que se calculó con mecánica cuántica.',
  },
  proton: {
    label: 'Transferencia de protón', title: 'H₃O⁺ + OH⁻ → 2 H₂O', eq: '\\text{H}_3\\text{O}^+ + \\text{OH}^- \\to 2\\,\\text{H}_2\\text{O}',
    atoms: [
      { el: 'O', kf: line([0, 0, 0, 0, 0]) },
      { el: 'H', kf: line([-0.3, -0.3, -0.3, -0.3, -0.3], 0.93, 0) },
      { el: 'H', kf: line([-0.3, -0.3, -0.3, -0.3, -0.3], -0.47, 0.8) },
      { el: 'H', kf: line([0.98, 1.1, 1.22, 1.55, 1.78]) },
      { el: 'O', kf: line([4.0, 3.1, 2.45, 2.55, 2.75]) },
      { el: 'H', kf: [[4.97, 0, 0], [4.1, 0.1, 0], [3.45, 0.45, 0], [3.2, 0.75, 0], [3.0, 0.94, 0]] },
    ],
    bonds: [
      { a: 0, b: 1, ord: ONE, name: 'O₁–H' },
      { a: 0, b: 2, ord: ONE, name: 'O₁–H' },
      { a: 0, b: 3, ord: (x) => 1 - sm(x), name: 'O₁–H⁺' },
      { a: 4, b: 3, ord: sm, name: 'O₂–H⁺' },
      { a: 4, b: 5, ord: ONE, name: 'O₂–H' },
    ],
    dH: -56, Ea: 8,
    charges: (x) => ({ 0: 1 - sm(x), 4: -(1 - sm(x)) }),
    phases: [
      { to: 0.25, text: 'Los iones se atraen electrostáticamente: el OH⁻ (con un par libre en el O) se orienta hacia uno de los H del H₃O⁺.' },
      { to: 0.45, text: 'El par libre del O₂ empieza a formar un enlace con el H⁺, que se debilita respecto al O₁.' },
      { to: 0.55, ts: true, text: 'ESTADO DE TRANSICIÓN ‡: el protón está a medio camino, con enlace parcial 0,5 con cada oxígeno (puente O···H···O). La carga positiva del H₃O⁺ y la negativa del OH⁻ se han repartido y casi neutralizado.' },
      { to: 0.8, text: 'El protón se une al O₂ y se separa del O₁. Las cargas se anulan.' },
      { to: 1.01, text: 'Dos moléculas de agua unidas por un puente de hidrógeno. Es la neutralización ácido–base más sencilla (exotérmica, unos −56 kJ/mol).' },
    ],
    note: 'Las energías son esquemáticas (reacción en fase gas simplificada).',
  },
};

const COLORS: Record<string, { fill: string; text: string; r: number }> = {
  H: { fill: '#e2e8f0', text: '#0f172a', r: 0.55 },
  C: { fill: '#475569', text: '#fff', r: 0.8 },
  O: { fill: '#ef4444', text: '#fff', r: 0.75 },
  Br: { fill: '#b45309', text: '#fff', r: 1 },
};

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

function posAt(kf: V3[], x: number): V3 {
  const u = Math.min(3.9999, Math.max(0, x) * 4);
  const i = Math.floor(u), t = u - i;
  const g = (j: number) => kf[Math.max(0, Math.min(4, j))];
  return [0, 1, 2].map((c) => cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], t));
}

const energy = (rx: Rx, x: number) => rx.dH * sm(x) + (rx.Ea - rx.dH / 2) * Math.exp(-(((x - 0.5) / 0.17) ** 2));

const QUESTIONS = [
  { q: 'Para en el estado de transición. ¿Qué tienen de especial los enlaces que se rompen y se forman?', a: 'Están a medio camino: ambos tienen orden de enlace 0,5 (ni rotos ni formados). Es la estructura de máxima energía, por eso no se puede aislar: o avanza a productos o vuelve a reactivos.' },
  { q: 'En SN2, observa los tres H del carbono mientras avanzas. ¿Qué les pasa?', a: 'Pasan de apuntar hacia el nucleófilo a apuntar hacia el lado opuesto, atravesando el plano del carbono en el estado de transición. Es la inversión de Walden, como un paraguas que se da la vuelta con el viento.' },
  { q: 'Suma los órdenes de enlace de C–Br y C–O en cualquier instante. ¿Qué observas?', a: 'Siempre suman 1: lo que pierde un enlace lo gana el otro. El carbono mantiene su "capacidad" de enlace, aunque a ratos es compartida.' },
  { q: '¿Qué mide la energía de activación (Ea) y qué mide ΔH?', a: 'Ea es la altura de la barrera: lo que hay que aportar para llegar al estado de transición (determina la velocidad). ΔH es la diferencia entre productos y reactivos (determina si se desprende o absorbe energía).' },
  { q: 'En H + H₂, ¿por qué el estado de transición es simétrico y ΔH vale 0?', a: 'Porque reactivos y productos son idénticos (una molécula H₂ y un átomo H). Con las mismas energías a ambos lados, la barrera es simétrica y el estado de transición queda justo en el centro.' },
];

export default function ReactionSimulator() {
  const [rk, setRk] = useState<RKey>('sn2');
  const [x, setX] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [rot, setRot] = useState({ yaw: 0.55, pitch: 0.25 });
  const [seen, setSeen] = useState<Record<RKey, number>>({ sn2: 0, hh2: 0, proton: 0 });
  const xRef = useRef(0);
  const speedRef = useRef(1);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  speedRef.current = speed;

  const rx = RX[rk];

  useEffect(() => {
    setSeen((s) => (x > s[rk] ? { ...s, [rk]: x } : s));
  }, [x, rk]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      const next = Math.min(1, xRef.current + ((now - prev) / 1000) * (speedRef.current / 8));
      prev = now;
      xRef.current = next;
      setX(next);
      if (next >= 1) { setPlaying(false); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const setPos = (v: number) => { const c = Math.min(1, Math.max(0, v)); xRef.current = c; setX(c); };
  const play = () => { if (!playing && xRef.current >= 1) setPos(0); setPlaying((p) => !p); };
  const changeRx = (k: RKey) => { setRk(k); setPlaying(false); setPos(0); };

  // Geometría y proyección
  const { S, cx0 } = useMemo(() => {
    let mn = Infinity, mx = -Infinity;
    rx.atoms.forEach((a) => a.kf.forEach((p) => { mn = Math.min(mn, p[0]); mx = Math.max(mx, p[0]); }));
    return { S: 500 / (mx - mn + 1.8), cx0: (mn + mx) / 2 };
  }, [rx]);

  const W = 560, H = 340;
  const cyaw = Math.cos(rot.yaw), syaw = Math.sin(rot.yaw), cp = Math.cos(rot.pitch), sp = Math.sin(rot.pitch);
  const proj = (p: V3) => {
    const px = p[0] - cx0;
    const x1 = px * cyaw + p[2] * syaw;
    const z1 = -px * syaw + p[2] * cyaw;
    const y1 = p[1] * cp - z1 * sp;
    const z2 = p[1] * sp + z1 * cp;
    const f = 1 / (1 - z2 * 0.05);
    return { x: W / 2 + x1 * S * f, y: H / 2 - y1 * S * f, z: z2, f };
  };

  const pos3 = rx.atoms.map((a) => posAt(a.kf, x));
  const pr = pos3.map(proj);
  const dist = (a: number, b: number) => Math.hypot(pos3[a][0] - pos3[b][0], pos3[a][1] - pos3[b][1], pos3[a][2] - pos3[b][2]);
  const chg = rx.charges ? rx.charges(x) : {};

  const phase = rx.phases.find((p) => x <= p.to) ?? rx.phases[rx.phases.length - 1];
  const E = energy(rx, x);

  // Perfil de energía
  const GW = 380, GH = 210, L = 46, R = 14, T = 26, B = 30;
  const samples = Array.from({ length: 121 }, (_, i) => i / 120);
  const Es = samples.map((s) => energy(rx, s));
  const eMin = Math.min(...Es, 0) - 12, eMax = Math.max(...Es, 0) + 18;
  const GX = (s: number) => L + s * (GW - L - R);
  const GY = (e: number) => GH - B - ((e - eMin) / (eMax - eMin)) * (GH - B - T);
  const curve = samples.map((s, i) => `${i ? 'L' : 'M'}${GX(s).toFixed(1)},${GY(Es[i]).toFixed(1)}`).join(' ');

  const challenges: Challenge[] = [
    { id: `${rk}-ts`, title: 'Cazar el estado de transición', text: 'Detén la reacción justo en el estado de transición: el punto más alto de la barrera de energía.', hint: 'Está en el centro del recorrido. Usa el botón «Ir al estado de transición» y ajusta con el deslizador.', solved: Math.abs(x - 0.5) <= 0.02, live: `avance ${fmt(x * 100)} %` },
    { id: `${rk}-end`, title: 'Reacción completa', text: 'Lleva la reacción hasta los productos.', hint: 'Pulsa Reproducir y espera, o arrastra el deslizador hasta el final.', solved: seen[rk] >= 0.99, live: `máximo alcanzado: ${fmt(seen[rk] * 100)} %` },
    { id: `${rk}-back`, title: 'Marcha atrás', text: 'Después de llegar a los productos, retrocede hasta los reactivos.', hint: 'Mueve el deslizador de derecha a izquierda para ver cómo se rehacen los enlaces.', solved: seen[rk] >= 0.99 && x <= 0.02 },
  ];

  const order = rx.atoms.map((_, i) => i).sort((a, b) => pr[a].z - pr[b].z);
  const delta = (b: Bond) => b.ord(Math.min(1, x + 0.01)) - b.ord(Math.max(0, x - 0.01));

  return (
    <div className="space-y-8">
      <Tabs value={rk} onChange={changeRx} items={(Object.keys(RX) as RKey[]).map((k) => ({ id: k, label: RX[k].label }))} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <div className={`${CARD} sm:p-3`}>
            <p className="px-2 pb-2 text-sm font-black text-slate-900 overflow-x-auto"><MathText text={`$${rx.eq}$`} /></p>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto rounded-xl select-none cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none', background: 'linear-gradient(180deg,#f8fafc,#e2e8f0)' }}
              role="img"
              aria-label={`Animación de la reacción ${rx.title}`}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dragRef.current = { x: e.clientX, y: e.clientY }; }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = e.clientX - dragRef.current.x, dy = e.clientY - dragRef.current.y;
                dragRef.current = { x: e.clientX, y: e.clientY };
                setRot((r) => ({ yaw: r.yaw + dx * 0.01, pitch: Math.max(-0.6, Math.min(0.8, r.pitch + dy * 0.008)) }));
              }}
              onPointerUp={() => (dragRef.current = null)}
              onPointerCancel={() => (dragRef.current = null)}
            >
              <defs>
                {Object.entries(COLORS).map(([el, c]) => (
                  <radialGradient key={el} id={`rg-${el}`} cx="35%" cy="30%" r="75%">
                    <stop offset="0" stopColor="#fff" stopOpacity={0.85} />
                    <stop offset="0.35" stopColor={c.fill} />
                    <stop offset="1" stopColor={c.fill} stopOpacity={0.85} />
                  </radialGradient>
                ))}
              </defs>

              {/* Enlaces */}
              {rx.bonds.map((b, i) => {
                const o = b.ord(x);
                if (o < 0.04) return null;
                const A = pr[b.a], Bp = pr[b.b];
                const full = o > 0.97;
                return (
                  <line key={i} x1={A.x} y1={A.y} x2={Bp.x} y2={Bp.y} stroke="#334155" strokeOpacity={0.35 + 0.65 * o}
                    strokeWidth={(3 + 6 * o) * ((A.f + Bp.f) / 2)} strokeLinecap="round" strokeDasharray={full ? undefined : '7 6'} />
                );
              })}

              {/* Átomos */}
              {order.map((i) => {
                const a = rx.atoms[i], c = COLORS[a.el], p = pr[i];
                const rad = c.r * S * 0.5 * p.f;
                const q = chg[i];
                const showQ = q !== undefined && Math.abs(q) > 0.04;
                return (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y} r={rad} fill={`url(#rg-${a.el})`} stroke="#334155" strokeWidth={1.5} />
                    <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={Math.max(10, rad * 0.8)} fontWeight="800" fill={c.text}>{a.el}</text>
                    {showQ && (
                      <text x={p.x} y={p.y - rad - 6} textAnchor="middle" fontSize="12" fontWeight="800" fill={q < 0 ? '#dc2626' : '#2563eb'} stroke="#fff" strokeWidth={3} paintOrder="stroke">
                        {Math.abs(q) > 0.97 ? (q < 0 ? '−' : '+') : `δ${q < 0 ? '−' : '+'} ${fmt(Math.abs(q))}`}
                      </text>
                    )}
                  </g>
                );
              })}

              {phase.ts && (
                <text x={W / 2} y={30} textAnchor="middle" fontSize="20" fontWeight="900" fill={BLUE}>‡ Estado de transición</text>
              )}
              <text x={10} y={H - 10} fontSize="11" fill="#64748b">Arrastra para girar</text>
            </svg>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={play} className="text-white font-bold text-sm px-5 py-2.5 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>
                {playing ? 'Pausa' : x >= 1 ? 'Repetir' : '▶ Reproducir'}
              </button>
              <button type="button" onClick={() => { setPlaying(false); setPos(x - 0.05); }} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2.5 rounded-xl transition">◀ Paso</button>
              <button type="button" onClick={() => { setPlaying(false); setPos(x + 0.05); }} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2.5 rounded-xl transition">Paso ▶</button>
              <button type="button" onClick={() => { setPlaying(false); setPos(0.5); }} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2.5 rounded-xl transition">Ir al ‡</button>
              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-bold ml-auto">
                {[0.25, 0.5, 1, 2].map((v) => (
                  <button key={v} type="button" onClick={() => setSpeed(v)} className={`px-2.5 py-1.5 rounded-md transition ${speed === v ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>{v}×</button>
                ))}
              </div>
            </div>
            <div className="mt-2">
              <Slider label="\text{Avance}" value={Math.round(x * 1000) / 10} onChange={(v) => { setPlaying(false); setPos(v / 100); }} min={0} max={100} step={0.1} unit="%" color={BLUE} />
              <div className="flex justify-between text-[11px] font-bold text-slate-500 -mt-1"><span>Reactivos</span><span>‡</span><span>Productos</span></div>
            </div>
          </div>

          <div className={`${CARD} sm:p-5 space-y-1.5`}>
            <p className="text-xs font-black uppercase tracking-wider" style={{ color: BLUE }}>{phase.ts ? '‡ Estado de transición' : x < 0.5 ? 'Camino hacia el estado de transición' : 'Camino hacia los productos'}</p>
            <p className="text-sm text-slate-700 leading-relaxed">{phase.text}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} sm:p-4`}>
            <p className="text-sm font-black text-slate-900 mb-1">Perfil de energía</p>
            <svg viewBox={`0 0 ${GW} ${GH}`} className="w-full h-auto" role="img" aria-label="Perfil de energía de la reacción">
              <line x1={L} y1={GY(0)} x2={GW - R} y2={GY(0)} stroke="#cbd5e1" strokeDasharray="5 5" />
              {rx.dH !== 0 && <line x1={L} y1={GY(rx.dH)} x2={GW - R} y2={GY(rx.dH)} stroke="#cbd5e1" strokeDasharray="5 5" />}
              <line x1={L} y1={T - 10} x2={L} y2={GH - B} stroke="#475569" strokeWidth={1.3} />
              <line x1={L} y1={GH - B} x2={GW - R} y2={GH - B} stroke="#475569" strokeWidth={1.3} />
              <text x={10} y={GH / 2} fontSize="11" fill="#64748b" transform={`rotate(-90 10 ${GH / 2})`} textAnchor="middle">Energía (kJ/mol)</text>
              <text x={(L + GW - R) / 2} y={GH - 6} textAnchor="middle" fontSize="11" fill="#64748b">Coordenada de reacción</text>

              <path d={curve} fill="none" stroke="#0f172a" strokeWidth={2.6} />

              {/* Ea */}
              <line x1={GX(0.2)} y1={GY(0)} x2={GX(0.2)} y2={GY(rx.Ea)} stroke={BLUE} strokeWidth={2} />
              <text x={GX(0.2) + 5} y={(GY(0) + GY(rx.Ea)) / 2 + 4} fontSize="11" fontWeight="800" fill={BLUE}>Ea = {rx.Ea}</text>
              {/* ΔH */}
              {rx.dH !== 0 && (
                <>
                  <line x1={GX(0.93)} y1={GY(0)} x2={GX(0.93)} y2={GY(rx.dH)} stroke="#16a34a" strokeWidth={2} />
                  <text x={GX(0.93) - 5} y={(GY(0) + GY(rx.dH)) / 2 + 4} textAnchor="end" fontSize="11" fontWeight="800" fill="#16a34a">ΔH = {rx.dH}</text>
                </>
              )}
              <text x={GX(0.5)} y={GY(rx.Ea) - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">‡</text>
              <text x={GX(0.02)} y={GY(0) - 8} fontSize="10.5" fill="#64748b">Reactivos</text>
              <text x={GX(0.98)} y={GY(rx.dH) - 8} textAnchor="end" fontSize="10.5" fill="#64748b">Productos</text>

              <line x1={GX(x)} y1={T - 6} x2={GX(x)} y2={GH - B} stroke="#94a3b8" strokeDasharray="4 4" />
              <circle cx={GX(x)} cy={GY(E)} r={7} fill={BLUE} stroke="#fff" strokeWidth={2} />
            </svg>
            <p className="text-sm font-semibold text-slate-700">Energía ahora: <span style={{ color: BLUE }}>{fmt(E)} kJ/mol</span> <span className="text-xs font-normal text-slate-500">(respecto a los reactivos)</span></p>
            <p className="text-[11px] text-slate-500">{rx.note}</p>
          </div>

          <div className={`${CARD} sm:p-4 space-y-2`}>
            <p className="text-sm font-black text-slate-900">Enlaces en este instante</p>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr><th className="text-left font-bold px-2.5 py-1.5">Enlace</th><th className="text-right font-bold px-2.5 py-1.5">Orden</th><th className="text-right font-bold px-2.5 py-1.5">Longitud</th><th className="text-right font-bold px-2.5 py-1.5">Estado</th></tr>
                </thead>
                <tbody>
                  {rx.bonds.map((b, i) => {
                    const d = delta(b), o = b.ord(x);
                    const st = d > 0.003 ? 'se forma' : d < -0.003 ? 'se rompe' : o > 0.5 ? 'estable' : '—';
                    return (
                      <tr key={i} className="border-t border-slate-100 tabular-nums">
                        <td className="px-2.5 py-1 font-semibold">{b.name}</td>
                        <td className="px-2.5 py-1 text-right">{fmt(o)}</td>
                        <td className="px-2.5 py-1 text-right">{fmt(dist(b.a, b.b))} Å</td>
                        <td className="px-2.5 py-1 text-right font-bold" style={{ color: d > 0.003 ? '#16a34a' : d < -0.003 ? '#dc2626' : '#64748b' }}>{st}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">Orden 1 = enlace completo (línea continua) · entre 0 y 1 = enlace parcial (línea discontinua).</p>
          </div>
        </div>
      </div>

      <ChallengePanel simId="reacciones" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}