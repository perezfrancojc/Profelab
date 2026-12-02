'use client';

import { useEffect, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Kind = 'metal' | 'ionic' | 'polar' | 'apolar';
type El = { s: string; name: string; en: number; rad: number; metal: boolean; ch: number; color: string; text: string };
type Tab = 'bond' | 'solid';
type SType = 'ionic' | 'metal' | 'mol';

const ELS: El[] = [
  { s: 'H', name: 'Hidrógeno', en: 2.2, rad: 53, metal: false, ch: 1, color: '#e2e8f0', text: '#0f172a' },
  { s: 'Li', name: 'Litio', en: 0.98, rad: 167, metal: true, ch: 1, color: '#c4b5fd', text: '#0f172a' },
  { s: 'Na', name: 'Sodio', en: 0.93, rad: 190, metal: true, ch: 1, color: '#93c5fd', text: '#0f172a' },
  { s: 'K', name: 'Potasio', en: 0.82, rad: 243, metal: true, ch: 1, color: '#f9a8d4', text: '#0f172a' },
  { s: 'Mg', name: 'Magnesio', en: 1.31, rad: 145, metal: true, ch: 2, color: '#bef264', text: '#0f172a' },
  { s: 'Al', name: 'Aluminio', en: 1.61, rad: 118, metal: true, ch: 3, color: '#cbd5e1', text: '#0f172a' },
  { s: 'Fe', name: 'Hierro', en: 1.83, rad: 156, metal: true, ch: 2, color: '#a8a29e', text: '#0f172a' },
  { s: 'Cu', name: 'Cobre', en: 1.9, rad: 145, metal: true, ch: 2, color: '#f59e0b', text: '#0f172a' },
  { s: 'C', name: 'Carbono', en: 2.55, rad: 67, metal: false, ch: 4, color: '#94a3b8', text: '#0f172a' },
  { s: 'N', name: 'Nitrógeno', en: 3.04, rad: 56, metal: false, ch: 3, color: '#60a5fa', text: '#0f172a' },
  { s: 'O', name: 'Oxígeno', en: 3.44, rad: 48, metal: false, ch: 2, color: '#f87171', text: '#0f172a' },
  { s: 'F', name: 'Flúor', en: 3.98, rad: 42, metal: false, ch: 1, color: '#86efac', text: '#0f172a' },
  { s: 'Cl', name: 'Cloro', en: 3.16, rad: 79, metal: false, ch: 1, color: '#4ade80', text: '#0f172a' },
  { s: 'Br', name: 'Bromo', en: 2.96, rad: 94, metal: false, ch: 1, color: '#b45309', text: '#ffffff' },
  { s: 'S', name: 'Azufre', en: 2.58, rad: 88, metal: false, ch: 2, color: '#fde047', text: '#0f172a' },
];
const idx = (s: string) => ELS.findIndex((e) => e.s === s);
const PRESETS = [
  { label: 'NaCl', a: 'Na', b: 'Cl' }, { label: 'MgO', a: 'Mg', b: 'O' }, { label: 'HCl', a: 'H', b: 'Cl' }, { label: 'HF', a: 'H', b: 'F' },
  { label: 'H₂', a: 'H', b: 'H' }, { label: 'O₂', a: 'O', b: 'O' }, { label: 'C–H (CH₄)', a: 'C', b: 'H' }, { label: 'Cu (metal)', a: 'Cu', b: 'Cu' }, { label: 'Cu–Al (aleación)', a: 'Cu', b: 'Al' },
];

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const SUPC = ['', '⁺', '²⁺', '³⁺', '⁴⁺'], SUPA = ['', '⁻', '²⁻', '³⁻', '⁴⁻'];
const SUB = ['', '', '₂', '₃', '₄'];
const rnd = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

function classify(A: El, B: El): { kind: Kind; dEN: number } {
  const dEN = Math.abs(A.en - B.en);
  if (A.metal && B.metal) return { kind: 'metal', dEN };
  if ((A.metal || B.metal) && dEN >= 1.2) return { kind: 'ionic', dEN };
  if (dEN >= 0.4) return { kind: 'polar', dEN };
  return { kind: 'apolar', dEN };
}
const KIND_NAME: Record<Kind, string> = { metal: 'Enlace metálico', ionic: 'Enlace iónico', polar: 'Enlace covalente polar', apolar: 'Enlace covalente apolar' };

function useTime() {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now();
    const loop = (n: number) => { setT((n - t0) / 1000); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return t;
}

const PROPS: Record<'metal' | 'ionic' | 'cov', { title: string; rows: [string, string][] }> = {
  ionic: { title: 'Compuestos iónicos', rows: [['Estado (25 °C)', 'sólidos cristalinos'], ['Punto de fusión', 'alto (NaCl: 801 °C)'], ['Dureza', 'duros pero frágiles'], ['Conducen la corriente', 'solo fundidos o disueltos (iones móviles)'], ['Solubilidad en agua', 'en general, alta']] },
  metal: { title: 'Metales', rows: [['Estado (25 °C)', 'sólidos (salvo Hg)'], ['Punto de fusión', 'variable, generalmente alto'], ['Dureza', 'maleables y dúctiles'], ['Conducen la corriente', 'siempre: sólidos y fundidos (electrones libres)'], ['Brillo', 'brillo metálico característico']] },
  cov: { title: 'Compuestos covalentes moleculares', rows: [['Estado (25 °C)', 'gases, líquidos o sólidos blandos'], ['Punto de fusión', 'bajo (las fuerzas entre moléculas son débiles)'], ['Dureza', 'blandos'], ['Conducen la corriente', 'no (no hay cargas móviles)'], ['Solubilidad', 'depende de la polaridad']] },
};

/* ---------- Dibujo: enlace entre dos átomos ---------- */
function BondView({ A, B, kind, dist, t }: { A: El; B: El; kind: Kind; dist: number; t: number }) {
  const W = 600, H = 340, cy = 160;
  const rA0 = 34 + A.rad * 0.16, rB0 = 34 + B.rad * 0.16, sum = rA0 + rB0;
  const ionic = kind === 'ionic';
  const aCat = A.en < B.en;
  const cat = aCat ? A : B, an = aCat ? B : A;
  const bondSep = ionic ? sum * 0.95 : sum * 0.66;
  const maxR0 = Math.max(rA0, rB0);
  const farSep = Math.max(bondSep + 60, Math.min(sum + 220, 2 * (286 - maxR0 * 1.25)));
  const sep = bondSep + (farSep - bondSep) * (dist / 100);
  const p = ionic
    ? clamp((sum * 1.5 - sep) / (sum * 0.55), 0, 1)
    : clamp((sum * 1.05 - sep) / (sum * 0.39), 0, 1);
  const xA = W / 2 - sep / 2, xB = W / 2 + sep / 2;

  let rA = rA0, rB = rB0;
  if (ionic) {
    const sh = 1 - 0.4 * p, gr = 1 + 0.22 * p;
    rA = aCat ? rA0 * sh : rA0 * gr;
    rB = aCat ? rB0 * gr : rB0 * sh;
  }
  const done = ionic && p > 0.9;
  const dEN = Math.abs(A.en - B.en);
  const polar = kind === 'polar' && p > 0.4;
  const hiA = A.en > B.en;
  const xCat = aCat ? xA : xB, xAn = aCat ? xB : xA;
  const chg = (n: number, s: string) => (n === 1 ? s : `${n}${s}`);

  const lensL = xB - rB, lensR = xA + rA, lensW = lensR - lensL;
  const bias = ionic ? 0 : clamp((B.en - A.en) / 2.2, -0.85, 0.85);
  const lensC = (lensL + lensR) / 2 + bias * lensW * 0.28;
  const maxR = Math.max(rA, rB);

  const badge = (x: number, y: number, text: string, color: string) => (
    <g>
      <circle cx={x} cy={y} r={20} fill="#fff" stroke={color} strokeWidth={3.5} />
      <text x={x} y={y + 7} textAnchor="middle" fontSize="21" fontWeight="900" fill={color}>{text}</text>
    </g>
  );
  const sym = (x: number, r: number, el: El, ion?: string) => (
    <text x={x} y={cy + 9} textAnchor="middle" fontSize={clamp(r * 0.55, 22, 34)} fontWeight="900" fill="#0f172a" stroke="#fff" strokeWidth={4} paintOrder="stroke">
      {el.s}{ion ?? ''}
    </text>
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-xl select-none" role="img" aria-label={`${A.s} y ${B.s}: ${KIND_NAME[kind]}`} style={{ background: '#f8fafc' }}>
      <defs>
        <clipPath id="bv-clip"><circle cx={xA} cy={cy} r={rA} /></clipPath>
      </defs>

      {/* Átomos */}
      <circle cx={xA} cy={cy} r={rA} fill={A.color} fillOpacity={0.5} stroke="#475569" strokeWidth={3} />
      <circle cx={xB} cy={cy} r={rB} fill={B.color} fillOpacity={0.5} stroke="#475569" strokeWidth={3} />

      {/* Polaridad: tinte rojo en el más electronegativo, azul en el otro */}
      {polar && (
        <>
          <circle cx={xA} cy={cy} r={rA} fill={hiA ? '#ef4444' : '#3b82f6'} fillOpacity={p * Math.min(0.38, dEN * 0.2)} />
          <circle cx={xB} cy={cy} r={rB} fill={hiA ? '#3b82f6' : '#ef4444'} fillOpacity={p * Math.min(0.38, dEN * 0.2)} />
        </>
      )}

      {/* Zona de solapamiento (covalente) */}
      {!ionic && lensW > 0 && (
        <>
          <g clipPath="url(#bv-clip)">
            <circle cx={xB} cy={cy} r={rB} fill="#f59e0b" fillOpacity={0.62 * p} />
          </g>
          <g clipPath="url(#bv-clip)">
            <circle cx={xB} cy={cy} r={rB} fill="none" stroke="#b45309" strokeWidth={2.5} />
          </g>
          <circle cx={xA} cy={cy} r={rA} fill="none" stroke="#475569" strokeWidth={3} />
          {p > 0.15 &&
            [0, 1].map((k) => (
              <circle
                key={k}
                cx={lensC + Math.max(6, lensW * 0.26) * Math.cos(t * 4 + k * Math.PI)}
                cy={cy + Math.min(rA, rB) * 0.42 * Math.sin(t * 5.2 + k * Math.PI)}
                r={6}
                fill="#92400e"
                stroke="#fff"
                strokeWidth={1.5}
              />
            ))}
        </>
      )}

      {sym(xA, rA, A, done && aCat ? SUPC[cat.ch] : done && !aCat ? SUPA[an.ch] : undefined)}
      {sym(xB, rB, B, done && !aCat ? SUPC[cat.ch] : done && aCat ? SUPA[an.ch] : undefined)}

      {/* Transferencia de electrones */}
      {ionic && p > 0.03 && p < 0.9 &&
        Array.from({ length: cat.ch }, (_, k) => {
          const q = clamp(p / 0.9, 0, 1);
          return (
            <circle
              key={k}
              cx={xCat + (xAn - xCat) * q}
              cy={cy - 46 * Math.sin(Math.PI * q) + (k - (cat.ch - 1) / 2) * 18}
              r={7}
              fill="#b45309"
              stroke="#fff"
              strokeWidth={2}
            />
          );
        })}

      {/* Cargas de los iones */}
      {done && (
        <>
          {badge(xCat, cy - (aCat ? rA : rB) - 30, chg(cat.ch, '+'), '#2563eb')}
          {badge(xAn, cy - (aCat ? rB : rA) - 30, chg(an.ch, '−'), '#dc2626')}
        </>
      )}

      {/* Cargas parciales */}
      {polar && (
        <>
          {badge(xA, cy - rA - 30, hiA ? 'δ−' : 'δ+', hiA ? '#dc2626' : '#2563eb')}
          {badge(xB, cy - rB - 30, hiA ? 'δ+' : 'δ−', hiA ? '#2563eb' : '#dc2626')}
        </>
      )}

      {/* Textos explicativos */}
      {ionic && p > 0.03 && p <= 0.9 && (
        <text x={W / 2} y={cy + maxR + 36} textAnchor="middle" fontSize="14" fontWeight="800" fill="#b45309">
          {cat.s} cede {cat.ch} {cat.ch === 1 ? 'electrón' : 'electrones'} a {an.s}…
        </text>
      )}
      {done && (
        <>
          <text x={W / 2} y={cy + maxR + 34} textAnchor="middle" fontSize="14" fontWeight="800" fill="#334155">
            {cat.s}{SUPC[cat.ch]} (pierde {cat.ch} e⁻, se encoge) · {an.s}{SUPA[an.ch]} (gana {an.ch} e⁻, se hincha)
          </text>
          <text x={W / 2} y={cy + maxR + 56} textAnchor="middle" fontSize="13" fontWeight="700" fill="#16a34a">
            atracción electrostática entre iones de carga contraria
          </text>
        </>
      )}
      {!ionic && p > 0.6 && lensW > 0 && (
        <text x={lensC} y={cy + maxR + 34} textAnchor="middle" fontSize="14" fontWeight="800" fill="#b45309">
          zona de solapamiento: par de electrones compartido
        </text>
      )}
      {polar && p > 0.6 && (
        <>
          <line x1={hiA ? xB : xA} y1={cy + maxR + 54} x2={hiA ? xA : xB} y2={cy + maxR + 54} stroke="#dc2626" strokeWidth={4} strokeLinecap="round" />
          <polygon
            points={hiA ? `${xA},${cy + maxR + 54} ${xA + 13},${cy + maxR + 47} ${xA + 13},${cy + maxR + 61}` : `${xB},${cy + maxR + 54} ${xB - 13},${cy + maxR + 47} ${xB - 13},${cy + maxR + 61}`}
            fill="#dc2626"
          />
          <text x={W / 2} y={cy + maxR + 76} textAnchor="middle" fontSize="12" fontWeight="800" fill="#dc2626">
            el par se desplaza hacia el átomo más electronegativo
          </text>
        </>
      )}
      {kind === 'apolar' && p > 0.6 && (
        <text x={W / 2} y={cy + maxR + 56} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">
          los electrones se reparten por igual: sin polos
        </text>
      )}
      {p === 0 && (
        <text x={W / 2} y={H - 12} textAnchor="middle" fontSize="12" fill="#64748b">
          Acerca los átomos con el deslizador para ver cómo se forma el enlace
        </text>
      )}
    </svg>
  );
}

/* ---------- Dibujo: red metálica ---------- */
function MetalView({ A, B, field, t }: { A: El; B: El; field: boolean; t: number }) {
  const W = 600, H = 300, c = 62, cols = 9, rows = 4;
  const x0 = (W - (cols - 1) * c) / 2, y0 = (H - (rows - 1) * c) / 2;
  const r = clamp(6 + A.rad * 0.1, 13, 22);
  const Lr = (cols - 1) * c + 60, Hr = (rows - 1) * c + 50;
  const elec = Array.from({ length: 44 }, (_, k) => {
    const base = rnd(k, 1) * Lr, drift = field ? -t * 70 : 0;
    const x = x0 - 30 + ((((base + drift + 16 * Math.sin(t * 1.5 + rnd(k, 3) * 6.28)) % Lr) + Lr) % Lr);
    const y = y0 - 25 + rnd(k, 2) * Hr + 8 * Math.cos(t * 1.9 + rnd(k, 4) * 6.28);
    return { x, y };
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-xl select-none" role="img" aria-label="Red metálica con mar de electrones" style={{ background: '#f8fafc' }}>
      <rect x={x0 - 40} y={y0 - 36} width={(cols - 1) * c + 80} height={(rows - 1) * c + 72} rx={14} fill="#fef3c7" opacity={0.55} />
      {Array.from({ length: cols * rows }, (_, k) => {
        const i = k % cols, j = Math.floor(k / cols);
        const el = A.s === B.s || (i + j) % 2 === 0 ? A : B;
        return (
          <g key={k}>
            <circle cx={x0 + i * c} cy={y0 + j * c} r={r} fill={el.color} stroke="#475569" strokeWidth={2} />
            <text x={x0 + i * c} y={y0 + j * c + 4} textAnchor="middle" fontSize="12" fontWeight="900" fill="#0f172a">+</text>
          </g>
        );
      })}
      {elec.map((e, k) => <circle key={k} cx={e.x} cy={e.y} r={3.6} fill="#2563eb" stroke="#fff" strokeWidth={0.8} />)}
      {field && (
        <>
          <rect x={6} y={30} width={14} height={240} rx={5} fill="#ef4444" /><text x={13} y={156} textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff">+</text>
          <rect x={580} y={30} width={14} height={240} rx={5} fill="#2563eb" /><text x={587} y={156} textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff">−</text>
        </>
      )}
      <text x={W / 2} y={18} textAnchor="middle" fontSize="12" fontWeight="800" fill="#b45309">cationes metálicos fijos + mar de electrones deslocalizados (azul)</text>
    </svg>
  );
}

/* ---------- Dibujo: sólidos ---------- */
function SolidView({ type, shift, volt, melt, t }: { type: SType; shift: number; volt: boolean; melt: boolean; t: number }) {
  const W = 600, H = 300;
  const out: React.ReactNode[] = [];
  const s = (melt && type === 'ionic' ? 0 : shift) / 100;
  const plates = volt && (type === 'metal' || (type === 'ionic' && melt));

  if (type === 'ionic') {
    const c = 44, x0 = (W - 9 * c) / 2, y0 = (H - 5 * c) / 2;
    const gap = 12 * Math.sin(Math.PI * s) ** 2;
    const pos = (i: number, j: number) => {
      const top = j < 3;
      let x = x0 + i * c + (top ? s * c : 0), y = y0 + j * c + (top ? -gap / 2 : gap / 2);
      if (melt) { const ph = rnd(i * 7 + j, 1) * 6.28; x += 10 * Math.sin(t * 2 + ph) + (volt ? ((i + j) % 2 === 0 ? 16 : -16) : 0); y += 10 * Math.cos(t * 1.7 + ph); }
      return { x, y };
    };
    if (!melt && s > 0.12 && s < 0.88) {
      for (let i = 0; i < 10; i++) {
        const k = Math.round(i + s);
        if (k < 0 || k > 9) continue;
        if ((i + 2) % 2 === (k + 3) % 2) {
          const a = pos(i, 2), b = pos(k, 3);
          out.push(<line key={`r${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#dc2626" strokeWidth={3} strokeDasharray="3 3" opacity={Math.sin(Math.PI * s)} />);
        }
      }
    }
    for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) {
      const p = pos(i, j), isCat = (i + j) % 2 === 0;
      out.push(
        <g key={`${i}-${j}`}>
          <circle cx={p.x} cy={p.y} r={isCat ? 11 : 16} fill={isCat ? '#93c5fd' : '#86efac'} stroke="#475569" strokeWidth={1.5} />
          <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12" fontWeight="900" fill="#0f172a">{isCat ? '+' : '−'}</text>
        </g>,
      );
    }
  } else if (type === 'metal') {
    const c = 48, x0 = (W - 9 * c) / 2, y0 = (H - 5 * c) / 2, Lr = 9 * c + 40;
    for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) {
      const x = x0 + i * c + (j < 3 ? s * c : 0), y = y0 + j * c;
      out.push(<g key={`${i}-${j}`}><circle cx={x} cy={y} r={13} fill="#f59e0b" stroke="#475569" strokeWidth={1.5} /><text x={x} y={y + 4} textAnchor="middle" fontSize="12" fontWeight="900" fill="#0f172a">+</text></g>);
    }
    for (let k = 0; k < 50; k++) {
      const drift = volt ? -t * 80 : 0;
      const x = x0 - 20 + ((((rnd(k, 1) * Lr + drift + 14 * Math.sin(t * 1.5 + rnd(k, 3) * 6.28)) % Lr) + Lr) % Lr);
      const y = y0 - 12 + rnd(k, 2) * (5 * c + 24) + 8 * Math.cos(t * 1.9 + rnd(k, 4) * 6.28);
      out.push(<circle key={`e${k}`} cx={x} cy={y} r={3.4} fill="#2563eb" stroke="#fff" strokeWidth={0.8} />);
    }
  } else {
    const cw = 88, ch = 44, x0 = (W - 5 * cw) / 2, y0 = (H - 5 * ch) / 2;
    const pos = (i: number, j: number) => ({ x: x0 + i * cw + (j < 3 ? s * cw : 0), y: y0 + j * ch });
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
      const p = pos(i, j);
      if (i < 5) { const q = pos(i + 1, j); out.push(<line key={`h${i}-${j}`} x1={p.x + 22} y1={p.y} x2={q.x - 22} y2={q.y} stroke="#cbd5e1" strokeDasharray="3 4" />); }
      const wob = 2 * Math.sin(t * 3 + rnd(i * 9 + j, 1) * 6.28);
      out.push(
        <g key={`m${i}-${j}`}>
          <line x1={p.x - 11} y1={p.y + wob} x2={p.x + 11} y2={p.y + wob} stroke="#475569" strokeWidth={4} />
          <circle cx={p.x - 11} cy={p.y + wob} r={9} fill="#fca5a5" stroke="#475569" strokeWidth={1.5} />
          <circle cx={p.x + 11} cy={p.y + wob} r={9} fill="#cbd5e1" stroke="#475569" strokeWidth={1.5} />
        </g>,
      );
    }
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-xl select-none" role="img" aria-label="Estructura de un sólido" style={{ background: '#f8fafc' }}>
      {plates && (
        <>
          <rect x={6} y={30} width={14} height={240} rx={5} fill="#ef4444" /><text x={13} y={156} textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff">+</text>
          <rect x={580} y={30} width={14} height={240} rx={5} fill="#2563eb" /><text x={587} y={156} textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff">−</text>
        </>
      )}
      {out}
    </svg>
  );
}

const QUESTIONS = [
  { q: '¿Por qué el enlace en el H₂ es covalente apolar y en el HCl covalente polar?', a: 'En el H₂ los dos átomos tienen la misma electronegatividad (ΔEN = 0) y comparten el par por igual. En el HCl el cloro es más electronegativo y atrae más el par: aparece una carga parcial negativa (δ−) sobre el Cl y una positiva (δ+) sobre el H.' },
  { q: 'Compara NaCl y HCl con el deslizador de distancia. ¿Qué diferencia hay al acercar los átomos?', a: 'En el HCl el par de electrones se comparte y la nube queda desplazada hacia el Cl. En el NaCl la diferencia de electronegatividad es tan grande que el electrón del Na pasa al Cl: se forman iones Na⁺ y Cl⁻ (el catión se encoge y el anión se hincha) que se atraen electrostáticamente.' },
  { q: 'Rompe el cristal iónico con «Desplazar capas». ¿Por qué se rompe y el metal no?', a: 'Al desplazar medio ciclo, iones del mismo signo quedan enfrentados y se repelen: el cristal se parte (frágil). En el metal los cationes se deslizan, pero el mar de electrones sigue rodeándolos y uniéndolos: es maleable.' },
  { q: 'Aplica voltaje a un metal, a un cristal iónico sólido y a uno fundido. ¿Cuáles conducen?', a: 'El metal conduce (electrones libres). El sólido iónico no (iones fijos). Fundido conduce porque los iones se mueven y transportan la carga hacia los electrodos.' },
  { q: '¿Qué mide la electronegatividad y por qué sirve para clasificar enlaces?', a: 'Mide la tendencia de un átomo a atraer el par de electrones de un enlace. La diferencia entre dos átomos indica cuánto se desplaza el par: ΔEN pequeña = covalente apolar, intermedia = polar, grande entre metal y no metal = iónico.' },
];

export default function BondTypesSimulator() {
  const t = useTime();
  const [tab, setTab] = useState<Tab>('bond');
  const [ia, setIa] = useState(idx('Na'));
  const [ib, setIb] = useState(idx('Cl'));
  const [dist, setDist] = useState(10);
  const [field, setField] = useState(false);
  const [stype, setStype] = useState<SType>('ionic');
  const [shift, setShift] = useState(0);
  const [volt, setVolt] = useState(false);
  const [melt, setMelt] = useState(false);

  const A = ELS[ia], B = ELS[ib];
  const { kind, dEN } = classify(A, B);
  const ionicChar = (1 - Math.exp(-0.25 * dEN * dEN)) * 100;
  const cat = A.en < B.en ? A : B, an = A.en < B.en ? B : A;
  const g = gcd(cat.ch, an.ch);
  const formula = `${cat.s}${SUB[an.ch / g]}${an.s}${SUB[cat.ch / g]}`;

  const props = tab === 'solid' ? (stype === 'ionic' ? PROPS.ionic : stype === 'metal' ? PROPS.metal : PROPS.cov) : kind === 'ionic' ? PROPS.ionic : kind === 'metal' ? PROPS.metal : PROPS.cov;

  const challenges: Challenge[] = [
    { id: 'ionic', title: 'Un enlace iónico', text: 'Elige dos átomos cuyo enlace sea iónico y acércalos hasta que se transfiera el electrón.', hint: 'Metal y no metal muy distintos: sodio y cloro, por ejemplo. Acerca con el deslizador hasta que aparezcan los iones.', solved: tab === 'bond' && kind === 'ionic' && dist <= 20, live: `${KIND_NAME[kind]} (ΔEN = ${fmt(dEN)})` },
    { id: 'apolar', title: 'Covalente apolar', text: 'Forma un enlace covalente apolar.', hint: 'Dos átomos iguales (H–H, O–O) o con ΔEN casi cero (C–H).', solved: tab === 'bond' && kind === 'apolar' && dist <= 25, live: `ΔEN = ${fmt(dEN)}` },
    { id: 'polar', title: 'Muy polar', text: 'Forma un enlace covalente polar con ΔEN de al menos 1.', hint: 'Hidrógeno con un elemento muy electronegativo: H–F tiene ΔEN = 1,78.', solved: tab === 'bond' && kind === 'polar' && dEN >= 1 && dist <= 25, live: `ΔEN = ${fmt(dEN)}` },
    { id: 'metal', title: 'Un metal', text: 'Muestra el enlace metálico entre dos átomos metálicos.', hint: 'Elige dos metales (Cu y Cu, o Cu y Al para una aleación).', solved: tab === 'bond' && kind === 'metal' },
    { id: 'break', title: 'Romper el cristal', text: 'En la pestaña de sólidos, desplaza las capas del cristal iónico hasta enfrentar cargas iguales (entre 40 % y 60 %).', hint: 'Elige «Cristal iónico» y mueve el deslizador de desplazamiento hacia la mitad.', solved: tab === 'solid' && stype === 'ionic' && !melt && shift >= 40 && shift <= 60, live: `desplazamiento ${shift} %` },
    { id: 'conduct', title: 'Conducción', text: 'Haz que un cristal iónico conduzca la electricidad.', hint: 'Fúndelo y aplica voltaje: los iones deben poder moverse.', solved: tab === 'solid' && stype === 'ionic' && melt && volt },
  ];

  const sel = 'rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold';
  const zone = (x: number) => 20 + (clamp(x, 0, 3.5) / 3.5) * 480;

  return (
    <div className="space-y-8">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'bond', label: 'Tipo de enlace' }, { id: 'solid', label: 'Sólidos y propiedades' }]} />

      {tab === 'bond' && (
        <>
          <div className={`${CARD} space-y-3`}>
            <p className="text-xs font-bold text-slate-500">Ejemplos</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button key={p.label} type="button" onClick={() => { setIa(idx(p.a)); setIb(idx(p.b)); setDist(10); }} className="px-3 py-1.5 rounded-lg text-sm font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">{p.label}</button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-bold text-slate-700">Átomo 1 <select value={ia} onChange={(e) => setIa(Number(e.target.value))} className={sel}>{ELS.map((e, i) => <option key={e.s} value={i}>{e.s} · {e.name} (EN {e.en})</option>)}</select></label>
              <label className="text-sm font-bold text-slate-700">Átomo 2 <select value={ib} onChange={(e) => setIb(Number(e.target.value))} className={sel}>{ELS.map((e, i) => <option key={e.s} value={i}>{e.s} · {e.name} (EN {e.en})</option>)}</select></label>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
            <div className={`${CARD} sm:p-3 self-start`}>
              {kind === 'metal' ? <MetalView A={A} B={B} field={field} t={t} /> : <BondView A={A} B={B} kind={kind} dist={dist} t={t} />}
              <div className="px-2 pt-3 space-y-3">
                {kind === 'metal' ? (
                  <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
                    <input type="checkbox" checked={field} onChange={(e) => setField(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
                    Aplicar voltaje (los electrones libres se desplazan)
                  </label>
                ) : (
                  <Slider label="\text{Distancia}" value={dist} onChange={setDist} min={0} max={100} step={1} unit="%" color={BLUE} />
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
                <p className="text-lg font-black" style={{ color: BLUE }}>{KIND_NAME[kind]}</p>
                {kind !== 'metal' ? (
                  <>
                    <p><MathText text={`$\\Delta EN = |${fmt(A.en)} - ${fmt(B.en)}| = ${fmt(dEN)}$`} /></p>
                    <p><span className="font-bold text-slate-900">Carácter iónico: </span>{fmt(ionicChar)} % <span className="text-xs text-slate-500">(fórmula de Pauling)</span></p>
                    {kind === 'ionic' && <p><span className="font-bold text-slate-900">Fórmula: </span>{formula} <span className="text-xs text-slate-500">({cat.s}{SUPC[cat.ch]} y {an.s}{SUPA[an.ch]})</span></p>}
                    <div className="pt-2">
                      <svg viewBox="0 0 520 74" className="w-full h-auto" role="img" aria-label="Escala de diferencia de electronegatividad">
                        <rect x={20} y={14} width={zone(0.4) - 20} height={22} fill="#fde68a" /><rect x={zone(0.4)} y={14} width={zone(1.7) - zone(0.4)} height={22} fill="#fdba74" /><rect x={zone(1.7)} y={14} width={zone(3.5) - zone(1.7)} height={22} fill="#fca5a5" />
                        <text x={(20 + zone(0.4)) / 2} y={30} textAnchor="middle" fontSize="9" fontWeight="800" fill="#78350f">apolar</text>
                        <text x={(zone(0.4) + zone(1.7)) / 2} y={30} textAnchor="middle" fontSize="11" fontWeight="800" fill="#7c2d12">covalente polar</text>
                        <text x={(zone(1.7) + zone(3.5)) / 2} y={30} textAnchor="middle" fontSize="11" fontWeight="800" fill="#7f1d1d">iónico</text>
                        <polygon points={`${zone(dEN)},40 ${zone(dEN) - 7},52 ${zone(dEN) + 7},52`} fill="#0f172a" />
                        <text x={zone(dEN)} y={68} textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">ΔEN = {fmt(dEN)}</text>
                        {[0, 1, 2, 3].map((v) => <text key={v} x={zone(v)} y={11} textAnchor="middle" fontSize="9" fill="#64748b">{v}</text>)}
                      </svg>
                    </div>
                    <p className="text-[11px] text-slate-500">Metal + no metal con ΔEN ≥ 1,2 se trata como iónico (con carácter covalente parcial si es bajo). No metales: polar desde 0,4.</p>
                  </>
                ) : (
                  <p>Los átomos metálicos ceden sus electrones de valencia a un «mar» compartido por todo el cristal. Los cationes quedan fijos en una red y los electrones se mueven libremente.</p>
                )}
              </div>

              <div className={`${CARD} sm:p-4 space-y-2`}>
                <p className="text-sm font-black text-slate-900">{props.title}</p>
                <table className="w-full text-xs"><tbody>{props.rows.map(([k, v]) => <tr key={k} className="border-t border-slate-100"><td className="py-1.5 pr-2 font-bold text-slate-700 w-2/5">{k}</td><td className="py-1.5 text-slate-600">{v}</td></tr>)}</tbody></table>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === 'solid' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <SolidView type={stype} shift={shift} volt={volt} melt={melt} t={t} />
            <p className="text-sm font-semibold text-slate-800 px-2 pt-3 min-h-[3rem]">
              {stype === 'ionic' && !melt && (shift > 15 && shift < 85 ? '¡Cargas iguales enfrentadas! Se repelen y el cristal se rompe: los iónicos son frágiles.' : 'Cada ion está rodeado de iones de carga contraria: la red es muy estable.')}
              {stype === 'ionic' && melt && (volt ? 'Los iones móviles migran hacia el electrodo de signo contrario: el fundido conduce.' : 'Fundido: los iones se mueven libremente, pero sin voltaje no hay corriente neta.')}
              {stype === 'metal' && (shift > 5 ? 'Las capas de cationes se deslizan y el mar de electrones sigue uniéndolas: el metal se deforma sin romperse (maleable).' : 'Cationes fijos en la red y electrones libres moviéndose entre ellos.')}
              {stype === 'mol' && (shift > 5 ? 'Solo se vencen fuerzas débiles entre moléculas: los enlaces covalentes internos no se rompen. Sólido blando y de bajo punto de fusión.' : 'Moléculas unidas internamente por enlaces covalentes fuertes y entre sí por fuerzas débiles.')}
            </p>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Tabs value={stype} onChange={(v) => { setStype(v); setShift(0); setVolt(false); setMelt(false); }} items={[{ id: 'ionic', label: 'Cristal iónico' }, { id: 'metal', label: 'Metal' }, { id: 'mol', label: 'Molecular' }]} />
              {!(stype === 'ionic' && melt) && <Slider label="\text{Desplazar capas}" value={shift} onChange={setShift} min={0} max={100} step={1} unit="%" color={BLUE} />}
              {(stype === 'metal' || stype === 'ionic') && (
                <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
                  <input type="checkbox" checked={volt} onChange={(e) => setVolt(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
                  Aplicar voltaje
                </label>
              )}
              {stype === 'ionic' && (
                <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 ml-4">
                  <input type="checkbox" checked={melt} onChange={(e) => { setMelt(e.target.checked); if (e.target.checked) setShift(0); }} className="w-4 h-4" style={{ accentColor: BLUE }} />
                  Fundir
                </label>
              )}
            </div>
            <div className={`${CARD} sm:p-4 space-y-2`}>
              <p className="text-sm font-black text-slate-900">{props.title}</p>
              <table className="w-full text-xs"><tbody>{props.rows.map(([k, v]) => <tr key={k} className="border-t border-slate-100"><td className="py-1.5 pr-2 font-bold text-slate-700 w-2/5">{k}</td><td className="py-1.5 text-slate-600">{v}</td></tr>)}</tbody></table>
            </div>
          </div>
        </div>
      )}

      <ChallengePanel simId="tipos-enlace" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}