'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Metal = { s: string; name: string; E: number; z: number; M: number; el: string; sol: string; dot: string };
type P2 = { x: number; y: number; vx: number; vy: number };
type Sim = {
  cA: number; cC: number; dA: number; dC: number; xi: number; off: number;
  ptsA: P2[]; ptsC: P2[]; anA: P2[]; anC: P2[];
  fl: { side: 'A' | 'C'; y: number; life: number }[]; spawn: number; flags: Set<string>;
};

const METALS: Metal[] = [
  { s: 'Mg', name: 'Magnesio', E: -2.37, z: 2, M: 24.3, el: '#d1d5db', sol: '#e2e8f0', dot: '#64748b' },
  { s: 'Zn', name: 'Cinc', E: -0.76, z: 2, M: 65.4, el: '#94a3b8', sol: '#e2e8f0', dot: '#475569' },
  { s: 'Fe', name: 'Hierro', E: -0.44, z: 2, M: 55.8, el: '#78716c', sol: '#bbf7d0', dot: '#16a34a' },
  { s: 'Pb', name: 'Plomo', E: -0.13, z: 2, M: 207.2, el: '#6b7280', sol: '#e2e8f0', dot: '#7c3aed' },
  { s: 'Cu', name: 'Cobre', E: 0.34, z: 2, M: 63.5, el: '#c2703d', sol: '#7dd3fc', dot: '#0284c7' },
  { s: 'Ag', name: 'Plata', E: 0.8, z: 1, M: 107.9, el: '#e5e7eb', sol: '#e2e8f0', dot: '#d97706' },
];

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const ionOf = (m: Metal) => `${m.s}${m.z === 1 ? '⁺' : '²⁺'}`;
const ionTex = (m: Metal) => `\\text{${m.s}}^{${m.z === 1 ? '+' : '2+'}}`;

function nernst(A: Metal, C: Metal, cA: number, cC: number) {
  const n = lcm(A.z, C.z);
  const E0 = C.E - A.E;
  const Q = Math.pow(Math.max(cA, 1e-4), n / A.z) / Math.pow(Math.max(cC, 1e-4), n / C.z);
  return { n, E0, Q, E: E0 - (0.0592 / n) * Math.log10(Q) };
}

const YT = 224, YB = 372;
const LA: [number, number] = [62, 238], LC: [number, number] = [362, 538];
const WIRE = [[150, 82], [150, 50], [450, 50], [450, 82]];
const TUBE = [[215, 270], [215, 130], [385, 130], [385, 270]];

function lens(pts: number[][]) {
  const l: number[] = [];
  let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) { const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); l.push(d); tot += d; }
  return { l, tot };
}
function pointAt(pts: number[][], l: number[], s: number) {
  let acc = 0;
  for (let i = 0; i < l.length; i++) {
    if (s <= acc + l[i]) { const t = (s - acc) / (l[i] || 1); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; }
    acc += l[i];
  }
  return pts[pts.length - 1];
}

function fit(arr: P2[], count: number, r: [number, number]) {
  while (arr.length < count) arr.push({ x: r[0] + Math.random() * (r[1] - r[0]), y: YT + 8 + Math.random() * (YB - YT - 16), vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40 });
  while (arr.length > count) arr.pop();
}
function wander(arr: P2[], r: [number, number], dt: number) {
  for (const p of arr) {
    p.vx = clamp(p.vx + (Math.random() - 0.5) * 220 * dt, -34, 34);
    p.vy = clamp(p.vy + (Math.random() - 0.5) * 220 * dt, -34, 34);
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < r[0] + 6) { p.x = r[0] + 6; p.vx = Math.abs(p.vx); } else if (p.x > r[1] - 6) { p.x = r[1] - 6; p.vx = -Math.abs(p.vx); }
    if (p.y < YT + 6) { p.y = YT + 6; p.vy = Math.abs(p.vy); } else if (p.y > YB - 6) { p.y = YB - 6; p.vy = -Math.abs(p.vy); }
  }
}

const mkSim = (): Sim => ({ cA: 1, cC: 1, dA: 0, dC: 0, xi: 0, off: 0, ptsA: [], ptsC: [], anA: [], anC: [], fl: [], spawn: 0, flags: new Set() });

const QUESTIONS = [
  { q: '¿Qué electrodo es el ánodo y cuál el cátodo? ¿Cómo lo decide el potencial estándar?', a: 'El ánodo es donde ocurre la oxidación y siempre es el metal con menor E° (más tendencia a perder electrones). El cátodo es donde ocurre la reducción: el de mayor E°. Los electrones van por el hilo del ánodo al cátodo.' },
  { q: 'Quita el puente salino con el circuito cerrado. ¿Qué pasa y por qué?', a: 'La corriente se detiene. Sin el puente, el vaso del ánodo se carga positivamente (entran iones M²⁺) y el del cátodo negativamente (se retiran iones). Esa acumulación de carga frena el paso de más electrones. El puente salino cierra el circuito con iones y mantiene la neutralidad.' },
  { q: 'Mira el puente salino: ¿hacia dónde van los aniones (NO₃⁻) y hacia dónde los cationes (K⁺)?', a: 'Los aniones van hacia el ánodo, donde se generan iones positivos, y los cationes hacia el cátodo, donde se consumen. Así cada vaso mantiene su carga neta cero.' },
  { q: 'Deja funcionar la pila. ¿Qué pasa con el voltaje y con las masas de los electrodos?', a: 'El ánodo pierde masa (el metal se disuelve como iones) y el cátodo gana masa (los iones se depositan). El voltaje baja poco a poco porque cambia Q: crece la concentración del vaso anódico y disminuye la del catódico.' },
  { q: 'Pon [ánodo] = 0,01 M y [cátodo] = 2 M. ¿Es el voltaje mayor o menor que E°?', a: 'Mayor. Q es muy pequeño, así que −(0,0592/n)·log Q es positivo y E > E°. Con concentraciones al revés, el voltaje baja. Es la ecuación de Nernst.' },
  { q: '¿Qué significa un ΔG° muy negativo y una K enorme?', a: 'Que la reacción es espontánea y casi total: la pila funciona hasta que se acaban los reactivos. Cuando E = 0 la pila está en equilibrio (Q = K) y deja de dar corriente: está agotada.' },
];

export default function GalvanicCellSimulator() {
  const [ia, setIa] = useState(1);
  const [ib, setIb] = useState(4);
  const [closed, setClosed] = useState(false);
  const [bridge, setBridge] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [, setFrame] = useState(0);

  const m1 = METALS[ia], m2 = METALS[ib];
  const A = m1.E < m2.E ? m1 : m2;
  const C = m1.E < m2.E ? m2 : m1;

  const sim = useRef<Sim>(mkSim());
  const par = useRef({ A, C, closed, bridge, speed });
  par.current = { A, C, closed, bridge, speed };

  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const { A: a, C: c, closed: cl, bridge: br, speed: sp } = par.current;
      const s = sim.current;
      const { n, E } = nernst(a, c, s.cA, s.cC);
      const flow = cl && br && E > 0.0005 && s.cC > 0.003;
      if (flow) {
        let dxi = 0.025 * sp * dt;
        dxi = Math.min(dxi, ((s.cC - 0.003) * c.z) / n);
        s.xi += dxi;
        s.cA += (n / a.z) * dxi; s.cC -= (n / c.z) * dxi;
        s.dA += (n / a.z) * dxi; s.dC += (n / c.z) * dxi;
        s.off += (60 + 20 * Math.min(sp, 5)) * dt;
        s.spawn += dt * 2.5 * Math.min(sp, 6);
        while (s.spawn > 1) {
          s.spawn -= 1;
          s.fl.push({ side: 'A', y: 110 + Math.random() * 220, life: 1 });
          s.fl.push({ side: 'C', y: 110 + Math.random() * 220, life: 1 });
        }
        s.flags.add('flow');
        if (s.xi > 0.3) s.flags.add('run');
      }
      s.fl = s.fl.map((f) => ({ ...f, life: f.life - dt * 1.4 })).filter((f) => f.life > 0);
      const cat = (v: number) => (v > 0.003 ? clamp(Math.round(7 * v), 1, 14) : 0);
      fit(s.ptsA, cat(s.cA), LA); fit(s.ptsC, cat(s.cC), LC);
      fit(s.anA, cat(s.cA) * a.z, LA); fit(s.anC, cat(s.cC) * c.z, LC);
      wander(s.ptsA, LA, dt); wander(s.anA, LA, dt); wander(s.ptsC, LC, dt); wander(s.anC, LC, dt);
      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const reset = () => { sim.current = mkSim(); setClosed(false); };
  const pickA = (v: number) => { setIa(v); if (v === ib) setIb((v + 1) % METALS.length); reset(); };
  const pickB = (v: number) => { setIb(v); if (v === ia) setIa((v + 1) % METALS.length); reset(); };

  const s = sim.current;
  const { n, E0, Q, E } = nernst(A, C, s.cA, s.cC);
  const exhausted = s.cC <= 0.004 || E <= 0.0005;
  const flow = closed && bridge && !exhausted;
  const dG = (-n * 96485 * E0) / 1000;
  const logK = (n * E0) / 0.0592;
  const dmA = -s.dA * A.M, dmC = s.dC * C.M;
  const wA = clamp(14 * (1 + dmA / 20), 4, 26), wC = clamp(14 * (1 + dmC / 20), 4, 32);
  const bright = flow ? clamp(E / 1.5, 0.15, 1) : 0;

  const a = n / A.z, c = n / C.z;
  const eqTxt = `${a > 1 ? a + ' ' : ''}${A.s} + ${c > 1 ? c + ' ' : ''}${ionOf(C)} → ${a > 1 ? a + ' ' : ''}${ionOf(A)} + ${c > 1 ? c + ' ' : ''}${C.s}`;
  const notation = `${A.s}(s) | ${ionOf(A)}(${fmt(s.cA)} M) || ${ionOf(C)}(${fmt(s.cC)} M) | ${C.s}(s)`;
  const sci = (x: number) => (x > 1e4 || x < 1e-3 ? x.toExponential(2).replace('e+', '·10^').replace('e-', '·10^-') : fmt(x));

  const wire = lens(WIRE), tube = lens(TUBE);
  const nEl = Math.floor(wire.tot / 24), nTube = 9;

  const status = !closed ? 'Circuito abierto: el voltímetro marca la fuerza electromotriz, pero no circula corriente.'
    : !bridge ? 'Sin puente salino: se acumula carga en los vasos y la corriente se detiene.'
    : exhausted ? 'Pila agotada: el reactivo del cátodo se acabó o E ≈ 0 (equilibrio).'
    : 'En funcionamiento: los electrones van del ánodo al cátodo por el hilo y los iones migran por el puente.';

  const challenges: Challenge[] = [
    { id: 'daniell', title: 'La pila de Daniell', text: 'Construye la pila de cinc y cobre con 1 M en ambos vasos y lee un voltaje de unos 1,10 V.', hint: 'Elige Zn y Cu y pon las dos concentraciones en 1,00 M.', solved: A.s === 'Zn' && C.s === 'Cu' && Math.abs(E - 1.1) <= 0.02, live: `E = ${fmt(E)} V` },
    { id: 'close', title: 'Cierra el circuito', text: 'Cierra el interruptor y consigue que circule corriente por el hilo.', hint: 'Pulsa «Cerrar circuito» y comprueba que el puente salino está puesto.', solved: s.flags.has('flow'), live: flow ? 'circula corriente' : 'sin corriente' },
    { id: 'big', title: 'Mucho voltaje', text: 'Encuentra una pareja de metales con un E° de pila de al menos 2,5 V.', hint: 'Cuanto más separados estén en la serie, mejor. El magnesio es el más reductor.', solved: E0 >= 2.5, live: `E° = ${fmt(E0)} V` },
    { id: 'nernst', title: 'Nernst en acción', text: 'Consigue un voltaje al menos 0,03 V mayor que E° cambiando solo las concentraciones.', hint: 'Pon el ánodo con muy poca concentración (0,01 M) y el cátodo con mucha (2 M).', solved: E >= E0 + 0.03, live: `E − E° = ${fmt(E - E0)} V` },
    { id: 'run', title: 'Haz funcionar la pila', text: 'Deja la pila funcionando hasta que haya reaccionado 0,3 mol de reacción (usa la velocidad 5× o 20×).', hint: 'Cierra el circuito con el puente puesto y acelera el tiempo.', solved: s.flags.has('run'), live: `ξ = ${fmt(s.xi)} mol` },
  ];

  const ionCol = (m: Metal) => m.dot;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-bold text-slate-700">Semipila 1
          <select value={ia} onChange={(e) => pickA(Number(e.target.value))} className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold">
            {METALS.map((m, i) => <option key={m.s} value={i}>{m.s} · {m.name} ({m.E > 0 ? '+' : ''}{m.E} V)</option>)}
          </select>
        </label>
        <label className="text-sm font-bold text-slate-700">Semipila 2
          <select value={ib} onChange={(e) => pickB(Number(e.target.value))} className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold">
            {METALS.map((m, i) => <option key={m.s} value={i}>{m.s} · {m.name} ({m.E > 0 ? '+' : ''}{m.E} V)</option>)}
          </select>
        </label>
        <span className="text-xs text-slate-500">El de menor E° se dibuja como ánodo (izquierda).</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          <svg viewBox="0 0 600 440" className="w-full h-auto rounded-xl select-none" role="img" aria-label={`Pila galvánica ${A.s} y ${C.s} con puente salino`}>
            <rect width={600} height={440} fill="#f8fafc" />

            {/* Líquidos */}
            <rect x={52} y={215} width={196} height={163} fill={A.sol} opacity={0.25 + 0.35 * clamp(s.cA / 2, 0, 1)} />
            <rect x={352} y={215} width={196} height={163} fill={C.sol} opacity={0.25 + 0.4 * clamp(s.cC / 2, 0, 1)} />

            {/* Electrodos */}
            <rect x={150 - wA / 2} y={82} width={wA} height={263} fill={A.el} stroke="#475569" strokeWidth={1.5} rx={2} />
            <rect x={450 - wC / 2} y={82} width={wC} height={263} fill={C.el} stroke="#475569" strokeWidth={1.5} rx={2} />

            {/* Partículas */}
            {s.anA.map((p, i) => <circle key={`aa${i}`} cx={p.x} cy={p.y} r={3} fill="#f97316" opacity={0.85} />)}
            {s.anC.map((p, i) => <circle key={`ac${i}`} cx={p.x} cy={p.y} r={3} fill="#f97316" opacity={0.85} />)}
            {s.ptsA.map((p, i) => <circle key={`pa${i}`} cx={p.x} cy={p.y} r={5} fill={ionCol(A)} stroke="#fff" strokeWidth={1} />)}
            {s.ptsC.map((p, i) => <circle key={`pc${i}`} cx={p.x} cy={p.y} r={5} fill={ionCol(C)} stroke="#fff" strokeWidth={1} />)}

            {/* Destellos de reacción */}
            {s.fl.map((f, i) => f.side === 'A'
              ? <circle key={i} cx={150 + wA / 2 + 4} cy={f.y} r={4 + (1 - f.life) * 16} fill="none" stroke={ionCol(A)} strokeWidth={2.5} opacity={f.life} />
              : <circle key={i} cx={450 - wC / 2 - 4} cy={f.y} r={20 - (1 - f.life) * 16} fill="none" stroke={ionCol(C)} strokeWidth={2.5} opacity={f.life} />)}

            {/* Vasos */}
            <path d="M50,190 V380 H250 V190" fill="none" stroke="#334155" strokeWidth={4} strokeLinejoin="round" />
            <path d="M350,190 V380 H550 V190" fill="none" stroke="#334155" strokeWidth={4} strokeLinejoin="round" />

            {/* Puente salino */}
            {bridge ? (
              <g>
                <polyline points={TUBE.map((p) => p.join(',')).join(' ')} fill="none" stroke="#64748b" strokeWidth={22} strokeLinejoin="round" strokeLinecap="butt" />
                <polyline points={TUBE.map((p) => p.join(',')).join(' ')} fill="none" stroke="#e2e8f0" strokeWidth={16} strokeLinejoin="round" strokeLinecap="butt" />
                {Array.from({ length: nTube }, (_, k) => {
                  const gap = tube.tot / nTube;
                  const pk = pointAt(TUBE, tube.l, (s.off * 0.6 + k * gap) % tube.tot);
                  const pn = pointAt(TUBE, tube.l, tube.tot - ((s.off * 0.6 + k * gap + gap / 2) % tube.tot));
                  return (
                    <g key={k}>
                      <circle cx={pk[0]} cy={pk[1]} r={5} fill="#a855f7" stroke="#fff" strokeWidth={1} />
                      <circle cx={pn[0]} cy={pn[1]} r={4} fill="#f97316" stroke="#fff" strokeWidth={1} />
                    </g>
                  );
                })}
                <text x={300} y={118} textAnchor="middle" fontSize="12" fontWeight="800" fill="#475569">puente salino (KNO₃)</text>
              </g>
            ) : (
              <g opacity={0.6}>
                <polyline points={TUBE.map((p) => p.join(',')).join(' ')} fill="none" stroke="#cbd5e1" strokeWidth={4} strokeDasharray="6 6" />
                <text x={300} y={118} textAnchor="middle" fontSize="12" fontWeight="800" fill="#dc2626">¡sin puente salino!</text>
              </g>
            )}

            {/* Hilo */}
            <polyline points="150,82 150,50 200,50" fill="none" stroke="#475569" strokeWidth={4} strokeLinejoin="round" />
            <polyline points="240,50 364,50" fill="none" stroke="#475569" strokeWidth={4} />
            <polyline points="396,50 450,50 450,82" fill="none" stroke="#475569" strokeWidth={4} strokeLinejoin="round" />

            {/* Interruptor */}
            <circle cx={200} cy={50} r={4} fill="#0f172a" /><circle cx={240} cy={50} r={4} fill="#0f172a" />
            <line x1={200} y1={50} x2={closed ? 240 : 232} y2={closed ? 50 : 26} stroke="#0f172a" strokeWidth={4} strokeLinecap="round" />
            <text x={220} y={74} textAnchor="middle" fontSize="11" fontWeight="700" fill="#475569">{closed ? 'cerrado' : 'abierto'}</text>

            {/* Lámpara */}
            <circle cx={380} cy={50} r={26} fill="#fde047" opacity={bright * 0.55} />
            <circle cx={380} cy={50} r={15} fill={bright > 0 ? '#fef08a' : '#fff'} stroke="#334155" strokeWidth={2.5} />
            <path d="M372,56 L376,44 L380,56 L384,44 L388,56" fill="none" stroke="#334155" strokeWidth={1.8} />

            {/* Electrones */}
            {closed && Array.from({ length: nEl }, (_, k) => {
              const gap = wire.tot / nEl;
              const p = pointAt(WIRE, wire.l, (s.off + k * gap) % wire.tot);
              if (p[1] === 50 && ((p[0] > 196 && p[0] < 244) || (p[0] > 362 && p[0] < 398))) return null;
              return <circle key={k} cx={p[0]} cy={p[1]} r={3.6} fill="#f59e0b" stroke="#fff" strokeWidth={0.8} />;
            })}

            {/* Voltímetro */}
            <rect x={246} y={4} width={108} height={28} rx={8} fill="#fff" stroke="#334155" strokeWidth={2} />
            <text x={300} y={23} textAnchor="middle" fontSize="15" fontWeight="800" fill={BLUE}>E = {fmt(E)} V</text>
            <line x1={300} y1={32} x2={300} y2={50} stroke="#94a3b8" strokeDasharray="3 3" />

            {/* Etiquetas */}
            <text x={150} y={400} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">ÁNODO (−) · oxidación</text>
            <text x={150} y={418} textAnchor="middle" fontSize="13" fontWeight="700" fill={ionCol(A)}>{A.s} → {ionOf(A)} + {A.z} e⁻</text>
            <text x={450} y={400} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">CÁTODO (+) · reducción</text>
            <text x={450} y={418} textAnchor="middle" fontSize="13" fontWeight="700" fill={ionCol(C)}>{ionOf(C)} + {C.z} e⁻ → {C.s}</text>
            <text x={150} y={434} textAnchor="middle" fontSize="11" fill="#64748b">{A.name}</text>
            <text x={450} y={434} textAnchor="middle" fontSize="11" fill="#64748b">{C.name}</text>
            {closed && <text x={300} y={44} textAnchor="middle" fontSize="11" fontWeight="800" fill="#d97706" opacity={0}>e⁻</text>}
          </svg>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-2">
            <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block" style={{ background: ionCol(A) }} /> {ionOf(A)}</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block" style={{ background: ionCol(C) }} /> {ionOf(C)}</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block bg-orange-500" /> NO₃⁻</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block bg-purple-500" /> K⁺ (puente)</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block bg-amber-500" /> e⁻</span>
          </div>
          <p className="text-sm font-semibold text-slate-700 px-2 pt-2">{status}</p>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setClosed((v) => !v)} className="text-white font-bold text-sm py-3 rounded-xl transition hover:opacity-90" style={{ backgroundColor: closed ? '#dc2626' : BLUE }}>{closed ? 'Abrir circuito' : 'Cerrar circuito'}</button>
              <button type="button" onClick={reset} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm py-3 rounded-xl transition">Reiniciar pila</button>
            </div>
            <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
              <input type="checkbox" checked={bridge} onChange={(e) => setBridge(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
              Puente salino colocado
            </label>
            <Slider label={`[${ionTex(A)}]`} value={clamp(s.cA, 0.01, 2)} onChange={(v) => { sim.current.cA = v; }} min={0.01} max={2} step={0.01} unit="M" color={A.dot} />
            <Slider label={`[${ionTex(C)}]`} value={clamp(s.cC, 0.01, 2)} onChange={(v) => { sim.current.cC = v; }} min={0.01} max={2} step={0.01} unit="M" color={C.dot} />
            <div>
              <p className="text-xs font-bold text-slate-500 mb-1.5">Velocidad del tiempo</p>
              <Tabs value={String(speed) as '1' | '5' | '20'} onChange={(v) => setSpeed(Number(v))} items={[{ id: '1', label: '1×' }, { id: '5', label: '5×' }, { id: '20', label: '20×' }]} />
            </div>
          </div>

          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            <p className="font-mono text-xs bg-slate-50 rounded-lg px-2 py-1.5 overflow-x-auto whitespace-nowrap">{notation}</p>
            <p className="font-semibold text-slate-900">{eqTxt}</p>
            <div className="overflow-x-auto"><MathText text={`$E^\\circ_{\\text{pila}} = E^\\circ_{\\text{cát}} - E^\\circ_{\\text{án}} = ${fmt(C.E)} - (${fmt(A.E)}) = ${fmt(E0)}\\ \\text{V}$`} /></div>
            <div className="overflow-x-auto"><MathText text={`$E = E^\\circ - \\frac{0{,}0592}{${n}}\\log Q = ${fmt(E0)} - \\frac{0{,}0592}{${n}}\\log(${sci(Q)}) = ${fmt(E)}\\ \\text{V}$`} /></div>
            <p className="pt-1 border-t border-slate-100"><MathText text={`$\\Delta G^\\circ = -nFE^\\circ = ${fmt(dG)}\\ \\text{kJ}$`} /> · <MathText text={`$\\log K = \\frac{nE^\\circ}{0{,}0592} = ${fmt(logK)}$`} /></p>
          </div>

          <div className={`${CARD} space-y-1.5 text-sm text-slate-700`}>
            <p className="text-sm font-black text-slate-900">Qué ha pasado</p>
            <p><span className="font-bold text-slate-900">Electrones transferidos: </span>{fmt(n * s.xi)} mol</p>
            <p><span className="font-bold" style={{ color: ionCol(A) }}>Ánodo ({A.s}): </span>{dmA <= 0 ? '' : '+'}{fmt(dmA)} g (se disuelve)</p>
            <p><span className="font-bold" style={{ color: ionCol(C) }}>Cátodo ({C.s}): </span>+{fmt(dmC)} g (se deposita)</p>
          </div>
        </div>
      </div>

      <ChallengePanel simId="pila" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}