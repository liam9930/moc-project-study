import { ImageResponse } from "next/og";
import { artColors, artGlyph, artMoon } from "@/lib/art";
import { getArtist, getArtistIds } from "@/lib/data";
import { formatYears } from "@/lib/format";
import { OG_CHROME, OG_FAMILY, OG_SIZE, OgFrame, ogFonts } from "@/lib/og";

// 每位音樂人的社群預覽圖，輸出成 /artist/<id>/og.png。靜態輸出要明確標成 build 時產生
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getArtistIds().map((id) => ({ id }));
}

/** 名字越長字越小，最長的團名（十幾個字）也要擺得下兩行。 */
function nameSize(name: string): number {
  const n = [...name].length;
  return n <= 4 ? 108 : n <= 7 ? 92 : n <= 12 ? 72 : n <= 18 ? 58 : 46;
}

/**
 * 音樂人頁的預覽圖：左邊是和網站一樣依名字配色的夜空圖，右邊是名字、代表作、獲得補助的年份。
 * 不放金額：這張圖會被音樂人自己轉發，主角是人和作品（docs/projects/README.md 共通原則）。
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = getArtist((await params).id)!;
  const [light, dark] = artColors(a.name);
  const moon = artMoon(a.name);
  const glyph = artGlyph(a.name);
  const work = a.work ? `《${a.work}》` : "";
  const years = `${formatYears(a.years.map((y) => y + 1911))}獲得補助`;
  const tag = a.won ? "金曲／金音得獎" : a.nominated ? "金曲／金音入圍過" : "";
  const kicker = "音樂人";

  const fonts = await ogFonts({
    serif: OG_CHROME.serif + a.name + glyph,
    sans: OG_CHROME.sans + kicker + work + years + tag,
  });

  return new ImageResponse(
    (
      <OgFrame>
        <div style={{ display: "flex", alignItems: "center", gap: 56, width: "100%" }}>
          <div
            style={{
              display: "flex",
              position: "relative",
              width: 380,
              height: 380,
              flexShrink: 0,
              borderRadius: 44,
              overflow: "hidden",
              background: `linear-gradient(165deg, ${light} 0%, ${dark} 78%, #0e0a24 100%)`,
              border: "2px solid rgba(255,255,255,.14)",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: (moon.x / 100) * 380 - 114,
                top: (moon.y / 100) * 380 - 114,
                width: 228,
                height: 228,
                borderRadius: 999,
                background: "radial-gradient(circle at 40% 40%, #fff4dc 0%, #ffd9a8 45%, rgba(255,200,150,.25) 70%, rgba(255,200,150,0) 100%)",
              }}
            />
            <span
              style={{
                position: "absolute",
                right: -6,
                bottom: -40,
                fontFamily: OG_FAMILY.serif,
                fontWeight: 900,
                fontSize: 300,
                lineHeight: 1,
                color: "rgba(255,255,255,.25)",
              }}
            >
              {glyph}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1, minWidth: 0 }}>
            <span style={{ fontSize: 26, letterSpacing: 6, color: "#d9c4ff" }}>{kicker}</span>
            <span style={{ fontFamily: OG_FAMILY.serif, fontWeight: 900, fontSize: nameSize(a.name), lineHeight: 1.08, letterSpacing: -1 }}>{a.name}</span>
            {work && <span style={{ fontSize: 34, color: "#f4f0fc" }}>{work}</span>}
            <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 26, color: "#d4d0f0" }}>
              <span>{years}</span>
              {tag && (
                <span style={{ padding: "6px 18px", borderRadius: 999, background: "linear-gradient(90deg, #8f78e8, #ff7a45)", color: "#fff" }}>{tag}</span>
              )}
            </div>
          </div>
        </div>
      </OgFrame>
    ),
    { ...OG_SIZE, fonts },
  );
}
