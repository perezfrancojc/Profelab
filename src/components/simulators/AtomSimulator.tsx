'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, fmt } from './shared/ui';

const HC = 1239.84; // eV·nm
const E0 = 13.6;
const NMAX = 6;
const SIZE = 560;
const C = SIZE / 2;
const PV = 320;
const SERIES = ['', 'Lyman', 'Balmer', 'Paschen', 'Brackett', 'Pfund'];

const rOf = (n: number) => 26 + (n - 1) * 42;
const en = (n: number, Z: number) => -(E0 * Z * Z) / (n * n);
const dE = (a: number, b: number, Z: number) => E0 * Z * Z * (1 / (a * a) - 1 / (b * b)); // a < b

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
const tag = (nm: number) => (nm < 380 ? 'UV' : nm > 750 ? 'IR' : 'visible');

type Photon = {
  id: number; kind: 'in' | 'out'; x: number; y: number; vx: number; vy: number;
  nm: number; energy: number; color: string; from: number;
  outcome?: 'abs' | 'ion' | 'pass'; m?: number;
};
type Line = { nm: number; from: number; to: number };
type Last = { from: number; to: number; nm: number; E: number; kind: 'abs' | 'em' };
type Sim = {
  level: number; theta: number; r: number; ion: boolean; ex: number; ey: number; evx: number; evy: number;
  photons: Photon[]; nextId: number; idle: number; Z: number; auto: boolean;
};

const QUESTIONS = [
  { q: 'Con el hidrógeno en n = 1, prueba 10,0 eV y luego 10,2 eV. ¿Qué diferencia hay?', a: 'Con 10,2 eV el fotón coincide exactamente con el salto n = 1 → 2 y se absorbe. Con 10,0 eV no hay ningún salto permitido: la energía está cuantizada y el átomo no puede absorber "un poco".' },
  { q: 'Excita el electrón a n = 3 y deja que caiga de dos maneras: 3 → 1 directo, o 3 → 2 → 1. ¿Qué fotones se emiten y dónde caen en el espectro?', a: 'Directo: un solo fotón ultravioleta (102,6 nm). Por pasos: uno rojo (656 nm, visible, serie Balmer) y otro ultravioleta (121,6 nm). La suma de energías es la misma en los dos caminos.' },
  { q: '¿Por qué solo algunas líneas del hidrógeno se ven con los ojos?', a: 'Porque solo los saltos que terminan en n = 2 (serie de Balmer) liberan entre 1,9 y 3,4 eV, la energía de la luz visible. Los que acaban en n = 1 (Lyman) son ultravioleta y los que acaban en n ≥ 3 son infrarrojos: existen, pero no se ven.' },
  { q: 'Lanza un fotón de 14 eV al hidrógeno en n = 1. ¿Qué pasa con la energía sobrante?', a: 'La energía de ionización es 13,6 eV: el electrón escapa y los 0,4 eV restantes se convierten en su energía cinética.' },
  { q: 'Cambia a He⁺. ¿Por qué todas las líneas se desplazan hacia el ultravioleta?', a: 'En un átomo hidrogenoide E = −13,6·Z²/n². Con Z = 2 las energías se multiplican por 4 y las longitudes de onda se dividen entre 4: las líneas se mueven a la izquierda del espectro.' },
];

const EVT_W = 20, EVT_R = 540; // límites del espectro
const LOGMIN = 1, LOGSPAN = 3; // 10 nm … 10 000 nm
const SXF = (nm: number) => EVT_W + ((Math.log10(nm) - LOGMIN) / LOGSPAN) * (EVT_R - EVT_W);

export default function AtomSimulator() {
  const [Z, setZ] = useState(1);
  const [lvl, setLvl] = useState(1);
  const [ionized, setIonized] = useState(false);
  const [pe, setPe] = useState(10.2);
  const [auto, setAuto] = useState(false);
  const [msg, setMsg] = useState('Elige la energía del fotón y pulsa «Lanzar fotón».');
  const [lines, setLines] = useState<Line[]>([]);
  const [events, setEvents] = useState<string[]>([]);
  const [last, setLast] = useState<Last | null>(null);
  const [, setFrame] = useState(0);

  const sim = useRef<Sim>({
    level: 1, theta: 0, r: rOf(1), ion: false, ex: 0, ey: 0, evx: 0, evy: 0,
    photons: [], nextId: 1, idle: 0, Z: 1, auto: false,
  });
  const api = useRef<{ hit: (p: Photon) => void; decay: (k: number) => void }>({ hit: () => {}, decay: () => {} });

  sim.current.Z = Z;
  sim.current.auto = auto;

  const pushEvent = (e: string) => setEvents((prev) => (prev.includes(e) ? prev : [...prev, e]));

  const emit = (from: number, to: number) => {
    const s = sim.current;
    const E = dE(to, from, s.Z);
    const nm = HC / E;
    s.photons.push({
      id: s.nextId++, kind: 'out',
      x: C + s.r * Math.cos(s.theta), y: C - s.r * Math.sin(s.theta),
      vx: Math.cos(s.theta) * 240, vy: -Math.sin(s.theta) * 240,
      nm, energy: E, color: wlColor(nm), from,
    });
    return { E, nm };
  };

  const decay = (k: number) => {
    const s = sim.current;
    if (s.ion || k < 1 || k >= s.level) return;
    const from = s.level;
    const { E, nm } = emit(from, k);
    s.level = k;
    setLvl(k);
    setLast({ from, to: k, nm, E, kind: 'em' });
    setMsg(`Emisión n = ${from} → n = ${k}: fotón de ${fmt(E)} eV, λ = ${fmt(nm)} nm (${region(nm)}${k <= 5 ? `, serie de ${SERIES[k]}` : ''}).`);
    setLines((prev) => (prev.some((l) => l.from === from && l.to === k) ? prev : [...prev, { nm, from, to: k }]));
    pushEvent(`emit:${from}-${k}:Z${s.Z}`);
    if (k === 1) pushEvent('toground');
  };

  const hit = (p: Photon) => {
    const s = sim.current;
    if (p.outcome === 'abs' && p.m) {
      const from = s.level;
      s.level = p.m;
      setLvl(p.m);
      setLast({ from, to: p.m, nm: p.nm, E: p.energy, kind: 'abs' });
      setMsg(`Fotón absorbido: el electrón salta de n = ${from} a n = ${p.m} (ΔE = ${fmt(p.energy)} eV). Ahora está excitado.`);
      pushEvent(`jump:${from}-${p.m}`);
    } else if (p.outcome === 'ion') {
      const ke = Math.max(0, p.energy + en(s.level, s.Z));
      const v = 70 + 55 * Math.sqrt(ke);
      s.ex = C + s.r * Math.cos(s.theta);
      s.ey = C - s.r * Math.sin(s.theta);
      s.evx = Math.cos(s.theta) * v;
      s.evy = -Math.sin(s.theta) * v;
      s.ion = true;
      setIonized(true);
      setMsg(`¡Ionización! El electrón escapa con ${fmt(ke)} eV de energía cinética (E fotón − energía de ionización).`);
      pushEvent('ionized');
    }
  };
  api.current = { hit, decay };

  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const s = sim.current;

      if (!s.ion) {
        s.theta += (2.6 / s.level) * dt;
        s.r += (rOf(s.level) - s.r) * Math.min(1, dt * 7);
      } else {
        s.ex += s.evx * dt;
        s.ey += s.evy * dt;
      }
      const ex = s.ion ? s.ex : C + s.r * Math.cos(s.theta);
      const ey = s.ion ? s.ey : C - s.r * Math.sin(s.theta);

      const keep: Photon[] = [];
      for (const p of s.photons) {
        if (p.kind === 'in' && (p.outcome === 'abs' || p.outcome === 'ion') && !s.ion) {
          const dx = ex - p.x, dy = ey - p.y, d = Math.hypot(dx, dy) || 1;
          if (d < 12) {
            if (p.from === s.level) { api.current.hit(p); continue; }
            p.outcome = 'pass';
          } else { p.vx = (dx / d) * PV; p.vy = (dy / d) * PV; }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x > -60 && p.x < SIZE + 60 && p.y > -60 && p.y < SIZE + 60) keep.push(p);
      }
      s.photons = keep;

      if (s.auto && !s.ion && s.level > 1) {
        s.idle += dt;
        if (s.idle > 2) { s.idle = 0; api.current.decay(1 + Math.floor(Math.random() * (s.level - 1))); }
      } else s.idle = 0;

      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const reset = () => {
    const s = sim.current;
    s.level = 1; s.ion = false; s.photons = []; s.r = rOf(1);
    setLvl(1); setIonized(false); setLast(null); setLines([]);
    setMsg('Átomo en estado fundamental. Elige la energía del fotón y pulsa «Lanzar fotón».');
  };

  const changeZ = (v: '1' | '2' | '3') => {
    const z = Number(v);
    sim.current.Z = z;
    setZ(z);
    setPe(Math.round(10.2 * z * z * 100) / 100);
    reset();
  };

  const fire = () => {
    const s = sim.current;
    const E = pe;
    const nm = HC / E;
    const n = s.level;
    let outcome: 'abs' | 'ion' | 'pass' = 'pass';
    let m: number | undefined;
    if (!s.ion) {
      if (E >= -en(n, Z) - 1e-6) outcome = 'ion';
      else for (let k = n + 1; k <= NMAX; k++) if (Math.abs(E - dE(n, k, Z)) <= 0.05) { outcome = 'abs'; m = k; break; }
    }
    s.photons.push({
      id: s.nextId++, kind: 'in', x: -20, y: outcome === 'pass' ? C + (Math.random() * 70 - 35) : C,
      vx: PV, vy: 0, nm, energy: E, color: wlColor(nm), from: n, outcome, m,
    });
    if (outcome === 'pass') {
      setMsg(s.ion ? 'El átomo ya está ionizado: pulsa «Reiniciar átomo».' : `Fotón de ${fmt(E)} eV (${fmt(nm)} nm, ${region(nm)}): no coincide con ninguna transición permitida desde n = ${n}. Atraviesa el átomo sin ser absorbido.`);
    } else {
      setMsg(`Fotón de ${fmt(E)} eV (${fmt(nm)} nm, ${region(nm)}) en camino…`);
    }
  };

  const s = sim.current;
  const ex = s.ion ? s.ex : C + s.r * Math.cos(s.theta);
  const ey = s.ion ? s.ey : C - s.r * Math.sin(s.theta);
  const maxE = Math.round(E0 * Z * Z * 1.15 * 10) / 10;
  const nmNow = HC / pe;

  // Diagrama de niveles (espaciado uniforme: esquema, no a escala)
  const yL = (n: number) => 352 - (n - 1) * 58;

  // Transiciones posibles (marcas grises del espectro)
  const possible: { nm: number }[] = [];
  for (let n = 2; n <= NMAX; n++) for (let k = 1; k < n; k++) possible.push({ nm: HC / dE(k, n, Z) });

  const challenges: Challenge[] = [
    { id: 'first', title: 'Primer salto cuántico', text: 'Consigue que el electrón absorba un fotón y suba de nivel.', hint: 'Usa uno de los botones «n → m» con la energía exacta de una transición, y lanza el fotón.', solved: events.some((e) => e.startsWith('jump:')), live: `nivel actual n = ${lvl}` },
    { id: 'big', title: 'Salto grande', text: 'Lleva el electrón de n = 1 a n = 4 con un único fotón.', hint: 'La energía necesaria es 13,6·(1 − 1/16) ≈ 12,75 eV.', solved: events.includes('jump:1-4') },
    { id: 'red', title: 'La luz roja del hidrógeno', text: 'En el hidrógeno, emite la línea roja de Balmer: la transición n = 3 → n = 2 (656 nm).', hint: 'Excita el electrón a n = 3 (12,09 eV) y, cuando esté ahí, pulsa «Caer a n = 2».', solved: events.includes('emit:3-2:Z1') },
    { id: 'lyman', title: 'Hasta el fundamental', text: 'Provoca cualquier emisión que termine en n = 1 (serie de Lyman, ultravioleta).', hint: 'Desde cualquier nivel excitado, pulsa «Caer a n = 1».', solved: events.includes('toground') },
    { id: 'ion', title: 'Arrancar el electrón', text: 'Ioniza el átomo.', hint: 'Necesitas una energía igual o mayor que la de ionización: 13,6·Z² eV desde n = 1.', solved: events.includes('ionized') },
  ];

  const bandStops = Array.from({ length: 9 }, (_, i) => {
    const nm = 380 + (370 * i) / 8;
    return { o: (Math.log10(nm) - Math.log10(380)) / (Math.log10(750) - Math.log10(380)), c: wlColor(nm) };
  });

  const Swatch = ({ nm }: { nm: number }) => (
    <i className="w-3 h-3 rounded-full inline-block shrink-0 border border-slate-400/60" style={{ background: wlColor(nm) }} />
  );

  return (
    <div className="space-y-8">
      <Tabs value={String(Z) as '1' | '2' | '3'} onChange={changeZ} items={[{ id: '1', label: 'Hidrógeno (H)' }, { id: '2', label: 'Helio ionizado (He⁺)' }, { id: '3', label: 'Litio 2+ (Li²⁺)' }]} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          <div className={`${CARD} sm:p-3`}>
            <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full h-auto select-none rounded-xl" role="img" aria-label={`Modelo de Bohr: electrón en el nivel n = ${lvl}`}>
              <defs>
                <radialGradient id="atom-nuc"><stop offset="0" stopColor="#fecaca" /><stop offset="1" stopColor="#dc2626" /></radialGradient>
                <filter id="atom-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4" /></filter>
              </defs>
              <rect width={SIZE} height={SIZE} fill="#0b1220" />

              {Array.from({ length: NMAX }, (_, i) => i + 1).map((n) => (
                <g key={n}>
                  <circle cx={C} cy={C} r={rOf(n)} fill="none" stroke={n === lvl && !ionized ? '#38bdf8' : 'rgba(255,255,255,0.2)'} strokeWidth={n === lvl && !ionized ? 2 : 1} strokeDasharray="4 6" />
                  <text x={C} y={C - rOf(n) - 5} textAnchor="middle" fontSize="11" fill="rgba(255,255,255,0.55)">n = {n}</text>
                </g>
              ))}

              <circle cx={C} cy={C} r={13 + Z * 2} fill="url(#atom-nuc)" />
              <text x={C} y={C + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">{Z}p⁺</text>

              {ex > -40 && ex < SIZE + 40 && ey > -40 && ey < SIZE + 40 && (
                <g>
                  <circle cx={ex} cy={ey} r={14} fill="#38bdf8" opacity={0.7} filter="url(#atom-glow)" />
                  <circle cx={ex} cy={ey} r={7.5} fill="#e0f2fe" stroke="#38bdf8" strokeWidth={2} />
                  <text x={ex} y={ey + 3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill="#0c4a6e">−</text>
                </g>
              )}

              {/* Fotones: la longitud de onda dibujada depende de λ (escala logarítmica) */}
              {s.photons.map((p) => {
                const v = Math.hypot(p.vx, p.vy) || 1;
                const ux = p.vx / v, uy = p.vy / v;
                const lam = 6 + 10 * Math.log10(Math.max(10, p.nm) / 10);
                const amp0 = p.nm < 380 ? 7 : p.nm > 750 ? 4.5 : 5.5;
                let d = '';
                for (let k = 0; k <= 30; k++) {
                  const along = -k * 2.2;
                  const amp = amp0 * Math.sin((k * 2.2 * 2 * Math.PI) / lam) * (1 - k / 34);
                  d += `${k ? 'L' : 'M'}${(p.x + ux * along - uy * amp).toFixed(1)},${(p.y + uy * along + ux * amp).toFixed(1)} `;
                }
                const dashed = p.nm < 380 ? '2 3' : p.nm > 750 ? '9 4' : undefined;
                return (
                  <g key={p.id}>
                    <path d={d} fill="none" stroke={p.color} strokeWidth={p.nm < 380 ? 3 : 2.4} strokeLinecap="round" strokeDasharray={dashed} />
                    <circle cx={p.x} cy={p.y} r={5} fill={p.color} />
                    <circle cx={p.x} cy={p.y} r={9} fill={p.color} opacity={0.35} filter="url(#atom-glow)" />
                    <text x={p.x} y={p.y - 14} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" stroke="#0b1220" strokeWidth={3} paintOrder="stroke">
                      {fmt(p.nm)} nm · {tag(p.nm)}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="text-sm text-slate-700 font-semibold px-2 pt-2 min-h-[3.2rem]">{msg}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 px-2 pb-1">
              <span><b style={{ color: '#a855f7' }}>Ultravioleta</b>: onda corta, muy energético (punteado)</span>
              <span><b>Visible</b>: onda media, color real</span>
              <span><b style={{ color: '#dc2626' }}>Infrarrojo</b>: onda larga, poco energético (rayado)</span>
            </div>
          </div>

          {/* Espectro completo */}
          <div className={`${CARD} sm:p-4 space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-black text-slate-900">Espectro de emisión completo</p>
              {lines.length > 0 && <button type="button" onClick={() => setLines([])} className="text-xs font-bold underline text-slate-500">Borrar espectro</button>}
            </div>
            <svg viewBox="0 0 560 118" className="w-full h-auto" role="img" aria-label="Espectro de emisión del átomo, de ultravioleta a infrarrojo">
              <defs>
                <linearGradient id="spec-band" x1="0" y1="0" x2="1" y2="0">
                  {bandStops.map((b) => <stop key={b.o} offset={b.o} stopColor={b.c} />)}
                </linearGradient>
              </defs>
              <rect x={EVT_W} y={8} width={EVT_R - EVT_W} height={46} fill="#0b1220" rx={4} />
              <rect x={SXF(380)} y={8} width={SXF(750) - SXF(380)} height={46} fill="url(#spec-band)" opacity={0.9} />
              <text x={(EVT_W + SXF(380)) / 2} y={22} textAnchor="middle" fontSize="10" fontWeight="700" fill="#c4b5fd">ULTRAVIOLETA</text>
              <text x={(SXF(380) + SXF(750)) / 2} y={22} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0b1220">VISIBLE</text>
              <text x={(SXF(750) + EVT_R) / 2} y={22} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fca5a5">INFRARROJO</text>

              {possible.map((p, i) => <line key={i} x1={SXF(p.nm)} y1={44} x2={SXF(p.nm)} y2={54} stroke="#94a3b8" strokeWidth={1.5} />)}

              {lines.map((l) => (
                <line key={`${l.from}-${l.to}`} x1={SXF(l.nm)} y1={6} x2={SXF(l.nm)} y2={54} stroke={wlColor(l.nm)} strokeWidth={3.5} />
              ))}
              {lines.map((l, i) => (
                <g key={`t${l.from}-${l.to}`}>
                  <line x1={SXF(l.nm)} y1={54} x2={SXF(l.nm)} y2={62 + (i % 3) * 11} stroke="#94a3b8" strokeWidth={0.8} />
                  <text x={SXF(l.nm)} y={72 + (i % 3) * 11} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{l.from}→{l.to}</text>
                </g>
              ))}

              {[10, 100, 1000, 10000].map((nm) => (
                <g key={nm}>
                  <line x1={SXF(nm)} y1={54} x2={SXF(nm)} y2={58} stroke="#64748b" />
                  <text x={SXF(nm)} y={112} textAnchor={nm === 10 ? 'start' : nm === 10000 ? 'end' : 'middle'} fontSize="10" fill="#64748b">{nm >= 1000 ? `${nm / 1000} µm` : `${nm} nm`}</text>
                </g>
              ))}
            </svg>
            <p className="text-[11px] text-slate-500">Escala logarítmica de longitud de onda. Marcas grises: todas las líneas posibles (n ≤ {NMAX}); las de color son las que has producido, con su transición debajo.</p>
            {lines.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {lines.map((l) => (
                  <span key={`${l.from}-${l.to}`} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">
                    <Swatch nm={l.nm} /> {l.from}→{l.to} · {fmt(l.nm)} nm · {region(l.nm)}{l.to <= 5 ? ` · ${SERIES[l.to]}` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <Slider label="E_{\text{fotón}}" value={Math.min(pe, maxE)} onChange={setPe} min={0.5} max={maxE} step={0.01} unit="eV" color={BLUE} />
            <div className="flex items-center gap-2 flex-wrap">
              <label htmlFor="atom-e" className="text-xs font-bold text-slate-600">Energía exacta:</label>
              <input id="atom-e" type="number" step="0.01" min={0.1} value={pe} onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v > 0) setPe(v); }} className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold" />
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Swatch nm={nmNow} />
                λ = {fmt(nmNow)} nm · {region(nmNow)}
              </span>
            </div>

            {!ionized && lvl < NMAX && (
              <div>
                <p className="text-xs font-bold text-slate-500 mb-1.5">Energías de absorción desde n = {lvl}</p>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: NMAX - lvl }, (_, i) => lvl + 1 + i).map((m) => (
                    <button key={m} type="button" onClick={() => setPe(Math.round(dE(lvl, m, Z) * 100) / 100)} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
                      <Swatch nm={HC / dE(lvl, m, Z)} /> {lvl}→{m} · {fmt(dE(lvl, m, Z))} eV
                    </button>
                  ))}
                  <button type="button" onClick={() => setPe(Math.round(-en(lvl, Z) * 100) / 100 + 0.5)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
                    Ionizar · {fmt(-en(lvl, Z))} eV
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={fire} className="text-white font-bold text-sm py-3 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>Lanzar fotón</button>
              <button type="button" onClick={reset} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm py-3 rounded-xl transition">Reiniciar átomo</button>
            </div>
          </div>

          <div className={`${CARD} space-y-3`}>
            <p className="text-sm font-black text-slate-900">Relajación del electrón excitado</p>
            {lvl > 1 && !ionized ? (
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: lvl - 1 }, (_, i) => i + 1).map((k) => (
                  <button key={k} type="button" onClick={() => decay(k)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold bg-slate-100 text-slate-800 hover:bg-slate-200 transition">
                    <Swatch nm={HC / dE(k, lvl, Z)} /> Caer a n = {k} <span className="text-xs font-semibold text-slate-500">({fmt(HC / dE(k, lvl, Z))} nm)</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">{ionized ? 'El átomo está ionizado.' : 'El electrón está en el nivel fundamental: excítalo primero.'}</p>
            )}
            <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
              Relajación automática (a los 2 s, nivel al azar)
            </label>
          </div>

          <div className={`${CARD} sm:p-4`}>
            <p className="text-sm font-black text-slate-900 mb-1">Niveles de energía</p>
            <svg viewBox="0 0 400 390" className="w-full h-auto" role="img" aria-label="Diagrama de niveles de energía">
              <text x={14} y={14} fontSize="10.5" fill="#64748b">n</text>
              <text x={386} y={14} fontSize="10.5" fill="#64748b" textAnchor="end">Energía</text>

              <line x1={44} y1={28} x2={290} y2={28} stroke="#94a3b8" strokeDasharray="4 4" />
              <text x={30} y={32} textAnchor="end" fontSize="12" fontWeight="700" fill="#334155">∞</text>
              <text x={386} y={32} textAnchor="end" fontSize="11" fill="#64748b">0 eV</text>

              {Array.from({ length: NMAX }, (_, i) => i + 1).map((n) => {
                const act = n === lvl && !ionized;
                return (
                  <g key={n}>
                    <line x1={44} y1={yL(n)} x2={290} y2={yL(n)} stroke={act ? BLUE : '#cbd5e1'} strokeWidth={act ? 3 : 1.5} />
                    <text x={30} y={yL(n) + 4} textAnchor="end" fontSize="12" fontWeight="700" fill={act ? BLUE : '#334155'}>{n}</text>
                    <text x={386} y={yL(n) + 4} textAnchor="end" fontSize="11" fill={act ? BLUE : '#64748b'} fontWeight={act ? 700 : 400}>{fmt(en(n, Z))} eV</text>
                  </g>
                );
              })}
              {!ionized && <circle cx={64} cy={yL(lvl)} r={6.5} fill={BLUE} stroke="#fff" strokeWidth={2} />}

              {last && (() => {
                const y1 = yL(last.from), y2 = yL(last.to), col = wlColor(last.nm), up = y2 < y1;
                const ym = (y1 + y2) / 2;
                const label1 = `${last.kind === 'abs' ? 'Absorbe' : 'Emite'} ${fmt(last.E)} eV`;
                const label2 = `${fmt(last.nm)} nm · ${tag(last.nm)}`;
                return (
                  <g>
                    <line x1={170} y1={y1} x2={170} y2={y2 + (up ? 9 : -9)} stroke={col} strokeWidth={4} strokeDasharray={last.kind === 'abs' ? undefined : '6 4'} />
                    <polygon points={up ? `170,${y2} 163,${y2 + 12} 177,${y2 + 12}` : `170,${y2} 163,${y2 - 12} 177,${y2 - 12}`} fill={col} />
                    <rect x={182} y={ym - 17} width={104} height={34} rx={6} fill="#fff" stroke="#cbd5e1" />
                    <text x={234} y={ym - 3} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">{label1}</text>
                    <text x={234} y={ym + 11} textAnchor="middle" fontSize="10.5" fill="#475569">{label2}</text>
                  </g>
                );
              })()}
            </svg>
            <p className="text-[11px] text-slate-500">Esquema con niveles equiespaciados para que se lean bien (en realidad se juntan al subir de n). Flecha continua: absorción · discontinua: emisión.</p>
          </div>

          <div className={`${CARD} space-y-1.5 text-sm text-slate-700`}>
            <p><MathText text={`$E_n = -\\frac{13{,}6\\,Z^2}{n^2}\\ \\text{eV}$`} /></p>
            <p><MathText text={`$\\Delta E = E_m - E_n$`} /> · <MathText text={`$\\lambda = \\frac{1239{,}84}{\\Delta E}\\ \\text{nm}$`} /></p>
            <p><span className="font-bold text-slate-900">Nivel actual: </span>n = {ionized ? '∞ (ionizado)' : lvl} · <span className="font-bold text-slate-900">Energía: </span>{ionized ? '≥ 0 eV' : `${fmt(en(lvl, Z))} eV`}</p>
          </div>
        </div>
      </div>

      <ChallengePanel simId="atomo" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}