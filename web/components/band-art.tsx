import { cn } from "cn";
import { artGlyph, artMoon, artSky } from "@/lib/art";

/**
 * 藝人的示意圖：依名字自動配色，壓上名字的第一個字。純裝飾，旁邊一定有文字的名字。
 * 大小用 className 給（例如 size-11、aspect-square w-full），字的大小用 glyphClass。
 * 放在 group/card 裡時，滑過（或鍵盤移到）卡片會讓月亮升起、字浮上來。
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
  const moon = artMoon(name);
  return (
    <span aria-hidden className={cn("relative block shrink-0 overflow-hidden", className)} style={{ background: artSky(name) }}>
      <span
        className="band-moon absolute aspect-square w-[60%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ left: `${moon.x}%`, top: `${moon.y}%` }}
      />
      <span className={cn("band-glyph absolute font-serif leading-none font-black text-white/25", glyphClass)}>{artGlyph(name)}</span>
    </span>
  );
}
