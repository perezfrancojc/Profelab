'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Mode = 'boyle' | 'charles' | 'gay' | 'avogadro';
type Part = { x: number; y: number; dx: number; dy: number; f: number };

const R = 0.082057; // atm·L/(mol·K)
const W = 380, H = 380, BOTTOM = 352, HMAX = 300, VMAX = 30, XL = 56, XR = 340, MAXN = 80;

const MODES: { id: Mode; label: string }[] = [
  { id: 'boyle', label: 'Boyle · T constante' },
  { id: 'charles', label: 'Charles · P constante' },
  { id: 'gay', label: 'Gay-Lussac · V constante' },
  { id: 'avogadro', label: 'Avogadro · P y T constantes' },
];

const INFO: Record<Mode, { fixed: string; variable: string; tex: string; constLabel: string }> = {
  boyle: { fixed: 'n y T', variable: 'el volumen V', tex: 'P_1V_1 = P_2V_2', constLabel: 'P \\cdot V' },
  charles: { fixed: 'n y P', variable: 'la temperatura T', tex: '\\frac{V_1}{T_1} = \\frac{V_2}{T_2}', constLabel: 'V / T' },
  gay: { fixed: 'n y V', variable: 'la temperatura T', tex: '\\frac{P_1}{T_1} = \\frac{P_2}{T_2}', constLabel: 'P / T' },
  avogadro: { fixed: 'P y T', variable: 'la cantidad de gas n', tex: '\\frac{V_1}{n_1} = \\frac{V_2}{n_2}', constLabel: 'V / n' },
};

const QUESTIONS = [
  { q: 'Boyle: reduce el volumen a la mitad (n y T constantes). ¿Qué le pasa a la presión y a los choques con las paredes?', a: 'La presión se duplica: P·V es constante. Las partículas recorren menos distancia entre choques y golpean las paredes el doble de veces por segundo.' },
  { q: 'Charles: sube la temperatura a presión constante. ¿Por qué se expande el gas?', a: 'Las partículas van más rápido y empujan el émbolo con más fuerza; para que la presión no cambie, el volumen debe aumentar en proporción a T (V/T constante). La temperatura debe estar en kelvin.' },
  { q: 'Gay-Lussac: a volumen constante, duplica la temperatura en kelvin. ¿Y si la duplicas en °C?', a: 'Al duplicar los kelvin se duplica la presión. Duplicar los °C no la duplica (de 27 °C a 54 °C solo sube un 9 %): por eso las leyes de los gases exigen kelvin.' },
  { q: 'Avogadro: con P = 1 atm y T = 273 K, ¿cuántos litros ocupa 1 mol?', a: 'Unos 22,4 L: es el volumen molar en condiciones normales. Cualquier gas ideal ocupa lo mismo con el mismo número de moles, a la misma P y T.' },
  { q: 'En la gráfica de Charles la recta llega a V = 0 en T = 0 K. ¿Desaparece el gas?', a: 'No: es una extrapolación. Los gases reales se licúan antes y dejan de ser ideales. Pero esa intersección se usó para definir el cero absoluto (−273,15 °C).' },
];

function Graph({ xmin, xmax, fn, x, y, xl, yl }: { xmin: number; xmax: number; fn: (x: number) => number; x: number; y: number; xl: string; yl: string }) {
  const GW = 360, GH = 230, L = 48, Rr = 14, T = 16, B = 38;
  const samples = Array.from({ length: 81 }, (_, i) => xmin + ((xmax - xmin) * i) / 80);
  const ymax = Math.max(fn(xmin), fn(xmax), y, 1e-6) * 1.08;
  const X = (v: number) => L + ((v - xmin) / (xmax - xmin)) * (GW - L - Rr);
  const Y = (v: number) => GH - B - (v / ymax) * (GH - B - T);
  const d = samples.map((s, i) => `${i ? 'L' : 'M'}${X(s).toFixed(1)},${Y(fn(s)).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${GW} ${GH}`} className="w-full h-auto" role="img" aria-label={`Gráfica de ${yl} frente a ${xl}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1={L} y1={Y((ymax * i) / 4)} x2={GW - Rr} y2={Y((ymax * i) / 4)} stroke="#e2e8f0" />
          <text x={L - 6} y={Y((ymax * i) / 4) + 4} textAnchor="end" fontSize="10.5" fill="#64748b">{fmt((ymax * i) / 4)}</text>
          <text x={X(xmin + ((xmax - xmin) * i) / 4)} y={GH - B + 16} textAnchor="middle" fontSize="10.5" fill="#64748b">{fmt(xmin + ((xmax - xmin) * i) / 4)}</text>
        </g>
      ))}
      <line x1={L} y1={GH - B} x2={GW - Rr} y2={GH - B} stroke="#475569" strokeWidth={1.4} />
      <line x1={L} y1={T} x2={L} y2={GH - B} stroke="#475569" strokeWidth={1.4} />
      <text x={(L + GW - Rr) / 2} y={GH - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">{xl}</text>
      <text x={12} y={GH / 2 - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155" transform={`rotate(-90 12 ${GH / 2 - 10})`}>{yl}</text>
      <path d={d} fill="none" stroke={BLUE} strokeWidth={3} strokeLinecap="round" />
      <line x1={X(x)} y1={Y(y)} x2={X(x)} y2={GH - B} stroke="#94a3b8" strokeDasharray="4 4" />
      <line x1={L} y1={Y(y)} x2={X(x)} y2={Y(y)} stroke="#94a3b8" strokeDasharray="4 4" />
      <circle cx={X(x)} cy={Y(y)} r={7} fill="#0f172a" stroke="#fff" strokeWidth={2} />
    </svg>
  );
}

export default function GasSimulator() {
  const [mode, setMode] = useState<Mode>('boyle');
  const [n, setN] = useState(1);
  const [T, setT] = useState(300);
  const [Vin, setVin] = useState(10);
  const [Pin, setPin] = useState(2);
  const [, setFrame] = useState(0);

  const sim = useRef<{ parts: Part[]; h: number; rate: number }>({ parts: [], h: 150, rate: 0 });
  const par = useRef({ N: 40, T: 300, hT: 150 });

  const outP = mode === 'boyle' || mode === 'gay';
  const V = outP ? Vin : (n * R * T) / Pin;
  const P = outP ? (n * R * T) / Vin : Pin;
  const N = Math.max(3, Math.round(n * 40));
  const hT = clamp((HMAX * V) / VMAX, 22, HMAX);
  par.current = { N, T, hT };

  useEffect(() => {
    const s = sim.current;
    if (s.parts.length === 0) {
      s.h = par.current.hT;
      s.parts = Array.from({ length: MAXN }, () => {
        const a = Math.random() * 2 * Math.PI;
        return {
          x: XL + 10 + Math.random() * (XR - XL - 20),
          y: BOTTOM - 10 - Math.random() * Math.max(4, s.h - 20),
          dx: Math.cos(a), dy: Math.sin(a), f: 0.55 + Math.random() * 0.9,
        };
      });
    }
    let raf = 0;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;
      const { N: cnt, T: temp, hT: target } = par.current;
      s.h += (target - s.h) * Math.min(1, dt * 7);
      const top = BOTTOM - s.h;
      const v0 = 9 * Math.sqrt(temp);
      const rad = 5;
      let hits = 0;
      for (let i = 0; i < cnt; i++) {
        const p = s.parts[i];
        p.x += p.dx * p.f * v0 * dt;
        p.y += p.dy * p.f * v0 * dt;
        if (p.x < XL + rad) { p.x = XL + rad; p.dx = Math.abs(p.dx); hits++; }
        else if (p.x > XR - rad) { p.x = XR - rad; p.dx = -Math.abs(p.dx); hits++; }
        if (p.y < top + rad) { p.y = top + rad; p.dy = Math.abs(p.dy); hits++; }
        else if (p.y > BOTTOM - rad) { p.y = BOTTOM - rad; p.dy = -Math.abs(p.dy); hits++; }
      }
      if (dt > 0) s.rate += (hits / dt - s.rate) * Math.min(1, dt * 2);
      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const changeMode = (m: Mode) => {
    setMode(m);
    if (m === 'boyle') { setN(1); setT(300); setVin(10); }
    if (m === 'charles') { setN(1); setT(200); setPin(2); }
    if (m === 'gay') { setN(1); setT(300); setVin(5); }
    if (m === 'avogadro') { setN(0.5); setT(273); setPin(1); }
  };

  const s = sim.current;
  const top = BOTTOM - s.h;
  const hue = Math.round(220 - ((T - 100) / 500) * 220);
  const col = `hsl(${hue} 85% 50%)`;
  const info = INFO[mode];
  const constant = mode === 'boyle' ? P * V : mode === 'charles' ? V / T : mode === 'gay' ? P / T : V / n;

  const graph =
    mode === 'boyle' ? { xmin: 0.5, xmax: 30, fn: (x: number) => (n * R * T) / x, x: Vin, y: P, xl: 'V (L)', yl: 'P (atm)' }
    : mode === 'charles' ? { xmin: 0, xmax: 600, fn: (x: number) => (n * R * x) / Pin, x: T, y: V, xl: 'T (K)', yl: 'V (L)' }
    : mode === 'gay' ? { xmin: 0, xmax: 600, fn: (x: number) => (n * R * x) / Vin, x: T, y: P, xl: 'T (K)', yl: 'P (atm)' }
    : { xmin: 0, xmax: 2, fn: (x: number) => (x * R * T) / Pin, x: n, y: V, xl: 'n (mol)', yl: 'V (L)' };

  const challenges: Challenge[] = [
    { id: 'boyle10', title: 'Comprimir hasta 10 atm', text: 'En la ley de Boyle, con 1 mol a 300 K, comprime el gas hasta que la presión sea de unos 10 atm (±1).', hint: 'P = nRT/V. Para P = 10 atm necesitas V ≈ 2,5 L.', solved: mode === 'boyle' && Math.abs(n - 1) < 0.06 && Math.abs(T - 300) < 3 && Math.abs(P - 10) <= 1, live: `P = ${fmt(P)} atm` },
    { id: 'charles10', title: 'Calentar hasta 10 L', text: 'En Charles, con 1 mol a 2 atm, calienta el gas hasta que ocupe 10 L (±0,5).', hint: 'V = nRT/P → T = PV/(nR) ≈ 244 K.', solved: mode === 'charles' && Math.abs(n - 1) < 0.06 && Math.abs(Pin - 2) < 0.06 && Math.abs(V - 10) <= 0.5, live: `V = ${fmt(V)} L` },
    { id: 'gay5', title: 'Presión a volumen fijo', text: 'En Gay-Lussac, con 1 mol en 5 L, calienta hasta que la presión sea de 5 atm (±0,3).', hint: 'P = nRT/V → T = PV/(nR) ≈ 305 K.', solved: mode === 'gay' && Math.abs(n - 1) < 0.06 && Math.abs(Vin - 5) < 0.3 && Math.abs(P - 5) <= 0.3, live: `P = ${fmt(P)} atm` },
    { id: 'molar', title: 'El volumen molar', text: 'En Avogadro, a 1 atm y 273 K, añade gas hasta tener 1 mol y comprueba que ocupa unos 22,4 L.', hint: 'Pon P = 1 atm, T = 273 K y n = 1 mol.', solved: mode === 'avogadro' && Math.abs(Pin - 1) < 0.06 && Math.abs(T - 273) <= 1.5 && Math.abs(V - 22.4) <= 1, live: `V = ${fmt(V)} L` },
    { id: 'highp', title: 'Alta presión, poco calor', text: 'En Boyle, consigue una presión de al menos 20 atm sin superar los 400 K.', hint: 'Sube n y reduce mucho el volumen: P = nRT/V.', solved: mode === 'boyle' && P >= 20 && T <= 400, live: `P = ${fmt(P)} atm, T = ${fmt(T)} K` },
  ];

  const Tag = ({ children }: { children: string }) => <span className="ml-1 text-[11px] font-semibold text-slate-500">({children})</span>;

  return (
    <div className="space-y-8">
      <Tabs value={mode} onChange={changeMode} items={MODES} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-xl select-none" role="img" aria-label="Partículas de gas en un recipiente con émbolo">
            <rect width={W} height={H} fill="#f8fafc" />
            <rect x={XL} y={top} width={XR - XL} height={BOTTOM - top} fill={`hsl(${hue} 90% 96%)`} />
            {s.parts.slice(0, N).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5} fill={col} stroke="#fff" strokeWidth={0.8} />)}
            <path d={`M${XL},${top} V${BOTTOM} H${XR} V${top}`} fill="none" stroke="#334155" strokeWidth={5} strokeLinejoin="round" />
            <rect x={XL - 4} y={top - 12} width={XR - XL + 8} height={12} rx={3} fill="#64748b" />
            {top - 12 > 30 && <rect x={(XL + XR) / 2 - 5} y={24} width={10} height={top - 36} fill="#94a3b8" />}
            <rect x={(XL + XR) / 2 - 34} y={12} width={68} height={14} rx={5} fill="#475569" />

            {/* Termómetro */}
            <rect x={18} y={50} width={14} height={280} rx={7} fill="#e2e8f0" stroke="#94a3b8" />
            <rect x={21} y={330 - (280 * T) / 600} width={8} height={(280 * T) / 600} fill="#dc2626" />
            <circle cx={25} cy={340} r={11} fill="#dc2626" stroke="#fff" strokeWidth={2} />
            <text x={25} y={372} textAnchor="middle" fontSize="11" fontWeight="800" fill="#334155">{fmt(T)} K</text>

            <text x={(XL + XR) / 2} y={BOTTOM + 24} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">V = {fmt(V)} L</text>
          </svg>
          {V > VMAX && <p className="text-xs font-semibold text-amber-700 px-2">Fuera de escala: el émbolo se dibuja en su tope (V &gt; {VMAX} L).</p>}
          <div className="px-2 pt-2 space-y-1">
            <p className="text-sm font-semibold text-slate-700">Choques con las paredes: <span style={{ color: BLUE }}>{Math.round(s.rate)}</span> por segundo <span className="text-xs font-normal text-slate-500">(simulación)</span></p>
            <p className="text-[11px] text-slate-500">Más choques y más fuertes = más presión. Las partículas son {N} (proporcional a n) y su velocidad crece con √T.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <p className="text-xs font-bold text-slate-500">Constantes: {info.fixed} · Variable: {info.variable}</p>
            {mode !== 'charles' && mode !== 'avogadro' ? null : null}
            <Slider label="n" value={n} onChange={setN} min={0.1} max={2} step={0.05} unit="mol" color={BLUE} />
            <Slider label="T" value={T} onChange={setT} min={100} max={600} step={1} unit="K" color={BLUE} />
            {(mode === 'boyle' || mode === 'gay') && <Slider label="V" value={Vin} onChange={setVin} min={1} max={30} step={0.5} unit="L" color={BLUE} />}
            {(mode === 'charles' || mode === 'avogadro') && <Slider label="P" value={Pin} onChange={setPin} min={0.5} max={5} step={0.1} unit="atm" color={BLUE} />}
            <p className="text-xs text-slate-500">{fmt(T)} K = {fmt(T - 273.15)} °C</p>
          </div>

          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            <p className="text-base"><MathText text="$PV = nRT$" /></p>
            <div className="overflow-x-auto"><MathText text={`$${fmt(P)} \\cdot ${fmt(V)} = ${fmt(n)} \\cdot 0{,}082 \\cdot ${fmt(T)}$`} /></div>
            <p><span className="font-bold text-slate-900">Presión: </span><span style={{ color: BLUE }} className="font-black">{fmt(P)} atm</span> · <span className="font-bold text-slate-900">Volumen: </span>{fmt(V)} L</p>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${clamp((P / 30) * 100, 2, 100)}%`, background: BLUE }} /></div>
            <p className="pt-2 border-t border-slate-100"><MathText text={`$${info.tex}$`} /></p>
            <p className="font-semibold" style={{ color: BLUE }}><MathText text={`$${info.constLabel} = ${fmt(constant)}$`} /> <span className="text-xs font-normal text-slate-500">(constante en esta ley)</span></p>
          </div>

          <div className={`${CARD} sm:p-4`}>
            <p className="text-sm font-black text-slate-900 mb-1">Gráfica <Tag>{mode === 'charles' || mode === 'gay' ? 'prolongada hasta 0 K' : 'isoterma'}</Tag></p>
            <Graph {...graph} />
          </div>
        </div>
      </div>

      <ChallengePanel simId="gases" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}