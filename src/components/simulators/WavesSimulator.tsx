'use client';

import { useEffect, useRef, useState } from 'react';
import { MathText } from '@/components/Math';
import { ChallengePanel, type Challenge } from './shared/Challenges';
import { BLUE, CARD, GuidedQuestions, Slider, Tabs, clamp, fmt } from './shared/ui';

type Tab = 'sup' | 'tank';

const GW = 240, GH = 180, CW = 720, CH = 540, SC = 30; // 24 x 18 cm
const SX = 2, YC = 9, V0 = 6;
const GREEN = '#16a34a';

const QUESTIONS_SUP = [
  { q: 'Pon A₁ = A₂ y desfase 0°. ¿Cuánto vale la amplitud de la suma? ¿Y con 180°?', a: 'Con 0° (en fase) las amplitudes se suman: interferencia constructiva, amplitud A₁ + A₂. Con 180° (en oposición de fase) se restan: interferencia destructiva, amplitud |A₁ − A₂| (cero si son iguales).' },
  { q: 'Con desfase 90°, ¿qué amplitud sale? Compara con la fórmula.', a: 'A = √(A₁² + A₂² + 2A₁A₂cos φ). Con 90° el coseno vale 0, así que A = √(A₁² + A₂²): ni suma completa ni resta.' },
  { q: 'Cambia la razón de frecuencias a 1,1. ¿Qué ves en la suma?', a: 'Pulsaciones: la amplitud de la suma sube y baja periódicamente. La frecuencia de las pulsaciones es la diferencia de frecuencias: |f₂ − f₁|.' },
  { q: '¿Qué ocurre con la energía en la interferencia destructiva?', a: 'La energía no desaparece: se redistribuye. En los puntos de interferencia destructiva hay menos, y en los constructivos más, de forma que el total se conserva.' },
];
const QUESTIONS_TANK = [
  { q: 'Coloca la sonda en la línea central entre los focos. ¿Es constructiva o destructiva con desfase 0°? ¿Y con 180°?', a: 'Con 0°, la diferencia de caminos en la línea central es 0: constructiva. Con 180° (focos en oposición de fase) esa línea pasa a ser nodal: destructiva.' },
  { q: 'Aumenta la separación d entre focos. ¿Qué pasa con el número de líneas de interferencia?', a: 'Aparecen más líneas: hay una línea constructiva por cada valor entero de Δ/λ con |Δ| < d. Si d < λ solo existe la línea central.' },
  { q: 'Disminuye la longitud de onda. ¿Cómo cambia la distancia entre líneas?', a: 'Las líneas se acercan: el ángulo del primer máximo cumple sen θ = λ/d, que disminuye con λ.' },
  { q: 'La diferencia de caminos en un máximo de orden m vale Δ = mλ. ¿Y en un mínimo?', a: 'Δ = (m + ½)λ. En los máximos las ondas llegan en fase; en los mínimos, en oposición de fase.' },
  { q: '¿Por qué en el punto de interferencia destructiva el agua no se mueve, aunque lleguen dos ondas?', a: 'Porque llegan con fases opuestas y se anulan en cada instante. La gráfica de la sonda muestra una línea casi plana.' },
];

export default function WavesSimulator() {
  const [tab, setTab] = useState<Tab>('sup');
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(0.5);

  // Superposición
  const [A1, setA1] = useState(1);
  const [A2, setA2] = useState(1);
  const [ph, setPh] = useState(0);
  const [rf, setRf] = useState(1);

  // Cubeta
  const [lam, setLam] = useState(2.5);
  const [d, setD] = useState(6);
  const [dphi, setDphi] = useState(0);
  const [showA, setShowA] = useState(true);
  const [showN, setShowN] = useState(true);
  const [probeVer, setProbeVer] = useState(0);

  const [, setFrame] = useState(0);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const offRef = useRef<HTMLCanvasElement | null>(null);
  const tRef = useRef(0);
  const probe = useRef({ x: 15, y: 5 });
  const hist = useRef<number[]>([]);
  const par = useRef({ tab, paused, slow, lam, d, dphi, showA, showN });
  par.current = { tab, paused, slow, lam, d, dphi, showA, showN };
  const dragging = useRef(false);

  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = GW; off.height = GH;
    offRef.current = off;
    let raf = 0, prev = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const p = par.current;
      if (!p.paused) tRef.current += dt * p.slow;

      if (p.tab === 'tank') {
        const k = (2 * Math.PI) / p.lam, w = 2 * Math.PI * (V0 / p.lam), dl = (p.dphi * Math.PI) / 180;
        const s1y = YC - p.d / 2, s2y = YC + p.d / 2, t = tRef.current;

        // Muestra en la sonda
        {
          const { x, y } = probe.current;
          const r1 = Math.hypot(x - SX, y - s1y), r2 = Math.hypot(x - SX, y - s2y);
          const z = Math.sin(k * r1 - w * t) / Math.sqrt(1 + 0.25 * r1) + Math.sin(k * r2 - w * t + dl) / Math.sqrt(1 + 0.25 * r2);
          if (!p.paused) { hist.current.push(z); if (hist.current.length > 160) hist.current.shift(); }
        }

        const cv = cvRef.current, offc = offRef.current;
        const g = cv?.getContext('2d'), og = offc?.getContext('2d');
        if (cv && offc && g && og) {
          const img = og.createImageData(GW, GH);
          const dat = img.data;
          for (let j = 0; j < GH; j++) {
            const y = (j + 0.5) / 10;
            for (let i = 0; i < GW; i++) {
              const x = (i + 0.5) / 10;
              const r1 = Math.hypot(x - SX, y - s1y), r2 = Math.hypot(x - SX, y - s2y);
              const z = Math.sin(k * r1 - w * t) / Math.sqrt(1 + 0.25 * r1) + Math.sin(k * r2 - w * t + dl) / Math.sqrt(1 + 0.25 * r2);
              const v = clamp(z / 1.5, -1, 1), a = Math.abs(v);
              const c = v >= 0 ? [232, 100, 24] : [37, 99, 235];
              const id = (j * GW + i) * 4;
              dat[id] = 255 + (c[0] - 255) * a;
              dat[id + 1] = 255 + (c[1] - 255) * a;
              dat[id + 2] = 255 + (c[2] - 255) * a;
              dat[id + 3] = 255;
            }
          }
          og.putImageData(img, 0, 0);
          g.imageSmoothingEnabled = true;
          g.drawImage(offc, 0, 0, CW, CH);

          // Líneas de interferencia
          if (p.d > 0.05 && (p.showA || p.showN)) {
            const c = p.d / 2, off0 = dl / (2 * Math.PI);
            const drawHyp = (D: number, color: string, dash: boolean) => {
              if (Math.abs(D) >= p.d - 1e-6) return;
              const a = Math.abs(D) / 2, b = Math.sqrt(Math.max(1e-6, c * c - a * a)), sg = D >= 0 ? 1 : -1;
              const smax = Math.asinh((24 - SX) / b);
              g.beginPath();
              for (let n = 0; n <= 60; n++) {
                const s = (smax * n) / 60;
                const px = (SX + b * Math.sinh(s)) * SC, py = (YC + sg * a * Math.cosh(s)) * SC;
                if (n === 0) g.moveTo(px, py); else g.lineTo(px, py);
              }
              g.strokeStyle = color; g.lineWidth = 2.2; g.setLineDash(dash ? [8, 6] : []); g.stroke(); g.setLineDash([]);
            };
            for (let m = -30; m <= 30; m++) {
              if (p.showA) drawHyp((m + off0) * p.lam, GREEN, false);
              if (p.showN) drawHyp((m + 0.5 + off0) * p.lam, '#dc2626', true);
            }
          }

          // Focos
          [s1y, s2y].forEach((sy, n) => {
            g.beginPath(); g.arc(SX * SC, sy * SC, 11, 0, Math.PI * 2); g.fillStyle = '#0f172a'; g.fill();
            g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
            g.fillStyle = '#fff'; g.font = '800 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(`S${n + 1}`, SX * SC, sy * SC + 1);
          });

          // Sonda
          const pr = probe.current;
          g.beginPath(); g.arc(pr.x * SC, pr.y * SC, 11, 0, Math.PI * 2);
          g.fillStyle = 'rgba(255,255,255,0.9)'; g.fill(); g.strokeStyle = '#0f172a'; g.lineWidth = 3; g.stroke();
          g.beginPath(); g.moveTo(pr.x * SC - 6, pr.y * SC); g.lineTo(pr.x * SC + 6, pr.y * SC); g.moveTo(pr.x * SC, pr.y * SC - 6); g.lineTo(pr.x * SC, pr.y * SC + 6); g.stroke();
        }
      }

      setFrame((f) => (f + 1) % 100000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const setProbe = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    probe.current = { x: clamp(((e.clientX - r.left) / r.width) * 24, 0.5, 23.5), y: clamp(((e.clientY - r.top) / r.height) * 18, 0.5, 17.5) };
    setProbeVer((v) => v + 1);
  };

  /* ---- Cálculos de la cubeta ---- */
  const k = (2 * Math.PI) / lam;
  const dl = (dphi * Math.PI) / 180;
  const s1y = YC - d / 2, s2y = YC + d / 2;
  const pr = probe.current;
  const r1 = Math.hypot(pr.x - SX, pr.y - s1y), r2 = Math.hypot(pr.x - SX, pr.y - s2y);
  const a1 = 1 / Math.sqrt(1 + 0.25 * r1), a2 = 1 / Math.sqrt(1 + 0.25 * r2);
  const dPhi = k * (r1 - r2) - dl;
  const rel = Math.sqrt(a1 * a1 + a2 * a2 + 2 * a1 * a2 * Math.cos(dPhi)) / (a1 + a2);
  const delta = r1 - r2;
  const ratio = delta / lam;
  const kind = rel > 0.85 ? 'constructiva' : rel < 0.2 ? 'destructiva' : 'intermedia';
  const nAnti = d > 0.05 ? Array.from({ length: 61 }, (_, i) => i - 30).filter((m) => Math.abs((m + dl / (2 * Math.PI)) * lam) < d).length : 0;
  const maxOrder = Math.floor(d / lam);
  const hs = hist.current;

  /* ---- Cálculos de la superposición ---- */
  const phr = (ph * Math.PI) / 180;
  const Ares = Math.sqrt(A1 * A1 + A2 * A2 + 2 * A1 * A2 * Math.cos(phr));
  const SW = 640, SH = 440, x0 = 20, xw = 600, lamPx = 80, kk = (2 * Math.PI) / lamPx, om = 2.4, tt = tRef.current * 2;
  const rows = [58, 170, 322];
  const yScale = 26;
  const curve = (f: (x: number) => number, cyy: number) => {
    let dd = '';
    for (let i = 0; i <= 200; i++) { const x = (i / 200) * xw; dd += `${i ? 'L' : 'M'}${(x0 + x).toFixed(1)},${(cyy - f(x) * yScale).toFixed(1)} `; }
    return dd;
  };
  const w1 = (x: number) => A1 * Math.sin(kk * x - om * tt);
  const w2 = (x: number) => A2 * Math.sin(kk * rf * x - om * rf * tt + phr);
  const sum = (x: number) => w1(x) + w2(x);

  const challenges: Challenge[] = [
    { id: 'cons', title: 'Suma máxima', text: 'En «Superposición», consigue una amplitud de la suma de al menos 3 (con A₁ = A₂ = 1,5 o mayor) y la misma frecuencia.', hint: 'Interferencia constructiva: ondas en fase (desfase 0°).', solved: tab === 'sup' && rf === 1 && A1 >= 1.5 && A2 >= 1.5 && Ares >= 3 - 0.02, live: `amplitud de la suma = ${fmt(Ares)}` },
    { id: 'dest', title: 'Silencio total', text: 'Consigue que la suma sea casi nula (amplitud < 0,1) con ondas de amplitud al menos 1.', hint: 'Interferencia destructiva: amplitudes iguales y desfase de 180°.', solved: tab === 'sup' && rf === 1 && A1 >= 1 && A2 >= 1 && Ares < 0.1, live: `amplitud de la suma = ${fmt(Ares)}` },
    { id: 'beats', title: 'Pulsaciones', text: 'Elige una razón de frecuencias entre 1,05 y 1,2 con amplitudes iguales para ver pulsaciones.', hint: 'Las pulsaciones aparecen cuando las frecuencias son parecidas pero no iguales.', solved: tab === 'sup' && rf >= 1.05 && rf <= 1.2 && Math.abs(A1 - A2) < 0.01 && A1 >= 1, live: `f₂/f₁ = ${fmt(rf)}` },
    { id: 'node', title: 'Un nodo en la cubeta', text: 'En «Cubeta de ondas», coloca la sonda en un punto de interferencia destructiva (amplitud relativa < 15 %).', hint: 'Arrastra la sonda a una de las líneas rojas discontinuas.', solved: tab === 'tank' && d > 1 && rel < 0.15, live: `amplitud relativa ${fmt(rel * 100)} %` },
    { id: 'five', title: 'Cinco líneas', text: 'Consigue al menos 5 líneas de interferencia constructiva (verdes).', hint: 'Aumenta la separación entre focos o disminuye la longitud de onda.', solved: tab === 'tank' && nAnti >= 5, live: `${nAnti} líneas constructivas` },
    { id: 'opp', title: 'Focos en oposición', text: 'Con desfase de 180° (±5°), comprueba que la línea central es destructiva.', hint: 'Pon el desfase en 180° y mira la línea central: pasa de verde a rojo.', solved: tab === 'tank' && Math.abs(dphi - 180) <= 5 && d > 0.5, live: `desfase ${dphi}°` },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'sup', label: 'Superposición de ondas' }, { id: 'tank', label: 'Cubeta de ondas (dos focos)' }]} />
        <button type="button" onClick={() => setPaused((p) => !p)} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm px-3 py-2 rounded-xl transition">{paused ? '▶ Seguir' : '⏸ Pausa'}</button>
        <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-bold">
          {[0.25, 0.5, 1].map((v) => <button key={v} type="button" onClick={() => setSlow(v)} className={`px-2.5 py-1.5 rounded-md transition ${slow === v ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>{v === 1 ? 'tiempo real' : `${v}×`}</button>)}
        </div>
      </div>

      {tab === 'sup' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <svg viewBox={`0 0 ${SW} ${SH}`} className="w-full h-auto" role="img" aria-label="Dos ondas y su suma">
              {rows.map((cyy, i) => <line key={i} x1={x0} y1={cyy} x2={x0 + xw} y2={cyy} stroke="#cbd5e1" />)}
              <text x={x0} y={rows[0] - 40} fontSize="12" fontWeight="800" fill="#D2560F">Onda 1 · A₁ = {fmt(A1)}</text>
              <text x={x0} y={rows[1] - 40} fontSize="12" fontWeight="800" fill={BLUE}>Onda 2 · A₂ = {fmt(A2)} · φ = {ph}° · f₂/f₁ = {fmt(rf)}</text>
              <text x={x0} y={rows[2] - 74} fontSize="12" fontWeight="800" fill="#16a34a">Suma (superposición)</text>
              <path d={curve(w1, rows[0])} fill="none" stroke="#D2560F" strokeWidth={3} />
              <path d={curve(w2, rows[1])} fill="none" stroke={BLUE} strokeWidth={3} />
              {rf === 1 && <path d={`${curve(() => Ares, rows[2])} ${curve(() => -Ares, rows[2])}`} fill="none" stroke="#16a34a" strokeWidth={1.4} strokeDasharray="5 4" opacity={0.6} />}
              <path d={curve(sum, rows[2])} fill="none" stroke="#16a34a" strokeWidth={3.5} />
            </svg>
          </div>
          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Slider label="A_1" value={A1} onChange={setA1} min={0} max={2} step={0.05} color="#D2560F" />
              <Slider label="A_2" value={A2} onChange={setA2} min={0} max={2} step={0.05} color={BLUE} />
              <Slider label="\varphi" value={ph} onChange={setPh} min={0} max={360} step={5} unit="°" color={BLUE} />
              <Slider label="f_2/f_1" value={rf} onChange={setRf} min={0.5} max={2} step={0.01} color={BLUE} />
              <div className="flex gap-1.5">{[['0°', 0], ['90°', 90], ['180°', 180]].map(([lb, v]) => <button key={lb as string} type="button" onClick={() => setPh(v as number)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">φ = {lb}</button>)}<button type="button" onClick={() => setRf(1)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">misma f</button></div>
            </div>
            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              {rf === 1 ? (
                <>
                  <div className="overflow-x-auto"><MathText text={`$A = \\sqrt{A_1^2 + A_2^2 + 2A_1A_2\\cos\\varphi} = ${fmt(Ares)}$`} /></div>
                  <p className="font-semibold" style={{ color: BLUE }}>
                    {Ares > A1 + A2 - 0.05 && A1 + A2 > 0 ? 'Interferencia constructiva total: las amplitudes se suman.' : Ares < Math.abs(A1 - A2) + 0.05 ? 'Interferencia destructiva total: las amplitudes se restan.' : 'Interferencia parcial.'}
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold" style={{ color: BLUE }}>Frecuencias distintas: la suma presenta pulsaciones.</p>
                  <p>Frecuencia de pulsación = |f₂ − f₁| = {fmt(Math.abs(rf - 1))}·f₁.</p>
                </>
              )}
              <p className="text-xs text-slate-500 pt-1 border-t border-slate-100">Principio de superposición: el desplazamiento resultante es la suma de los desplazamientos de cada onda.</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'tank' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className={`${CARD} sm:p-3 self-start`}>
            <canvas
              ref={cvRef}
              width={CW}
              height={CH}
              role="img"
              aria-label="Cubeta de ondas con dos focos y patrón de interferencia"
              className="w-full h-auto rounded-xl cursor-crosshair select-none"
              style={{ touchAction: 'none', aspectRatio: `${CW} / ${CH}` }}
              onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); setProbe(e); }}
              onPointerMove={(e) => dragging.current && setProbe(e)}
              onPointerUp={() => (dragging.current = false)}
              onPointerCancel={() => (dragging.current = false)}
            />
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-600 mt-2">
              <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded inline-block" style={{ background: '#e86418' }} /> cresta (+)</span>
              <span className="inline-flex items-center gap-1.5"><i className="w-3.5 h-3.5 rounded inline-block" style={{ background: '#2563eb' }} /> valle (−)</span>
              <span className="inline-flex items-center gap-1.5"><i className="w-5 h-0.5 inline-block" style={{ background: GREEN }} /> constructiva</span>
              <span className="inline-flex items-center gap-1.5"><i className="w-5 border-t-2 border-dashed border-red-600 inline-block" /> destructiva</span>
            </div>
            <p className="text-[11px] text-slate-500 text-center">Arrastra la sonda (círculo blanco) por la cubeta. Mide 24 × 18 cm. {probeVer < 0 ? '' : ''}</p>
          </div>

          <div className="space-y-4">
            <div className={`${CARD} space-y-4`}>
              <Slider label="\lambda" value={lam} onChange={setLam} min={1} max={6} step={0.1} unit="cm" color={BLUE} />
              <Slider label="d" value={d} onChange={setD} min={0} max={12} step={0.1} unit="cm" color={BLUE} />
              <Slider label="\Delta\varphi" value={dphi} onChange={setDphi} min={0} max={360} step={5} unit="°" color={BLUE} />
              <div className="flex gap-1.5">{[0, 90, 180].map((v) => <button key={v} type="button" onClick={() => setDphi(v)} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">{v}°</button>)}</div>
              <div className="grid grid-cols-1 gap-2 text-sm font-bold text-slate-700">
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={showA} onChange={(e) => setShowA(e.target.checked)} className="w-4 h-4" style={{ accentColor: GREEN }} />Líneas constructivas (máximos)</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={showN} onChange={(e) => setShowN(e.target.checked)} className="w-4 h-4" style={{ accentColor: '#dc2626' }} />Líneas destructivas (nodos)</label>
              </div>
              <p className="text-xs text-slate-500">Velocidad de las ondas fija: 6 cm/s → f = v/λ = {fmt(V0 / lam)} Hz.</p>
            </div>

            <div className={`${CARD} space-y-2 text-sm text-slate-700`}>
              <p className="text-sm font-black text-slate-900">Sonda</p>
              <p><MathText text={`$r_1 = ${fmt(r1)}\\ \\text{cm},\\quad r_2 = ${fmt(r2)}\\ \\text{cm}$`} /></p>
              <div className="overflow-x-auto"><MathText text={`$\\Delta = r_1 - r_2 = ${fmt(delta)}\\ \\text{cm} = ${fmt(ratio)}\\,\\lambda$`} /></div>
              <p className="font-semibold" style={{ color: kind === 'constructiva' ? GREEN : kind === 'destructiva' ? '#dc2626' : '#334155' }}>
                Interferencia {kind} · amplitud relativa {fmt(rel * 100)} %
              </p>
              <svg viewBox="0 0 320 90" className="w-full h-auto" role="img" aria-label="Desplazamiento de la sonda en el tiempo">
                <rect x={0} y={0} width={320} height={90} fill="#f8fafc" />
                <line x1={0} y1={45} x2={320} y2={45} stroke="#cbd5e1" />
                <polyline points={hs.map((z, i) => `${(i / 160) * 320},${45 - clamp(z, -2, 2) * 18}`).join(' ')} fill="none" stroke={BLUE} strokeWidth={2.4} />
              </svg>
              <p className="text-[11px] text-slate-500">Desplazamiento en el punto de la sonda frente al tiempo.</p>
            </div>

            <div className={`${CARD} space-y-1.5 text-sm text-slate-700`}>
              <p className="text-sm font-black text-slate-900">Máximos</p>
              <p><span className="font-bold text-slate-900">Líneas constructivas: </span>{nAnti}</p>
              <div className="overflow-x-auto"><MathText text="$d\,\sin\theta = m\lambda$" /></div>
              {d > lam ? (
                <p>{Array.from({ length: Math.min(maxOrder, 5) }, (_, i) => i + 1).map((m) => `m = ${m}: θ = ${fmt((Math.asin(clamp((m * lam) / d, -1, 1)) * 180) / Math.PI)}°`).join(' · ') || ''}</p>
              ) : (
                <p className="text-xs text-slate-500">Con d ≤ λ solo hay máximo central (no hay ángulos para m ≥ 1).</p>
              )}
              <p className="text-xs text-slate-500">Ángulos en campo lejano, con fase inicial 0°.</p>
            </div>
          </div>
        </div>
      )}

      <ChallengePanel simId="ondas-interferencia" items={challenges} color={BLUE} />
      <GuidedQuestions items={tab === 'sup' ? QUESTIONS_SUP : QUESTIONS_TANK} />
    </div>
  );
}