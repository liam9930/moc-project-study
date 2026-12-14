import { cn } from "cn";
import { artBackground, artGlyph } from "@/lib/art";

/**
 * 樂團的示意圖：依名字自動配色，壓上名字的第一個字。純裝飾，旁邊一定有文字的名字。
 * 大小用 className 給（例如 size-11、aspect-square w-full），字的大小用 glyphClass。
 */
export function BandArt({
  name,
  className,
  glyphClass = "text-[2.5rem] -right-1 -bottom-2.5",
}: {
  name: string;
  className?: string;
  glyphClass?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("relative block shrink-0 overflow-hidden", className)}
      style={{ background: artBackground(name) }}
    >
      <span className={cn("absolute font-serif leading-none font-black text-white/25", glyphClass)}>{artGlyph(name)}</span>
    </span>
  );
}
