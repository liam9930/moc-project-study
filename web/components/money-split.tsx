import { formatAmount, shortProgram } from "@/lib/format";

/**
 * 這筆錢分成兩塊：對得到藝人的（歌單牆上這些）、對不到特定藝人的（依補助類型）。
 * 長條用 HTML 寬度百分比畫，不需要圖表套件。
 */
export function MoneySplit({
  total,
  matched,
  artistCount,
  other,
}: {
  total: number;
  matched: number;
  artistCount: number;
  other: { program: string; amount: number }[];
}) {
  const TOP = 3;
  const rest = other.slice(TOP).reduce((s, o) => s + o.amount, 0);
  const parts = [
    ...other.slice(0, TOP).map((o) => ({ label: shortProgram(o.program), v: o.amount })),
    ...(rest > 0 ? [{ label: "其他類型", v: rest }] : []),
  ];
  const pct = (v: number) => `${(v / total) * 100}%`;
  const shades = ["bg-foreground/45", "bg-foreground/30", "bg-foreground/20", "bg-foreground/12"];

  return (
    <figure className="mt-6">
      <div
        className="flex h-9 overflow-hidden rounded-md"
        role="img"
        aria-label={`${formatAmount(total)}元中，${formatAmount(matched)}元給了 ${artistCount} 組藝人`}
      >
        <div className="grid place-items-center bg-[#d9472f] text-sm font-bold whitespace-nowrap text-white" style={{ width: pct(matched) }}>
          {matched / total > 0.18 && `${formatAmount(matched)}元`}
        </div>
        {parts.map((p, i) => (
          <div key={p.label} className={shades[i] ?? shades[shades.length - 1]} style={{ width: pct(p.v) }} />
        ))}
      </div>
      <figcaption className="mt-3 grid gap-1 text-sm">
        {matched > 0 && (
          <p>
            <span className="mr-2 inline-block size-3 rounded-sm bg-[#d9472f] align-middle" />
            <b>{formatAmount(matched)}元</b>給了下面這 {artistCount} 組藝人
          </p>
        )}
        <p className="text-muted-foreground">
          <span className="mr-2 inline-block size-3 rounded-sm bg-foreground/30 align-middle" />
          {formatAmount(total - matched)}元給了沒有對到特定藝人的案子：
          {parts.map((p) => `${p.label} ${formatAmount(p.v)}元`).join("、")}
        </p>
      </figcaption>
    </figure>
  );
}
