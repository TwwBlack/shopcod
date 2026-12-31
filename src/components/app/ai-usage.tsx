import { useEffect, useState } from "react";

export const num = (n: number) => n.toLocaleString("pt-BR");
const pct = (used: number, limit: number) => (limit > 0 ? Math.min(100, (used / limit) * 100) : 100);
export const tone = (used: number, limit: number) =>
  pct(used, limit) >= 100 ? "text-destructive" : pct(used, limit) >= 80 ? "text-amber-500" : "text-primary";

function useGrow() {
  const [on, setOn] = useState(false);
  useEffect(() => { const f = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(f); }, []);
  return on;
}

/** Medidor principal: quanto resta da cota do mês. */
export function UsageRing({ used, limit }: { used: number; limit: number }) {
  const on = useGrow();
  return (
    <div className={`relative mx-auto size-56 ${tone(used, limit)}`}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" className="stroke-muted" />
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" stroke="currentColor" strokeLinecap="round"
          pathLength="100" strokeDasharray="100" strokeDashoffset={on ? 100 - pct(used, limit) : 100}
          className="transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <strong className="text-4xl tabular-nums text-foreground">{num(Math.max(0, limit - used))}</strong>
        <span className="text-sm text-muted-foreground">mensagens restantes</span>
        <span className="mt-1 text-sm font-medium">{Math.round(pct(used, limit))}% usado</span>
      </div>
    </div>
  );
}

export function DailyBars({ days }: { days: number[] }) {
  const on = useGrow();
  const max = Math.max(1, ...days);
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-semibold">Mensagens de IA por dia neste mês</h2>
      <div className="mt-4 flex h-40 items-end gap-1">
        {days.map((v, i) => (
          <div key={i} title={`Dia ${i + 1}: ${num(v)}`}
            className="flex-1 rounded-t bg-primary transition-[height] duration-700 motion-reduce:transition-none"
            style={{ height: on ? `${Math.max(1, (v / max) * 100)}%` : 0 }} />
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Do dia 1 ao dia {days.length}. Maior dia: {num(Math.max(0, ...days))}.</p>
    </section>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
