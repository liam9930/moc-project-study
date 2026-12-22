import { cn } from "cn";
import { CountUp } from "@/components/count-up";

export type Stat = {
  value: React.ReactNode;
  unit?: string;
  label: React.ReactNode;
  /** 數字用漸層 */
  grad?: boolean;
};

/**
 * 雜誌式的數字列：上下細線，欄與欄之間直線分隔。
 * 四格的在 375px 以下改成兩排兩格：320px 寬一排四格每格只剩 57px，「0.34元」的單位會被擠到下一行。
 */
export function StatStrip({ stats, className, size = "lg" }: { stats: Stat[]; className?: string; size?: "md" | "lg" }) {
  const four = stats.length === 4;
  return (
    <dl
      className={cn("rule-y grid", four && "grid-cols-2 min-[375px]:grid-cols-4", className)}
      style={four ? undefined : { gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
    >
      {stats.map((s, i) => (
        <div
          key={i}
          className={cn(
            "flex min-w-0 flex-col-reverse py-2.5",
            i > 0 && "border-l border-paper/35 pl-3 sm:pl-4",
            // 兩排時：第三格是第二排開頭，不要左線；第二排上面加一條線
            four && i === 2 && "max-[374px]:border-l-0 max-[374px]:pl-0",
            four && i >= 2 && "max-[374px]:border-t max-[374px]:border-paper/35",
          )}
        >
          <dt className="text-xs text-dim sm:text-[0.8125rem]">{s.label}</dt>
          <dd
            className={cn(
              "font-display leading-tight whitespace-nowrap tabular-nums",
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
