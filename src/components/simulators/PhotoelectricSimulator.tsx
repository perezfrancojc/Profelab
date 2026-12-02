'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, clamp, fmt } from './shared/ui';

const HC = 1239.84; // eV·nm
const HF = 0.41357; // eV por cada 10^14 Hz
const CX0 = 208, CX1 = 466, D = CX1 - CX0;

const METALS = [
  { s: 'Cs', name: 'Cesio', w: 2.14, c: '#f59e0b' },
  { s: 'K', name: 'Potasio', w: 2.3, c: '#a855f7' },
  { s: 'Na', name: 'Sodio', w: 2.75, c: '#0ea5e9' },
  { s: 'Zn', name: 'Cinc', w: 4.3, c: '#64748b' },
  { s: 'Cu', name: 'Cobre', w: 4.65, c: '#c2703d' },
  { s: 'Pt', name: 'Platino', w: 6.35, c: '#334155' },
];

function wlColor(nm: number) {
  if (nm < 380) return '#a855f7';
  if (nm > 750) return '#dc2626';
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else r = 1;
  const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (750 - nm)) / 50 : 1;
  const c = (v: number) => Math.round(255 * Math.pow(Math.max(0, v) * f, 0.8));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
const region = (nm: number) => (nm < 380 ? 'ultravioleta' : nm > 750 ? 'infrarrojo' : 'visible');

type Ph = { id: number; ty: number; t: number };
type El = { id: number; x: number; y: number; dir: number; ke: number };
type Sim = { ph: Ph[]; el: El[]; spawn: number; nextId: number; arrived: number; emitted: number };

const QUESTIONS = [
  { q: 'Con sodio, sube la intensidad de la luz pero con λ = 600 nm. ¿Salen electrones? ¿Y si pones 400 nm con poca intensidad?', a: 'Con 600 nm (fotones de 2,07 eV < φ = 2,75 eV) no sale ninguno por mucha intensidad que pongas: cada electrón absorbe un solo fotón y ese fotón no tiene energía suficiente. Con 400 nm (3,1 eV) salen, aunque la intensidad sea baja.' },
  { q: 'Con luz que arranca electrones, duplica la intensidad. ¿Qué cambia: el número de electrones o su energía?', a: 'Cambia el número de electrones (la corriente de saturación se duplica), pero no su energía máxima. La energía cinética máxima depende solo de la frecuencia y del metal: Ec = hf − φ.' },
  { q: 'Pon tensión negativa y ajústala al potencial de frenado. ¿Qué mide V₀?', a: 'La energía cinética máxima de los electrones: e·V₀ = Ec,máx. Cuando la tensión de frenado iguala ese valor, ni siquiera los electrones más rápidos llegan al ánodo y la corriente es cero.' },
  { q: 'En la gráfica Ec–f, ¿qué representan la pendiente y la ordenada en el origen?', a: 'La pendiente es la constante de Planck (h = 4,14·10⁻¹⁵ eV·s) y es la misma para todos los metales. La ordenada en el origen es −φ (la función de trabajo). La recta corta el eje en la frecuencia umbral f₀ = φ/h.' },
  { q: '¿Por qué esto no se podía explicar con la física clásica ondulatoria?', a: 'Si la luz fuera solo una onda, más intensidad daría más energía a los electrones y debería haber electrones con cualquier frecuencia dejando pasar tiempo. En la realidad hay frecuencia umbral y la emisión es instantánea: la luz se absorbe en cuantos (fotones) de energía E = hf. Einstein lo explicó en 1905.' },
  { q: 'Elige zinc y luz visible (λ ≥ 400 nm). ¿Y con luz ultravioleta?', a: 'Con luz visible no hay emisión: los fotones tienen menos de 3,1 eV y φ(Zn) = 4,3 eV. Hace falta ultravioleta (λ < 288 nm).' },
];

export default function PhotoelectricSimulator() {
  const [mi, setMi] = useState(2);
  const [lam, setLam] = useState(350);
  const [I, setI] = useState(5);
  const [V, setV] = useState(0);
  const [, setFrame] = useState(0);

  const metal = METALS[mi];
  const E = HC / lam;
  const ke = Math.max(0, E - metal.w);
  const emits = E >= metal.w;
  const f14 = 2998 / lam;
  const f0 = metal.w / HF;
  const lam0 = HC / metal.w;

  const sim = useRef<Sim>({ ph: [], el: [], spawn: 0, nextId: 1, arrived: 0, emitted: 0 });
  const par = useRef({ E, phi: metal.w, V, I });
  par.current = { E, phi: metal.w, V, I };

  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const { E: en, phi, V: vv, I: inten } = par.current;
      const s = sim.current;
      const kmax = Math.max(0, en - phi);

      s.spawn += dt * inten * 1.5;
      while (s.spawn >= 1) {
        s.spawn -= 1;
        s.ph.push({ id: s.nextId++, ty: 98 + Math.random() * 124, t: 0 });
      }
      const keep: Ph[] = [];
      for (const p of s.ph) {
        p.t += dt / 0.7;
        if (p.t >= 1) {
          if (en >= phi) {
            const e = Math.random() < 0.35 ? kmax : kmax * (0.2 + 0.8 * Math.random());
            s.el.push({ id: s.nextId++, x: 0, y: p.ty, dir: 1, ke: e });
            s.emitted++;
          }
        } else keep.push(p);
      }
      s.ph = keep;

      const ek: El[] = [];
      for (const e of s.el) {
        const K = e.ke + vv * e.x;
        if (e.dir > 0 && K <= 0) e.dir = -1;
        const speed = 150 * Math.sqrt(Math.max(K, 0) + 0.1);
        e.x += (e.dir * speed * dt) / D;
        if (e.x >= 1) { s.arrived++; continue; }
        if (e.x <= 0 && e.dir < 0) continue;
        ek.push(e);
      }
      s.el = ek;

      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const s = sim.current;
  const Isat = emits ? 0.5 * I : 0;
  const Icur = V >= 0 ? Isat : ke > 0 ? Isat * Math.max(0, 1 + V / ke) : 0;
  const lampX = 330, lampY = 40;

  /* Gráfica I–V */
  const G1 = { W: 360, H: 220, L: 44, R: 12, T: 14, B: 36 };
  const vx = (v: number) => G1.L + ((v + 6) / 10) * (G1.W - G1.L - G1.R);
  const iy = (i: number) => G1.H - G1.B - (i / 5.5) * (G1.H - G1.B - G1.T);
  const Iof = (v: number) => (v >= 0 ? Isat : ke > 0 ? Isat * Math.max(0, 1 + v / ke) : 0);
  const iv = Array.from({ length: 101 }, (_, k) => -6 + k * 0.1).map((v, k) => `${k ? 'L' : 'M'}${vx(v).toFixed(1)},${iy(Iof(v)).toFixed(1)}`).join(' ');

  /* Gráfica Ec–f */
  const G2 = { W: 360, H: 240, L: 44, R: 12, T: 14, B: 36 };
  const fx = (f: number) => G2.L + (f / 20) * (G2.W - G2.L - G2.R);
  const ey = (e: number) => G2.H - G2.B - ((e + 7) / 15) * (G2.H - G2.B - G2.T);

  const challenges: Challenge[] = [
    { id: 'emit', title: 'Arrancar electrones', text: 'Consigue que la luz arranque electrones del metal.', hint: 'La energía del fotón (1240/λ) debe superar la función de trabajo φ. Baja λ.', solved: emits, live: `E = ${fmt(E)} eV, φ = ${fmt(metal.w)} eV` },
    { id: 'dim', title: 'Más luz, mismo resultado', text: 'Pon la intensidad al máximo (10) con una luz que NO arranque electrones.', hint: 'La intensidad no cambia la energía de cada fotón. Prueba con λ grande.', solved: !emits && I >= 10, live: emits ? 'esta luz sí arranca electrones' : `sin emisión, intensidad ${I}` },
    { id: 'cs', title: 'Cesio y luz verdosa', text: 'Con cesio, consigue emisión con luz visible de 550 nm o más.', hint: 'φ(Cs) = 2,14 eV → λ umbral ≈ 579 nm. Elige λ entre 550 y 579 nm.', solved: metal.s === 'Cs' && lam >= 550 && emits, live: `λ = ${lam} nm` },
    { id: 'zn', title: 'El zinc necesita UV', text: 'Con zinc, comprueba que la luz visible (λ ≥ 400 nm) no arranca electrones.', hint: 'φ(Zn) = 4,3 eV → λ umbral ≈ 288 nm.', solved: metal.s === 'Zn' && lam >= 400 && !emits },
    { id: 'ke3', title: 'Electrones rápidos', text: 'Consigue una energía cinética máxima de al menos 3 eV.', hint: 'Metal con φ baja y fotones muy energéticos (λ pequeña).', solved: ke >= 3, live: `Ec,máx = ${fmt(ke)} eV` },
    { id: 'stop', title: 'Potencial de frenado', text: 'Con emisión y V₀ ≥ 1 V, ajusta la tensión a −V₀ (±0,1 V) hasta anular la corriente.', hint: 'Pulsa «Ajustar al potencial de frenado» o mueve V hasta −Ec,máx.', solved: ke >= 1 && Math.abs(V + ke) <= 0.1, live: `V₀ = ${fmt(ke)} V · V = ${fmt(V)} V` },
  ];

  const plusSign = V >= 0;

  return (
    <div className="space-y-8">
      <div className={`${CARD} space-y-2`}>
        <p className="text-xs font-bold text-slate-500">Metal del cátodo</p>
        <div className="flex flex-wrap gap-1.5">
          {METALS.map((m, i) => (
            <button key={m.s} type="button" onClick={() => setMi(i)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${mi === i ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={mi === i ? { backgroundColor: BLUE } : undefined}>
              {m.s} · φ = {m.w} eV
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          <svg viewBox="0 0 600 330" className="w-full h-auto rounded-xl select-none" role="img" aria-label="Célula fotoeléctrica con luz incidente, electrones y amperímetro">
            <rect width={600} height={330} fill="#f8fafc" />

            {/* Haz de luz */}
            <polygon points={`${lampX - 8},${lampY + 12} ${lampX + 8},${lampY + 12} 206,226 206,96`} fill={wlColor(lam)} opacity={0.1 + I * 0.018} />
            <circle cx={lampX} cy={lampY} r={15} fill={wlColor(lam)} stroke="#334155" strokeWidth={2.5} />
            <text x={lampX + 24} y={lampY + 5} fontSize="12" fontWeight="800" fill="#334155">{lam} nm · {region(lam)}</text>

            {/* Tubo */}
            <rect x={150} y={70} width={370} height={180} rx={22} fill="#e0f2fe" fillOpacity={0.45} stroke="#94a3b8" strokeWidth={3} />
            <rect x={196} y={90} width={10} height={140} rx={2} fill={metal.c} stroke="#334155" strokeWidth={1.5} />
            <rect x={466} y={90} width={10} height={140} rx={2} fill="#64748b" stroke="#334155" strokeWidth={1.5} />
            <text x={201} y={84} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">cátodo ({metal.s})</text>
            <text x={471} y={84} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">ánodo</text>
            <text x={174} y={165} textAnchor="middle" fontSize="20" fontWeight="900" fill={plusSign ? '#2563eb' : '#dc2626'}>{plusSign ? '−' : '+'}</text>
            <text x={498} y={165} textAnchor="middle" fontSize="20" fontWeight="900" fill={plusSign ? '#dc2626' : '#2563eb'}>{plusSign ? '+' : '−'}</text>

            {/* Fotones */}
            {s.ph.map((p) => {
              const x = lampX + (206 - lampX) * p.t, y = lampY + 14 + (p.ty - (lampY + 14)) * p.t;
              const bx = x - (206 - lampX) * 0.05, by = y - (p.ty - lampY - 14) * 0.05;
              return (
                <g key={p.id}>
                  <line x1={bx} y1={by} x2={x} y2={y} stroke={wlColor(lam)} strokeWidth={3} strokeLinecap="round" />
                  <circle cx={x} cy={y} r={4.5} fill={wlColor(lam)} stroke="#fff" strokeWidth={1} />
                </g>
              );
            })}

            {/* Electrones */}
            {s.el.map((e) => (
              <circle key={e.id} cx={CX0 + e.x * D} cy={e.y} r={4.8} fill="#2563eb" stroke="#fff" strokeWidth={1.2} />
            ))}

            {/* Circuito exterior */}
            <polyline points="201,230 201,290 306,290" fill="none" stroke="#475569" strokeWidth={3} strokeLinejoin="round" />
            <polyline points="354,290 412,290" fill="none" stroke="#475569" strokeWidth={3} />
            <polyline points="440,290 471,290 471,230" fill="none" stroke="#475569" strokeWidth={3} strokeLinejoin="round" />
            <circle cx={330} cy={290} r={24} fill="#fff" stroke="#334155" strokeWidth={2.5} />
            <text x={330} y={286} textAnchor="middle" fontSize="14" fontWeight="800" fill={BLUE}>A</text>
            <text x={330} y={302} textAnchor="middle" fontSize="11" fontWeight="800" fill={BLUE}>{fmt(Icur)} µA</text>
            <line x1={plusSign ? 420 : 430} y1={plusSign ? 276 : 280} x2={plusSign ? 420 : 430} y2={plusSign ? 304 : 300} stroke="#0f172a" strokeWidth={4} />
            <line x1={plusSign ? 432 : 418} y1={plusSign ? 281 : 275} x2={plusSign ? 432 : 418} y2={plusSign ? 299 : 305} stroke="#0f172a" strokeWidth={4} />
            <text x={426} y={320} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">V = {fmt(V)} V</text>
          </svg>
          <div className="px-2 pt-2 text-sm text-slate-700 space-y-1">
            <p className="font-semibold">
              {emits
                ? V < 0 && Icur === 0
                  ? 'Hay electrones emitidos pero la tensión de frenado los devuelve todos al cátodo: I = 0.'
                  : `Cada fotón arranca un electrón con hasta ${fmt(ke)} eV de energía cinética.`
                : 'Los fotones no tienen energía suficiente: no se emite ningún electrón, por muy intensa que sea la luz.'}
            </p>
            <p className="text-[11px] text-slate-500">Electrones emitidos: {s.emitted} · llegados al ánodo: {s.arrived}. Corriente mostrada según el modelo simplificado.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <Slider label="\lambda" value={lam} onChange={setLam} min={150} max={800} step={1} unit="nm" color={BLUE} />
            <div className="h-3 rounded-full" style={{ background: 'linear-gradient(90deg,#a855f7 0%,#a855f7 35%,#3b82f6 40%,#22c55e 55%,#eab308 65%,#ef4444 75%,#dc2626 100%)' }} />
            <div className="flex justify-between text-[10px] font-bold text-slate-500 -mt-3"><span>150 nm (UV)</span><span>380–750 nm (visible)</span><span>800 nm (IR)</span></div>
            <Slider label="I" value={I} onChange={setI} min={1} max={10} step={1} color={BLUE} />
            <p className="text-[11px] text-slate-500 -mt-2">Intensidad = número de fotones por segundo.</p>
            <Slider label="V" value={V} onChange={setV} min={-6} max={6} step={0.05} unit="V" color={BLUE} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setV(-Math.round(ke * 100) / 100)} disabled={!emits} className="bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-semibold text-xs py-2.5 rounded-xl transition">Ajustar al potencial de frenado</button>
              <button type="button" onClick={() => setV(0)} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs py-2.5 rounded-xl transition">V = 0</button>
            </div>
          </div>

          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            <div className="overflow-x-auto"><MathText text={`$E = \\frac{hc}{\\lambda} = \\frac{1239{,}84}{${lam}} = ${fmt(E)}\\ \\text{eV}$`} /></div>
            <div className="overflow-x-auto"><MathText text={`$f = ${fmt(f14)} \\cdot 10^{14}\\ \\text{Hz}$`} /></div>
            <div className="overflow-x-auto"><MathText text={`$E_c = hf - \\varphi = ${fmt(E)} - ${fmt(metal.w)} = ${emits ? fmt(ke) : '\\text{(negativo)}'}\\ ${emits ? '\\text{eV}' : ''}$`} /></div>
            <p className="font-semibold" style={{ color: BLUE }}>{emits ? `Potencial de frenado V₀ = ${fmt(ke)} V` : 'E < φ: no hay efecto fotoeléctrico'}</p>
            <p className="pt-1 border-t border-slate-100 text-xs text-slate-500">Umbral del {metal.name.toLowerCase()}: f₀ = {fmt(f0 / 10)}·10¹⁵ Hz, λ₀ = {fmt(lam0)} nm ({region(lam0)}).</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className={`${CARD} sm:p-3`}>
          <p className="text-sm font-black text-slate-900">Corriente frente a tensión</p>
          <svg viewBox={`0 0 ${G1.W} ${G1.H}`} className="w-full h-auto" role="img" aria-label="Corriente fotoeléctrica en función de la tensión aplicada">
            {[0, 1, 2, 3, 4, 5].map((v) => <g key={v}><line x1={G1.L} y1={iy(v)} x2={G1.W - G1.R} y2={iy(v)} stroke="#e2e8f0" /><text x={G1.L - 5} y={iy(v) + 4} textAnchor="end" fontSize="10.5" fill="#64748b">{v}</text></g>)}
            {[-6, -4, -2, 0, 2, 4].map((v) => <text key={v} x={vx(v)} y={G1.H - 18} textAnchor="middle" fontSize="10.5" fill="#64748b">{v}</text>)}
            <line x1={G1.L} y1={G1.H - G1.B} x2={G1.W - G1.R} y2={G1.H - G1.B} stroke="#475569" strokeWidth={1.4} />
            <line x1={vx(0)} y1={G1.T} x2={vx(0)} y2={G1.H - G1.B} stroke="#94a3b8" />
            <text x={(G1.L + G1.W - G1.R) / 2} y={G1.H - 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">V (voltios)</text>
            <text x={12} y={G1.H / 2 - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155" transform={`rotate(-90 12 ${G1.H / 2 - 10})`}>I (µA)</text>
            <path d={iv} fill="none" stroke={BLUE} strokeWidth={3} />
            {ke > 0 && emits && (
              <>
                <line x1={vx(-ke)} y1={iy(0)} x2={vx(-ke)} y2={iy(1.2)} stroke="#dc2626" strokeWidth={2} strokeDasharray="4 3" />
                <text x={vx(-ke)} y={iy(1.2) - 5} textAnchor="middle" fontSize="11" fontWeight="800" fill="#dc2626">−V₀ = {fmt(-ke)}</text>
              </>
            )}
            <circle cx={vx(V)} cy={iy(Icur)} r={7} fill="#0f172a" stroke="#fff" strokeWidth={2} />
          </svg>
          <p className="text-[11px] text-slate-500">La meseta es la corriente de saturación (proporcional a la intensidad). La corriente cae a cero en −V₀.</p>
        </div>

        <div className={`${CARD} sm:p-3`}>
          <p className="text-sm font-black text-slate-900">Energía cinética máxima frente a la frecuencia</p>
          <svg viewBox={`0 0 ${G2.W} ${G2.H}`} className="w-full h-auto" role="img" aria-label="Energía cinética máxima en función de la frecuencia para varios metales">
            {[-6, -4, -2, 0, 2, 4, 6].map((v) => <g key={v}><line x1={G2.L} y1={ey(v)} x2={G2.W - G2.R} y2={ey(v)} stroke={v === 0 ? '#475569' : '#e2e8f0'} strokeWidth={v === 0 ? 1.5 : 1} /><text x={G2.L - 5} y={ey(v) + 4} textAnchor="end" fontSize="10.5" fill="#64748b">{v}</text></g>)}
            {[0, 5, 10, 15, 20].map((f) => <text key={f} x={fx(f)} y={G2.H - 18} textAnchor="middle" fontSize="10.5" fill="#64748b">{f}</text>)}
            <line x1={G2.L} y1={G2.T} x2={G2.L} y2={G2.H - G2.B} stroke="#475569" strokeWidth={1.4} />
            <text x={(G2.L + G2.W - G2.R) / 2} y={G2.H - 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">f (·10¹⁴ Hz)</text>
            <text x={12} y={G2.H / 2 - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155" transform={`rotate(-90 12 ${G2.H / 2 - 10})`}>Ec,máx (eV)</text>
            {METALS.map((m, i) => (
              <g key={m.s} opacity={i === mi ? 1 : 0.35}>
                <line x1={fx(0)} y1={ey(-m.w)} x2={fx(20)} y2={ey(HF * 20 - m.w)} stroke={m.c} strokeWidth={i === mi ? 3 : 1.6} strokeDasharray={i === mi ? undefined : '4 3'} />
                <circle cx={fx(m.w / HF)} cy={ey(0)} r={i === mi ? 5 : 3} fill={m.c} />
                {i === mi && <text x={fx(m.w / HF) + 6} y={ey(0) - 7} fontSize="10.5" fontWeight="800" fill={m.c}>f₀ = {fmt(m.w / HF / 10)}·10¹⁵</text>}
              </g>
            ))}
            <circle cx={fx(clamp(f14, 0, 20))} cy={ey(clamp(HF * f14 - metal.w, -7, 8))} r={7} fill={emits ? '#0f172a' : '#fff'} stroke="#0f172a" strokeWidth={3} />
          </svg>
          <p className="text-[11px] text-slate-500">Pendiente = h (igual en todos los metales) · corte con el eje vertical = −φ · punto hueco: sin emisión.</p>
        </div>
      </div>

      <ChallengePanel simId="fotoelectrico" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}