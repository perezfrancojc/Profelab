'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Tab = 'block' | 'pair' | 'pulley';
type Mode = 'atwood' | 'table';

const G = 9.8;
const TP = 0.5, TEND = 4; // empujón y duración de la escena de patinadores
const DMAX = 1.6; // recorrido máximo en poleas (m)

function blockForces(m: number, F: number, th: number, mu: number, v: number) {
  const r = (th * Math.PI) / 180;
  const N = m * G * Math.cos(r), Pp = m * G * Math.sin(r);
  const drive = F - Pp;
  const fsMax = 1.25 * mu * N, fk = mu * N;
  let fr: number, isStatic = false;
  if (Math.abs(v) < 1e-9) {
    if (Math.abs(drive) <= fsMax + 1e-9) { fr = -drive; isStatic = true; }
    else fr = -Math.sign(drive) * fk;
  } else fr = -Math.sign(v) * fk;
  return { N, Pp, drive, fr, isStatic, fsMax, fk, a: (drive + fr) / m };
}

function Arrow({ x, y, ux, uy, len, color, w = 4, label, rot = 0, dash }: { x: number; y: number; ux: number; uy: number; len: number; color: string; w?: number; label?: string; rot?: number; dash?: boolean }) {
  if (len < 3) return null;
  const ex = x + ux * len, ey = y + uy * len, tx = ex + ux * 16, ty = ey + uy * 16 + 4;
  return (
    <g stroke={color} fill={color} strokeLinecap="round">
      <line x1={x} y1={y} x2={ex - ux * 8} y2={ey - uy * 8} strokeWidth={w} strokeDasharray={dash ? '6 5' : undefined} />
      <polygon points={`${ex},${ey} ${ex - ux * 14 - uy * 7},${ey - uy * 14 + ux * 7} ${ex - ux * 14 + uy * 7},${ey - uy * 14 - ux * 7}`} stroke="none" />
      {label && <text x={tx} y={ty} textAnchor="middle" fontSize="13" fontWeight="800" stroke="none" transform={`rotate(${rot} ${tx} ${ty - 4})`}>{label}</text>}
    </g>
  );
}

const kin = (m: number, F: number, t: number, sgn: number) => {
  const a = (sgn * F) / m;
  if (t <= TP) return { v: a * t, x: 0.5 * a * t * t };
  const v = a * TP;
  return { v, x: 0.5 * a * TP * TP + v * (t - TP) };
};

const QB = [
  { q: 'Aplica 10 N con μ = 0,3 y m = 5 kg. ¿Se mueve? ¿Qué vale el rozamiento?', a: 'No se mueve: el rozamiento estático máximo es 1,25·0,3·49 ≈ 18 N, mayor que 10 N. El rozamiento estático se ajusta y vale exactamente 10 N, en sentido contrario a la fuerza (ΣF = 0 y a = 0).' },
  { q: 'Dale un empujón con F = 0 y μ = 0. ¿Qué pasa? ¿Y con μ = 0,3?', a: 'Sin rozamiento ni fuerzas, sigue con velocidad constante: es la primera ley (inercia). Con rozamiento aparece una fuerza contraria al movimiento y el bloque frena hasta pararse.' },
  { q: '¿Cómo consigues velocidad constante con rozamiento y una fuerza aplicada?', a: 'Haciendo que la fuerza aplicada iguale al rozamiento cinético (F = μmg en horizontal): la fuerza neta es cero, a = 0 y el bloque sigue a velocidad constante. Constante no significa sin fuerzas, sino fuerzas equilibradas.' },
  { q: 'En el plano inclinado sin rozamiento, ¿qué aceleración tiene el bloque? ¿Depende de la masa?', a: 'a = g·sen θ, independiente de la masa. La componente del peso paralela al plano (mg·sen θ) es la única fuerza que lo acelera; la normal cancela la componente perpendicular.' },
  { q: '¿Por qué el rozamiento estático puede valer más de 0 y menos que su máximo?', a: 'Porque se adapta a la fuerza que intenta mover el bloque, hasta un máximo μs·N. Solo cuando la fuerza supera ese máximo empieza el movimiento y pasa a valer el rozamiento cinético, algo menor (μk·N).' },
];
const QP = [
  { q: 'Empuja con m₁ = m₂. ¿Qué fuerzas actúan sobre cada patinador? ¿Y las velocidades?', a: 'Sobre cada uno actúa la misma fuerza en módulo pero en sentido contrario (3.ª ley). Como las masas son iguales, salen con velocidades iguales y opuestas.' },
  { q: 'Si las fuerzas son iguales y opuestas, ¿por qué no se anulan?', a: 'Porque actúan sobre cuerpos distintos: la fuerza que hago sobre ti y la que tú haces sobre mí. Solo se anulan las fuerzas que actúan sobre el mismo cuerpo.' },
  { q: 'Pon m₁ = 90 kg y m₂ = 30 kg. ¿Quién sale con más velocidad y por qué?', a: 'El ligero, tres veces más rápido: a = F/m. La fuerza es la misma, pero la aceleración es inversamente proporcional a la masa.' },
  { q: '¿Qué vale la cantidad de movimiento total antes y después?', a: 'Cero antes y cero después: p = m₁v₁ + m₂v₂ = 0. Las fuerzas internas no cambian la cantidad de movimiento total del sistema.' },
];
const QU = [
  { q: 'Con m₁ = m₂ en Atwood, ¿qué ocurre y cuánto vale la tensión?', a: 'No se mueve (a = 0) y la tensión vale m·g, igual al peso de cada masa: las fuerzas sobre cada masa están equilibradas.' },
  { q: 'Cuando hay aceleración, ¿la tensión vale m₁g, m₂g o algo intermedio?', a: 'Algo intermedio: T = 2m₁m₂g/(m₁+m₂), que está entre m₁g y m₂g. La masa que baja es frenada por la tensión y la que sube es tirada hacia arriba por ella.' },
  { q: 'En la mesa sin rozamiento, ¿qué aceleración tiene el sistema?', a: 'a = m₂g/(m₁+m₂): la fuerza que acelera es solo el peso de la masa colgante, pero hay que mover las dos masas. Siempre es menor que g.' },
  { q: 'En la mesa, ¿cuándo no se mueve el sistema?', a: 'Cuando el peso colgante no supera al rozamiento máximo: m₂g ≤ μ·m₁g. Entonces la tensión vale m₂g y el rozamiento estático también.' },
];

export default function NewtonSimulator() {
  const [tab, setTab] = useState<Tab>('block');
  const [, setFrame] = useState(0);

  // Bloque
  const [m, setM] = useState(5);
  const [F, setF] = useState(30);
  const [th, setTh] = useState(0);
  const [mu, setMu] = useState(0.3);
  const [dec, setDec] = useState(false);
  const [paused, setPaused] = useState(false);
  const sim = useRef({ x: 0, v: 0, t: 0, hist: [] as { t: number; v: number; a: number }[], lastH: -1 });

  // Patinadores
  const [m1, setM1] = useState(60);
  const [m2, setM2] = useState(60);
  const [Fp, setFp] = useState(100);
  const pairT = useRef(0);
  const pairOn = useRef(false);

  // Poleas
  const [mode, setMode] = useState<Mode>('atwood');
  const [pa, setPa] = useState(2);
  const [pb, setPb] = useState(4);
  const [pmu, setPmu] = useState(0.2);
  const [speed, setSpeed] = useState(0.5);
  const pulT = useRef(0);

  const par = useRef({ tab, m, F, th, mu, paused, speed, mode, pa, pb, pmu });
  par.current = { tab, m, F, th, mu, paused, speed, mode, pa, pb, pmu };

  const pulleyAcc = (md: Mode, a1: number, a2: number, u: number) => {
    if (md === 'atwood') return { a: (Math.abs(a2 - a1) * G) / (a1 + a2), T: (2 * a1 * a2 * G) / (a1 + a2), fr: 0 };
    if (a2 * G > u * a1 * G) { const a = ((a2 - u * a1) * G) / (a1 + a2); return { a, T: a1 * (a + u * G), fr: u * a1 * G }; }
    return { a: 0, T: a2 * G, fr: a2 * G };
  };

  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const p = par.current;
      if (p.tab === 'block' && !p.paused) {
        const s = sim.current;
        const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
        for (let i = 0; i < n; i++) {
          const f = blockForces(p.m, p.F, p.th, p.mu, s.v);
          let nv = s.v + f.a * h;
          if (s.v !== 0 && Math.sign(nv) !== Math.sign(s.v)) nv = 0;
          if (f.isStatic) nv = 0;
          s.x += ((s.v + nv) / 2) * h; s.v = nv; s.t += h;
        }
        if (s.t - s.lastH >= 0.1) {
          s.lastH = s.t;
          const f = blockForces(p.m, p.F, p.th, p.mu, s.v);
          s.hist.push({ t: s.t, v: s.v, a: f.a });
          if (s.hist.length > 400) s.hist.shift();
        }
      }
      if (p.tab === 'pair' && pairOn.current) pairT.current = Math.min(TEND, pairT.current + dt * 0.8);
      if (p.tab === 'pulley') {
        const r = pulleyAcc(p.mode, p.pa, p.pb, p.pmu);
        pulT.current += dt * p.speed;
        const tEnd = r.a > 0 ? Math.sqrt((2 * DMAX) / r.a) : 0;
        if (r.a > 0 && pulT.current > tEnd + 1.2) pulT.current = 0;
      }
      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------------- Bloque ---------------- */
  const s = sim.current;
  const f = blockForces(m, F, th, mu, s.v);
  const sz = 40 + m * 1.6;
  const rad = (th * Math.PI) / 180;
  const off = (((s.x * 40) % 40) + 40) % 40;
  const wcx = 360 - (sz / 2) * Math.sin(rad), wcy = 250 - (sz / 2) * Math.cos(rad);
  const k = 0.9, cl = (x: number) => clamp(x * k, 0, 190);
  const GW = 360, GH = 190, GL = 40, GB = 30, GT = 14;
  const tEnd = Math.max(s.t, 10), tS = tEnd - 10;
  const win = s.hist.filter((h) => h.t >= tS);
  const vmax = Math.max(1, ...win.map((h) => Math.abs(h.v)), ...win.map((h) => Math.abs(h.a))) * 1.1;
  const gx = (t: number) => GL + ((t - tS) / 10) * (GW - GL - 10);
  const gy = (v: number) => GT + (1 - (v + vmax) / (2 * vmax)) * (GH - GT - GB);
  const pathOf = (key: 'v' | 'a') => win.map((h, i) => `${i ? 'L' : 'M'}${gx(h.t).toFixed(1)},${gy(h[key]).toFixed(1)}`).join(' ');
  const net = f.drive + f.fr;

  const chBlock: Challenge[] = [
    { id: 'rest', title: 'El rozamiento que sujeta', text: 'Aplica una fuerza de al menos 10 N en horizontal y comprueba que el bloque sigue sin moverse.', hint: 'Sube μ: el rozamiento estático máximo debe superar la fuerza aplicada.', solved: tab === 'block' && th === 0 && F >= 10 && f.isStatic && s.v === 0, live: f.isStatic ? `rozamiento estático = ${fmt(Math.abs(f.fr))} N` : 'el bloque se mueve' },
    { id: 'break', title: 'Romper el reposo', text: 'Consigue que el bloque se mueva en horizontal empujándolo con una fuerza.', hint: 'La fuerza debe superar μs·m·g (rozamiento estático máximo).', solved: tab === 'block' && th === 0 && F !== 0 && Math.abs(s.v) > 0.5, live: `v = ${fmt(s.v)} m/s` },
    { id: 'acc2', title: 'Aceleración de 2 m/s²', text: 'Con el bloque en movimiento en horizontal, consigue una aceleración de 2 m/s² (±0,1).', hint: 'a = (F − μmg)/m. Con m = 5 kg y μ = 0,3 prueba F ≈ 25 N.', solved: tab === 'block' && th === 0 && Math.abs(s.v) > 0 && Math.abs(f.a - 2) <= 0.1, live: `a = ${fmt(f.a)} m/s²` },
    { id: 'const', title: 'Velocidad constante', text: 'Mantén el bloque moviéndose a más de 1 m/s con aceleración casi nula y una fuerza aplicada.', hint: 'Pulsa «Empujón» y pon F = μmg (con m = 5 kg y μ = 0,2: F = 10 N).', solved: tab === 'block' && th === 0 && F !== 0 && Math.abs(s.v) > 1 && Math.abs(f.a) < 0.1, live: `v = ${fmt(s.v)} m/s, a = ${fmt(f.a)} m/s²` },
    { id: 'slide', title: 'Resbalar por el plano', text: 'Sin rozamiento ni fuerza aplicada, en un plano de 30° o más, deja que el bloque baje.', hint: 'Pon μ = 0, F = 0 y θ ≥ 30°.', solved: tab === 'block' && th >= 30 && mu === 0 && F === 0 && s.v < -0.5, live: `a = ${fmt(f.a)} m/s² (g·sen θ = ${fmt(G * Math.sin(rad))})` },
    { id: 'hold', title: 'El plano que no deja caer', text: 'En un plano de 20° o más, sin fuerza aplicada, consigue que el bloque se quede quieto por el rozamiento.', hint: 'Sube μ hasta que 1,25·μ ≥ tan θ.', solved: tab === 'block' && th >= 20 && F === 0 && mu > 0 && f.isStatic && s.v === 0, live: f.isStatic ? 'sujeto por el rozamiento' : 'resbala' },
  ];

  /* ---------------- Patinadores ---------------- */
  const t2 = pairT.current;
  const k1 = kin(m1, Fp, t2, -1), k2 = kin(m2, Fp, t2, 1);
  const e1 = kin(m1, Fp, TEND, -1), e2 = kin(m2, Fp, TEND, 1);
  const ext = Math.max(Math.abs(e1.x), Math.abs(e2.x)) + 1.6;
  const scp = clamp(300 / ext, 12, 60);
  const x1 = -0.7 + k1.x, x2 = 0.7 + k2.x;
  const pushing = pairOn.current && t2 < TP;
  const done = pairOn.current && t2 >= TP;
  const v1f = (-Fp * TP) / m1, v2f = (Fp * TP) / m2;
  const skater = (x: number, m: number, col: string, id: string) => {
    const h = 40 + m * 0.5, cx = 360 + x * scp;
    return (
      <g key={id}>
        <rect x={cx - 17} y={270 - h} width={34} height={h} rx={8} fill={col} stroke="#0f172a" strokeWidth={2} />
        <circle cx={cx} cy={270 - h - 14} r={13} fill="#fde68a" stroke="#0f172a" strokeWidth={2} />
        <text x={cx} y={270 - h / 2 + 5} textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{m}</text>
        <line x1={cx - 24} y1={272} x2={cx + 24} y2={272} stroke="#475569" strokeWidth={4} strokeLinecap="round" />
      </g>
    );
  };
  const chPair: Challenge[] = [
    { id: 'push', title: 'Primer empujón', text: 'Pulsa «Empujar» y deja que los patinadores salgan despedidos.', hint: 'Pulsa el botón y espera medio segundo.', solved: tab === 'pair' && done, live: done ? 'empujón dado' : 'sin empujar' },
    { id: 'eq', title: 'Velocidades iguales', text: 'Con masas iguales, comprueba que salen con la misma velocidad y en sentidos opuestos.', hint: 'Pon m₁ = m₂ y empuja.', solved: tab === 'pair' && done && m1 === m2, live: `v₁ = ${fmt(v1f)}, v₂ = ${fmt(v2f)} m/s` },
    { id: 'light', title: 'El ligero corre más', text: 'Haz que un patinador pese al menos el doble que el otro y comprueba quién sale más rápido.', hint: 'm₁ = 90 kg y m₂ = 30 kg: el de 30 kg sale 3 veces más rápido.', solved: tab === 'pair' && done && (m1 >= 2 * m2 || m2 >= 2 * m1), live: `|v₁| = ${fmt(Math.abs(v1f))}, |v₂| = ${fmt(Math.abs(v2f))} m/s` },
    { id: 'fast', title: 'Velocidad de 3 m/s', text: 'Consigue que uno de los patinadores salga a 3 m/s o más.', hint: 'v = F·0,5/m: fuerza alta y masa pequeña.', solved: tab === 'pair' && done && Math.max(Math.abs(v1f), Math.abs(v2f)) >= 3, live: `máx = ${fmt(Math.max(Math.abs(v1f), Math.abs(v2f)))} m/s` },
  ];

  /* ---------------- Poleas ---------------- */
  const pr = pulleyAcc(mode, pa, pb, pmu);
  const tEndP = pr.a > 0 ? Math.sqrt((2 * DMAX) / pr.a) : 0;
  const sP = pr.a > 0 ? Math.min(0.5 * pr.a * pulT.current * pulT.current, DMAX) : 0;
  const d = sP * 80;
  const chPul: Challenge[] = [
    { id: 'eqA', title: 'Equilibrio', text: 'En Atwood, consigue que no se mueva con masas distintas de cero.', hint: 'Pon m₁ = m₂.', solved: tab === 'pulley' && mode === 'atwood' && pa === pb, live: `a = ${fmt(pr.a)} m/s²` },
    { id: 'a1', title: 'Aceleración de 1 m/s²', text: 'En Atwood, consigue una aceleración de 1 m/s² (±0,1).', hint: 'a = (m₂−m₁)g/(m₁+m₂). Con m₁ = 4,5 y m₂ = 5,5 sale 0,98.', solved: tab === 'pulley' && mode === 'atwood' && Math.abs(pr.a - 1) <= 0.1, live: `a = ${fmt(pr.a)} m/s²` },
    { id: 'hold', title: 'La mesa frena', text: 'En la mesa, consigue que el sistema no se mueva por el rozamiento.', hint: 'Necesitas m₂ ≤ μ·m₁: sube μ o la masa de la mesa.', solved: tab === 'pulley' && mode === 'table' && pr.a === 0, live: pr.a === 0 ? `rozamiento estático = ${fmt(pr.fr)} N` : `a = ${fmt(pr.a)} m/s²` },
    { id: 'fast', title: 'Casi caída libre', text: 'En la mesa, consigue una aceleración de al menos 7 m/s².', hint: 'Sin rozamiento, m₂ mucho mayor que m₁: a = m₂g/(m₁+m₂).', solved: tab === 'pulley' && mode === 'table' && pr.a >= 7, live: `a = ${fmt(pr.a)} m/s²` },
  ];

  const chIt = tab === 'block' ? chBlock : tab === 'pair' ? chPair : chPul;
  const reset = () => { sim.current = { x: 0, v: 0, t: 0, hist: [], lastH: -1 }; };
  const rep = (fn: (v: number) => void) => (v: number) => { fn(v); pulT.current = 0; };

  return (
    <div className="space-y-8">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'block', label: 'Bloque, fuerzas y rozamiento' }, { id: 'pair', label: 'Acción y reacción' }, { id: 'pulley', label: 'Poleas y tensiones' }]} />

      {tab === 'block' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <svg viewBox="0 0 720 380" className="w-full h-auto rounded-xl select-none" role="img" aria-label="Bloque sobre un plano con las fuerzas que actúan" style={{ background: '#f8fafc' }}>
              <g transform={`rotate(${-th} 360 250)`}>
                <rect x={-900} y={250} width={2600} height={900} fill="#e2e8f0" />
                <line x1={-900} y1={250} x2={1700} y2={250} stroke="#475569" strokeWidth={3} />
                {Array.from({ length: 33 }, (_, i) => <line key={i} x1={360 + (i - 16) * 40 - off} y1={250} x2={360 + (i - 16) * 40 - off} y2={264} stroke="#94a3b8" strokeWidth={2} />)}
                <rect x={360 - sz / 2} y={250 - sz} width={sz} height={sz} rx={5} fill="#fdba74" stroke="#0f172a" strokeWidth={2.5} />
                <text x={360} y={250 - sz / 2 + 5} textAnchor="middle" fontSize="14" fontWeight="900" fill="#0f172a">{m} kg</text>
                {dec && (
                  <>
                    <Arrow x={360} y={250 - sz / 2} ux={-1} uy={0} len={cl(f.Pp)} color="#94a3b8" w={3} dash label="P∥" rot={th} />
                    <Arrow x={360} y={250 - sz / 2} ux={0} uy={1} len={cl(f.N)} color="#94a3b8" w={3} dash label="P⊥" rot={th} />
                  </>
                )}
                <Arrow x={360} y={250 - sz / 2} ux={0} uy={-1} len={cl(f.N)} color="#16a34a" label="N" rot={th} />
                {F !== 0 && <Arrow x={360} y={250 - sz * 0.72} ux={Math.sign(F)} uy={0} len={cl(Math.abs(F))} color={BLUE} label="F" rot={th} />}
                {f.fr !== 0 && <Arrow x={360} y={250 - sz * 0.22} ux={Math.sign(f.fr)} uy={0} len={cl(Math.abs(f.fr))} color="#dc2626" label={f.isStatic ? 'Fr (estático)' : 'Fr'} rot={th} />}
              </g>
              <Arrow x={wcx} y={wcy} ux={0} uy={1} len={cl(m * G)} color="#7c3aed" label="P = mg" />
              <text x={14} y={24} fontSize="13" fontWeight="800" fill="#334155">v = {fmt(s.v)} m/s · x = {fmt(s.x)} m · t = {fmt(s.t)} s</text>
              <text x={14} y={44} fontSize="12" fontWeight="700" fill={f.isStatic ? '#16a34a' : '#dc2626'}>{f.isStatic ? 'En reposo: rozamiento estático' : s.v === 0 ? 'Va a empezar a moverse' : 'En movimiento: rozamiento cinético'}</text>
            </svg>
            <div className="flex flex-wrap items-center gap-2 px-2 pt-3">
              <button type="button" onClick={() => setPaused((p) => !p)} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2 rounded-xl transition">{paused ? '▶ Seguir' : '⏸ Pausa'}</button>
              <button type="button" onClick={() => { sim.current.v = 3; }} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2 rounded-xl transition">Empujón (v = 3 m/s)</button>
              <button type="button" onClick={reset} className="ml-auto text-white font-semibold text-sm px-4 py-2 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>Reiniciar</button>
            </div>
            <div className="px-2 pt-3">
              <p className="text-sm font-black text-slate-900">Velocidad (azul) y aceleración (naranja)</p>
              <svg viewBox={`0 0 ${GW} ${GH}`} className="w-full h-auto" role="img" aria-label="Velocidad y aceleración frente al tiempo">
                <line x1={GL} y1={gy(0)} x2={GW - 10} y2={gy(0)} stroke="#475569" strokeWidth={1.4} />
                <line x1={GL} y1={GT} x2={GL} y2={GH - GB} stroke="#475569" />
                {[-1, 0, 1].map((q) => <text key={q} x={GL - 5} y={gy(q * vmax * 0.9) + 4} textAnchor="end" fontSize="10" fill="#64748b">{fmt(q * vmax * 0.9)}</text>)}
                {[0, 5, 10].map((q) => <text key={q} x={gx(tS + q)} y={GH - 12} textAnchor="middle" fontSize="10" fill="#64748b">{Math.round(tS + q)} s</text>)}
                <path d={pathOf('a')} fill="none" stroke="#D2560F" strokeWidth={2.4} strokeDasharray="5 4" />
                <path d={pathOf('v')} fill="none" stroke={BLUE} strokeWidth={3} />
              </svg>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Slider label="m" value={m} onChange={setM} min={1} max={20} step={1} unit="kg" color={BLUE} />
              <Slider label="F" value={F} onChange={setF} min={-100} max={100} step={1} unit="N" color={BLUE} />
              <Slider label="\theta" value={th} onChange={setTh} min={0} max={45} step={1} unit="°" color={BLUE} />
              <Slider label="\mu" value={mu} onChange={setMu} min={0} max={1} step={0.05} color={BLUE} />
              <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700"><input type="checkbox" checked={dec} onChange={(e) => setDec(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />Descomponer el peso (P∥ y P⊥)</label>
              <p className="text-[11px] text-slate-500">F positiva = hacia arriba del plano. μs = 1,25·μ (rozamiento estático algo mayor que el cinético).</p>
            </div>

            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              <p className="text-sm font-black text-slate-900">Fuerzas a lo largo del plano</p>
              <table className="w-full text-xs">
                <tbody>
                  <tr className="border-t border-slate-100"><td className="py-1 font-bold" style={{ color: BLUE }}>F aplicada</td><td className="text-right tabular-nums">{fmt(F)} N</td></tr>
                  <tr className="border-t border-slate-100"><td className="py-1 font-bold text-purple-700">P∥ = mg·sen θ (hacia abajo)</td><td className="text-right tabular-nums">{fmt(-f.Pp)} N</td></tr>
                  <tr className="border-t border-slate-100"><td className="py-1 font-bold text-red-600">Rozamiento {f.isStatic ? '(estático)' : '(cinético)'}</td><td className="text-right tabular-nums">{fmt(f.fr)} N</td></tr>
                  <tr className="border-t border-slate-200"><td className="py-1 font-black text-slate-900">ΣF</td><td className="text-right font-black tabular-nums">{fmt(net)} N</td></tr>
                </tbody>
              </table>
              <p><span className="font-bold text-slate-900">N = mg·cos θ = </span>{fmt(f.N)} N · <span className="font-bold text-slate-900">fs,máx = </span>{fmt(f.fsMax)} N · <span className="font-bold text-slate-900">fk = </span>{fmt(f.fk)} N</p>
              <div className="overflow-x-auto"><MathText text={`$a = \\frac{\\Sigma F}{m} = \\frac{${fmt(net)}}{${m}} = ${fmt(f.a)}\\ \\text{m/s}^2$`} /></div>
              <p className="font-semibold" style={{ color: BLUE }}>{Math.abs(net) < 1e-6 ? (Math.abs(s.v) < 1e-6 ? 'ΣF = 0 y v = 0: equilibrio estático.' : 'ΣF = 0: velocidad constante (1.ª ley).') : 'ΣF ≠ 0: el bloque acelera (2.ª ley).'}</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'pair' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <svg viewBox="0 0 720 330" className="w-full h-auto rounded-xl select-none" role="img" aria-label="Dos patinadores sobre hielo que se empujan" style={{ background: '#f1f5f9' }}>
              <rect x={0} y={274} width={720} height={56} fill="#bae6fd" />
              <line x1={0} y1={274} x2={720} y2={274} stroke="#0ea5e9" strokeWidth={3} />
              <line x1={360} y1={60} x2={360} y2={274} stroke="#94a3b8" strokeDasharray="5 5" />
              <text x={366} y={72} fontSize="11" fill="#64748b">centro de masas (fijo)</text>
              {skater(x1, m1, '#2563eb', 's1')}
              {skater(x2, m2, '#dc2626', 's2')}
              {pushing && (
                <>
                  <Arrow x={360 + x1 * scp - 20} y={200} ux={-1} uy={0} len={clamp(Fp * 0.8, 20, 150)} color="#16a34a" label="F₂₁" />
                  <Arrow x={360 + x2 * scp + 20} y={200} ux={1} uy={0} len={clamp(Fp * 0.8, 20, 150)} color="#16a34a" label="F₁₂" />
                </>
              )}
              {done && (
                <>
                  <Arrow x={360 + x1 * scp} y={120} ux={-1} uy={0} len={clamp(Math.abs(v1f) * 36, 4, 140)} color="#0A5FCC" w={3} label={`v₁ = ${fmt(v1f)}`} />
                  <Arrow x={360 + x2 * scp} y={120} ux={1} uy={0} len={clamp(Math.abs(v2f) * 36, 4, 140)} color="#0A5FCC" w={3} label={`v₂ = ${fmt(v2f)}`} />
                </>
              )}
              <text x={14} y={24} fontSize="13" fontWeight="800" fill="#334155">t = {fmt(t2)} s · {pushing ? 'empujando…' : done ? 'deslizando sin rozamiento' : 'en reposo'}</text>
            </svg>
            <div className="flex flex-wrap items-center gap-2 px-2 pt-3">
              <button type="button" onClick={() => { pairT.current = 0; pairOn.current = true; }} className="text-white font-bold text-sm px-5 py-2.5 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>Empujar</button>
              <button type="button" onClick={() => { pairT.current = 0; pairOn.current = false; }} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-4 py-2.5 rounded-xl transition">Reiniciar</button>
              <p className="text-sm font-semibold text-slate-700">{pushing ? 'Las dos fuerzas son iguales y opuestas, sobre cuerpos distintos.' : done ? 'Ya no hay fuerzas: cada uno sigue con velocidad constante.' : 'Pulsa «Empujar»: duran medio segundo.'}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Slider label="m_1" value={m1} onChange={setM1} min={20} max={100} step={5} unit="kg" color="#2563eb" />
              <Slider label="m_2" value={m2} onChange={setM2} min={20} max={100} step={5} unit="kg" color="#dc2626" />
              <Slider label="F" value={Fp} onChange={setFp} min={20} max={200} step={10} unit="N" color={BLUE} />
            </div>
            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              <div className="overflow-x-auto"><MathText text="$\vec{F}_{12} = -\vec{F}_{21}$" /></div>
              <p><span className="font-bold text-slate-900">|F₁₂| = |F₂₁| = </span>{fmt(Fp)} N (iguales siempre)</p>
              <div className="overflow-x-auto"><MathText text={`$a_1 = \\frac{F}{m_1} = ${fmt(Fp / m1)}\\ \\text{m/s}^2, \\quad a_2 = \\frac{F}{m_2} = ${fmt(Fp / m2)}\\ \\text{m/s}^2$`} /></div>
              <p><span className="font-bold text-slate-900">Tras el empujón: </span>v₁ = {fmt(v1f)} m/s · v₂ = {fmt(v2f)} m/s</p>
              <div className="overflow-x-auto"><MathText text={`$\\frac{a_1}{a_2} = \\frac{m_2}{m_1} = ${fmt(m2 / m1)}$`} /></div>
              <p className="pt-1 border-t border-slate-100 font-semibold" style={{ color: BLUE }}>p = m₁v₁ + m₂v₂ = {fmt(m1 * v1f + m2 * v2f)} kg·m/s (se conserva en 0)</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'pulley' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <svg viewBox="0 0 720 460" className="w-full h-auto rounded-xl select-none" role="img" aria-label={mode === 'atwood' ? 'Máquina de Atwood' : 'Bloque sobre mesa unido a una masa colgante'} style={{ background: '#f8fafc' }}>
              {mode === 'atwood' ? (() => {
                const up1 = pb > pa, up2 = pa > pb;
                const top1 = 210 + (up1 ? -d : up2 ? d : 0), top2 = 210 + (up2 ? -d : up1 ? d : 0);
                const s1 = 30 + pa * 3, s2 = 30 + pb * 3;
                return (
                  <g>
                    <line x1={360} y1={0} x2={360} y2={30} stroke="#475569" strokeWidth={5} />
                    <circle cx={360} cy={70} r={40} fill="#e2e8f0" stroke="#334155" strokeWidth={4} />
                    <circle cx={360} cy={70} r={6} fill="#334155" />
                    <line x1={320} y1={70} x2={320} y2={top1} stroke="#475569" strokeWidth={3} />
                    <line x1={400} y1={70} x2={400} y2={top2} stroke="#475569" strokeWidth={3} />
                    <rect x={320 - s1 / 2} y={top1} width={s1} height={s1} rx={5} fill="#93c5fd" stroke="#0f172a" strokeWidth={2.5} />
                    <rect x={400 - s2 / 2} y={top2} width={s2} height={s2} rx={5} fill="#fdba74" stroke="#0f172a" strokeWidth={2.5} />
                    <text x={320} y={top1 + s1 / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#0f172a">m₁ = {pa}</text>
                    <text x={400} y={top2 + s2 / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="900" fill="#0f172a">m₂ = {pb}</text>
                    <Arrow x={320 - 14} y={top1 + s1 / 2} ux={0} uy={-1} len={clamp(pr.T * 1.1, 6, 120)} color={BLUE} label="T" />
                    <Arrow x={320 + 14} y={top1 + s1 / 2} ux={0} uy={1} len={clamp(pa * G * 1.1, 6, 120)} color="#7c3aed" label="P₁" />
                    <Arrow x={400 + 14} y={top2 + s2 / 2} ux={0} uy={-1} len={clamp(pr.T * 1.1, 6, 120)} color={BLUE} label="T" />
                    <Arrow x={400 - 14} y={top2 + s2 / 2} ux={0} uy={1} len={clamp(pb * G * 1.1, 6, 120)} color="#7c3aed" label="P₂" />
                  </g>
                );
              })() : (() => {
                const s2 = 30 + pb * 2.5, top2 = 220 + d, cx1 = 200 + d;
                return (
                  <g>
                    <rect x={40} y={200} width={430} height={22} fill="#cbd5e1" stroke="#475569" strokeWidth={2} />
                    <line x1={60} y1={222} x2={60} y2={420} stroke="#475569" strokeWidth={6} />
                    <circle cx={490} cy={200} r={20} fill="#e2e8f0" stroke="#334155" strokeWidth={4} />
                    <line x1={cx1 + 20} y1={180} x2={490} y2={180} stroke="#475569" strokeWidth={3} />
                    <line x1={510} y1={200} x2={510} y2={top2} stroke="#475569" strokeWidth={3} />
                    <rect x={cx1 - 20} y={160} width={40} height={40} rx={5} fill="#93c5fd" stroke="#0f172a" strokeWidth={2.5} />
                    <text x={cx1} y={185} textAnchor="middle" fontSize="12" fontWeight="900" fill="#0f172a">{pa} kg</text>
                    <rect x={510 - s2 / 2} y={top2} width={s2} height={s2} rx={5} fill="#fdba74" stroke="#0f172a" strokeWidth={2.5} />
                    <text x={510} y={top2 + s2 / 2 + 5} textAnchor="middle" fontSize="12" fontWeight="900" fill="#0f172a">{pb} kg</text>
                    <Arrow x={cx1 + 20} y={140} ux={1} uy={0} len={clamp(pr.T * 1.4, 6, 110)} color={BLUE} label="T" />
                    {pr.fr > 0 && <Arrow x={cx1 - 20} y={140} ux={-1} uy={0} len={clamp(pr.fr * 1.4, 6, 110)} color="#dc2626" label="Fr" />}
                    <Arrow x={510 - 14} y={top2 + s2 / 2} ux={0} uy={-1} len={clamp(pr.T * 1.1, 6, 110)} color={BLUE} label="T" />
                    <Arrow x={510 + 14} y={top2 + s2 / 2} ux={0} uy={1} len={clamp(pb * G * 1.1, 6, 110)} color="#7c3aed" label="P₂" />
                  </g>
                );
              })()}
              <text x={14} y={24} fontSize="13" fontWeight="800" fill="#334155">a = {fmt(pr.a)} m/s² · T = {fmt(pr.T)} N</text>
              {pr.a === 0 && !(mode === 'atwood' && pa !== pb) && <text x={14} y={44} fontSize="12" fontWeight="700" fill="#16a34a">Equilibrio: no se mueve</text>}
            </svg>
            <div className="flex flex-wrap items-center gap-2 px-2 pt-3">
              <button type="button" onClick={() => { pulT.current = 0; }} className="text-white font-bold text-sm px-4 py-2.5 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>Soltar de nuevo</button>
              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-bold ml-auto">
                {[0.25, 0.5, 1].map((v) => <button key={v} type="button" onClick={() => setSpeed(v)} className={`px-2.5 py-1.5 rounded-md transition ${speed === v ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>{v === 1 ? 'tiempo real' : `${v}×`}</button>)}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Tabs value={mode} onChange={(v) => { setMode(v); pulT.current = 0; }} items={[{ id: 'atwood', label: 'Máquina de Atwood' }, { id: 'table', label: 'Mesa y masa colgante' }]} />
              <Slider label="m_1" value={pa} onChange={rep(setPa)} min={1} max={10} step={0.5} unit="kg" color="#2563eb" />
              <Slider label="m_2" value={pb} onChange={rep(setPb)} min={1} max={10} step={0.5} unit="kg" color="#D2560F" />
              {mode === 'table' && <Slider label="\mu" value={pmu} onChange={rep(setPmu)} min={0} max={1} step={0.05} color={BLUE} />}
            </div>
            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              {mode === 'atwood' ? (
                <>
                  <div className="overflow-x-auto"><MathText text="$\Sigma F:\ m_2 g - T = m_2 a,\quad T - m_1 g = m_1 a$" /></div>
                  <div className="overflow-x-auto"><MathText text={`$a = \\frac{(m_2 - m_1)\\,g}{m_1 + m_2} = ${fmt(pr.a)}\\ \\text{m/s}^2$`} /></div>
                  <div className="overflow-x-auto"><MathText text={`$T = \\frac{2 m_1 m_2 g}{m_1 + m_2} = ${fmt(pr.T)}\\ \\text{N}$`} /></div>
                  <p className="text-xs text-slate-500">{pa === pb ? 'Masas iguales: a = 0 y T = m·g.' : `Baja la masa de ${pb > pa ? 'm₂' : 'm₁'}.`}</p>
                </>
              ) : (
                <>
                  <div className="overflow-x-auto"><MathText text="$T - \mu m_1 g = m_1 a,\quad m_2 g - T = m_2 a$" /></div>
                  {pr.a > 0 ? (
                    <>
                      <div className="overflow-x-auto"><MathText text={`$a = \\frac{(m_2 - \\mu m_1)\\,g}{m_1 + m_2} = ${fmt(pr.a)}\\ \\text{m/s}^2$`} /></div>
                      <p><span className="font-bold text-slate-900">T = </span>{fmt(pr.T)} N · <span className="font-bold text-slate-900">Fr = </span>{fmt(pr.fr)} N</p>
                    </>
                  ) : (
                    <p className="font-semibold" style={{ color: '#16a34a' }}>m₂g = {fmt(pb * G)} N ≤ μ·m₁g = {fmt(pmu * pa * G)} N: no se mueve. T = {fmt(pr.T)} N y Fr = {fmt(pr.fr)} N.</p>
                  )}
                </>
              )}
              <p className="pt-1 border-t border-slate-100 text-xs text-slate-500">Tiempo en recorrer {DMAX} m: {pr.a > 0 ? `${fmt(tEndP)} s` : 'no se mueve'}. Se supone cuerda ideal y polea sin masa ni rozamiento.</p>
            </div>
          </div>
        </div>
      )}

      <ChallengePanel simId={tab === 'block' ? 'newton-bloque' : tab === 'pair' ? 'newton-pares' : 'newton-poleas'} items={chIt} color={BLUE} />
      <GuidedQuestions items={tab === 'block' ? QB : tab === 'pair' ? QP : QU} />
    </div>
  );
}