import type { Metadata } from "next";
import Link from "next/link";
import { ISSUE_URL, YEAR_COUNT } from "@/lib/constants";
import { getStats } from "@/lib/data";
import { formatAmount } from "@/lib/format";

export const metadata: Metadata = { title: "算法與資料來源" };

export default function AboutPage() {
  const s = getStats();
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 leading-relaxed sm:px-6 [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
      <p>
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← 回歌單牆
        </Link>
      </p>
      <h1 className="mt-6 text-4xl font-black">算法與資料來源</h1>

      <h2>每一年花了多少</h2>
      <p>各單位每年公告的音樂補助，分成對得到藝人的部分和其他受補助者。</p>
      {s.funders.map((f) => (
        <div key={f.key} className="mt-6">
          <h3 className="font-bold">
            {f.name}（{f.full}）
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 font-normal">年份</th>
                  <th className="py-2 text-right font-normal">補助總額</th>
                  <th className="py-2 text-right font-normal">對得到藝人</th>
                  <th className="py-2 text-right font-normal">其他受補助者</th>
                </tr>
              </thead>
              <tbody>
                {f.years.map((y) => (
                  <tr key={y.year} className="border-b">
                    <td className="py-2">
                      {y.ad}（民國 {y.year}）
                    </td>
                    <td className="py-2 text-right">{y.total ? `${formatAmount(y.total)}元` : "沒有資料"}</td>
                    <td className="py-2 text-right">{y.total ? `${formatAmount(y.matched)}元` : ""}</td>
                    <td className="py-2 text-right">{y.total ? `${formatAmount(y.total - y.matched)}元` : ""}</td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <td className="py-2">{YEAR_COUNT} 年合計</td>
                  <td className="py-2 text-right">{formatAmount(f.total)}元</td>
                  <td className="py-2 text-right">{formatAmount(f.matched)}元</td>
                  <td className="py-2 text-right">{formatAmount(f.total - f.matched)}元</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <p>
        「對得到藝人」是補助案能對應到特定藝人的部分，也就是首頁的藝人卡片。其餘的錢列在首頁最下方的「其他受補助者」，依申請者合計。
      </p>

      <h2>資料範圍</h2>
      <ul>
        <li>
          目前收{s.funders.map((f) => f.full).join("、")}的音樂補助，民國 {s.firstYear}–{s.lastYear} 年（西元 {s.firstYear + 1911}–{s.lastYear + 1911}）。原民會沒有 {s.firstYear} 年的資料。
        </li>
        <li>
          客委會的資料包含社區歌謠研習、客家戲曲等，原民會包含母語歌謠競賽等，範圍比影視局的流行音樂補助廣。首頁長條圖會依補助類型列出。
        </li>
        <li>
          影視局的補助案對應到哪位藝人是用名稱比對推出來的，只採用信心為高、中的結果；其他單位只在申請者名稱和藝人完全相同時才算對到，所以對到的比例很低。沒對到藝人的補助（例如申請者是公司、案名沒寫藝人）列在「其他受補助者」，也有算進總額。
        </li>
        <li>很多案子是經紀公司或唱片公司申請的，藝人頁會列出實際的申請者。</li>
        <li>藝人頁「其他單位的補助」是還沒放進單位切換的單位（國藝會、文化部其他司處、各縣市文化局等），不算進總額。</li>
        <li>金曲獎、金音創作獎的入圍名單來自中文維基百科（CC BY-SA 4.0）。</li>
        <li>演出紀錄只涵蓋 KKTIX 與 iNDIEVOX。</li>
        <li>「聽」目前連到各平台的搜尋結果，還沒有對到精確的藝人頁面。</li>
      </ul>

      <h2>資料有誤</h2>
      <p>
        名稱比對難免出錯，例如同名的藝人。發現錯誤請到 <a href={ISSUE_URL} className="underline">GitHub 回報</a>。
      </p>
    </main>
  );
}
