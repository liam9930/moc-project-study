import { cn } from "cn";

/** 篩選用的膠囊按鈕：選中是漸層。 */
export function Chip({
  on,
  onClick,
  children,
  className,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-bold whitespace-nowrap text-white transition-colors",
        on ? "bg-grad border-transparent" : "border-white/14 bg-white/6 hover:border-white/30 hover:bg-white/12",
        className,
      )}
    >
      {children}
    </button>
  );
}
