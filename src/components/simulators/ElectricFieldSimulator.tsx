'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Q = { x: number; y: number; q: number };
type Tab = 'charges' | 'plates';
type PK = 'electron' | 'proton' | 'alpha';

const CW = 720, CH = 540, SC = 60, WM = 12, HM = 9;
const K = 9000; // E[N/C] = K · q[µC] / r²[m²] ; V[V] = K · q[µC] / r[m]
const RED = '#dc2626', BL = '#2563eb';

const PART: Record<PK, { name: string; q: number; m: number }> = {
  electron: { name: 'Electrón', q: -1.602e-19, m: 9.109e-31 },
  proton: { name: 'Protón', q: 1.602e-19, m: 1.673e-27 },
  alpha: { name: 'Partícula α', q: 3.204e-19, m: 6.645e-27 },
};

const PRE: { label: string; qs: Q[] }[] = [
  { label: 'Carga positiva', qs: [{ x: 6, y: 4.5, q: 3 }] },
  { label: 'Dipolo', qs: [{ x: 4, y: 4.5, q: 3 }, { x: 8, y: 4.5, q: -3 }] },
  { label: 'Dos positivas', qs: [{ x: 4, y: 4.5, q: 3 }, { x: 8, y: 4.5, q: 3 }] },
  { label: 'Cuadrupolo', qs: [{ x: 4.5, y: 3.5, q: 3 }, { x: 7.5, y: 3.5, q: -3 }, { x: 4.5, y: 5.5, q: -3 }, { x: 7.5, y: 5.5, q: 3 }] },
  { label: 'Tres cargas', qs: [{ x: 3.5, y: 4.5, q: 2 }, { x: 8.5, y: 4.5, q: 2 }, { x: 6, y: 7, q: -4 }] },
];

const texSci = (x: number) => {
  if (x === 0 || !Number.isFinite(x)) return '0';
  const [m, e] = x.toExponential(2).split('e');
  return `${m}\\cdot 10^{${parseInt(e, 10)}}`;
};

const field = (qs: Q[], x: number, y: number) => {
  let ex = 0, ey = 0;
  for (const c of qs) {
    const dx = x - c.x, dy = y - c.y, r2 = dx * dx + dy * dy + 0.0025, r3 = r2 * Math.sqrt(r2);
    ex += (K * c.q * dx) / r3; ey += (K * c.q * dy) / r3;
  }
  return [ex, ey];
};
const pot = (qs: Q[], x: number, y: number) => qs.reduce((s, c) => s + (K * c.q) / Math.sqrt((x - c.x) ** 2 + (y - c.y) ** 2 + 0.0025), 0);

const Q1 = [
  { q: 'Pon una carga positiva y otra negativa (dipolo). ¿De dónde salen y adónde llegan las líneas de campo?', a: 'Salen de la carga positiva y terminan en la negativa. Las líneas nunca se cruzan y su sentido es el de la fuerza sobre una carga de prueba positiva.' },
  { q: 'Coloca la sonda en el punto medio de dos cargas positivas iguales. ¿Cuánto vale el campo? ¿Y el potencial?', a: 'El campo es nulo (los dos campos se anulan) pero el potencial NO es cero: es la suma de dos potenciales positivos. Campo cero y potencial cero son cosas distintas.' },
  { q: 'En un dipolo, mueve la sonda por la línea que equidista de ambas cargas. ¿Qué valen V y E?', a: 'V = 0 en todos los puntos de esa línea (equipotencial), pero E no es cero: es perpendicular a la línea, apuntando hacia la carga negativa.' },
  { q: 'Cambia el signo de la carga de prueba. ¿Qué le pasa a la fuerza?', a: 'F = q₀E: si q₀ es negativa, la fuerza tiene sentido contrario al campo. El campo no cambia: es una propiedad de las cargas que lo crean.' },
  { q: '¿Cómo son las líneas de campo respecto a las superficies equipotenciales?', a: 'Siempre perpendiculares. El campo apunta hacia donde el potencial disminuye más deprisa y no realiza trabajo al moverse sobre una equipotencial.' },
];
const Q2 = [
  { q: 'Cambia de electrón a protón con los mismos V y v₀. ¿Por qué se desvía menos y en sentido contrario?', a: 'Tiene la misma carga pero casi 1836 veces más masa: a = qE/m es mucho menor. Y su carga es positiva, así que la fuerza va en el sentido del campo (hacia la placa negativa).' },
  { q: 'Duplica la velocidad inicial. ¿Cómo cambia la desviación a la salida?', a: 'Se divide entre 4: y = qEL²/(2mv₀²) es inversamente proporcional a v₀². La partícula tarda la mitad en cruzar y se desvía menos.' },
  { q: '¿Por qué se puede despreciar el peso del electrón?', a: 'Porque mg ≈ 9·10⁻³⁰ N frente a qE ≈ 10⁻¹⁶ N o más: la fuerza eléctrica es entre 10¹³ y 10¹⁴ veces mayor.' },
  { q: 'La trayectoria es una parábola dentro de las placas y una recta fuera. ¿Por qué?', a: 'Dentro hay una fuerza constante perpendicular a v₀ (como un tiro horizontal en gravedad). Al salir no hay fuerza: movimiento rectilíneo uniforme con la velocidad que tenía en el borde.' },
];

export default function ElectricFieldSimulator() {
  const [tab, setTab] = useState<Tab>('charges');
  const [qs, setQs] = useState<Q[]>(PRE[1].qs.map((c) => ({ ...c })));
  const [sel, setSel] = useState(0);
  const [probe, setProbe] = useState({ x: 7, y: 7 });
  const [q0, setQ0] = useState(1);
  const [potMode, setPotMode] = useState<'off' | 'map' | 'bands'>('map');
  const [showLines, setShowLines] = useState(true);
  const [showVec, setShowVec] = useState(false);

  const [pk, setPk] = useState<PK>('electron');
  const [dV, setDV] = useState(200);
  const [v6, setV6] = useState(10);
  const [s, setS] = useState(1);
  const [playing, setPlaying] = useState(false);

  const cvRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ t: 'q' | 'p'; i: number } | null>(null);
  const sRef = useRef(1);

  /* ---- Dibujo del campo de cargas ---- */
  useEffect(() => {
    if (tab !== 'charges') return;
    const cv = cvRef.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    const X = (x: number) => x * SC, Y = (y: number) => CH - y * SC;
    g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH);

    if (potMode !== 'off') {
      const w = 360, h = 270;
      const off = document.createElement('canvas'); off.width = w; off.height = h;
      const og = off.getContext('2d');
      if (og) {
        const img = og.createImageData(w, h), d = img.data;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const v = Math.tanh(pot(qs, ((i + 0.5) / w) * WM, HM - ((j + 0.5) / h) * HM) / 15000), a = Math.abs(v);
          const aa = potMode === 'bands' ? Math.round(a * 7) / 7 : a, c = v >= 0 ? [232, 100, 24] : [37, 99, 235], k = 0.85 * aa, id = (j * w + i) * 4;
          d[id] = 255 + (c[0] - 255) * k; d[id + 1] = 255 + (c[1] - 255) * k; d[id + 2] = 255 + (c[2] - 255) * k; d[id + 3] = 255;
        }
        og.putImageData(img, 0, 0);
        g.drawImage(off, 0, 0, CW, CH);
      }
    }

    const arrow = (x: number, y: number, ux: number, uy: number, len: number, color: string, w: number) => {
      const ex = x + ux * len, ey = y + uy * len;
      g.strokeStyle = color; g.fillStyle = color; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(ex - ux * 7, ey - uy * 7); g.stroke();
      g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - ux * 11 - uy * 6, ey - uy * 11 + ux * 6); g.lineTo(ex - ux * 11 + uy * 6, ey - uy * 11 - ux * 6); g.closePath(); g.fill();
    };

    if (showVec) {
      for (let i = 0; i < 18; i++) for (let j = 0; j < 13; j++) {
        const x = (i + 0.5) * (WM / 18), y = (j + 0.5) * (HM / 13);
        if (qs.some((c) => Math.hypot(c.x - x, c.y - y) < 0.4)) continue;
        const [ex, ey] = field(qs, x, y), m = Math.hypot(ex, ey);
        if (m < 1e-6) continue;
        arrow(X(x), Y(y), ex / m, -ey / m, clamp(Math.log10(1 + m / 300) * 12, 5, 26), 'rgba(15,23,42,0.55)', 1.6);
      }
    }

    if (showLines && qs.length) {
      const hasPos = qs.some((c) => c.q > 0), dir = hasPos ? 1 : -1;
      qs.forEach((c, self) => {
        if ((dir > 0 && c.q <= 0) || (dir < 0 && c.q >= 0)) return;
        const n = clamp(Math.round(Math.abs(c.q) * 4), 4, 24);
        for (let k = 0; k < n; k++) {
          const a0 = (2 * Math.PI * k) / n + 0.3;
          let x = c.x + 0.12 * Math.cos(a0), y = c.y + 0.12 * Math.sin(a0);
          const pts: number[][] = [];
          for (let it = 0; it < 700; it++) {
            pts.push([x, y]);
            let [ex, ey] = field(qs, x, y), m = Math.hypot(ex, ey);
            if (m < 1e-6) break;
            const h = 0.05;
            [ex, ey] = field(qs, x + ((dir * ex) / m) * h / 2, y + ((dir * ey) / m) * h / 2);
            m = Math.hypot(ex, ey);
            if (m < 1e-6) break;
            x += ((dir * ex) / m) * h; y += ((dir * ey) / m) * h;
            if (x < -0.3 || x > WM + 0.3 || y < -0.3 || y > HM + 0.3) { pts.push([x, y]); break; }
            if (qs.some((o, i2) => i2 !== self && Math.hypot(o.x - x, o.y - y) < 0.16)) { pts.push([x, y]); break; }
          }
          g.strokeStyle = 'rgba(15,23,42,0.75)'; g.lineWidth = 1.6; g.beginPath();
          pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
          g.stroke();
          for (let i = 8; i < pts.length - 1; i += 16) {
            const dx = (pts[i + 1][0] - pts[i][0]) * dir, dy = (pts[i + 1][1] - pts[i][1]) * dir, m = Math.hypot(dx, dy) || 1;
            const ux = dx / m, uy = -dy / m, px = X(pts[i][0]), py = Y(pts[i][1]);
            g.fillStyle = 'rgba(15,23,42,0.85)';
            g.beginPath(); g.moveTo(px + ux * 6, py + uy * 6); g.lineTo(px - ux * 4 - uy * 4, py - uy * 4 + ux * 4); g.lineTo(px - ux * 4 + uy * 4, py - uy * 4 - ux * 4); g.closePath(); g.fill();
          }
        }
      });
    }

    qs.forEach((c, i) => {
      const r = 14 + Math.min(8, Math.abs(c.q) * 1.4);
      g.beginPath(); g.arc(X(c.x), Y(c.y), r, 0, Math.PI * 2);
      g.fillStyle = c.q >= 0 ? RED : BL; g.fill();
      g.strokeStyle = i === sel ? '#0f172a' : '#fff'; g.lineWidth = i === sel ? 4 : 2.5; g.stroke();
      g.fillStyle = '#fff'; g.font = '900 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(c.q >= 0 ? '+' : '−', X(c.x), Y(c.y) + 1);
    });

    // Sonda
    const [ex, ey] = field(qs, probe.x, probe.y), m = Math.hypot(ex, ey);
    if (m > 1e-6) arrow(X(probe.x), Y(probe.y), ex / m, -ey / m, clamp(Math.log10(1 + m / 200) * 30, 12, 95), '#16a34a', 4);
    g.beginPath(); g.arc(X(probe.x), Y(probe.y), 10, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.92)'; g.fill();
    g.strokeStyle = '#0f172a'; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.moveTo(X(probe.x) - 5, Y(probe.y)); g.lineTo(X(probe.x) + 5, Y(probe.y)); g.moveTo(X(probe.x), Y(probe.y) - 5); g.lineTo(X(probe.x), Y(probe.y) + 5); g.stroke();
  }, [tab, qs, probe, sel, potMode, showLines, showVec]);

  const toWorld = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * WM, 0.1, WM - 0.1), y: clamp(HM - ((e.clientY - r.top) / r.height) * HM, 0.1, HM - 0.1) };
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const w = toWorld(e);
    let bi = -1, bd = 0.6;
    qs.forEach((c, i) => { const d = Math.hypot(c.x - w.x, c.y - w.y); if (d < bd) { bd = d; bi = i; } });
    if (bi >= 0) { setSel(bi); drag.current = { t: 'q', i: bi }; } else { drag.current = { t: 'p', i: 0 }; setProbe(w); }
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const w = toWorld(e);
    if (d.t === 'q') setQs((prev) => prev.map((c, k) => (k === d.i ? { ...c, x: w.x, y: w.y } : c)));
    else setProbe(w);
  };

  const addCharge = (q: number) => {
    if (qs.length >= 5) return;
    const a = qs.length * 1.7;
    setQs([...qs, { x: clamp(6 + 3 * Math.cos(a), 0.8, 11.2), y: clamp(4.5 + 2.5 * Math.sin(a), 0.8, 8.2), q }]);
    setSel(qs.length);
  };
  const removeSel = () => {
    if (qs.length <= 1) return;
    setQs(qs.filter((_, i) => i !== sel));
    setSel(0);
  };
  const setQ = (v: number) => setQs((prev) => prev.map((c, i) => (i === sel ? { ...c, q: v } : c)));

  /* ---- Cálculos de la sonda ---- */
  const [pEx, pEy] = field(qs, probe.x, probe.y);
  const pE = Math.hypot(pEx, pEy);
  const pV = pot(qs, probe.x, probe.y);
  const Fx = q0 * pEx * 1e-3, Fy = q0 * pEy * 1e-3; // µN
  const minDist = Math.min(...qs.map((c) => Math.hypot(c.x - probe.x, c.y - probe.y)));
  const selC = qs[Math.min(sel, qs.length - 1)];

  /* ---- Placas ---- */
  useEffect(() => {
    if (!playing) return;
    let raf = 0, prev = performance.now();
    sRef.current = 0; setS(0);
    const loop = (now: number) => {
      const n = Math.min(1, sRef.current + (now - prev) / 1000 / 3.5);
      prev = now; sRef.current = n; setS(n);
      if (n >= 1) { setPlaying(false); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const P = PART[pk];
  const E = dV / 0.04, v = v6 * 1e6;
  const a = (Math.abs(P.q) * E) / P.m, tL = 0.1 / v, yL = 0.5 * a * tL * tL;
  const hit = yL > 0.02;
  const xEnd = hit ? Math.sqrt(0.02 / yL) * 0.1 : 0.132;
  const dir = P.q > 0 ? 1 : -1;
  const yAt = (x: number) => (x <= 0.1 ? yL * (x / 0.1) ** 2 : yL + ((2 * yL) / 0.1) * (x - 0.1));
  const PX = (x: number) => 120 + x * 4400, PY = (y: number) => 158 + dir * y * 4400;
  const pathD = Array.from({ length: 81 }, (_, i) => { const x = (xEnd * i) / 80; return `${i ? 'L' : 'M'}${PX(x).toFixed(1)},${PY(yAt(x)).toFixed(1)}`; }).join(' ');
  const dx = s * xEnd;
  const angle = (Math.atan((2 * yL) / 0.1) * 180) / Math.PI;
  const gainEV = E * Math.min(yL, 0.02) * (Math.abs(P.q) / 1.602e-19);

  const near = (p: number, q2: number, t: number) => Math.abs(p - q2) <= t;
  const chCharges: Challenge[] = [
    { id: 'dip', title: 'Un dipolo', text: 'Coloca al menos una carga positiva y una negativa.', hint: 'Pulsa «Dipolo» en los ejemplos, o añade una carga negativa.', solved: qs.some((c) => c.q > 0) && qs.some((c) => c.q < 0), live: `${qs.length} cargas` },
    { id: 'null', title: 'Un punto de campo nulo', text: 'Con 2 o más cargas, coloca la sonda en un punto donde el campo sea casi cero (< 150 N/C) a menos de 3,5 m de alguna carga.', hint: 'Entre dos cargas positivas iguales, justo en el punto medio, los campos se anulan.', solved: qs.length >= 2 && pE < 150 && minDist <= 3.5, live: `|E| = ${fmt(pE)} N/C` },
    { id: 'v0', title: 'Potencial cero con campo', text: 'Coloca la sonda donde V ≈ 0 (|V| < 200 V) pero el campo sea grande (> 2000 N/C).', hint: 'En un dipolo, la línea equidistante de las dos cargas tiene V = 0 pero E ≠ 0.', solved: Math.abs(pV) < 200 && pE > 2000, live: `V = ${fmt(pV)} V, |E| = ${fmt(pE)} N/C` },
    { id: 'neg', title: 'Carga de prueba negativa', text: 'Pon una carga de prueba negativa en un punto con campo mayor de 1000 N/C.', hint: 'Mueve el deslizador de q₀ por debajo de 0 y acerca la sonda a una carga.', solved: q0 < 0 && pE > 1000, live: `q₀ = ${fmt(q0)} nC` },
    { id: 'four', title: 'Cuatro cargas', text: 'Coloca 4 o más cargas a la vez.', hint: 'Usa «Cuadrupolo» o los botones de añadir.', solved: qs.length >= 4, live: `${qs.length} cargas` },
  ];
  const chPlates: Challenge[] = [
    { id: 'exit', title: 'Salir desviado', text: 'Consigue que la partícula salga de las placas desviada al menos 0,5 cm sin chocar.', hint: 'Electrón con ΔV = 200 V y v₀ = 10·10⁶ m/s da unos 2,2 cm… ajusta hasta que no choque.', solved: tab === 'plates' && !hit && yL >= 0.005, live: `desviación a la salida = ${fmt(yL * 100)} cm` },
    { id: 'hit', title: 'Choque con la placa', text: 'Consigue que la partícula choque contra una placa.', hint: 'Sube el voltaje o baja la velocidad: la desviación crece como 1/v₀².', solved: tab === 'plates' && hit, live: hit ? 'choca' : 'sale' },
    { id: 'cm', title: 'Un centímetro justo', text: 'Consigue una desviación a la salida entre 0,9 y 1,1 cm sin chocar.', hint: 'Con el electrón y v₀ = 20·10⁶ m/s, prueba ΔV ≈ 400 V.', solved: tab === 'plates' && !hit && near(yL * 100, 1, 0.1), live: `y = ${fmt(yL * 100)} cm` },
    { id: 'proton', title: 'El protón también se mueve', text: 'Con un protón, consigue salir de las placas desviado al menos 1 cm.', hint: 'Es muy pesado: ΔV = 1000 V y v₀ = 1·10⁶ m/s.', solved: tab === 'plates' && pk === 'proton' && !hit && yL >= 0.01, live: `y = ${fmt(yL * 100)} cm` },
  ];

  const chIt = tab === 'charges' ? chCharges : chPlates;

  return (
    <div className="space-y-8">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'charges', label: 'Cargas puntuales' }, { id: 'plates', label: 'Placas paralelas (campo uniforme)' }]} />

      {tab === 'charges' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <canvas ref={cvRef} width={CW} height={CH} role="img" aria-label="Campo eléctrico de cargas puntuales con líneas de campo y potencial" className="w-full h-auto rounded-xl cursor-crosshair select-none" style={{ touchAction: 'none', aspectRatio: `${CW} / ${CH}` }}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} />
            <p className="text-[11px] text-slate-500 text-center mt-2">Arrastra las cargas (círculos) o la sonda (cruz). Pulsa un punto vacío para mover la sonda. Escena de 12 × 9 m · flecha verde = campo en la sonda.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-600 mt-1">
              <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: RED }} /> positiva</span>
              <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded-full inline-block" style={{ background: BL }} /> negativa</span>
              <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded inline-block" style={{ background: '#e86418' }} /> V &gt; 0</span>
              <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded inline-block" style={{ background: '#2563eb' }} /> V &lt; 0</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-3`}>
              <p className="text-xs font-bold text-slate-500">Ejemplos</p>
              <div className="flex flex-wrap gap-1.5">
                {PRE.map((p) => <button key={p.label} type="button" onClick={() => { setQs(p.qs.map((c) => ({ ...c }))); setSel(0); }} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">{p.label}</button>)}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button type="button" onClick={() => addCharge(2)} className="text-white font-bold text-xs py-2 rounded-lg" style={{ background: RED }}>+ positiva</button>
                <button type="button" onClick={() => addCharge(-2)} className="text-white font-bold text-xs py-2 rounded-lg" style={{ background: BL }}>+ negativa</button>
                <button type="button" onClick={removeSel} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs py-2 rounded-lg">Quitar</button>
              </div>
              {selC && <Slider label={`q_${Math.min(sel, qs.length - 1) + 1}`} value={selC.q} onChange={setQ} min={-6} max={6} step={0.5} unit="µC" color={BLUE} />}
              <Slider label="q_0" value={q0} onChange={setQ0} min={-5} max={5} step={0.5} unit="nC" color={BLUE} />
              <p className="text-[11px] text-slate-500 -mt-2">q₀ es la carga de prueba que imaginas colocar en la sonda.</p>
              <div>
                <p className="text-xs font-bold text-slate-500 mb-1.5">Potencial</p>
                <Tabs value={potMode} onChange={setPotMode} items={[{ id: 'off', label: 'Oculto' }, { id: 'map', label: 'Mapa' }, { id: 'bands', label: 'Equipotenciales' }]} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm font-bold text-slate-700">
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={showLines} onChange={(e) => setShowLines(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />Líneas de campo</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={showVec} onChange={(e) => setShowVec(e.target.checked)} className="w-4 h-4" style={{ accentColor: BLUE }} />Vectores</label>
              </div>
            </div>

            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              <p className="text-sm font-black text-slate-900">Sonda en ({fmt(probe.x)}, {fmt(probe.y)}) m</p>
              <div className="overflow-x-auto"><MathText text={`$E_x = ${texSci(pEx)}$, $E_y = ${texSci(pEy)}\\ \\text{N/C}$`} /></div>
              <p><span className="font-bold text-slate-900">|E| = </span><span className="font-black" style={{ color: '#16a34a' }}>{fmt(pE / 1000)} kN/C</span> · ángulo {fmt((Math.atan2(pEy, pEx) * 180) / Math.PI)}°</p>
              <p><span className="font-bold text-slate-900">V = </span><span className="font-black" style={{ color: BLUE }}>{fmt(pV / 1000)} kV</span></p>
              <p className="pt-1 border-t border-slate-100"><span className="font-bold text-slate-900">Fuerza sobre q₀ = {fmt(q0)} nC: </span>{fmt(Math.hypot(Fx, Fy))} µN {q0 === 0 ? '' : q0 > 0 ? '(mismo sentido que E)' : '(sentido contrario a E)'}</p>
              <div className="overflow-x-auto pt-1"><MathText text="$\vec{E} = k\sum \frac{q_i}{r_i^2}\,\hat{r}_i \qquad V = k\sum \frac{q_i}{r_i} \qquad \vec{F} = q_0 \vec{E}$" /></div>
              <p className="text-[11px] text-slate-500">El campo es un vector (se suman componentes); el potencial es un escalar (se suman números).</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'plates' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <svg viewBox="0 0 720 330" className="w-full h-auto rounded-xl select-none" role="img" aria-label={`${P.name} atravesando un condensador de placas paralelas`} style={{ background: '#f8fafc' }}>
              <rect x={120} y={58} width={440} height={12} fill="#ef4444" /><rect x={120} y={246} width={440} height={12} fill="#2563eb" />
              <text x={90} y={69} textAnchor="end" fontSize="16" fontWeight="900" fill="#ef4444">+ + +</text>
              <text x={90} y={257} textAnchor="end" fontSize="16" fontWeight="900" fill="#2563eb">− − −</text>
              {Array.from({ length: 9 }, (_, i) => { const x = 160 + i * 45; return <g key={i} opacity={0.35}><line x1={x} y1={90} x2={x} y2={214} stroke="#0f172a" strokeWidth={2} /><polygon points={`${x},224 ${x - 5},212 ${x + 5},212`} fill="#0f172a" /></g>; })}
              <text x={340} y={160} textAnchor="middle" fontSize="12" fontWeight="800" fill="#475569" opacity={0.8}>E = {fmt(E / 1000)} kV/m ↓</text>
              <line x1={701} y1={40} x2={701} y2={280} stroke="#94a3b8" strokeWidth={4} strokeDasharray="8 6" />
              <text x={700} y={298} textAnchor="end" fontSize="11" fill="#64748b">pantalla</text>
              <path d={pathD} fill="none" stroke="#94a3b8" strokeWidth={2.5} strokeDasharray="6 5" />
              <path d={Array.from({ length: 81 }, (_, i) => { const x = (dx * i) / 80; return `${i ? 'L' : 'M'}${PX(x).toFixed(1)},${PY(yAt(x)).toFixed(1)}`; }).join(' ')} fill="none" stroke={P.q > 0 ? RED : BL} strokeWidth={3.5} strokeLinecap="round" />
              <circle cx={PX(dx)} cy={PY(yAt(dx))} r={8} fill={P.q > 0 ? RED : BL} stroke="#fff" strokeWidth={2.5} />
              {hit && s >= 0.99 && <text x={PX(xEnd)} y={PY(yAt(xEnd)) + (dir > 0 ? 26 : -14)} textAnchor="middle" fontSize="13" fontWeight="900" fill="#dc2626">¡choca!</text>}
              <text x={120} y={30} fontSize="13" fontWeight="800" fill="#334155">{P.name} · v₀ = {fmt(v6)}·10⁶ m/s · ΔV = {dV} V</text>
              <line x1={120} y1={158} x2={150} y2={158} stroke="#0f172a" strokeWidth={2} /><text x={70} y={162} fontSize="11" fill="#64748b">entrada</text>
              <line x1={120} y1={290} x2={560} y2={290} stroke="#475569" /><text x={340} y={310} textAnchor="middle" fontSize="12" fontWeight="700" fill="#334155">L = 10 cm · d = 4 cm</text>
            </svg>
            <div className="px-2 pt-2 flex flex-wrap gap-2 items-center">
              <button type="button" onClick={() => setPlaying(true)} className="text-white font-bold text-sm px-5 py-2.5 rounded-xl transition hover:opacity-90" style={{ backgroundColor: BLUE }}>{playing ? 'Lanzando…' : '▶ Lanzar partícula'}</button>
              <p className="text-sm font-semibold text-slate-700">{hit ? 'La partícula choca contra la placa antes de salir.' : `Sale con ${fmt(angle)}° respecto a la horizontal.`}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Tabs value={pk} onChange={(k) => { setPk(k); setS(1); sRef.current = 1; }} items={(Object.keys(PART) as PK[]).map((k) => ({ id: k, label: PART[k].name }))} />
              <Slider label="\Delta V" value={dV} onChange={(x) => { setDV(x); setS(1); }} min={10} max={1000} step={10} unit="V" color={BLUE} />
              <Slider label="v_0" value={v6} onChange={(x) => { setV6(x); setS(1); }} min={0.5} max={30} step={0.5} unit="·10⁶ m/s" color={BLUE} />
            </div>
            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              <div className="overflow-x-auto"><MathText text={`$E = \\frac{\\Delta V}{d} = \\frac{${dV}}{0{,}04} = ${fmt(E / 1000)}\\ \\text{kV/m}$`} /></div>
              <div className="overflow-x-auto"><MathText text={`$a = \\frac{|q|E}{m} = ${texSci(a)}\\ \\text{m/s}^2$`} /></div>
              <div className="overflow-x-auto"><MathText text={`$t = \\frac{L}{v_0} = ${texSci(tL)}\\ \\text{s}$`} /></div>
              <div className="overflow-x-auto"><MathText text={`$y = \\frac{qEL^2}{2mv_0^2} = ${fmt(yL * 100)}\\ \\text{cm}$`} /></div>
              <p className="font-semibold" style={{ color: BLUE }}>{hit ? 'y > d/2 = 2 cm: choca con la placa.' : `Energía ganada ≈ ${fmt(gainEV)} eV (trabajo del campo).`}</p>
              <p className="text-xs text-slate-500 pt-1 border-t border-slate-100">Peso frente a fuerza eléctrica: mg / (|q|E) = <MathText text={`$${texSci((P.m * 9.8) / (Math.abs(P.q) * E))}$`} /> → despreciable.</p>
            </div>
          </div>
        </div>
      )}

      <ChallengePanel simId={tab === 'charges' ? 'campo-electrico' : 'campo-electrico-placas'} items={chIt} color={BLUE} />
      <GuidedQuestions items={tab === 'charges' ? Q1 : Q2} />
    </div>
  );
}