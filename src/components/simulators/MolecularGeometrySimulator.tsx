'use client';

import { useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { Viewer3D, type Project } from './shared/Viewer3D';
import { BLUE, CARD, GuidedQuestions, Slider, fmt } from './shared/ui';

type V3 = number[];
type Pre = { f: string; sn: number; m: number; c: string; l: string; exp: string; ligMore: boolean; note?: string };

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (u: V3, v: V3) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const norm = (v: V3) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => x / l); };
const LIGHT = norm([0.4, -0.5, 0.8]);
const HALF = 2.4;
const BOND = 2.3;
const LPW = 1.2;

const MAXLP: Record<number, number> = { 2: 0, 3: 1, 4: 2, 5: 3, 6: 2 };
const MOL_NAME: Record<string, string> = {
  '2-0': 'lineal', '3-0': 'trigonal plana', '3-1': 'angular', '4-0': 'tetraédrica', '4-1': 'piramidal trigonal', '4-2': 'angular',
  '5-0': 'bipirámide trigonal', '5-1': 'balancín (sube y baja)', '5-2': 'en forma de T', '5-3': 'lineal',
  '6-0': 'octaédrica', '6-1': 'pirámide cuadrada', '6-2': 'plana cuadrada',
};
const ELEC_NAME: Record<number, string> = { 2: 'lineal', 3: 'trigonal plana', 4: 'tetraédrica', 5: 'bipirámide trigonal', 6: 'octaédrica' };
const HYB: Record<number, string> = { 2: 'sp', 3: 'sp²', 4: 'sp³', 5: 'sp³d', 6: 'sp³d²' };
const IDEAL: Record<number, string> = { 2: '180°', 3: '120°', 4: '109,5°', 5: '90°, 120° y 180°', 6: '90° y 180°' };

const PRESETS: Pre[] = [
  { f: 'BeCl₂', sn: 2, m: 0, c: 'Be', l: 'Cl', exp: '180°', ligMore: true },
  { f: 'CO₂', sn: 2, m: 0, c: 'C', l: 'O', exp: '180°', ligMore: true, note: 'Cada doble enlace cuenta como un único dominio de electrones.' },
  { f: 'BF₃', sn: 3, m: 0, c: 'B', l: 'F', exp: '120°', ligMore: true },
  { f: 'SO₂', sn: 3, m: 1, c: 'S', l: 'O', exp: '119°', ligMore: true },
  { f: 'CH₄', sn: 4, m: 0, c: 'C', l: 'H', exp: '109,5°', ligMore: false },
  { f: 'NH₃', sn: 4, m: 1, c: 'N', l: 'H', exp: '107°', ligMore: false },
  { f: 'H₂O', sn: 4, m: 2, c: 'O', l: 'H', exp: '104,5°', ligMore: false },
  { f: 'PCl₅', sn: 5, m: 0, c: 'P', l: 'Cl', exp: '90° y 120°', ligMore: true },
  { f: 'SF₄', sn: 5, m: 1, c: 'S', l: 'F', exp: '≈ 102° y 173°', ligMore: true },
  { f: 'ClF₃', sn: 5, m: 2, c: 'Cl', l: 'F', exp: '≈ 87,5°', ligMore: true },
  { f: 'XeF₂', sn: 5, m: 3, c: 'Xe', l: 'F', exp: '180°', ligMore: true },
  { f: 'SF₆', sn: 6, m: 0, c: 'S', l: 'F', exp: '90°', ligMore: true },
  { f: 'BrF₅', sn: 6, m: 1, c: 'Br', l: 'F', exp: '≈ 85°', ligMore: true },
  { f: 'XeF₄', sn: 6, m: 2, c: 'Xe', l: 'F', exp: '90°', ligMore: true },
];

const EL: Record<string, { color: string; text: string; r: number }> = {
  H: { color: '#e2e8f0', text: '#0f172a', r: 0.34 }, F: { color: '#4ade80', text: '#064e3b', r: 0.42 }, Cl: { color: '#16a34a', text: '#fff', r: 0.5 },
  O: { color: '#ef4444', text: '#fff', r: 0.45 }, C: { color: '#475569', text: '#fff', r: 0.5 }, N: { color: '#3b82f6', text: '#fff', r: 0.5 },
  B: { color: '#f59e0b', text: '#0f172a', r: 0.5 }, S: { color: '#eab308', text: '#0f172a', r: 0.58 }, P: { color: '#f97316', text: '#fff', r: 0.56 },
  Be: { color: '#84cc16', text: '#0f172a', r: 0.5 }, Br: { color: '#b45309', text: '#fff', r: 0.6 }, Xe: { color: '#8b5cf6', text: '#fff', r: 0.62 },
  A: { color: '#475569', text: '#fff', r: 0.55 }, X: { color: '#38bdf8', text: '#0c4a6e', r: 0.42 },
};
const el = (s: string) => EL[s] ?? EL.X;

function base(sn: number): { dirs: V3[]; lp: number[] } {
  const S3 = Math.sqrt(3) / 2;
  if (sn === 2) return { dirs: [[1, 0, 0], [-1, 0, 0]], lp: [] };
  if (sn === 3) return { dirs: [[1, 0, 0], [-0.5, S3, 0], [-0.5, -S3, 0]], lp: [2] };
  if (sn === 4) return { dirs: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(norm), lp: [3, 2] };
  if (sn === 5) return { dirs: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-0.5, S3, 0], [-0.5, -S3, 0]], lp: [2, 3, 4] };
  return { dirs: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], lp: [0, 1] };
}

// Repulsión entre dominios sobre la esfera (los pares libres repelen un poco más)
function relax(start: V3[], flags: boolean[]): V3[] {
  let p = start.map((v) => v.slice());
  const w = flags.map((l) => (l ? LPW : 1));
  for (let it = 0; it < 500; it++) {
    const f = p.map(() => [0, 0, 0]);
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const d = [p[i][0] - p[j][0], p[i][1] - p[j][1], p[i][2] - p[j][2]];
      const r = Math.hypot(d[0], d[1], d[2]);
      if (r < 1e-6) continue;
      const s = (w[i] * w[j]) / (r * r * r);
      for (let k = 0; k < 3; k++) { f[i][k] += d[k] * s; f[j][k] -= d[k] * s; }
    }
    p = p.map((v, i) => {
      const dp = dot(f[i], v);
      const t = [f[i][0] - v[0] * dp, f[i][1] - v[1] * dp, f[i][2] - v[2] * dp];
      return norm([v[0] + 0.04 * t[0], v[1] + 0.04 * t[1], v[2] + 0.04 * t[2]]);
    });
  }
  return p;
}

const QUESTIONS = [
  { q: 'Compara CH₄, NH₃ y H₂O: los tres tienen 4 dominios (geometría electrónica tetraédrica). ¿Por qué sus formas y ángulos son distintos?', a: 'Porque los pares libres ocupan espacio pero no se "ven" en la forma de la molécula. CH₄ no tiene ninguno (tetraédrica), NH₃ tiene uno (piramidal) y H₂O dos (angular). Además, un par libre repele más que uno de enlace y cierra el ángulo: 109,5° → 107° → 104,5°.' },
  { q: 'En la bipirámide trigonal, ¿por qué los pares libres se colocan en posiciones ecuatoriales y no axiales?', a: 'Porque en el plano ecuatorial un par libre tiene solo 2 vecinos a 90°, y en la posición axial tendría 3. Cuantos menos vecinos cercanos, menos repulsión, así que ahí está más cómodo.' },
  { q: 'Pasa de SF₆ a BrF₅ y a XeF₄. ¿Qué ocurre al añadir pares libres opuestos en el octaedro?', a: 'Con un par libre queda una pirámide cuadrada, y con dos pares libres en posiciones opuestas (para estar lo más lejos posible) queda una molécula plana cuadrada.' },
  { q: 'El XeF₂ y el XeF₄ tienen pares libres. ¿Son polares?', a: 'No: los pares libres están colocados de forma simétrica y los momentos dipolares de los enlaces se anulan. Tener pares libres no implica ser polar; lo decide la simetría.' },
  { q: '¿Cómo cuenta el CO₂ sus dominios de electrones si tiene dobles enlaces?', a: 'Cada doble o triple enlace cuenta como un solo dominio (una sola dirección). El CO₂ tiene 2 dominios, por eso es lineal y de hibridación sp.' },
];

export default function MolecularGeometrySimulator() {
  const [sn, setSn] = useState(4);
  const [m, setM] = useState(0);
  const [pre, setPre] = useState<number | null>(4);
  const [ideal, setIdeal] = useState(false);
  const [showDip, setShowDip] = useState(true);

  const mm = Math.min(m, MAXLP[sn]);
  const P0 = pre !== null ? PRESETS[pre] : null;
  const cEl = P0?.c ?? 'A', lEl = P0?.l ?? 'X';
  const ligMore = P0 ? P0.ligMore : true;

  const b = base(sn);
  const lpSet = new Set(b.lp.slice(0, mm));
  const flags = b.dirs.map((_, i) => lpSet.has(i));
  const pos = ideal ? b.dirs : relax(b.dirs, flags);
  const bonded = pos.filter((_, i) => !flags[i]);
  const lones = pos.filter((_, i) => flags[i]);

  const angSet = new Set<number>();
  for (let i = 0; i < bonded.length; i++) for (let j = i + 1; j < bonded.length; j++) {
    angSet.add(Math.round(((Math.acos(Math.max(-1, Math.min(1, dot(bonded[i], bonded[j])))) * 180) / Math.PI) * 2) / 2);
  }
  const angles = [...angSet].sort((a, c) => a - c);

  const sumV = bonded.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]);
  const polar = Math.hypot(sumV[0], sumV[1], sumV[2]) > 0.1;
  const dip = norm(sumV.map((x) => (ligMore ? x : -x)));

  const key = `${sn}-${mm}`;
  const nb = sn - mm;

  const setSN = (v: number) => { setSn(v); setM((q) => Math.min(q, MAXLP[v])); setPre(null); };
  const setLP = (v: number) => { setM(v); setPre(null); };
  const loadPre = (i: number) => { setPre(i); setSn(PRESETS[i].sn); setM(PRESETS[i].m); };

  const draw = (g: CanvasRenderingContext2D, P: Project, size: number) => {
    const k = (size / 2 - 26) / (HALF * Math.sqrt(3));
    type It = { d: number; paint: () => void };
    const items: It[] = [];
    const o = P(0, 0, 0);

    const sphere = (x: number, y: number, z: number, r: number, color: string, label: string, tc: string) => {
      const p = P(x, y, z);
      items.push({
        d: p.d,
        paint: () => {
          const rad = r * k;
          g.beginPath(); g.arc(p.x, p.y, rad, 0, Math.PI * 2); g.fillStyle = color; g.fill();
          const gr = g.createRadialGradient(p.x - rad * 0.35, p.y - rad * 0.4, rad * 0.05, p.x, p.y, rad);
          gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.28)');
          g.fillStyle = gr; g.fill();
          g.strokeStyle = '#334155'; g.lineWidth = 1.5; g.stroke();
          g.fillStyle = tc; g.font = `800 ${Math.max(10, rad * 0.75)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(label, p.x, p.y + 1);
        },
      });
    };

    sphere(0, 0, 0, el(cEl).r, el(cEl).color, cEl, el(cEl).text);

    bonded.forEach((v) => {
      const p = P(v[0] * BOND, v[1] * BOND, v[2] * BOND);
      items.push({
        d: (o.d + p.d) / 2,
        paint: () => {
          g.lineCap = 'round';
          g.strokeStyle = '#475569'; g.lineWidth = k * 0.2; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(p.x, p.y); g.stroke();
          g.strokeStyle = '#cbd5e1'; g.lineWidth = k * 0.08; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(p.x, p.y); g.stroke();
        },
      });
      sphere(v[0] * BOND, v[1] * BOND, v[2] * BOND, el(lEl).r, el(lEl).color, lEl, el(lEl).text);
    });

    // Pares libres: lóbulos opacos y sombreados
    const LATN = 9, LONN = 16;
    lones.forEach((u) => {
      const ref = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const e1 = norm(cross(u, ref));
      const e2 = cross(u, e1);
      const C0 = 1.35, a = 0.95, bb = 0.55;
      const pts: V3[][] = [];
      for (let i = 0; i <= LATN; i++) {
        const row: V3[] = [];
        const th = (Math.PI * i) / LATN;
        for (let j = 0; j <= LONN; j++) {
          const ph = (2 * Math.PI * j) / LONN;
          const al = C0 + a * Math.cos(th), pe = bb * Math.sin(th);
          row.push([0, 1, 2].map((c) => u[c] * al + e1[c] * pe * Math.cos(ph) + e2[c] * pe * Math.sin(ph)));
        }
        pts.push(row);
      }
      for (let i = 0; i < LATN; i++) for (let j = 0; j < LONN; j++) {
        const q0 = pts[i][j], q1 = pts[i + 1][j], q3 = pts[i][j + 1], q2 = pts[i + 1][j + 1];
        const n = cross([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], [q3[0] - q0[0], q3[1] - q0[1], q3[2] - q0[2]]);
        const nl = Math.hypot(n[0], n[1], n[2]);
        if (nl < 1e-9) continue;
        const f = 0.5 + 0.5 * (Math.abs(dot(n, LIGHT)) / nl);
        const fill = `rgb(${Math.round(167 * f)},${Math.round(120 * f)},${Math.round(250 * f)})`;
        const pr = [q0, q1, q2, q3].map((q) => P(q[0], q[1], q[2]));
        items.push({
          d: pr.reduce((s, q) => s + q.d, 0) / 4,
          paint: () => {
            g.beginPath(); g.moveTo(pr[0].x, pr[0].y); for (let t = 1; t < 4; t++) g.lineTo(pr[t].x, pr[t].y); g.closePath();
            g.fillStyle = fill; g.fill(); g.strokeStyle = fill; g.lineWidth = 0.8; g.stroke();
          },
        });
      }
    });

    items.sort((p, q) => q.d - p.d);
    for (const it of items) it.paint();

    // Momento dipolar
    if (showDip && polar) {
      const e = P(dip[0] * 3.1, dip[1] * 3.1, dip[2] * 3.1);
      const dx = e.x - o.x, dy = e.y - o.y, L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L;
      g.strokeStyle = '#dc2626'; g.fillStyle = '#dc2626'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(e.x - ux * 10, e.y - uy * 10); g.stroke();
      g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x - ux * 16 - uy * 8, e.y - uy * 16 + ux * 8); g.lineTo(e.x - ux * 16 + uy * 8, e.y - uy * 16 - ux * 8); g.closePath(); g.fill();
      g.font = '800 13px sans-serif'; g.textAlign = 'center'; g.fillText('μ', e.x + uy * 14, e.y - ux * 14);
    }
  };

  const challenges: Challenge[] = [
    { id: 'water', title: 'Como el agua', text: 'Construye una molécula angular con 2 pares libres (4 dominios, 2 pares libres).', hint: 'Pon 4 dominios y 2 pares libres, o pulsa H₂O.', solved: sn === 4 && mm === 2, live: `${sn} dominios, ${mm} pares libres` },
    { id: 'pyramid', title: 'Pirámide trigonal', text: 'Consigue una geometría piramidal trigonal.', hint: '4 dominios con un par libre (como el NH₃).', solved: sn === 4 && mm === 1 },
    { id: 'square', title: 'Plana cuadrada', text: 'Consigue una molécula plana cuadrada.', hint: 'Parte del octaedro (6 dominios) y añade 2 pares libres, uno frente al otro.', solved: sn === 6 && mm === 2 },
    { id: 'linear5', title: 'Lineal con 5 dominios', text: 'Consigue una molécula lineal con 5 dominios de electrones.', hint: 'Los 3 pares libres van al plano ecuatorial y los dos átomos quedan en el eje: XeF₂.', solved: sn === 5 && mm === 3 },
    { id: 'apolar', title: 'Pares libres y apolar', text: 'Encuentra una molécula con pares libres que sea apolar.', hint: 'Busca estructuras donde los enlaces estén dispuestos de forma simétrica: XeF₂ o XeF₄.', solved: mm > 0 && !polar, live: mm > 0 ? (polar ? 'es polar' : 'es apolar') : 'añade pares libres' },
  ];

  return (
    <div className="space-y-8">
      <div className={`${CARD} space-y-3`}>
        <p className="text-xs font-bold text-slate-500">Moléculas de ejemplo</p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p, i) => (
            <button key={p.f} type="button" onClick={() => loadPre(i)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${pre === i ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={pre === i ? { backgroundColor: BLUE } : undefined}>{p.f}</button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className={`${CARD} sm:p-4 self-start`}>
          <Viewer3D draw={draw} half={HALF} box={false} label={`Geometría ${MOL_NAME[key]}`} />
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-600 mt-2">
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: '#a78bfa' }} /> Par libre</span>
            <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: el(lEl).color, border: '1px solid #64748b' }} /> Átomo enlazado ({lEl})</span>
            {showDip && polar && <span className="inline-flex items-center gap-1.5"><i className="w-4 h-1 rounded inline-block bg-red-600" /> Momento dipolar μ</span>}
          </div>
          {P0?.note && <p className="text-xs text-slate-600 text-center mt-1">{P0.note}</p>}
        </div>

        <div className="space-y-4">
          <div className={`${CARD} space-y-4`}>
            <Slider label="\text{Dominios}" value={sn} onChange={setSN} min={2} max={6} step={1} color={BLUE} />
            {MAXLP[sn] > 0 ? (
              <Slider label="\text{Pares libres}" value={mm} onChange={setLP} min={0} max={MAXLP[sn]} step={1} color={BLUE} />
            ) : (
              <p className="text-xs text-slate-500">Con 2 dominios no hay combinaciones con pares libres.</p>
            )}
            <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
              <input type="checkbox" checked={ideal} onChange={(e) => setIdeal(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
              Ver geometría ideal (sin repulsión extra de pares libres)
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
              <input type="checkbox" checked={showDip} onChange={(e) => setShowDip(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />
              Mostrar momento dipolar
            </label>
          </div>

          <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
            <p className="text-base"><MathText text={`$${P0 ? P0.f : 'AX'}$`} /> {!P0 && <MathText text={`$AX_{${nb}}E_{${mm}}$`} />}</p>
            {P0 && <p><span className="font-bold text-slate-900">Notación: </span><MathText text={`$AX_{${nb}}E_{${mm}}$`} /></p>}
            <p><MathText text={`$\\text{Dominios} = \\text{enlaces} + \\text{pares libres} = ${nb} + ${mm} = ${sn}$`} /></p>
            <p><span className="font-bold text-slate-900">Geometría electrónica: </span>{ELEC_NAME[sn]}</p>
            <p><span className="font-bold" style={{ color: BLUE }}>Geometría molecular: </span><b>{MOL_NAME[key]}</b></p>
            <p><span className="font-bold text-slate-900">Hibridación del átomo central: </span>{HYB[sn]}</p>
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <p><span className="font-bold text-slate-900">Ángulos ideales (sin pares libres): </span>{IDEAL[sn]}</p>
              <p><span className="font-bold text-slate-900">Ángulos del modelo: </span>{angles.length ? angles.map((a) => `${fmt(a)}°`).join(', ') : '—'}</p>
              {P0 && <p><span className="font-bold text-slate-900">Valor experimental: </span>{P0.exp}</p>}
              <p className="text-[11px] text-slate-500">El modelo de repulsión es cualitativo: sirve para ver el sentido de la distorsión, no para dar el ángulo exacto.</p>
            </div>
            <p className="pt-2 border-t border-slate-100 font-semibold" style={{ color: BLUE }}>
              {polar ? 'Molécula polar (con enlaces iguales): los dipolos no se anulan.' : 'Molécula apolar (con enlaces iguales): los dipolos se anulan por simetría.'}
            </p>
            <p className="text-[11px] text-slate-500">{ligMore ? 'Los átomos enlazados son más electronegativos que el central: μ apunta hacia ellos.' : 'El átomo central es más electronegativo: μ apunta hacia él (el lado de los pares libres).'}</p>
          </div>
        </div>
      </div>

      <ChallengePanel simId="geometria-molecular" items={challenges} color={BLUE} />
      <GuidedQuestions items={QUESTIONS} />
    </div>
  );
}