'use client';

import { useEffect, useState } from 'react';
import { ACCENT, CARD } from './ui';

export type Challenge = {
  id: string;
  title: string;
  text: string;
  hint: string;
  solved: boolean; // ¿el estado actual del simulador cumple el reto?
  live?: string; // texto opcional "ahora mismo..."
};

export function ChallengePanel({
  simId,
  items,
  color = ACCENT,
}: {
  simId: string;
  items: Challenge[];
  color?: string;
}) {
  const key = `reto:${simId}`;
  const [done, setDone] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [hints, setHints] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setDone(parsed.filter((x) => typeof x === 'string'));
      }
    } catch {
      /* sin almacenamiento: el progreso solo dura la sesión */
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    const fresh = items.filter((i) => i.solved && !done.includes(i.id)).map((i) => i.id);
    if (fresh.length === 0) return;
    const next = [...done, ...fresh];
    setDone(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* ignorar */
    }
  }, [items, done, loaded, key]);

  const reset = () => {
    setDone([]);
    setHints({});
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignorar */
    }
  };

  const count = items.filter((i) => done.includes(i.id)).length;
  const active = items.find((i) => !done.includes(i.id))?.id;
  const all = count === items.length;

  return (
    <section className={`${CARD} sm:p-6 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black text-slate-900">Retos</h2>
        <span className="text-sm font-bold tabular-nums" style={{ color }}>
          {count} / {items.length} superados
        </span>
      </div>

      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={count}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(count / Math.max(1, items.length)) * 100}%`, background: color }} />
      </div>

      {all && (
        <p className="text-sm font-bold rounded-xl bg-green-50 text-green-800 px-3 py-2">
          ¡Has superado todos los retos de este simulador!
        </p>
      )}

      <div className="space-y-3">
        {items.map((c, i) => {
          const isDone = done.includes(c.id);
          const isActive = c.id === active;
          return (
            <div
              key={c.id}
              className={`rounded-xl border p-3.5 transition ${isDone ? 'border-green-200 bg-green-50/60' : isActive ? 'border-slate-300 bg-white shadow-sm' : 'border-slate-200 bg-slate-50/60'}`}
            >
              <div className="flex items-start gap-3">
                <span
                  className="mt-0.5 w-7 h-7 shrink-0 rounded-full text-white text-xs font-bold flex items-center justify-center"
                  style={{ background: isDone ? '#16a34a' : color }}
                  aria-hidden
                >
                  {isDone ? '✓' : i + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-sm font-black text-slate-900">
                    {c.title} {isDone && <span className="text-green-700 font-bold">· ¡Conseguido!</span>}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">{c.text}</p>

                  {!isDone && c.live && <p className="text-xs font-semibold text-slate-500">Ahora mismo: {c.live}</p>}

                  {!isDone && (
                    <>
                      <button
                        type="button"
                        onClick={() => setHints((h) => ({ ...h, [c.id]: !h[c.id] }))}
                        className="text-xs font-bold underline text-slate-600"
                      >
                        {hints[c.id] ? 'Ocultar pista' : 'Ver pista'}
                      </button>
                      {hints[c.id] && <p className="text-xs text-slate-600 bg-slate-100 rounded-lg px-2.5 py-1.5 leading-relaxed">{c.hint}</p>}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {count > 0 && (
        <button type="button" onClick={reset} className="text-xs font-bold underline text-slate-500">
          Reiniciar retos
        </button>
      )}
    </section>
  );
}