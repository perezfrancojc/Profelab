'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Mode = 'boyle' | 'charles' | 'gay' | 'avogadro';
type VarK = 'n' | 'T' | 'V' | 'P';
type Role = 'fixed' | 'vary' | 'result';
type Part = { x: number; y: number; dx: number; dy: number; f: number };
type Rec = { x: number; y: number; c: number };

const R = 0.082057; // atm·L/(mol·K)
const W = 380, H = 380, BOTTOM = 352, HMAX = 300, VMAX = 30, XL = 56, XR = 340, MAXN = 80;

const MODES: { id: Mode; label: string }[] = [
  { id: 'boyle', label: 'Boyle · T constante' },
  { id: 'charles', label: 'Charles · P constante' },
  { id: 'gay', label: 'Gay-Lussac · V constante' },
  { id: 'avogadro', label: 'Avogadro · P y T constantes' },
];

const VARS: Record<VarK, { name: string; tex: string; unit: string }> = {
  n: { name: 'Cantidad de gas', tex: 'n', unit: 'mol' },
  T: { name: 'Temperatura', tex: 'T', unit: 'K' },
  V: { name: 'Volumen', tex: 'V', unit: 'L' },
  P: { name: 'Presión', tex: 'P', unit: 'atm' },
};

const ROLES: Record<Mode, Record<VarK, Role>> = {
  boyle: { n: 'fixed', T: 'fixed', V: 'vary', P: 'result' },
  charles: { n: 'fixed', T: 'vary', V: 'result', P: 'fixed' },
  gay: { n: 'fixed', T: 'vary', V: 'fixed', P: 'result' },
  avogadro: { n: 'vary', T: 'fixed', V: 'result', P: 'fixed' },
};

const INFO: Record<Mode, {
  title: string; law: string; tex: string; constTex: string; relation: string;
  steps: string[]; observe: string; xv: VarK; yv: VarK;
}> = {
  boyle: {
    title: 'Ley de Boyle', xv: 'V', yv: 'P', tex: 'P_1V_1 = P_2V_2', constTex: 'P \\cdot V',
    law: 'A temperatura constante, la presión de una cantidad fija de gas es inversamente proporcional a su volumen.',
    relation: 'Inversamente proporcionales: si el volumen se reduce a la mitad, la presión se duplica.',
    steps: [
      'Fíjate en que n y T están bloqueadas: no cambian en este experimento.',
      'Mueve el deslizador del volumen V. El émbolo sube o baja.',
      'Mira cómo la presión P cambia sola y cuenta los choques con las paredes.',
      'Pulsa «Anotar medida» con varios volúmenes y comprueba en la tabla que P·V siempre da lo mismo.',
    ],
    observe: 'P·V es constante. Al comprimir, las partículas recorren menos distancia entre choques y golpean las paredes más veces: sube la presión.',
  },
  charles: {
    title: 'Ley de Charles', xv: 'T', yv: 'V', tex: '\\frac{V_1}{T_1} = \\frac{V_2}{T_2}', constTex: 'V / T',
    law: 'A presión constante, el volumen de una cantidad fija de gas es directamente proporcional a su temperatura absoluta (en kelvin).',
    relation: 'Directamente proporcionales: si la temperatura en kelvin se duplica, el volumen se duplica.',
    steps: [
      'n y la presión P están bloqueadas: el émbolo es libre y mantiene siempre la misma presión.',
      'Sube o baja la temperatura T con el deslizador.',
      'Observa que el émbolo se mueve solo: ese cambio es el volumen V.',
      'Anota varias medidas: V/T da siempre el mismo valor. Usa siempre kelvin, nunca °C.',
    ],
    observe: 'V/T es constante. Al calentar, las partículas van más rápido, empujan más fuerte y el émbolo sube hasta que la presión vuelve a igualarse.',
  },
  gay: {
    title: 'Ley de Gay-Lussac', xv: 'T', yv: 'P', tex: '\\frac{P_1}{T_1} = \\frac{P_2}{T_2}', constTex: 'P / T',
    law: 'A volumen constante, la presión de una cantidad fija de gas es directamente proporcional a su temperatura absoluta.',
    relation: 'Directamente proporcionales: si la temperatura en kelvin se duplica, la presión se duplica.',
    steps: [
      'n y el volumen V están bloqueados: el recipiente es rígido y el émbolo no se mueve.',
      'Sube la temperatura T con el deslizador.',
      'Observa cómo la presión P aumenta sola y cómo crece el número de choques por segundo.',
      'Anota varias medidas: P/T da siempre el mismo valor.',
    ],
    observe: 'P/T es constante. Más temperatura significa partículas más rápidas, con choques más frecuentes y más fuertes: más presión.',
  },
  avogadro: {
    title: 'Ley de Avogadro', xv: 'n', yv: 'V', tex: '\\frac{V_1}{n_1} = \\frac{V_2}{n_2}', constTex: 'V / n',
    law: 'A presión y temperatura constantes, el volumen de un gas es directamente proporcional a la cantidad de gas (número de moles).',
    relation: 'Directamente proporcionales: el doble de moléculas ocupa el doble de volumen.',
    steps: [
      'La presión P y la temperatura T están bloqueadas.',
      'Cambia la cantidad de gas n: verás más o menos partículas dentro.',
      'El émbolo se ajusta solo para mantener la presión: ese cambio es el volumen V.',
      'Anota varias medidas: V/n es constante. Con 1 atm y 273 K, 1 mol ocupa 22,4 L.',
    ],
    observe: 'V/n es constante: el volumen no depende del tipo de gas, solo de cuántas partículas hay (a la misma P y T).',
  },
};

const RANGE: Record<'n' | 'T' | 'V', { min: number; max: number; step: number }> = {
  n: { min: 0.1, max: 2, step: 0.05 },
  T: { min: 100, max: 600, step: 1 },
  V: { min: 1, max: 30, step: 0.5 },
};

const QUESTIONS = [
  { q: 'Boyle: reduce el volumen a la mitad. ¿Qué le pasa a la presión y a los choques con las paredes?', a: 'La presión se duplica: P·V es constante. Las partículas golpean las paredes el doble de veces por segundo.' },
  { q: 'Charles: sube la temperatura a presión constante. ¿Por qué se expande el gas?', a: 'Las partículas van más rápido y empujan el émbolo con más fuerza; para que la presión no cambie, el volumen aumenta en proporción a T (V/T constante).' },
  { q: 'Gay-Lussac: duplica la temperatura en kelvin. ¿Y si la duplicas en °C?', a: 'Al duplicar los kelvin se duplica la presión. Duplicar los °C no la duplica (de 27 °C a 54 °C solo sube un 9 %): por eso las leyes exigen kelvin.' },
  { q: 'Avogadro: con 1 atm y 273 K, ¿cuántos litros ocupa 1 mol?', a: 'Unos 22,4 L: es el volumen molar en condiciones normales. Cualquier gas ideal ocupa lo mismo con el mismo número de moles.' },
  { q: 'En la gráfica de Charles la recta llega a V = 0 en T = 0 K. ¿Desaparece el gas?', a: 'No: es una extrapolación. Los gases reales se licúan antes. Pero esa intersección sirvió para definir el cero absoluto (−273,15 °C).' },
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

function Badge({ role }: { role: Role }) {
  if (role === 'fixed') return <span className="text-[10px] font-black uppercase tracking-wide rounded-full bg-slate-200 text-slate-700 px-2 py-0.5">🔒 Constante</span>;
  if (role === 'vary') return <span className="text-[10px] font-black uppercase tracking-wide rounded-full text-white px-2 py-0.5" style={{ background: BLUE }}>🎚 Lo cambias tú</span>;
  return <span className="text-[10px] font-black uppercase tracking-wide rounded-full bg-amber-100 text-amber-800 px-2 py-0.5">📈 Resultado</span>;
}

export default function GasSimulator() {
  const [mode, setMode] = useState<Mode>('boyle');
  const [n, setN] = useState(1);
  const [T, setT] = useState(300);
  const [Vin, setVin] = useState(10);
  const [Pin, setPin] = useState(2);
  const [recs, setRecs] = useState<Rec[]>([]);
  const [, setFrame] = useState(0);

  const sim = useRef<{ parts: Part[]; h: number; rate: number }>({ parts: [], h: 150, rate: 0 });
  const par = useRef({ N: 40, T: 300, hT: 150 });

  const outP = mode === 'boyle' || mode === 'gay';
  const V = outP ? Vin : (n * R * T) / Pin;
  const P = outP ? (n * R * T) / Vin : Pin;
  const vals: Record<VarK, number> = { n, T, V, P };
  const N = Math.max(3, Math.round(n * 40));
  const hT = clamp((HMAX * V) / VMAX, 22, HMAX);
  par.current = { N, T, hT };

  const info = INFO[mode];
  const roles = ROLES[mode];

  useEffect(() => {
    const s = sim.current;
    if (s.parts.length === 0) {
      s.h = par.current.hT;
      s.parts = Array.from({ length: MAXN }, () => {
        const a = Math.random() * 2 * Math.PI;
        return { x: XL + 10 + Math.random() * (XR - XL - 20), y: BOTTOM - 10 - Math.random() * Math.max(4, s.h - 20), dx: Math.cos(a), dy: Math.sin(a), f: 0.55 + Math.random() * 0.9 };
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
    setRecs([]);
    if (m === 'boyle') { setN(1); setT(300); setVin(10); }
    if (m === 'charles') { setN(1); setT(200); setPin(2); }
    if (m === 'gay') { setN(1); setT(300); setVin(5); }
    if (m === 'avogadro') { setN(0.5); setT(273); setPin(1); }
  };

  const setters: Record<'n' | 'T' | 'V', (v: number) => void> = { n: setN, T: setT, V: setVin };

  const constOf = (x: number, y: number) => (mode === 'boyle' ? x * y : y / x);
  const record = () => setRecs((r) => [...r.slice(-7), { x: vals[info.xv], y: vals[info.yv], c: constOf(vals[info.xv], vals[info.yv]) }]);

  const s = sim.current;
  const top = BOTTOM - s.h;
  const hue = Math.round(220 - ((T - 100) / 500) * 220);
  const col = `hsl(${hue} 85% 50%)`;
  const constant = constOf(vals[info.xv], vals[info.yv]);

  const graph =
    mode === 'boyle' ? { xmin: 0.5, xmax: 30, fn: (x: number) => (n * R * T) / x, x: Vin, y: P, xl: 'V (L)', yl: 'P (atm)' }
    : mode === 'charles' ? { xmin: 0, xmax: 600, fn: (x: number) => (n * R * x) / Pin, x: T, y: V, xl: 'T (K)', yl: 'V (L)' }
    : mode === 'gay' ? { xmin: 0, xmax: 600, fn: (x: number) => (n * R * x) / Vin, x: T, y: P, xl: 'T (K)', yl: 'P (atm)' }
    : { xmin: 0, xmax: 2, fn: (x: number) => (x * R * T) / Pin, x: n, y: V, xl: 'n (mol)', yl: 'V (L)' };

  const fixedNames = (Object.keys(roles) as VarK[]).filter((k) => roles[k] === 'fixed').map((k) => VARS[k].name.toLowerCase());
  const varyK = (Object.keys(roles) as VarK[]).find((k) => roles[k] === 'vary') as VarK;
  const resK = (Object.keys(roles) as VarK[]).find((k) => roles[k] === 'result') as VarK;

  const spread = recs.length >= 3 ? (Math.max(...recs.map((r) => r.c)) - Math.min(...recs.map((r) => r.c))) / (recs.reduce((a, r) => a + r.c, 0) / recs.length) : null;

  const challenges: Challenge[] = [
    { id: 'boyle10', title: 'Comprimir hasta 10 atm', text: 'En la ley de Boyle, comprime el gas hasta que la presión sea de unos 10 atm (±1).', hint: 'P = nRT/V con n = 1 y T = 300 K. Para P = 10 atm necesitas V ≈ 2,5 L.', solved: mode === 'boyle' && Math.abs(P - 10) <= 1, live: `P = ${fmt(P)} atm` },
    { id: 'charles10', title: 'Calentar hasta 10 L', text: 'En Charles, calienta el gas hasta que ocupe 10 L (±0,5).', hint: 'Con P = 2 atm y n = 1: T = PV/(nR) ≈ 244 K.', solved: mode === 'charles' && Math.abs(V - 10) <= 0.5, live: `V = ${fmt(V)} L` },
    { id: 'gay5', title: 'Presión a volumen fijo', text: 'En Gay-Lussac, calienta hasta que la presión sea de 5 atm (±0,3).', hint: 'Con V = 5 L y n = 1: T = PV/(nR) ≈ 305 K.', solved: mode === 'gay' && Math.abs(P - 5) <= 0.3, live: `P = ${fmt(P)} atm` },
    { id: 'molar', title: 'El volumen molar', text: 'En Avogadro, añade gas hasta tener 1 mol y comprueba que ocupa unos 22,4 L.', hint: 'Con 1 atm y 273 K, 1 mol ocupa 22,4 L. Pon n = 1.', solved: mode === 'avogadro' && Math.abs(V - 22.4) <= 1, live: `V = ${fmt(V)} L` },
    { id: 'highp', title: 'Alta presión', text: 'En Boyle, consigue una presión de al menos 20 atm.', hint: 'Reduce el volumen todo lo que puedas: con T = 300 K, V = 1 L da casi 25 atm.', solved: mode === 'boyle' && P >= 20, live: `P = ${fmt(P)} atm` },
    { id: 'table', title: 'Demuestra la constante', text: 'Anota 4 medidas distintas en la tabla y comprueba que la constante de la ley casi no varía.', hint: 'Mueve el deslizador azul entre medida y medida y pulsa «Anotar medida».', solved: recs.length >= 4 && spread !== null && spread < 0.03, live: `${recs.length} medidas anotadas` },
  ];

  const headers = { boyle: ['V (L)', 'P (atm)', 'P · V'], charles: ['T (K)', 'V (L)', 'V / T'], gay: ['T (K)', 'P (atm)', 'P / T'], avogadro: ['n (mol)', 'V (L)', 'V / n'] }[mode];

  return (
    <div className="space-y-8">
      <Tabs value={mode} onChange={changeMode} items={MODES} />

      <div className={`${CARD} space-y-3`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-lg font-black text-slate-900">{info.title}</p>
          <span className="text-base"><MathText text={`$${info.tex}$`} /></span>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">{info.law}</p>
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div className="rounded-xl bg-slate-100 p-3"><p className="text-[11px] font-black uppercase text-slate-500">Se mantiene constante</p><p className="font-bold text-slate-800 capitalize">{fixedNames.join(' y ')}</p></div>
          <div className="rounded-xl p-3 text-white" style={{ background: BLUE }}><p className="text-[11px] font-black uppercase text-white/80">Tú modificas</p><p className="font-bold">{VARS[varyK].name.toLowerCase()}</p></div>
          <div className="rounded-xl bg-amber-100 p-3"><p className="text-[11px] font-black uppercase text-amber-800/80">Observa cómo cambia</p><p className="font-bold text-amber-900">{VARS[resK].name.toLowerCase()}</p></div>
        </div>
        <p className="text-sm font-semibold" style={{ color: BLUE }}>{info.relation}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-xl select-none" role="img" aria-label="Partículas de gas en un recipiente con émbolo">
            <rect width={W} height={H} fill="#f8fafc" />
            <rect x={XL} y={top} width={XR - XL} height={BOTTOM - top} fill={`hsl(${hue} 90% 96%)`} />
            {s.parts.slice(0, N).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5} fill={col} stroke="#fff" strokeWidth={0.8} />)}
            <path d={`M${XL},${top} V${BOTTOM} H${XR} V${top}`} fill="none" stroke="#334155" strokeWidth={5} strokeLinejoin="round" />
            <rect x={XL - 4} y={top - 12} width={XR - XL + 8} height={12} rx={3} fill="#64748b" />
            {top - 12 > 30 && <rect x={(XL + XR) / 2 - 5} y={24} width={10} height={top - 36} fill="#94a3b8" />}
            <rect x={(XL + XR) / 2 - 34} y={12} width={68} height={14} rx={5} fill="#475569" />

            <rect x={18} y={50} width={14} height={280} rx={7} fill="#e2e8f0" stroke="#94a3b8" />
            <rect x={21} y={330 - (280 * T) / 600} width={8} height={(280 * T) / 600} fill="#dc2626" />
            <circle cx={25} cy={340} r={11} fill="#dc2626" stroke="#fff" strokeWidth={2} />
            <text x={25} y={372} textAnchor="middle" fontSize="11" fontWeight="800" fill="#334155">{fmt(T)} K</text>
            <text x={(XL + XR) / 2} y={BOTTOM + 24} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">V = {fmt(V)} L</text>
            {roles.V === 'fixed' && <text x={XR} y={BOTTOM + 24} textAnchor="end" fontSize="11" fontWeight="800" fill="#64748b">🔒 rígido</text>}
          </svg>
          {V > VMAX && <p className="text-xs font-semibold text-amber-700 px-2">Fuera de escala: el émbolo se dibuja en su tope (V &gt; {VMAX} L).</p>}
          <div className="px-2 pt-2 space-y-1">
            <p className="text-sm font-semibold text-slate-700">Choques con las paredes: <span style={{ color: BLUE }}>{Math.round(s.rate)}</span> por segundo <span className="text-xs font-normal text-slate-500">(simulación)</span></p>
            <p className="text-[11px] text-slate-500">Hay {N} partículas (proporcional a n) y su velocidad crece con √T. Más choques y más fuertes = más presión.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-3`}>
            <p className="text-sm font-black text-slate-900">Las cuatro variables</p>
            {(['n', 'T', 'V', 'P'] as VarK[]).map((k) => {
              const role = roles[k];
              const meta = VARS[k];
              return (
                <div key={k} className={`rounded-xl border p-3 ${role === 'vary' ? 'border-blue-300 bg-blue-50/60' : role === 'result' ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-slate-50/70'}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-bold text-slate-800">{meta.name} <MathText text={`$${meta.tex}$`} /></span>
                    <Badge role={role} />
                  </div>
                  {role === 'vary' ? (
                    <Slider label={meta.tex} value={vals[k]} onChange={setters[k as 'n' | 'T' | 'V']} unit={meta.unit} color={BLUE} {...RANGE[k as 'n' | 'T' | 'V']} />
                  ) : (
                    <p className={`text-lg font-black tabular-nums ${role === 'result' ? 'text-amber-800' : 'text-slate-500'}`}>{fmt(vals[k])} <span className="text-sm font-semibold">{meta.unit}</span></p>
                  )}
                </div>
              );
            })}
            <p className="text-xs text-slate-500">{fmt(T)} K = {fmt(T - 273.15)} °C</p>
          </div>

          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            <p className="text-base"><MathText text="$PV = nRT$" /></p>
            <div className="overflow-x-auto"><MathText text={`$${fmt(P)} \\cdot ${fmt(V)} = ${fmt(n)} \\cdot 0{,}082 \\cdot ${fmt(T)}$`} /></div>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${clamp((P / 30) * 100, 2, 100)}%`, background: BLUE }} /></div>
            <p className="pt-2 border-t border-slate-100 font-semibold" style={{ color: BLUE }}><MathText text={`$${info.constTex} = ${fmt(constant)}$`} /> <span className="text-xs font-normal text-slate-500">(constante en esta ley)</span></p>
          </div>

          <div className={`${CARD} sm:p-4`}>
            <p className="text-sm font-black text-slate-900 mb-1">Gráfica {mode === 'charles' || mode === 'gay' ? '(prolongada hasta 0 K)' : mode === 'boyle' ? '(isoterma)' : ''}</p>
            <Graph {...graph} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className={`${CARD} space-y-3`}>
          <p className="text-sm font-black text-slate-900">Experimento guiado</p>
          <ol className="space-y-2">
            {info.steps.map((st, i) => (
              <li key={i} className="flex gap-3 text-sm text-slate-700 leading-relaxed">
                <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full text-white text-xs font-bold flex items-center justify-center" style={{ background: BLUE }}>{i + 1}</span>
                {st}
              </li>
            ))}
          </ol>
          <p className="text-sm rounded-xl bg-slate-50 p-3 text-slate-700 leading-relaxed"><b className="text-slate-900">Qué debes observar: </b>{info.observe}</p>
        </div>

        <div className={`${CARD} space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-black text-slate-900">Tabla de medidas</p>
            <div className="flex gap-2">
              <button type="button" onClick={record} className="text-white font-bold text-xs px-3 py-2 rounded-lg transition hover:opacity-90" style={{ backgroundColor: BLUE }}>Anotar medida</button>
              {recs.length > 0 && <button type="button" onClick={() => setRecs([])} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs px-3 py-2 rounded-lg transition">Borrar</button>}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs"><tr>{headers.map((h, i) => <th key={h} className={`px-3 py-1.5 font-bold ${i ? 'text-right' : 'text-left'}`} style={i === 2 ? { color: BLUE } : undefined}>{h}</th>)}</tr></thead>
              <tbody>
                {recs.length === 0 && <tr><td colSpan={3} className="px-3 py-3 text-xs text-slate-500">Cambia la variable azul y pulsa «Anotar medida» varias veces.</td></tr>}
                {recs.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 tabular-nums"><td className="px-3 py-1.5">{fmt(r.x)}</td><td className="px-3 py-1.5 text-right">{fmt(r.y)}</td><td className="px-3 py-1.5 text-right font-bold" style={{ color: BLUE }}>{fmt(r.c)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {spread !== null && (
            <p className={`text-sm font-bold rounded-xl px-3 py-2 ${spread < 0.03 ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}>
              {spread < 0.03 ? `¡La constante se mantiene! (${info.constTex.replace('\\cdot', '·')} ≈ ${fmt(constant)})` : 'Las medidas no coinciden: ¿has cambiado alguna variable bloqueada?'}
            </p>
          )}
        </div>
      </div>

      <ChallengePanel simId="gases" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}