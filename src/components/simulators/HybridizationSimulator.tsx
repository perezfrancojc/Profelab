'use client';

import { useEffect, useState } from 'react';
import { MathText } from '@/components/Math';
import { Viewer3D, type Project } from './shared/Viewer3D';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, fmt } from './shared/ui';

type Hyb = 'sp3' | 'sp2' | 'sp';
type Conf = {
  label: string; tex: string; dirs: number[][]; cs: number; cp: number;
  src: (number[] | null)[]; fixed: number[][]; atoms: ('H' | 'C')[];
  pct: [number, number]; example: string; geom: string; ang: string;
};

const S3 = Math.sqrt(3);
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l); };
const cross = (u: number[], v: number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const nameOf = (v: number[] | null) => (!v ? 's' : v[0] ? 'pₓ' : v[1] ? 'p_y' : 'p_z');

const CONF: Record<Hyb, Conf> = {
  sp3: {
    label: 'sp³', tex: 'sp^3',
    dirs: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(norm),
    cs: 0.5, cp: S3 / 2,
    src: [null, [1, 0, 0], [0, 1, 0], [0, 0, 1]], fixed: [], atoms: ['H', 'H', 'H', 'H'],
    pct: [25, 75], example: 'CH₄', geom: 'tetraédrica', ang: '109,5°',
  },
  sp2: {
    label: 'sp²', tex: 'sp^2',
    dirs: [[1, 0, 0], [-0.5, S3 / 2, 0], [-0.5, -S3 / 2, 0]],
    cs: 1 / S3, cp: Math.sqrt(2 / 3),
    src: [null, [1, 0, 0], [0, 1, 0]], fixed: [[0, 0, 1]], atoms: ['H', 'H', 'C'],
    pct: [33.3, 66.7], example: 'C₂H₄ (eteno)', geom: 'trigonal plana', ang: '120°',
  },
  sp: {
    label: 'sp', tex: 'sp',
    dirs: [[1, 0, 0], [-1, 0, 0]],
    cs: Math.SQRT1_2, cp: Math.SQRT1_2,
    src: [null, [1, 0, 0]], fixed: [[0, 1, 0], [0, 0, 1]], atoms: ['H', 'C'],
    pct: [50, 50], example: 'C₂H₂ (etino)', geom: 'lineal', ang: '180°',
  },
};

const MOLS: { f: string; central: string; dom: number; lone: number; hyb: Hyb; geom: string; ang: string }[] = [
  { f: 'CH₄', central: 'C', dom: 4, lone: 0, hyb: 'sp3', geom: 'tetraédrica', ang: '109,5°' },
  { f: 'NH₃', central: 'N', dom: 4, lone: 1, hyb: 'sp3', geom: 'piramidal trigonal', ang: '107°' },
  { f: 'H₂O', central: 'O', dom: 4, lone: 2, hyb: 'sp3', geom: 'angular', ang: '104,5°' },
  { f: 'C₂H₄', central: 'cada C', dom: 3, lone: 0, hyb: 'sp2', geom: 'trigonal plana', ang: '120°' },
  { f: 'BF₃', central: 'B', dom: 3, lone: 0, hyb: 'sp2', geom: 'trigonal plana', ang: '120°' },
  { f: 'C₂H₂', central: 'cada C', dom: 2, lone: 0, hyb: 'sp', geom: 'lineal', ang: '180°' },
  { f: 'CO₂', central: 'C', dom: 2, lone: 0, hyb: 'sp', geom: 'lineal', ang: '180°' },
  { f: 'BeH₂', central: 'Be', dom: 2, lone: 0, hyb: 'sp', geom: 'lineal', ang: '180°' },
];

/* Malla de la esfera unidad */
const LAT = 22, LON = 40;
const UNIT: number[][][] = [];
for (let i = 0; i <= LAT; i++) {
  const row: number[][] = [];
  const th = (Math.PI * i) / LAT;
  for (let j = 0; j <= LON; j++) {
    const ph = (2 * Math.PI * j) / LON;
    row.push([Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]);
  }
  UNIT.push(row);
}
const LIGHT = norm([0.4, -0.5, 0.8]);
const K = 0.62;
const A_S = 1.2; // amplitud del orbital s (para que se vea con tamaño similar al de un p)

const amp = (u: number[], c: Conf, k: number, t: number) => {
  const s = c.src[k];
  const a0 = s ? S3 * dot(s, u) : A_S;
  const a1 = c.cs * A_S + S3 * c.cp * dot(c.dirs[k], u);
  return (1 - t) * a0 + t * a1;
};

const QUESTIONS = [
  { q: '¿Por qué el carbono "promociona" un electrón de 2s a 2p antes de hibridarse?', a: 'En su estado fundamental (2s² 2p²) solo tiene 2 electrones desapareados y formaría 2 enlaces. Al promocionar uno (2s¹ 2p³) tiene 4 electrones desapareados. El gasto de energía se compensa de sobra con la energía que se libera al formar 4 enlaces.' },
  { q: 'Mira el paso 1 y luego cada orbital híbrido: ¿por qué tiene un lóbulo grande y otro pequeño?', a: 'Porque se suman las funciones s y p: en un lado se suman (lóbulo grande) y en el opuesto se restan (lóbulo pequeño, de fase opuesta, en otro color). El lóbulo grande es el que solapa con otro átomo y forma el enlace σ.' },
  { q: 'Cambia a sp². ¿Qué orbital queda sin hibridar y para qué sirve?', a: 'Un orbital p (el p_z, perpendicular al plano, en tono claro). Solapa lateralmente con el de otro carbono y forma el enlace π del doble enlace del eteno.' },
  { q: '¿Por qué los ángulos son 109,5°, 120° y 180°?', a: 'Son las orientaciones que mantienen los orbitales híbridos lo más separados posible (menor repulsión entre pares de electrones): tetraedro, triángulo y recta.' },
  { q: 'Elige NH₃ y H₂O en la tabla. Siendo sp³ como el CH₄, ¿por qué sus ángulos son menores?', a: 'Porque uno o dos de los cuatro orbitales híbridos contienen pares libres, que repelen más que los pares de enlace y cierran el ángulo (107° y 104,5°).' },
];

function Slot({ x, y, up, down }: { x: number; y: number; up?: boolean; down?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={24} height={24} rx={4} fill="#fff" stroke="#64748b" strokeWidth={1.5} />
      {up && <text x={x + 8} y={y + 17} fontSize="15" fontWeight="800" fill="#0f172a">↑</text>}
      {down && <text x={x + 14} y={y + 17} fontSize="15" fontWeight="800" fill="#0f172a">↓</text>}
    </g>
  );
}

export default function HybridizationSimulator() {
  const [hyb, setHyb] = useState<Hyb>('sp3');
  const [stage, setStage] = useState(100);
  const [solo, setSolo] = useState<number | null>(null);
  const [showAtoms, setShowAtoms] = useState(false);
  const [mol, setMol] = useState<number | null>(0);
  const [anim, setAnim] = useState(false);

  const c = CONF[hyb];
  const nH = c.dirs.length;
  const angle = nH > 1 ? (Math.acos(Math.max(-1, Math.min(1, dot(c.dirs[0], c.dirs[1])))) * 180) / Math.PI : 0;

  const sep = 1 - smooth(0, 35, stage);
  const t = smooth(35, 100, stage);

  useEffect(() => {
    if (!anim) return;
    let raf = 0, prev = performance.now(), cur = 0;
    setStage(0);
    const loop = (now: number) => {
      cur = Math.min(100, cur + ((now - prev) / 8000) * 100);
      prev = now;
      setStage(cur);
      if (cur >= 100) { setAnim(false); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [anim]);

  const changeHyb = (h: Hyb) => { setHyb(h); setSolo(null); setAnim(false); };
  const goStage = (v: number) => { setAnim(false); setStage(v); };

  const stageText =
    stage < 17 ? 'Paso 1 · Los orbitales atómicos, por separado: un orbital s (esfera) y orbitales p (dos lóbulos opuestos).'
    : stage < 35 ? 'Paso 2 · Se superponen en el mismo átomo: todos comparten el núcleo.'
    : stage < 100 ? 'Paso 3 · Se mezclan: los lóbulos se reorientan y se deforman.'
    : `Paso 4 · Orbitales híbridos ${c.label} finales.`;

  const entries = [
    ...c.dirs.map((_, k) => ({ kind: 'h' as const, k, name: nameOf(c.src[k]) })),
    ...c.fixed.map((v) => ({ kind: 'f' as const, k: -1, v, name: nameOf(v) })),
  ];
  const N = entries.length;
  const half = 1.9 + 2.1 * sep;

  const draw = (g: CanvasRenderingContext2D, P: Project) => {
    type Item = { d: number; paint: () => void };
    const items: Item[] = [];

    const addOrbital = (fn: (u: number[]) => number, off: number, light: boolean) => {
      const vals: number[][] = [];
      const p3: number[][][] = [];
      const pr: { x: number; y: number; d: number }[][] = [];
      for (let i = 0; i <= LAT; i++) {
        vals.push([]); p3.push([]); pr.push([]);
        for (let j = 0; j <= LON; j++) {
          const u = UNIT[i][j];
          const a = fn(u);
          const r = K * Math.pow(Math.abs(a), 1.5);
          const p = [off + u[0] * r, u[1] * r, u[2] * r];
          vals[i].push(a);
          p3[i].push(p);
          pr[i].push(P(p[0], p[1], p[2]));
        }
      }
      for (let i = 0; i < LAT; i++) for (let j = 0; j < LON; j++) {
        const a = (vals[i][j] + vals[i + 1][j] + vals[i + 1][j + 1] + vals[i][j + 1]) / 4;
        const q0 = p3[i][j], q1 = p3[i + 1][j], q3 = p3[i][j + 1];
        const n = cross([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], [q3[0] - q0[0], q3[1] - q0[1], q3[2] - q0[2]]);
        const nl = Math.hypot(n[0], n[1], n[2]);
        if (nl < 1e-9) continue;
        const shade = Math.abs(dot(n, LIGHT)) / nl;
        const f = 0.5 + 0.5 * shade;
        const base = a >= 0 ? [37, 99, 235] : [234, 88, 12];
        const mix = light ? 0.45 : 0;
        const col = base.map((v) => Math.round((v * f) * (1 - mix) + 255 * mix));
        const fill = `rgb(${col[0]},${col[1]},${col[2]})`;
        const pts = [pr[i][j], pr[i + 1][j], pr[i + 1][j + 1], pr[i][j + 1]];
        items.push({
          d: pts.reduce((s, q) => s + q.d, 0) / 4,
          paint: () => {
            g.beginPath();
            g.moveTo(pts[0].x, pts[0].y);
            for (let k = 1; k < 4; k++) g.lineTo(pts[k].x, pts[k].y);
            g.closePath();
            g.fillStyle = fill;
            g.fill();
            g.strokeStyle = fill;
            g.lineWidth = 0.8;
            g.stroke();
          },
        });
      }
    };

    entries.forEach((e, idx) => {
      const off = (idx - (N - 1) / 2) * 3 * sep;
      if (e.kind === 'h') {
        if (solo !== null && solo !== e.k) return;
        addOrbital((u) => amp(u, c, e.k, t), off, false);
      } else {
        addOrbital((u) => S3 * dot(e.v, u), off, sep < 0.02);
      }
    });

    const o = P(0, 0, 0);
    if (sep < 0.5) items.push({ d: o.d, paint: () => { g.beginPath(); g.arc(o.x, o.y, 5, 0, Math.PI * 2); g.fillStyle = '#0f172a'; g.fill(); } });

    if (showAtoms && sep < 0.05) {
      c.dirs.forEach((dv, k) => {
        if (solo !== null && solo !== k) return;
        const p = P(dv[0] * 2.7, dv[1] * 2.7, dv[2] * 2.7);
        const isC = c.atoms[k] === 'C';
        items.push({
          d: Math.min(p.d, o.d) - 5,
          paint: () => {
            g.save();
            g.globalAlpha = 0.25 + 0.75 * t * t;
            g.strokeStyle = '#64748b';
            g.lineWidth = 3;
            g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(p.x, p.y); g.stroke();
            g.beginPath(); g.arc(p.x, p.y, isC ? 17 : 12, 0, Math.PI * 2);
            g.fillStyle = isC ? '#475569' : '#f1f5f9';
            g.fill();
            g.strokeStyle = '#334155'; g.lineWidth = 2; g.stroke();
            g.fillStyle = isC ? '#fff' : '#0f172a';
            g.font = '700 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(c.atoms[k], p.x, p.y + 1);
            g.restore();
          },
        });
      });
    }

    items.sort((a, b) => b.d - a.d);
    for (const it of items) it.paint();

    // Etiquetas de los orbitales atómicos
    if (sep > 0.15) {
      g.save();
      g.font = '800 15px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      entries.forEach((e, idx) => {
        const off = (idx - (N - 1) / 2) * 3 * sep;
        const q = P(off, 0, -1.9);
        g.globalAlpha = Math.min(1, (sep - 0.15) * 2);
        g.fillStyle = '#0f172a';
        g.fillText(e.name, q.x, q.y);
      });
      g.restore();
    }
  };

  const m = mol !== null ? MOLS[mol] : null;
  const colX = [10, 150, 290];
  const yP = 56, yH = 100, yS = 144;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={hyb} onChange={changeHyb} items={[{ id: 'sp3', label: 'sp³' }, { id: 'sp2', label: 'sp²' }, { id: 'sp', label: 'sp' }]} />
        <span className="text-sm font-bold text-slate-600">Ejemplo: {c.example} · geometría {c.geom} · {c.ang}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className={`${CARD} sm:p-4 self-start`}>
          <Viewer3D draw={draw} half={half} box={false} label={`Orbitales ${c.label}`} />
          <p className="text-sm font-semibold text-slate-800 text-center mt-2 min-h-[2.6rem]">{stageText}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-600 mt-1">
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: '#2563eb' }} /> Fase positiva (+)</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: '#ea580c' }} /> Fase negativa (−)</span>
            {c.fixed.length > 0 && <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: '#9dbbf5' }} /> p sin hibridar</span>}
          </div>
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <div>
              <p className="text-xs font-bold text-slate-500 mb-1.5">Etapas</p>
              <div className="grid grid-cols-2 gap-1.5">
                {[['1 · s y p separados', 0], ['2 · Superpuestos', 35], ['3 · Mezclando', 68], ['4 · Híbridos', 100]].map(([lb, v]) => (
                  <button key={lb as string} type="button" onClick={() => goStage(v as number)} className="px-2.5 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">{lb}</button>
                ))}
              </div>
            </div>
            <Slider label="\text{Etapa}" value={Math.round(stage)} onChange={goStage} min={0} max={100} step={1} unit="%" color={BLUE} />
            <button type="button" onClick={() => setAnim(true)} className="w-full text-white font-bold text-sm py-2.5 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>
              {anim ? 'Animando…' : '▶ Animar todo el proceso'}
            </button>

            <div>
              <p className="text-xs font-bold text-slate-500 mb-1.5">Orbital</p>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setSolo(null)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${solo === null ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={solo === null ? { backgroundColor: BLUE } : undefined}>Todos</button>
                {c.dirs.map((_, k) => (
                  <button key={k} type="button" onClick={() => setSolo(k)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${solo === k ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={solo === k ? { backgroundColor: BLUE } : undefined}>{k + 1}</button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
              <input type="checkbox" checked={showAtoms} onChange={(e) => setShowAtoms(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
              Mostrar átomos enlazados ({c.example.split(' ')[0]})
            </label>
          </div>

          <div className={`${CARD} space-y-1.5 text-sm text-slate-700`}>
            <p><MathText text={`$${c.tex} = ${fmt(c.pct[0])}\\%\\ s + ${fmt(c.pct[1])}\\%\\ p$`} /></p>
            <p><span className="font-bold text-slate-900">Se combinan: </span>{entries.filter((e) => e.kind === 'h').map((e) => e.name).join(' + ')}</p>
            <p><span className="font-bold text-slate-900">Orbitales híbridos: </span>{nH}{c.fixed.length > 0 ? ` · p sin hibridar: ${c.fixed.length}` : ''}</p>
            <p><span className="font-bold text-slate-900">Ángulo entre híbridos: </span>{fmt(angle)}°</p>
            <div className="pt-1 border-t border-slate-100 overflow-x-auto">
              <MathText text={`$\\psi_{${c.tex}} = ${fmt(c.cs)}\\,\\psi_s + ${fmt(c.cp)}\\,\\psi_{p}$`} />
            </div>
            <p className="text-xs text-slate-500">Cada híbrido suma s con un p orientado hacia su dirección: por un lado se suman (lóbulo grande) y por el otro se restan (lóbulo pequeño).</p>
          </div>
        </div>
      </div>

      {/* Promoción electrónica */}
      <div className={`${CARD} sm:p-5`}>
        <p className="text-sm font-black text-slate-900 mb-2">Del estado fundamental a los orbitales híbridos (carbono)</p>
        <svg viewBox="0 0 430 190" className="w-full h-auto max-w-[640px]" role="img" aria-label="Promoción electrónica e hibridación del carbono">
          {['1 · Fundamental', '2 · Promoción', `3 · Hibridación ${c.label}`].map((tx, i) => (
            <text key={tx} x={colX[i]} y={18} fontSize="12" fontWeight="800" fill={i === 2 ? BLUE : '#334155'}>{tx}</text>
          ))}
          {[0, 1].map((i) => (
            <g key={i}>
              <Slot x={colX[i] + 6} y={yP} up />
              <Slot x={colX[i] + 34} y={yP} up />
              <Slot x={colX[i] + 62} y={yP} up={i === 1} />
              <text x={colX[i] + 92} y={yP + 17} fontSize="11" fill="#64748b">2p</text>
              <Slot x={colX[i] + 6} y={yS} up down={i === 0} />
              <text x={colX[i] + 36} y={yS + 17} fontSize="11" fill="#64748b">2s</text>
            </g>
          ))}
          <line x1={118} y1={95} x2={142} y2={95} stroke="#94a3b8" strokeWidth={2} />
          <polygon points="142,95 134,90 134,100" fill="#94a3b8" />
          <line x1={258} y1={95} x2={282} y2={95} stroke="#94a3b8" strokeWidth={2} />
          <polygon points="282,95 274,90 274,100" fill="#94a3b8" />

          {c.dirs.map((_, k) => <Slot key={k} x={colX[2] + 6 + k * 28} y={yH} up />)}
          <text x={colX[2] + 6 + nH * 28 + 4} y={yH + 17} fontSize="11" fontWeight="700" fill={BLUE}>{c.label}</text>
          {c.fixed.map((_, k) => <Slot key={`f${k}`} x={colX[2] + 6 + k * 28} y={yP} up />)}
          {c.fixed.length > 0 && <text x={colX[2] + 6 + c.fixed.length * 28 + 4} y={yP + 17} fontSize="11" fill="#64748b">2p</text>}
          <text x={8} y={182} fontSize="10" fill="#64748b">Los 4 electrones de valencia quedan desapareados y listos para formar enlaces.</text>
        </svg>
      </div>

      {/* Tabla de moléculas */}
      <div className={`${CARD} sm:p-5 space-y-3`}>
        <p className="text-sm font-black text-slate-900">¿Qué hibridación tiene? Número estérico</p>
        <div className="flex flex-wrap gap-1.5">
          {MOLS.map((x, i) => (
            <button key={x.f} type="button" onClick={() => { setMol(i); changeHyb(x.hyb); }} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${mol === i ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={mol === i ? { backgroundColor: BLUE } : undefined}>{x.f}</button>
          ))}
        </div>
        {m && (
          <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700 space-y-1">
            <p><span className="font-bold text-slate-900">{m.f}</span> · átomo central: {m.central}</p>
            <p><MathText text={`$\\text{dominios} = \\text{enlaces } \\sigma + \\text{pares libres} = ${m.dom - m.lone} + ${m.lone} = ${m.dom}$`} /></p>
            <p className="font-semibold" style={{ color: BLUE }}>
              {m.dom} dominios → {CONF[m.hyb].label} · geometría {m.geom} · ángulo {m.ang}
            </p>
            {m.lone > 0 && <p className="text-xs text-slate-500">Hay {m.lone} {m.lone === 1 ? 'par libre' : 'pares libres'}: ocupan un orbital híbrido y cierran el ángulo de enlace.</p>}
            <p className="text-xs text-slate-500">Regla: 4 dominios → sp³ · 3 → sp² · 2 → sp. (Los dobles y triples enlaces cuentan como un solo dominio.)</p>
          </div>
        )}
      </div>

      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}