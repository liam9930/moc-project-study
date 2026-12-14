import { cn } from "cn";
import { CountUp } from "@/components/count-up";

export type Stat = {
  value: React.ReactNode;
  unit?: string;
  label: React.ReactNode;
  /** 數字用漸層 */
  grad?: boolean;
};

/** 雜誌式的數字列：上下細線，欄與欄之間直線分隔。 */
export function StatStrip({ stats, className, size = "lg" }: { stats: Stat[]; className?: string; size?: "md" | "lg" }) {
  return (
    <dl
      className={cn("rule-y grid", className)}
      style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
    >
      {stats.map((s, i) => (
        <div key={i} className={cn("flex min-w-0 flex-col-reverse py-2.5", i > 0 && "border-l border-paper/35 pl-3 sm:pl-4")}>
          <dt className="text-xs text-dim sm:text-[0.8125rem]">{s.label}</dt>
          <dd
            className={cn(
              "font-display leading-tight tabular-nums",
              size === "lg" ? "text-[1.75rem] sm:text-[2.5rem]" : "text-[1.75rem] sm:text-3xl",
              s.grad && "text-grad",
            )}
          >
            {typeof s.value === "string" || typeof s.value === "number" ? <CountUp value={String(s.value)} /> : s.value}
            {s.unit && <span className="ml-0.5 text-base sm:text-lg">{s.unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
