'use client';

import { useEffect, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Kind = 'disp' | 'dip' | 'hb' | 'ion';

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
const rad = (d: number) => (d * Math.PI) / 180;

function Bars({ items, min, max, unit }: { items: { label: string; value: number; color: string }[]; min: number; max: number; unit: string }) {
  const W = 440, H = 240, L = 44, R = 10, T = 18, B = 44;
  const bw = (W - L - R) / items.length;
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const y0 = y(clamp(0, min, max));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Gráfico de barras">
      {[0, 1, 2, 3, 4].map((i) => {
        const v = min + ((max - min) * i) / 4;
        return <g key={i}><line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke="#e2e8f0" /><text x={L - 5} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#64748b">{Math.round(v)}</text></g>;
      })}
      <line x1={L} y1={y0} x2={W - R} y2={y0} stroke="#475569" strokeWidth={1.4} />
      {items.map((it, i) => {
        const x = L + i * bw + bw * 0.15, w = bw * 0.7, yv = y(it.value);
        return (
          <g key={it.label}>
            <rect x={x} y={Math.min(yv, y0)} width={w} height={Math.max(1, Math.abs(y0 - yv))} fill={it.color} rx={3} />
            <text x={x + w / 2} y={it.value >= 0 ? yv - 4 : yv + 12} textAnchor="middle" fontSize="10" fontWeight="800" fill="#0f172a">{it.value}</text>
            <text x={x + w / 2} y={H - 26} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{it.label}</text>
          </g>
        );
      })}
      <text x={L} y={12} fontSize="10" fill="#64748b">{unit}</text>
    </svg>
  );
}

/* ---------- Dispersión ---------- */
const DISP = [
  { n: 'He', e: 2, t: -269, c: '#38bdf8' }, { n: 'Ne', e: 10, t: -246, c: '#38bdf8' }, { n: 'Ar', e: 18, t: -186, c: '#38bdf8' }, { n: 'Kr', e: 36, t: -153, c: '#38bdf8' }, { n: 'Xe', e: 54, t: -108, c: '#38bdf8' },
  { n: 'F₂', e: 18, t: -188, c: '#fb923c' }, { n: 'Cl₂', e: 34, t: -34, c: '#fb923c' }, { n: 'Br₂', e: 70, t: 59, c: '#fb923c' }, { n: 'I₂', e: 106, t: 184, c: '#fb923c' },
];
function DispView({ sel, t }: { sel: number; t: number }) {
  const d = DISP[sel];
  const r = 8 + Math.cbrt(d.e) * 6, amp = r * 0.38;
  const pts = [[90, 90], [210, 160], [330, 90], [450, 160], [370, 245]];
  const off = (k: number) => amp * Math.sin(t * 2.6 + k * Math.PI);
  return (
    <svg viewBox="0 0 560 300" className="w-full h-auto rounded-xl" style={{ background: '#f8fafc' }} role="img" aria-label="Dipolos instantáneos inducidos">
      {pts.slice(0, -1).map((p, k) => {
        const q = pts[k + 1], a = Math.abs(Math.sin(t * 2.6 + k * Math.PI));
        return <line key={k} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#16a34a" strokeWidth={2.5} strokeDasharray="6 5" opacity={0.15 + 0.7 * a} />;
      })}
      {pts.map((p, k) => {
        const o = off(k);
        return (
          <g key={k}>
            <circle cx={p[0]} cy={p[1]} r={r} fill="#f1f5f9" stroke="#94a3b8" strokeWidth={2} />
            <circle cx={p[0] + o} cy={p[1]} r={r * 0.72} fill="#fbbf24" opacity={0.55} />
            <circle cx={p[0]} cy={p[1]} r={3.5} fill="#0f172a" />
            {Math.abs(o) > amp * 0.55 && (
              <>
                <text x={p[0] + Math.sign(o) * r * 0.62} y={p[1] + 5} textAnchor="middle" fontSize="14" fontWeight="900" fill="#dc2626">δ−</text>
                <text x={p[0] - Math.sign(o) * r * 0.62} y={p[1] + 5} textAnchor="middle" fontSize="14" fontWeight="900" fill="#2563eb">δ+</text>
              </>
            )}
          </g>
        );
      })}
      <text x={280} y={24} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">{d.n}: {d.e} electrones · la nube se desplaza al azar y crea dipolos instantáneos</text>
      <text x={280} y={288} textAnchor="middle" fontSize="12" fill="#16a34a" fontWeight="700">una nube mayor se deforma más fácil: dispersión más fuerte</text>
    </svg>
  );
}

/* ---------- Dipolo–dipolo ---------- */
function DipView({ thermal, t }: { thermal: number; t: number }) {
  const th = thermal / 100;
  const ang = (i: number) => th * Math.PI * Math.sin(t * 1.6 + i * 2.4);
  const pos = (i: number, j: number) => ({ x: 90 + i * 125 + (j % 2) * 30, y: 70 + j * 80 });
  const cl = (i: number, j: number) => { const p = pos(i, j), a = ang(i + j * 4); return { x: p.x + 14 * Math.cos(a), y: p.y + 14 * Math.sin(a) }; };
  const hh = (i: number, j: number) => { const p = pos(i, j), a = ang(i + j * 4); return { x: p.x - 15 * Math.cos(a), y: p.y - 15 * Math.sin(a) }; };
  const out: React.ReactNode[] = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    if (i < 3) { const a = cl(i, j), b = hh(i + 1, j); out.push(<line key={`l${i}-${j}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#16a34a" strokeWidth={2.5} strokeDasharray="5 4" opacity={Math.pow(1 - th, 1.5) * 0.9} />); }
  }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    const p = pos(i, j), a = ang(i + j * 4), c = cl(i, j), h = hh(i, j);
    out.push(
      <g key={`m${i}-${j}`}>
        <line x1={h.x} y1={h.y} x2={c.x} y2={c.y} stroke="#475569" strokeWidth={4} />
        <circle cx={h.x} cy={h.y} r={7} fill="#f1f5f9" stroke="#475569" strokeWidth={1.5} />
        <circle cx={c.x} cy={c.y} r={13} fill="#4ade80" stroke="#475569" strokeWidth={1.5} />
        <text x={p.x - 28 * Math.cos(a)} y={p.y - 28 * Math.sin(a) + 4} textAnchor="middle" fontSize="12" fontWeight="900" fill="#2563eb">δ+</text>
        <text x={p.x + 30 * Math.cos(a)} y={p.y + 30 * Math.sin(a) + 4} textAnchor="middle" fontSize="12" fontWeight="900" fill="#dc2626">δ−</text>
      </g>,
    );
  }
  return (
    <svg viewBox="0 0 560 300" className="w-full h-auto rounded-xl" style={{ background: '#f8fafc' }} role="img" aria-label="Moléculas de HCl orientadas por atracción dipolo-dipolo">
      {out}
      <text x={280} y={22} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">HCl: el polo negativo (Cl) atrae al polo positivo (H) de la vecina</text>
      <text x={280} y={290} textAnchor="middle" fontSize="12" fontWeight="700" fill="#16a34a">{th < 0.3 ? 'moléculas alineadas cabeza-cola' : th < 0.7 ? 'la agitación desordena las moléculas' : 'orientación casi al azar: atracción débil'}</text>
    </svg>
  );
}

/* ---------- Puente de hidrógeno ---------- */
function Water({ x, y, phi, label }: { x: number; y: number; phi: number; label?: boolean }) {
  const h1 = { x: x + 21 * Math.cos(rad(phi - 52)), y: y + 21 * Math.sin(rad(phi - 52)) };
  const h2 = { x: x + 21 * Math.cos(rad(phi + 52)), y: y + 21 * Math.sin(rad(phi + 52)) };
  return (
    <g>
      <line x1={x} y1={y} x2={h1.x} y2={h1.y} stroke="#475569" strokeWidth={4} /><line x1={x} y1={y} x2={h2.x} y2={h2.y} stroke="#475569" strokeWidth={4} />
      <circle cx={x} cy={y} r={14} fill="#f87171" stroke="#475569" strokeWidth={1.5} />
      <circle cx={h1.x} cy={h1.y} r={8} fill="#f1f5f9" stroke="#475569" strokeWidth={1.5} /><circle cx={h2.x} cy={h2.y} r={8} fill="#f1f5f9" stroke="#475569" strokeWidth={1.5} />
      {label && (
        <>
          <text x={x} y={y - 22} textAnchor="middle" fontSize="12" fontWeight="900" fill="#dc2626">δ−</text>
          <text x={h2.x + 2} y={h2.y + 20} textAnchor="middle" fontSize="12" fontWeight="900" fill="#2563eb">δ+</text>
        </>
      )}
    </g>
  );
}
function HbView({ thermal, t }: { thermal: number; t: number }) {
  const th = thermal / 100;
  const rows = [{ y: 105, x0: 60, n: 6 }, { y: 205, x0: 100, n: 5 }];
  const phi = (i: number, j: number) => 52 + th * 40 * Math.sin(t * 3 + i * 1.7 + j);
  const out: React.ReactNode[] = [];
  rows.forEach((rw, j) => {
    for (let i = 0; i < rw.n - 1; i++) {
      const p = phi(i, j), x = rw.x0 + i * 82, y = rw.y + th * 4 * Math.sin(t * 4 + i);
      const hx = x + 21 * Math.cos(rad(p - 52)), hy = y + 21 * Math.sin(rad(p - 52));
      out.push(<line key={`b${i}-${j}`} x1={hx} y1={hy} x2={rw.x0 + (i + 1) * 82} y2={rw.y} stroke="#2563eb" strokeWidth={3} strokeDasharray="5 4" opacity={(1 - th) * (0.7 + 0.3 * Math.sin(t * 4 + i))} />);
    }
  });
  rows.forEach((rw, j) => { for (let i = 0; i < rw.n; i++) out.push(<Water key={`w${i}-${j}`} x={rw.x0 + i * 82} y={rw.y + th * 4 * Math.sin(t * 4 + i)} phi={phi(i, j)} label={i === 0 && j === 0} />); });
  return (
    <svg viewBox="0 0 560 300" className="w-full h-auto rounded-xl" style={{ background: '#f8fafc' }} role="img" aria-label="Moléculas de agua unidas por enlaces de hidrógeno">
      {out}
      <text x={280} y={24} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">H₂O: el H (δ+) es atraído por un par libre del O (δ−) de otra molécula</text>
      <text x={280} y={286} textAnchor="middle" fontSize="12" fontWeight="700" fill="#2563eb">{th < 0.4 ? 'puentes de hidrógeno (rayas azules) intactos: red de agua líquida/hielo' : th < 0.75 ? 'los puentes se rompen y se rehacen continuamente' : 'agitación alta: casi sin puentes (vapor)'}</text>
    </svg>
  );
}

const HYD = [
  { g: '14', c: '#475569', pts: [['CH₄', -162], ['SiH₄', -112], ['GeH₄', -88], ['SnH₄', -52]] },
  { g: '15', c: '#16a34a', pts: [['NH₃', -33], ['PH₃', -88], ['AsH₃', -62], ['SbH₃', -17]] },
  { g: '16', c: '#2563eb', pts: [['H₂O', 100], ['H₂S', -60], ['H₂Se', -41], ['H₂Te', -2]] },
  { g: '17', c: '#ea580c', pts: [['HF', 20], ['HCl', -85], ['HBr', -67], ['HI', -35]] },
];
function Hydrides({ hl }: { hl: string }) {
  const W = 440, H = 270, L = 46, R = 14, T = 16, B = 42;
  const x = (p: number) => L + (p / 3) * (W - L - R) * 0.92 + 20;
  const y = (v: number) => T + (1 - (v + 200) / 320) * (H - T - B);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Puntos de ebullición de los hidruros de los grupos 14 a 17">
      {[-200, -120, -40, 40, 120].map((v) => <g key={v}><line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke="#e2e8f0" /><text x={L - 5} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#64748b">{v}</text></g>)}
      <line x1={L} y1={H - B} x2={W - R} y2={H - B} stroke="#475569" strokeWidth={1.4} />
      {['Periodo 2', 'Periodo 3', 'Periodo 4', 'Periodo 5'].map((t, p) => <text key={t} x={x(p)} y={H - 24} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">{t}</text>)}
      <text x={L} y={11} fontSize="10" fill="#64748b">Teb (°C)</text>
      <line x1={x(1)} y1={y(-60)} x2={x(0)} y2={y(-90)} stroke="#2563eb" strokeWidth={2} strokeDasharray="4 4" opacity={0.7} />
      <text x={x(0) + 8} y={y(-90) + 4} fontSize="9.5" fontWeight="700" fill="#2563eb">sin puentes de H sería ≈ −90 °C</text>
      {HYD.map((s) => {
        const on = s.g === hl;
        return (
          <g key={s.g} opacity={on ? 1 : 0.35}>
            <polyline points={s.pts.map((p, i) => `${x(i)},${y(p[1] as number)}`).join(' ')} fill="none" stroke={s.c} strokeWidth={on ? 3.5 : 2} />
            {s.pts.map((p, i) => (
              <g key={i}>
                <circle cx={x(i)} cy={y(p[1] as number)} r={on ? 5 : 3.5} fill={s.c} />
                {(on || i === 0) && <text x={x(i) + 7} y={y(p[1] as number) - 6} fontSize="10" fontWeight="800" fill={s.c}>{p[0]}</text>}
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Ion–dipolo ---------- */
const IONS = [
  { s: 'Li⁺', q: 1, pm: 76, e: -519 }, { s: 'Na⁺', q: 1, pm: 102, e: -405 }, { s: 'K⁺', q: 1, pm: 138, e: -321 },
  { s: 'Mg²⁺', q: 2, pm: 72, e: -1922 }, { s: 'Cl⁻', q: -1, pm: 181, e: -363 }, { s: 'Br⁻', q: -1, pm: 196, e: -337 },
];
function IonView({ sel, t }: { sel: number; t: number }) {
  const ion = IONS[sel];
  const cx = 280, cy = 160;
  const r = 10 + ion.pm * 0.16;
  const R1 = r + 36, R2 = r + 96;
  const cation = ion.q > 0;
  const ws: React.ReactNode[] = [];
  for (let k = 0; k < 6; k++) {
    const a = rad(k * 60 + 8 * Math.sin(t * 1.4 + k));
    const x = cx + R1 * Math.cos(a), y = cy + R1 * Math.sin(a);
    const phi = (a * 180) / Math.PI + (cation ? 0 : 180);
    ws.push(<Water key={`s${k}`} x={x} y={y} phi={phi} />);
  }
  for (let k = 0; k < 8; k++) {
    const a = rad(k * 45 + 20), x = cx + R2 * Math.cos(a) * 1.25, y = cy + R2 * Math.sin(a) * 0.82;
    ws.push(<g key={`o${k}`} opacity={0.45}><Water x={x} y={y} phi={90 + 70 * Math.sin(t * 1.2 + k * 2)} /></g>);
  }
  return (
    <svg viewBox="0 0 560 320" className="w-full h-auto rounded-xl" style={{ background: '#f8fafc' }} role="img" aria-label={`Hidratación del ion ${ion.s}`}>
      {ws}
      <circle cx={cx} cy={cy} r={r} fill={cation ? '#93c5fd' : '#86efac'} stroke="#475569" strokeWidth={2.5} />
      <text x={cx} y={cy + 6} textAnchor="middle" fontSize="20" fontWeight="900" fill="#0f172a">{ion.s}</text>
      <text x={280} y={22} textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">{cation ? 'El oxígeno (δ−) del agua se orienta hacia el catión' : 'Los hidrógenos (δ+) del agua se orientan hacia el anión'}</text>
      <text x={280} y={308} textAnchor="middle" fontSize="12" fontWeight="700" fill="#2563eb">primera capa de hidratación (iluminada) y agua más desordenada alrededor</text>
    </svg>
  );
}

const QUESTIONS = [
  { q: 'Compara He, Ar y Xe en dispersión. ¿Por qué sube tanto la temperatura de ebullición?', a: 'Más electrones significa una nube más grande y más fácil de deformar (más polarizable), así que los dipolos instantáneos son mayores y la atracción de London crece. Hace falta más energía (más temperatura) para separar las partículas.' },
  { q: '¿Por qué el I₂ es sólido y el F₂ gas, si ambos son apolares?', a: 'Porque el I₂ tiene muchos más electrones (106 frente a 18): sus fuerzas de dispersión son mucho mayores. Las moléculas apolares también se atraen, y esa atracción crece con el tamaño.' },
  { q: 'Sube la agitación en dipolo–dipolo. ¿Qué pasa con la orientación y por qué sube la Teb de las polares frente a las apolares de igual masa?', a: 'La agitación térmica desordena las moléculas y debilita la atracción. A igual masa, las polares se atraen además por dipolo–dipolo, así que su punto de ebullición es más alto (el propano −42 °C frente al etanal +20 °C).' },
  { q: 'En la gráfica de hidruros, ¿por qué el H₂O, el NH₃ y el HF se salen de la tendencia?', a: 'Porque forman enlaces de hidrógeno (H unido a N, O o F, muy electronegativos y con pares libres). Esa atracción extra eleva mucho su Teb: sin puentes de H, el agua herviría a unos −90 °C.' },
  { q: '¿Por qué el Mg²⁺ se hidrata con mucha más energía que el Na⁺?', a: 'Porque tiene más carga y es más pequeño: su densidad de carga es mayor y atrae mucho más fuerte a los dipolos del agua (−1922 kJ/mol frente a −405).' },
  { q: '¿Las fuerzas intermoleculares son más fuertes o más débiles que los enlaces covalentes?', a: 'Mucho más débiles (de 0,1 a 40 kJ/mol frente a cientos de kJ/mol). Al hervir un líquido se vencen las fuerzas entre moléculas, pero los enlaces dentro de cada molécula no se rompen.' },
];

export default function IntermolecularSimulator() {
  const t = useTime();
  const [kind, setKind] = useState<Kind>('disp');
  const [dsel, setDsel] = useState(2);
  const [thermal, setThermal] = useState(15);
  const [hyd, setHyd] = useState('16');
  const [isel, setIsel] = useState(1);
  const [seen, setSeen] = useState<Kind[]>(['disp']);

  useEffect(() => { setSeen((s) => (s.includes(kind) ? s : [...s, kind])); }, [kind]);

  const challenges: Challenge[] = [
    { id: 'iodine', title: 'Dispersión máxima', text: 'En la pestaña de dispersión, elige la sustancia con más electrones (I₂).', hint: 'Está al final de la lista de sustancias: 106 electrones.', solved: kind === 'disp' && DISP[dsel].n === 'I₂', live: `${DISP[dsel].n} · ${DISP[dsel].e} e⁻` },
    { id: 'align', title: 'Moléculas alineadas', text: 'En dipolo–dipolo, deja la agitación en 10 % o menos para que las moléculas se orienten.', hint: 'Baja el deslizador de agitación térmica.', solved: kind === 'dip' && thermal <= 10, live: `agitación ${thermal} %` },
    { id: 'break', title: 'Romper los puentes', text: 'En el enlace de hidrógeno, sube la agitación al 85 % o más y comprueba que desaparecen los puentes.', hint: 'Es el equivalente a calentar el agua hasta evaporarla.', solved: kind === 'hb' && thermal >= 85, live: `agitación ${thermal} %` },
    { id: 'mg', title: 'El ion más hidratado', text: 'En ion–dipolo, elige el ion con la mayor energía de hidratación.', hint: 'Carga doble y tamaño pequeño: Mg²⁺.', solved: kind === 'ion' && IONS[isel].s === 'Mg²⁺', live: IONS[isel].s },
    { id: 'all', title: 'Las cuatro fuerzas', text: 'Visita las cuatro pestañas de fuerzas intermoleculares.', hint: 'Dispersión, dipolo–dipolo, puente de hidrógeno e ion–dipolo.', solved: seen.length === 4, live: `${seen.length} de 4 vistas` },
  ];

  const dispItems = DISP.map((d, i) => ({ label: d.n, value: d.t, color: i === dsel ? '#0f172a' : d.c }));
  const dipItems = [
    { label: 'Ar', value: -186, color: '#94a3b8' }, { label: 'HCl', value: -85, color: '#fb923c' },
    { label: 'C₃H₈', value: -42, color: '#94a3b8' }, { label: 'CH₃CHO', value: 20, color: '#fb923c' },
    { label: 'C₄H₁₀', value: -1, color: '#94a3b8' }, { label: 'Propanona', value: 56, color: '#fb923c' },
  ];
  const ionItems = IONS.map((i, k) => ({ label: i.s, value: i.e, color: k === isel ? '#0f172a' : i.q > 0 ? '#60a5fa' : '#4ade80' }));

  return (
    <div className="space-y-8">
      <Tabs value={kind} onChange={(k) => { setKind(k); if (k === 'hb') setThermal(15); }} items={[{ id: 'disp', label: 'Dispersión (London)' }, { id: 'dip', label: 'Dipolo–dipolo' }, { id: 'hb', label: 'Enlace de hidrógeno' }, { id: 'ion', label: 'Ion–dipolo' }]} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className={`${CARD} sm:p-3 self-start`}>
          {kind === 'disp' && <DispView sel={dsel} t={t} />}
          {kind === 'dip' && <DipView thermal={thermal} t={t} />}
          {kind === 'hb' && <HbView thermal={thermal} t={t} />}
          {kind === 'ion' && <IonView sel={isel} t={t} />}

          <div className="px-2 pt-3 space-y-3">
            {kind === 'disp' && (
              <div>
                <p className="text-xs font-bold text-slate-500 mb-1.5">Sustancia apolar (azul: gases nobles · naranja: halógenos)</p>
                <div className="flex flex-wrap gap-1.5">
                  {DISP.map((d, i) => <button key={d.n} type="button" onClick={() => setDsel(i)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${dsel === i ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={dsel === i ? { backgroundColor: BLUE } : undefined}>{d.n}</button>)}
                </div>
              </div>
            )}
            {(kind === 'dip' || kind === 'hb') && <Slider label="\text{Agitación térmica}" value={thermal} onChange={setThermal} min={0} max={100} step={1} unit="%" color={BLUE} />}
            {kind === 'ion' && (
              <div>
                <p className="text-xs font-bold text-slate-500 mb-1.5">Ion en agua</p>
                <div className="flex flex-wrap gap-1.5">
                  {IONS.map((d, i) => <button key={d.s} type="button" onClick={() => setIsel(i)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${isel === i ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={isel === i ? { backgroundColor: BLUE } : undefined}>{d.s}</button>)}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            {kind === 'disp' && (
              <>
                <p className="text-base font-black" style={{ color: BLUE }}>Fuerzas de dispersión (London)</p>
                <p>Aparecen entre <b>todas</b> las moléculas. La nube de electrones fluctúa y crea un dipolo instantáneo que induce otro en la vecina; ambos se atraen.</p>
                <p className="font-semibold">Crece con el número de electrones (tamaño y masa). Es la única fuerza en moléculas apolares y en los gases nobles.</p>
                <p><span className="font-bold text-slate-900">{DISP[dsel].n}: </span>{DISP[dsel].e} electrones, Teb = {DISP[dsel].t} °C</p>
              </>
            )}
            {kind === 'dip' && (
              <>
                <p className="text-base font-black" style={{ color: BLUE }}>Dipolo–dipolo</p>
                <p>Entre moléculas <b>polares</b> permanentes: el extremo δ+ de una atrae al δ− de la vecina. Se orientan cabeza con cola.</p>
                <p className="font-semibold">Es más fuerte que la dispersión a igual masa, y la agitación térmica la debilita al desordenar las moléculas.</p>
              </>
            )}
            {kind === 'hb' && (
              <>
                <p className="text-base font-black" style={{ color: BLUE }}>Enlace de hidrógeno</p>
                <p>Dipolo–dipolo especialmente intenso: un H unido a <b>N, O o F</b> (muy electronegativos) es atraído por un par libre de N, O o F de otra molécula.</p>
                <p className="font-semibold">Explica el alto punto de ebullición del agua, que el hielo flote y la estructura del ADN.</p>
                <div className="flex gap-1.5 pt-1">
                  {HYD.map((s) => <button key={s.g} type="button" onClick={() => setHyd(s.g)} className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${hyd === s.g ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={hyd === s.g ? { backgroundColor: s.c } : undefined}>Grupo {s.g}</button>)}
                </div>
              </>
            )}
            {kind === 'ion' && (
              <>
                <p className="text-base font-black" style={{ color: BLUE }}>Ion–dipolo</p>
                <p>Entre un <b>ion</b> y una molécula polar (el agua). Es la fuerza que disuelve sales: las moléculas de agua rodean a los iones (hidratación).</p>
                <p className="font-semibold">Es la más fuerte de las fuerzas intermoleculares y crece con la densidad de carga (carga grande, radio pequeño).</p>
                <p><span className="font-bold text-slate-900">{IONS[isel].s}: </span>radio {IONS[isel].pm} pm, <MathText text={`$\\Delta H_{hid} = ${IONS[isel].e}\\ \\text{kJ/mol}$`} /></p>
              </>
            )}
          </div>

          <div className={`${CARD} sm:p-4 space-y-2`}>
            {kind === 'disp' && (<><p className="text-sm font-black text-slate-900">Temperatura de ebullición (°C)</p><Bars items={dispItems} min={-300} max={200} unit="°C" /></>)}
            {kind === 'dip' && (<><p className="text-sm font-black text-slate-900">Polares (naranja) frente a apolares (gris) de masa parecida</p><Bars items={dipItems} min={-200} max={80} unit="°C" /><p className="text-[11px] text-slate-500">Parejas de masa molecular semejante: Ar/HCl (40/36), propano/etanal (44) y butano/propanona (58).</p></>)}
            {kind === 'hb' && (<><p className="text-sm font-black text-slate-900">Temperatura de ebullición de los hidruros</p><Hydrides hl={hyd} /></>)}
            {kind === 'ion' && (<><p className="text-sm font-black text-slate-900">Energía de hidratación (kJ/mol)</p><Bars items={ionItems} min={-2100} max={0} unit="kJ/mol" /></>)}
          </div>

          <div className={`${CARD} text-xs text-slate-600 leading-relaxed`}>
            <b className="text-slate-900">Orden de fuerza aproximado:</b> ion–dipolo &gt; enlace de hidrógeno &gt; dipolo–dipolo &gt; dispersión. Todas son <b>mucho más débiles</b> que un enlace covalente, y por eso al hervir un líquido no se rompen las moléculas, solo se separan.
          </div>
        </div>
      </div>

      <ChallengePanel simId="fuerzas-intermoleculares" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}