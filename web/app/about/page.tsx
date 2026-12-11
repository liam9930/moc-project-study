import type { Metadata } from "next";
import Link from "next/link";
import { FUNDER, ISSUE_URL, POPULATION, YEAR_COUNT } from "@/lib/constants";
import { getStats } from "@/lib/data";
import { formatAmount, formatPerPerson } from "@/lib/format";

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

      <h2>每個人出了多少怎麼算</h2>
      <p>
        把{FUNDER}當年公告的流行音樂補助總額，除以全國人口約 {(POPULATION / 1e4).toLocaleString("zh-TW")} 萬人。藝人卡片上的金額也是同樣的算法：該藝人那一年拿到的補助 ÷ 全國人口。
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-2 font-normal">年份</th>
              <th className="py-2 text-right font-normal">補助總額</th>
              <th className="py-2 text-right font-normal">每人</th>
              <th className="py-2 text-right font-normal">對得到藝人</th>
            </tr>
          </thead>
          <tbody>
            {s.years.map((y) => (
              <tr key={y.year} className="border-b">
                <td className="py-2">
                  {y.ad}（民國 {y.year}）
                </td>
                <td className="py-2 text-right">{formatAmount(y.total)}元</td>
                <td className="py-2 text-right">{formatPerPerson(y.perPerson)} 元</td>
                <td className="py-2 text-right">{formatPerPerson(y.matchedPerPerson)} 元</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-2">{YEAR_COUNT} 年合計</td>
              <td className="py-2 text-right">{formatAmount(s.total)}元</td>
              <td className="py-2 text-right">{formatPerPerson(s.perPersonAll)} 元</td>
              <td className="py-2 text-right">{formatPerPerson(s.matchedPerPersonAll)} 元</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        「對得到藝人」是補助案能對應到特定藝人的部分，也就是歌單牆上的藝人。其餘的錢給了行銷推廣、人才培訓、國際活動等案子，申請者多半是公司，案名沒有寫藝人，所以沒辦法放進歌單牆。
      </p>
      <p>
        <b>這是按比例換算的金額。</b>稅收不是專款專用，你繳的稅並沒有真的指定一部分給哪位藝人；這裡只是把補助的規模換成每個人比較有感覺的數字。人口目前用約數，之後會換成內政部的正式數字。
      </p>

      <h2>資料範圍</h2>
      <ul>
        <li>只算{FUNDER}的流行音樂補助，{s.firstYear}–{s.lastYear} 年。</li>
        <li>
          補助案對應到哪位藝人是用名稱比對推出來的，只採用信心為高、中的結果，共 {s.artistCount} 位藝人。沒對到藝人的補助（例如申請者是公司、案名沒寫藝人）不會出現在歌單牆，但有算進總額。
        </li>
        <li>很多案子是經紀公司或唱片公司申請的，藝人頁會列出實際的申請者。</li>
        <li>藝人頁「也拿過的補助」來自其他單位（客委會、國藝會等），不算進每人分攤金額。</li>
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
