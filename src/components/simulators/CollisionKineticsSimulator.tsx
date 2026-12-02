'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type K = 'A' | 'B' | 'P';
type Pt = { id: number; k: K; x: number; y: number; vx: number; vy: number; th: number; w: number };
type Sim = {
  parts: Pt[]; nextId: number; t: number; coll: number; enough: number; eff: number;
  hist: { t: number; a: number; b: number; p: number }[]; lastH: number; n0: number;
  fl: { x: number; y: number; life: number }[];
};

const BW = 420, BH = 300, RG = 0.008314, VS = 40, CONE = (70 * Math.PI) / 180;
const RAD: Record<K, number> = { A: 10, B: 10, P: 13 };
const COL: Record<K, string> = { A: '#0A5FCC', B: '#D2560F', P: '#16a34a' };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const angDiff = (a: number, b: number) => Math.abs(((((a - b + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI);
const big = (x: number) => (x >= 1000 ? x.toExponential(1).replace('e+', '·10^') : fmt(x));

const dens = (E: number, kT: number) => (2 / Math.sqrt(Math.PI)) * Math.pow(kT, -1.5) * Math.sqrt(E) * Math.exp(-E / kT);
const frac = (T: number, Ea: number) => {
  const kT = RG * T, h = kT / 8;
  let s = 0;
  for (let E = Ea; E < Ea + 40 * kT; E += h) s += dens(E + h / 2, kT) * h;
  return Math.min(1, s);
};

const mkSim = (n: number, T: number): Sim => {
  const sig = Math.sqrt(RG * T) * VS;
  const parts: Pt[] = [];
  let id = 1;
  (['A', 'B'] as K[]).forEach((k) => {
    for (let i = 0; i < n; i++) {
      parts.push({ id: id++, k, x: 20 + Math.random() * (BW - 40), y: 20 + Math.random() * (BH - 40), vx: gauss() * sig, vy: gauss() * sig, th: Math.random() * 6.283, w: (Math.random() - 0.5) * 6 });
    }
  });
  return { parts, nextId: id, t: 0, coll: 0, enough: 0, eff: 0, hist: [], lastH: -1, n0: n, fl: [] };
};

function stepSim(s: Sim, dt: number, T: number, EaEff: number, steric: boolean) {
  const sig = Math.sqrt(RG * T) * VS;
  let sum = 0;
  for (const p of s.parts) sum += p.vx * p.vx + p.vy * p.vy;
  const avg = sum / Math.max(1, s.parts.length);
  const f = Math.sqrt(Math.max(0.2, 1 + Math.min(1, dt * 2.5) * ((2 * sig * sig) / Math.max(avg, 1) - 1)));

  for (const p of s.parts) {
    p.vx *= f; p.vy *= f;
    p.x += p.vx * dt; p.y += p.vy * dt; p.th += p.w * dt;
    const r = RAD[p.k];
    if (p.x < r) { p.x = r; p.vx = Math.abs(p.vx); } else if (p.x > BW - r) { p.x = BW - r; p.vx = -Math.abs(p.vx); }
    if (p.y < r) { p.y = r; p.vy = Math.abs(p.vy); } else if (p.y > BH - r) { p.y = BH - r; p.vy = -Math.abs(p.vy); }
  }

  const rm = new Set<number>();
  const born: Pt[] = [];
  const ps = s.parts;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      if (rm.has(a.id) || rm.has(b.id)) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = RAD[a.k] + RAD[b.k];
      if (d >= min || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      const ov = (min - d) / 2;
      const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rv > 0) {
        if (a.k !== b.k && a.k !== 'P' && b.k !== 'P') {
          s.coll++;
          const E = 0.25 * (rv / VS) * (rv / VS);
          const enough = E >= EaEff;
          if (enough) s.enough++;
          let ori = true;
          if (steric) {
            const ang = Math.atan2(ny, nx);
            ori = angDiff(a.th, ang) <= CONE && angDiff(b.th, ang + Math.PI) <= CONE;
          }
          if (enough && ori) {
            s.eff++;
            rm.add(a.id); rm.add(b.id);
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
            born.push({ id: s.nextId++, k: 'P', x: mx, y: my, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, th: 0, w: 0 });
            s.fl.push({ x: mx, y: my, life: 1 });
            continue;
          }
        }
        const an = a.vx * nx + a.vy * ny, bn = b.vx * nx + b.vy * ny;
        a.vx += (bn - an) * nx; a.vy += (bn - an) * ny;
        b.vx += (an - bn) * nx; b.vy += (an - bn) * ny;
      }
      a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
    }
  }
  if (rm.size) s.parts = s.parts.filter((p) => !rm.has(p.id)).concat(born);
}

const QUESTIONS = [
  { q: 'Sube la temperatura y fíjate en la curva de Maxwell–Boltzmann. ¿Qué pasa con la cola de la derecha y con la velocidad de reacción?', a: 'La curva se aplana y se desplaza a la derecha: aumenta la fracción de moléculas con energía ≥ Ea. Por eso una pequeña subida de temperatura puede aumentar mucho la velocidad (k = A·e^(−Ea/RT)). Además hay más choques por segundo, pero ese efecto es mucho menor.' },
  { q: 'Sube Ea manteniendo T. ¿Qué ocurre con la zona sombreada y con las reacciones?', a: 'La zona sombreada (fracción con energía suficiente) disminuye muy deprisa y casi no hay choques efectivos. Una barrera alta hace la reacción lenta aunque haya muchos choques.' },
  { q: 'Activa la orientación. ¿Por qué baja el número de reacciones aunque los choques tengan energía suficiente?', a: 'Porque además de energía hace falta que las partículas choquen con la orientación adecuada (el punto amarillo hacia el otro reactivo). Es el factor estérico de la teoría de colisiones: no todos los choques con energía son efectivos.' },
  { q: 'Activa el catalizador. ¿Cambia la temperatura o la distribución de energías? ¿Qué cambia entonces?', a: 'No cambia la distribución de energías: cambia la barrera. El catalizador ofrece otro camino con menor Ea, y la zona sombreada de la cola crece: más choques son efectivos. No modifica ΔH ni los reactivos y productos.' },
  { q: 'Compara los contadores de «choques A–B», «con energía suficiente» y «efectivos». ¿Por qué no coinciden?', a: 'Solo una parte de los choques supera Ea, y de esos solo los bien orientados reaccionan. La velocidad de reacción depende de los efectivos, no del total de choques.' },
  { q: 'Aumenta el número de partículas. ¿Qué cambia en la velocidad y qué NO cambia en la fracción de choques con energía suficiente?', a: 'Hay más choques por segundo (la velocidad crece con la concentración: v = k[A][B]), pero la fracción con E ≥ Ea solo depende de T y de Ea, no de la concentración.' },
];

export default function CollisionKineticsSimulator() {
  const [T, setT] = useState(500);
  const [Ea, setEa] = useState(15);
  const [n, setN] = useState(20);
  const [steric, setSteric] = useState(false);
  const [cat, setCat] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [, setFrame] = useState(0);

  const EaEff = cat ? Ea * 0.6 : Ea;
  const sim = useRef<Sim>(mkSim(20, 500));
  const par = useRef({ T, EaEff, steric, speed, paused });
  par.current = { T, EaEff, steric, speed, paused };

  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      const raw = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const { T: temp, EaEff: ea, steric: st, speed: sp, paused: pa } = par.current;
      const s = sim.current;
      if (!pa) {
        const dt = raw * sp;
        const sub = Math.max(1, Math.ceil(dt / 0.012));
        for (let i = 0; i < sub; i++) stepSim(s, dt / sub, temp, ea, st);
        s.t += dt;
        s.fl = s.fl.map((f) => ({ ...f, life: f.life - dt * 1.6 })).filter((f) => f.life > 0);
        if (s.t - s.lastH >= 0.5) {
          s.lastH = s.t;
          let a = 0, b = 0, p = 0;
          for (const q of s.parts) { if (q.k === 'A') a++; else if (q.k === 'B') b++; else p++; }
          s.hist.push({ t: s.t, a, b, p });
          if (s.hist.length > 300) s.hist.shift();
        }
      }
      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const reset = (num = n) => { sim.current = mkSim(num, par.current.T); };

  const s = sim.current;
  let nA = 0, nB = 0, nP = 0;
  for (const q of s.parts) { if (q.k === 'A') nA++; else if (q.k === 'B') nB++; else nP++; }

  const fNow = frac(T, EaEff);
  const f300 = frac(300, EaEff);
  const fNoCat = frac(T, Ea);
  const tRel = f300 > 0 ? fNow / f300 : 0;
  const catRel = fNoCat > 0 ? fNow / fNoCat : 0;
  const pctEnough = s.coll > 0 ? (100 * s.enough) / s.coll : 0;
  const kT = RG * T;

  /* Gráfica 1: Maxwell–Boltzmann */
  const G1 = { W: 340, H: 210, L: 40, R: 10, T: 14, B: 34 };
  const gx = (e: number) => G1.L + (e / 80) * (G1.W - G1.L - G1.R);
  const gy = (f: number) => G1.H - G1.B - (clamp(f, 0, 0.25) / 0.25) * (G1.H - G1.B - G1.T);
  const Es = Array.from({ length: 161 }, (_, i) => i * 0.5);
  const mb = Es.map((e, i) => `${i ? 'L' : 'M'}${gx(e).toFixed(1)},${gy(dens(e, kT)).toFixed(1)}`).join(' ');
  const tail = Es.filter((e) => e >= EaEff);
  const tailD = tail.length
    ? `M${gx(tail[0])},${gy(0)} ` + tail.map((e) => `L${gx(e).toFixed(1)},${gy(dens(e, kT)).toFixed(1)}`).join(' ') + ` L${gx(tail[tail.length - 1])},${gy(0)} Z`
    : '';

  /* Gráfica 2: perfil de energía */
  const G2 = { W: 340, H: 210, L: 40, R: 10, T: 14, B: 34 };
  const dH = -20;
  const sm = (x: number) => { const t = clamp((x - 0.2) / 0.6, 0, 1); return t * t * (3 - 2 * t); };
  const prof = (x: number, ea: number) => dH * sm(x) + (ea - dH / 2) * Math.exp(-(((x - 0.5) / 0.17) ** 2));
  const px = (x: number) => G2.L + x * (G2.W - G2.L - G2.R);
  const py = (e: number) => G2.H - G2.B - ((e + 30) / 90) * (G2.H - G2.B - G2.T);
  const xs = Array.from({ length: 101 }, (_, i) => i / 100);
  const pathOf = (ea: number) => xs.map((x, i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)},${py(prof(x, ea)).toFixed(1)}`).join(' ');

  /* Gráfica 3: concentraciones */
  const G3 = { W: 340, H: 210, L: 40, R: 10, T: 14, B: 34 };
  const tEnd = Math.max(s.t, 40), tStart = tEnd - 40;
  const win = s.hist.filter((h) => h.t >= tStart);
  const cy3 = (v: number) => G3.H - G3.B - (v / (2 * s.n0)) * (G3.H - G3.B - G3.T);
  const cx3 = (t: number) => G3.L + ((t - tStart) / 40) * (G3.W - G3.L - G3.R);
  const line3 = (key: 'a' | 'p') => win.map((h, i) => `${i ? 'L' : 'M'}${cx3(h.t).toFixed(1)},${cy3(h[key]).toFixed(1)}`).join(' ');

  const challenges: Challenge[] = [
    { id: 'first', title: 'Primera reacción', text: 'Consigue que se produzca al menos una colisión efectiva (A + B → P).', hint: 'Sube la temperatura o baja la energía de activación.', solved: s.eff >= 1, live: `${s.eff} reacciones` },
    { id: 'frac30', title: 'Cola ancha', text: 'Ajusta T y Ea para que al menos el 30 % de los choques tengan energía suficiente.', hint: 'Sube T y/o baja Ea. Mira cuánto vale la zona sombreada.', solved: fNow >= 0.3, live: `fracción con E ≥ Ea: ${fmt(fNow * 100)} %` },
    { id: 'high', title: 'Barrera casi infranqueable', text: 'Consigue una Ea tan alta y una T tan baja que menos del 1 % de los choques tengan energía suficiente.', hint: 'Ea cercana a 40 kJ/mol y T baja (250–400 K).', solved: fNow < 0.01, live: `${fmt(fNow * 100)} %` },
    { id: 'cat', title: 'Catalizador en marcha', text: 'Activa el catalizador y consigue 8 reacciones efectivas.', hint: 'Marca la casilla del catalizador y deja correr el tiempo (usa 4×).', solved: cat && s.eff >= 8, live: `${s.eff} reacciones` },
    { id: 'ori', title: 'Con orientación', text: 'Activa la orientación y consigue 5 reacciones efectivas.', hint: 'Necesitas más energía o más tiempo: sube T o la velocidad del tiempo.', solved: steric && s.eff >= 5, live: `${s.eff} reacciones` },
    { id: 'conv', title: 'Casi todo reacciona', text: 'Convierte al menos el 75 % de los reactivos A en producto P.', hint: 'Combina temperatura alta, catalizador y tiempo (4×).', solved: nP >= 0.75 * s.n0, live: `${nP} de ${s.n0} (${fmt((100 * nP) / s.n0)} %)` },
  ];

  const cardLine = 'text-sm text-slate-700';
  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          <svg viewBox={`0 0 ${BW} ${BH}`} className="w-full h-auto rounded-xl select-none" style={{ background: '#f8fafc' }} role="img" aria-label="Partículas A y B chocando; al reaccionar forman P">
            {s.parts.map((p) => (
              <g key={p.id} transform={`translate(${p.x} ${p.y})`}>
                <circle r={RAD[p.k]} fill={COL[p.k]} stroke="#fff" strokeWidth={1.2} />
                {steric && p.k !== 'P' && <circle cx={Math.cos(p.th) * RAD[p.k] * 0.62} cy={Math.sin(p.th) * RAD[p.k] * 0.62} r={3.4} fill="#fde047" stroke="#92400e" strokeWidth={0.8} />}
                <text y={4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">{p.k}</text>
              </g>
            ))}
            {s.fl.map((f, i) => <circle key={i} cx={f.x} cy={f.y} r={14 + (1 - f.life) * 26} fill="none" stroke="#facc15" strokeWidth={3} opacity={f.life} />)}
            <rect x={1} y={1} width={BW - 2} height={BH - 2} fill="none" stroke="#334155" strokeWidth={3} rx={4} />
          </svg>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-600 mt-2">
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: COL.A }} /> A ({nA})</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: COL.B }} /> B ({nB})</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: COL.P }} /> P ({nP})</span>
            {steric && <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-full inline-block" style={{ background: '#fde047', border: '1px solid #92400e' }} /> zona reactiva</span>}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center mt-3">
            <div className="rounded-xl bg-slate-100 p-2.5"><p className="text-[11px] font-bold text-slate-500">Choques A–B</p><p className="text-xl font-black text-slate-800 tabular-nums">{s.coll}</p></div>
            <div className="rounded-xl bg-amber-100 p-2.5"><p className="text-[11px] font-bold text-amber-800">Con E ≥ Ea</p><p className="text-xl font-black text-amber-900 tabular-nums">{s.enough} <span className="text-xs">({fmt(pctEnough)} %)</span></p></div>
            <div className="rounded-xl p-2.5 text-white" style={{ background: COL.P }}><p className="text-[11px] font-bold text-white/85">Efectivos</p><p className="text-xl font-black tabular-nums">{s.eff}</p></div>
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <Slider label="T" value={T} onChange={setT} min={250} max={1000} step={5} unit="K" color={BLUE} />
            <Slider label="E_a" value={Ea} onChange={setEa} min={5} max={50} step={1} unit="kJ/mol" color={BLUE} />
            <Slider label="\text{Partículas}" value={n} onChange={(v) => { setN(v); reset(v); }} min={8} max={40} step={1} color={BLUE} />
            <div className="grid grid-cols-1 gap-2 text-sm font-bold text-slate-700">
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={steric} onChange={(e) => setSteric(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />Tener en cuenta la orientación (factor estérico)</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={cat} onChange={(e) => setCat(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />Catalizador (Ea × 0,6)</label>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Tabs value={String(speed) as '1' | '2' | '4'} onChange={(v) => setSpeed(Number(v))} items={[{ id: '1', label: '1×' }, { id: '2', label: '2×' }, { id: '4', label: '4×' }]} />
              <button type="button" onClick={() => setPaused((p) => !p)} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2 rounded-xl transition">{paused ? '▶ Seguir' : '⏸ Pausa'}</button>
              <button type="button" onClick={() => reset()} className="ml-auto text-white font-semibold text-sm px-4 py-2 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>Reiniciar</button>
            </div>
          </div>

          <div className={`${CARD} space-y-2 ${cardLine}`}>
            <p><MathText text="$k = A\,e^{-E_a/RT}$" /></p>
            <div className="overflow-x-auto"><MathText text={`$k \\propto e^{-${fmt(EaEff)}/(0{,}008314 \\cdot ${fmt(T)})} = e^{-${fmt(EaEff / kT)}}$`} /></div>
            <p><span className="font-bold text-slate-900">Fracción con E ≥ Ea: </span><span className="font-black" style={{ color: BLUE }}>{fmt(fNow * 100)} %</span></p>
            <p><span className="font-bold text-slate-900">Frente a 300 K (misma Ea): </span>×{big(tRel)}</p>
            {cat && <p><span className="font-bold text-slate-900">Frente a no usar catalizador: </span>×{big(catRel)}</p>}
            <p className="pt-1 border-t border-slate-100 text-xs text-slate-500">Velocidad: <MathText text="$v = k\,[A][B]$" />. Con orientación, solo ≈ 15 % de los choques con energía tienen la orientación correcta.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className={`${CARD} sm:p-3`}>
          <p className="text-sm font-black text-slate-900">Distribución de energías (Maxwell–Boltzmann)</p>
          <svg viewBox={`0 0 ${G1.W} ${G1.H}`} className="w-full h-auto" role="img" aria-label="Distribución de energías de colisión con la cola E ≥ Ea sombreada">
            <line x1={G1.L} y1={G1.H - G1.B} x2={G1.W - G1.R} y2={G1.H - G1.B} stroke="#475569" strokeWidth={1.4} />
            <line x1={G1.L} y1={G1.T} x2={G1.L} y2={G1.H - G1.B} stroke="#475569" strokeWidth={1.4} />
            {[0, 20, 40, 60, 80].map((e) => <text key={e} x={gx(e)} y={G1.H - 18} textAnchor="middle" fontSize="10.5" fill="#64748b">{e}</text>)}
            <text x={(G1.L + G1.W - G1.R) / 2} y={G1.H - 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">E (kJ/mol)</text>
            {tailD && <path d={tailD} fill="#16a34a" fillOpacity={0.35} />}
            <path d={mb} fill="none" stroke={BLUE} strokeWidth={3} />
            <line x1={gx(EaEff)} y1={G1.T} x2={gx(EaEff)} y2={G1.H - G1.B} stroke="#dc2626" strokeWidth={2} strokeDasharray="5 4" />
            <text x={gx(EaEff) + 4} y={G1.T + 10} fontSize="11" fontWeight="800" fill="#dc2626">Ea = {fmt(EaEff)}</text>
          </svg>
          <p className="text-[11px] text-slate-500">Zona verde = moléculas con energía suficiente ({fmt(fNow * 100)} %).</p>
        </div>

        <div className={`${CARD} sm:p-3`}>
          <p className="text-sm font-black text-slate-900">Perfil de energía de la reacción</p>
          <svg viewBox={`0 0 ${G2.W} ${G2.H}`} className="w-full h-auto" role="img" aria-label="Perfil de energía con y sin catalizador">
            <line x1={G2.L} y1={G2.H - G2.B} x2={G2.W - G2.R} y2={G2.H - G2.B} stroke="#475569" strokeWidth={1.4} />
            <line x1={G2.L} y1={G2.T} x2={G2.L} y2={G2.H - G2.B} stroke="#475569" strokeWidth={1.4} />
            <text x={(G2.L + G2.W - G2.R) / 2} y={G2.H - 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">Coordenada de reacción</text>
            <text x={12} y={G2.H / 2 - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155" transform={`rotate(-90 12 ${G2.H / 2 - 10})`}>Energía</text>
            <path d={pathOf(Ea)} fill="none" stroke={cat ? '#94a3b8' : BLUE} strokeWidth={cat ? 2 : 3} strokeDasharray={cat ? '6 5' : undefined} />
            {cat && <path d={pathOf(EaEff)} fill="none" stroke="#16a34a" strokeWidth={3} />}
            <line x1={px(0.2)} y1={py(0)} x2={px(0.2)} y2={py(EaEff)} stroke="#dc2626" strokeWidth={2} />
            <text x={px(0.2) + 4} y={(py(0) + py(EaEff)) / 2 + 4} fontSize="11" fontWeight="800" fill="#dc2626">Ea</text>
            <text x={px(0.02)} y={py(0) - 8} fontSize="10.5" fill="#64748b">A + B</text>
            <text x={px(0.98)} y={py(dH) - 8} textAnchor="end" fontSize="10.5" fill="#64748b">P</text>
          </svg>
          <p className="text-[11px] text-slate-500">{cat ? 'Gris discontinuo: sin catalizador. Verde: con catalizador (barrera más baja).' : 'ΔH = −20 kJ/mol (exotérmica).'}</p>
        </div>

        <div className={`${CARD} sm:p-3`}>
          <p className="text-sm font-black text-slate-900">Número de partículas en el tiempo</p>
          <svg viewBox={`0 0 ${G3.W} ${G3.H}`} className="w-full h-auto" role="img" aria-label="Evolución del número de partículas A y P">
            <line x1={G3.L} y1={G3.H - G3.B} x2={G3.W - G3.R} y2={G3.H - G3.B} stroke="#475569" strokeWidth={1.4} />
            <line x1={G3.L} y1={G3.T} x2={G3.L} y2={G3.H - G3.B} stroke="#475569" strokeWidth={1.4} />
            {[0, 0.5, 1, 1.5, 2].map((q) => <g key={q}><line x1={G3.L} y1={cy3(q * s.n0)} x2={G3.W - G3.R} y2={cy3(q * s.n0)} stroke="#e2e8f0" /><text x={G3.L - 5} y={cy3(q * s.n0) + 4} textAnchor="end" fontSize="10" fill="#64748b">{Math.round(q * s.n0)}</text></g>)}
            {[0, 10, 20, 30, 40].map((q) => <text key={q} x={cx3(tStart + q)} y={G3.H - 18} textAnchor="middle" fontSize="10.5" fill="#64748b">{Math.round(tStart + q)} s</text>)}
            <path d={line3('a')} fill="none" stroke={COL.A} strokeWidth={2.6} />
            <path d={line3('p')} fill="none" stroke={COL.P} strokeWidth={2.6} />
          </svg>
          <p className="text-[11px] text-slate-500"><span style={{ color: COL.A }} className="font-bold">A</span> (igual que B) disminuye · <span style={{ color: COL.P }} className="font-bold">P</span> aumenta.</p>
        </div>
      </div>

      <ChallengePanel simId="cinetica-colisiones" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}