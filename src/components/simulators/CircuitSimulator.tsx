'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, fmt } from './shared/ui';

type Mode = 'ohm' | 'serie' | 'paralelo';
type Seg = { id: string; pts: number[][]; I: number };

const COLORS = ['#0A5FCC', '#0891b2', '#7c3aed'];
const f3 = (x: number) => String(Math.round(x * 1000) / 1000);
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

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
const speedOf = (I: number) => (I > 0 ? Math.min(240, 18 + 110 * Math.sqrt(I)) : 0);

const QUESTIONS = [
  { q: 'En el circuito simple, duplica la tensión sin cambiar R. ¿Qué pasa con la corriente? ¿Y la gráfica V–I?', a: 'La corriente se duplica (I = V/R). La gráfica V–I es una recta que pasa por el origen y su pendiente 1/R indica lo fácil que es que circule corriente.' },
  { q: 'Duplica la resistencia manteniendo la tensión. ¿Qué ocurre con la intensidad y con la potencia?', a: 'La intensidad se reduce a la mitad y la potencia (P = V²/R) también. Más resistencia, menos corriente.' },
  { q: 'En serie, ¿por qué la corriente es la misma en todas las resistencias y la tensión se reparte?', a: 'Porque solo hay un camino: lo que entra por una sale por la siguiente. La tensión de la pila se reparte entre las resistencias en proporción a su valor y la suma de las caídas es igual a la tensión de la pila.' },
  { q: 'En paralelo, ¿por qué la resistencia equivalente es menor que la más pequeña?', a: 'Cada rama añade un camino nuevo para la corriente: la corriente total aumenta con la misma tensión, así que la resistencia equivalente disminuye.' },
  { q: 'En paralelo, ¿qué rama es recorrida por más corriente: la de mayor o la de menor resistencia?', a: 'La de menor resistencia: todas las ramas tienen la misma tensión y I = V/R, así que la corriente se reparte inversamente a las resistencias.' },
  { q: 'Si una bombilla de una instalación en serie se funde, ¿qué ocurre con las demás? ¿Y en paralelo?', a: 'En serie se corta el único camino y todas se apagan. En paralelo, las otras ramas siguen funcionando: por eso las casas se cablean en paralelo.' },
];

export default function CircuitSimulator() {
  const [mode, setMode] = useState<Mode>('ohm');
  const [V, setV] = useState(12);
  const [Rv, setRv] = useState([24, 60, 30]);
  const [cnt, setCnt] = useState<2 | 3>(2);
  const [, setFrame] = useState(0);
  const offs = useRef<Record<string, number>>({});
  const segsRef = useRef<Seg[]>([]);

  const nR = mode === 'ohm' ? 1 : cnt;
  const Rs = Rv.slice(0, nR);
  let Rt: number, I: number, Vi: number[], Ii: number[];
  if (mode === 'paralelo') {
    Ii = Rs.map((r) => V / r); I = sum(Ii); Rt = V / I; Vi = Rs.map(() => V);
  } else {
    Rt = sum(Rs); I = V / Rt; Ii = Rs.map(() => I); Vi = Rs.map((r) => I * r);
  }
  const Pi = Rs.map((_, i) => Vi[i] * Ii[i]);
  const Ptot = V * I;

  // Geometría
  const segs: Seg[] = [];
  const boxes: { x: number; y: number; vert: boolean; i: number }[] = [];
  if (mode !== 'paralelo') {
    const xs = nR === 1 ? [280] : nR === 2 ? [200, 360] : [160, 280, 400];
    segs.push({ id: 'loop', pts: [[60, 150], [60, 70], [500, 70], [500, 270], [60, 270], [60, 190]], I });
    xs.forEach((x, i) => boxes.push({ x, y: 70, vert: false, i }));
  } else {
    const bx = nR === 2 ? [230, 400] : [190, 320, 450];
    segs.push({ id: 'in', pts: [[60, 150], [60, 70], [bx[0], 70]], I });
    for (let i = 0; i < nR; i++) {
      if (i < nR - 1) {
        const rest = sum(Ii.slice(i + 1));
        segs.push({ id: `tb${i}`, pts: [[bx[i], 70], [bx[i + 1], 70]], I: rest });
        segs.push({ id: `bb${i}`, pts: [[bx[i + 1], 270], [bx[i], 270]], I: rest });
      }
      segs.push({ id: `b${i}`, pts: [[bx[i], 70], [bx[i], 270]], I: Ii[i] });
      boxes.push({ x: bx[i], y: 170, vert: true, i });
    }
    segs.push({ id: 'out', pts: [[bx[0], 270], [60, 270], [60, 190]], I });
  }
  segsRef.current = segs;

  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      segsRef.current.forEach((sg) => { offs.current[sg.id] = (offs.current[sg.id] || 0) + speedOf(sg.I) * dt; });
      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const changeMode = (m: Mode) => {
    setMode(m);
    setV(12);
    setRv(m === 'ohm' ? [24, 60, 30] : m === 'serie' ? [40, 60, 30] : [20, 30, 60]);
  };
  const setR = (i: number, v: number) => setRv((r) => r.map((x, k) => (k === i ? v : x)));

  const glow = (p: number) => Math.min(0.85, p / 8);

  const challenges: Challenge[] = [
    { id: 'half', title: 'Media amperio', text: 'En el circuito simple, consigue que circule una corriente de 0,5 A (±0,02).', hint: 'I = V/R. Por ejemplo, 12 V y 24 Ω.', solved: mode === 'ohm' && Math.abs(I - 0.5) <= 0.02, live: `I = ${f3(I)} A` },
    { id: 'nine', title: 'Una pila de 9 V', text: 'Con una pila de 9 V, haz que circulen 0,3 A (±0,01).', hint: 'R = V/I = 9/0,3 = 30 Ω.', solved: mode === 'ohm' && Math.abs(V - 9) < 0.05 && Math.abs(I - 0.3) <= 0.01, live: `V = ${fmt(V)} V, I = ${f3(I)} A` },
    { id: 'serie100', title: 'Serie de 100 Ω', text: 'En serie con 2 resistencias, consigue una resistencia total de 100 Ω (±0,5).', hint: 'En serie las resistencias se suman: R₁ + R₂ = 100.', solved: mode === 'serie' && cnt === 2 && Math.abs(Rt - 100) <= 0.5, live: `Rt = ${fmt(Rt)} Ω` },
    { id: 'par12', title: 'Paralelo de 12 Ω', text: 'En paralelo con 2 resistencias, consigue una resistencia equivalente de 12 Ω (±0,2).', hint: '1/Rt = 1/R₁ + 1/R₂. Prueba 20 Ω y 30 Ω.', solved: mode === 'paralelo' && cnt === 2 && Math.abs(Rt - 12) <= 0.2, live: `Rt = ${fmt(Rt)} Ω` },
    { id: 'power', title: 'Cincuenta vatios', text: 'En cualquier modo, consigue una potencia total de al menos 50 W sin superar los 12 V.', hint: 'P = V·I = V²/R. Baja la resistencia.', solved: Ptot >= 50 && V <= 12, live: `P = ${fmt(Ptot)} W` },
  ];

  const vi = (() => {
    const GW = 360, GH = 220, L = 46, Rr = 14, T = 14, B = 36;
    const R0 = Rv[0];
    const imax = Math.max(24 / R0, I, 0.05) * 1.08;
    const X = (v: number) => L + (v / 24) * (GW - L - Rr);
    const Y = (i: number) => GH - B - (i / imax) * (GH - B - T);
    return (
      <svg viewBox={`0 0 ${GW} ${GH}`} className="w-full h-auto" role="img" aria-label="Gráfica tensión-intensidad">
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line x1={L} y1={Y((imax * k) / 4)} x2={GW - Rr} y2={Y((imax * k) / 4)} stroke="#e2e8f0" />
            <text x={L - 6} y={Y((imax * k) / 4) + 4} textAnchor="end" fontSize="10.5" fill="#64748b">{f3((imax * k) / 4)}</text>
            <text x={X((24 * k) / 4)} y={GH - B + 16} textAnchor="middle" fontSize="10.5" fill="#64748b">{(24 * k) / 4}</text>
          </g>
        ))}
        <line x1={L} y1={GH - B} x2={GW - Rr} y2={GH - B} stroke="#475569" strokeWidth={1.4} />
        <line x1={L} y1={T} x2={L} y2={GH - B} stroke="#475569" strokeWidth={1.4} />
        <text x={(L + GW - Rr) / 2} y={GH - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">V (voltios)</text>
        <text x={12} y={GH / 2 - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155" transform={`rotate(-90 12 ${GH / 2 - 10})`}>I (amperios)</text>
        <line x1={X(0)} y1={Y(0)} x2={X(24)} y2={Y(24 / R0)} stroke={BLUE} strokeWidth={3} strokeLinecap="round" />
        <line x1={X(V)} y1={Y(I)} x2={X(V)} y2={GH - B} stroke="#94a3b8" strokeDasharray="4 4" />
        <circle cx={X(V)} cy={Y(I)} r={7} fill="#0f172a" stroke="#fff" strokeWidth={2} />
      </svg>
    );
  })();

  const stack = (vals: number[], unit: string) => {
    const total = sum(vals) || 1;
    return (
      <div className="flex h-9 rounded-xl overflow-hidden border border-slate-200">
        {vals.map((v, i) => (
          <div key={i} style={{ width: `${(v / total) * 100}%`, background: COLORS[i] }} className="flex items-center justify-center text-xs font-bold text-white overflow-hidden whitespace-nowrap">
            {fmt(v)} {unit}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={mode} onChange={changeMode} items={[{ id: 'ohm', label: 'Ley de Ohm' }, { id: 'serie', label: 'En serie' }, { id: 'paralelo', label: 'En paralelo' }]} />
        {mode !== 'ohm' && <Tabs value={String(cnt) as '2' | '3'} onChange={(v) => setCnt(Number(v) as 2 | 3)} items={[{ id: '2', label: '2 resistencias' }, { id: '3', label: '3 resistencias' }]} />}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          <svg viewBox="0 0 560 330" className="w-full h-auto rounded-xl select-none" role="img" aria-label={`Circuito ${mode === 'paralelo' ? 'en paralelo' : 'en serie'} con corriente de ${f3(I)} amperios`}>
            <rect width={560} height={330} fill="#f8fafc" />
            {segs.map((sg) => <polyline key={sg.id} points={sg.pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#475569" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />)}

            {segs.map((sg) => {
              const { l, tot } = lens(sg.pts);
              const c = Math.max(1, Math.floor(tot / 26));
              const gap = tot / c;
              return Array.from({ length: c }, (_, k) => {
                const p = pointAt(sg.pts, l, ((offs.current[sg.id] || 0) + k * gap) % tot);
                return <circle key={`${sg.id}${k}`} cx={p[0]} cy={p[1]} r={3.6} fill="#f59e0b" stroke="#fff" strokeWidth={0.8} />;
              });
            })}

            {/* Pila */}
            <line x1={60} y1={150} x2={60} y2={158} stroke="#475569" strokeWidth={5} />
            <line x1={60} y1={190} x2={60} y2={182} stroke="#475569" strokeWidth={5} />
            <line x1={40} y1={158} x2={80} y2={158} stroke="#0f172a" strokeWidth={5} />
            <line x1={50} y1={182} x2={70} y2={182} stroke="#0f172a" strokeWidth={5} />
            <text x={88} y={156} fontSize="14" fontWeight="800" fill="#dc2626">+</text>
            <text x={88} y={190} fontSize="16" fontWeight="800" fill="#334155">−</text>
            <text x={34} y={176} textAnchor="end" fontSize="14" fontWeight="800" fill="#0f172a">{fmt(V)} V</text>

            {/* Resistencias */}
            {boxes.map((b) => (
              <g key={b.i}>
                {b.vert ? (
                  <>
                    <rect x={b.x - 13} y={b.y - 28} width={26} height={56} rx={4} fill="#fff" stroke="#334155" strokeWidth={2} />
                    <rect x={b.x - 13} y={b.y - 28} width={26} height={56} rx={4} fill="#ef4444" opacity={glow(Pi[b.i])} />
                    <text x={b.x + 20} y={b.y - 4} fontSize="13" fontWeight="800" fill={COLORS[b.i]}>R{b.i + 1}</text>
                    <text x={b.x + 20} y={b.y + 13} fontSize="12" fontWeight="700" fill="#334155">{fmt(Rs[b.i])} Ω</text>
                  </>
                ) : (
                  <>
                    <rect x={b.x - 30} y={b.y - 13} width={60} height={26} rx={4} fill="#fff" stroke="#334155" strokeWidth={2} />
                    <rect x={b.x - 30} y={b.y - 13} width={60} height={26} rx={4} fill="#ef4444" opacity={glow(Pi[b.i])} />
                    <text x={b.x} y={b.y + 5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={COLORS[b.i]}>R{nR > 1 ? b.i + 1 : ''}</text>
                    <text x={b.x} y={b.y + 34} textAnchor="middle" fontSize="12" fontWeight="700" fill="#334155">{fmt(Rs[b.i])} Ω</text>
                  </>
                )}
              </g>
            ))}

            {/* Instrumentos (ley de Ohm) */}
            {mode === 'ohm' && (
              <>
                <circle cx={280} cy={270} r={16} fill="#fff" stroke="#334155" strokeWidth={2.5} />
                <text x={280} y={275} textAnchor="middle" fontSize="15" fontWeight="800" fill="#0A5FCC">A</text>
                <text x={280} y={304} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#0A5FCC">{f3(I)} A</text>
                <polyline points="250,70 250,26 264,26" fill="none" stroke="#64748b" strokeWidth={2} />
                <polyline points="310,70 310,26 296,26" fill="none" stroke="#64748b" strokeWidth={2} />
                <circle cx={280} cy={26} r={16} fill="#fff" stroke="#334155" strokeWidth={2.5} />
                <text x={280} y={31} textAnchor="middle" fontSize="15" fontWeight="800" fill="#7c3aed">V</text>
                <text x={324} y={31} fontSize="12.5" fontWeight="800" fill="#7c3aed">{fmt(Vi[0])} V</text>
              </>
            )}
          </svg>
          <p className="text-[11px] text-slate-500 px-2 pt-1">Las cargas se mueven más deprisa cuanto mayor es la corriente de ese tramo (velocidad dibujada con escala no lineal). La resistencia se pone roja cuando disipa calor.</p>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <Slider label="V" value={V} onChange={setV} min={1} max={24} step={0.5} unit="V" color={BLUE} />
            {Rs.map((r, i) => (
              <Slider key={i} label={nR > 1 ? `R_${i + 1}` : 'R'} value={r} onChange={(v) => setR(i, v)} min={mode === 'ohm' ? 1 : 5} max={mode === 'ohm' ? 200 : 100} step={1} unit="Ω" color={COLORS[i]} />
            ))}
          </div>

          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            {mode === 'ohm' && (
              <>
                <p className="text-base"><MathText text="$V = I \cdot R$" /></p>
                <div className="overflow-x-auto"><MathText text={`$${fmt(V)} = ${f3(I)} \\cdot ${fmt(Rs[0])}$`} /></div>
              </>
            )}
            {mode === 'serie' && (
              <>
                <div className="overflow-x-auto"><MathText text={`$R_t = ${Rs.map((_, i) => `R_${i + 1}`).join(' + ')} = ${Rs.map(fmt).join(' + ')} = ${fmt(Rt)}\\ \\Omega$`} /></div>
                <div className="overflow-x-auto"><MathText text={`$I = \\frac{V}{R_t} = \\frac{${fmt(V)}}{${fmt(Rt)}} = ${f3(I)}\\ \\text{A}$`} /></div>
              </>
            )}
            {mode === 'paralelo' && (
              <>
                <div className="overflow-x-auto"><MathText text={`$\\frac{1}{R_t} = ${Rs.map((_, i) => `\\frac{1}{R_${i + 1}}`).join(' + ')} \\Rightarrow R_t = ${fmt(Rt)}\\ \\Omega$`} /></div>
                <div className="overflow-x-auto"><MathText text={`$I = I_1 + I_2${nR === 3 ? ' + I_3' : ''} = ${Ii.map(f3).join(' + ')} = ${f3(I)}\\ \\text{A}$`} /></div>
              </>
            )}
            <p><span className="font-bold text-slate-900">Potencia total: </span><MathText text={`$P = V \\cdot I = ${fmt(Ptot)}\\ \\text{W}$`} /></p>
            {Ptot > 5 && <p className="text-xs font-semibold text-amber-700">Con esta potencia una resistencia normal de ¼ W se quemaría.</p>}
          </div>

          <div className={`${CARD} sm:p-4 space-y-2`}>
            <p className="text-sm font-black text-slate-900">Cada resistencia</p>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500"><tr><th className="text-left font-bold px-2 py-1.5"> </th><th className="text-right font-bold px-2 py-1.5">R (Ω)</th><th className="text-right font-bold px-2 py-1.5">V (V)</th><th className="text-right font-bold px-2 py-1.5">I (A)</th><th className="text-right font-bold px-2 py-1.5">P (W)</th></tr></thead>
                <tbody>
                  {Rs.map((r, i) => (
                    <tr key={i} className="border-t border-slate-100 tabular-nums">
                      <td className="px-2 py-1 font-bold" style={{ color: COLORS[i] }}>R{nR > 1 ? i + 1 : ''}</td>
                      <td className="px-2 py-1 text-right">{fmt(r)}</td><td className="px-2 py-1 text-right">{fmt(Vi[i])}</td><td className="px-2 py-1 text-right">{f3(Ii[i])}</td><td className="px-2 py-1 text-right">{fmt(Pi[i])}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-slate-200 tabular-nums font-bold bg-slate-50">
                    <td className="px-2 py-1">Total</td><td className="px-2 py-1 text-right">{fmt(Rt)}</td><td className="px-2 py-1 text-right">{fmt(V)}</td><td className="px-2 py-1 text-right">{f3(I)}</td><td className="px-2 py-1 text-right">{fmt(Ptot)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className={`${CARD} sm:p-4 space-y-2`}>
            {mode === 'ohm' && (<><p className="text-sm font-black text-slate-900">Gráfica V–I (pendiente = 1/R)</p>{vi}</>)}
            {mode === 'serie' && (<><p className="text-sm font-black text-slate-900">Reparto de la tensión</p>{stack(Vi, 'V')}<p className="text-[11px] text-slate-500">La suma de las caídas de tensión es la tensión de la pila ({fmt(V)} V).</p></>)}
            {mode === 'paralelo' && (<><p className="text-sm font-black text-slate-900">Reparto de la corriente</p>{stack(Ii, 'A')}<p className="text-[11px] text-slate-500">La suma de las corrientes de las ramas es la corriente total ({f3(I)} A).</p></>)}
          </div>

          <details className={`${CARD} text-sm text-slate-700`}>
            <summary className="cursor-pointer font-black text-slate-900">Analogía con el agua</summary>
            <p className="mt-2 leading-relaxed">La <b>tensión</b> es la presión que empuja el agua (la bomba es la pila), la <b>intensidad</b> es el caudal que circula y la <b>resistencia</b> es un estrechamiento de la tubería: cuanto más estrecha, menos caudal con la misma presión.</p>
          </details>
        </div>
      </div>

      <ChallengePanel simId="circuitos" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}