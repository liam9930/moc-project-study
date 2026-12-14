import type { Metadata } from "next";
import Link from "next/link";
import { ISSUE_URL, POPULATION, YEAR_COUNT } from "@/lib/constants";
import { getStats } from "@/lib/data";
import { formatAmount } from "@/lib/format";

export const metadata: Metadata = { title: "算法與資料來源" };

export default function AboutPage() {
  const s = getStats();
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 leading-relaxed [&_a]:text-apricot [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-black [&_li]:mt-1 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
      <p>
        <Link href="/" className="text-sm font-bold hover:underline">
          ← 首頁
        </Link>
      </p>
      <p className="rise kicker mt-6 text-grad">附錄</p>
      <h1 className="rise rise-1 mt-1.5 font-serif text-5xl font-black">算法與資料來源</h1>

      <h2>每一年花了多少</h2>
      <p>各單位每年公告的音樂補助，分成對得到藝人的部分和其他受補助者。</p>
      {s.funders.map((f) => (
        <div key={f.key} className="mt-6">
          <h3 className="font-serif text-lg font-bold">
            {f.name}（{f.full}）
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-paper/20 text-left text-dim">
                  <th className="py-2 font-normal">年份</th>
                  <th className="py-2 text-right font-normal">補助總額</th>
                  <th className="py-2 text-right font-normal">對得到藝人</th>
                  <th className="py-2 text-right font-normal">其他受補助者</th>
                </tr>
              </thead>
              <tbody>
                {f.years.map((y) => (
                  <tr key={y.year} className="border-b border-paper/10">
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
        「對得到藝人」是補助案能對應到特定藝人的部分，也就是名冊裡的藝人。其餘的錢在帳本裡算成「其他受補助者」。
      </p>

      <h2>平均每人出了多少</h2>
      <p>
        把金額除以 {(POPULATION / 1e4).toLocaleString("zh-TW")} 萬人（內政部戶籍人口，2024 年底）。這只是按人口比例換算，讓金額比較好想像：稅金不是專款專用，也不是每個人都繳一樣多的稅。
      </p>

      <h2>藝人圖片</h2>
      <p>網站上的藝人圖片不是照片，是依名字自動產生的示意圖：同一個名字永遠是同一組顏色與月亮位置，再壓上名字的第一個字。照片的使用授權還沒處理，所以先不放。</p>

      <h2>聽過了、追蹤演出</h2>
      <p>只存在你這個瀏覽器的 localStorage，不用登入，網站不會收到。換瀏覽器或清除資料就會不見。分享歌單的連結只帶藝人清單。</p>

      <h2>資料範圍</h2>
      <ul>
        <li>
          目前收{s.funders.map((f) => f.full).join("、")}的音樂補助，民國 {s.firstYear}–{s.lastYear} 年（西元 {s.firstYear + 1911}–{s.lastYear + 1911}）。原民會沒有 {s.firstYear} 年的資料。
        </li>
        <li>
          客委會的資料包含社區歌謠研習、客家戲曲等，原民會包含母語歌謠競賽等，範圍比影視局的流行音樂補助廣。帳本會依補助項目列出。
        </li>
        <li>
          影視局的補助案對應到哪位藝人是用名稱比對推出來的，只採用信心為高、中的結果；其他單位只在申請者名稱和藝人完全相同時才算對到，所以對到的比例很低。沒對到藝人的補助（例如申請者是公司、案名沒寫藝人）列在「其他受補助者」，也有算進總額。
        </li>
        <li>很多案子是經紀公司或唱片公司申請的，藝人頁會列出實際的申請者。</li>
        <li>藝人頁「其他單位的補助」是還沒放進單位切換的單位（國藝會、文化部其他司處、各縣市文化局等），不算進總額。</li>
        <li>金曲獎、金音創作獎的入圍名單來自中文維基百科（CC BY-SA 4.0）。</li>
        <li>演出紀錄只涵蓋 KKTIX 與 iNDIEVOX。</li>
        <li>「聽聽看」目前另開 Spotify 的搜尋結果，還沒有對到精確的藝人頁面，也還沒有站內播放器。</li>
        <li>音樂相關的政府標案（採購）和補助分開，不算在任何金額裡。</li>
      </ul>

      <h2>資料有誤</h2>
      <p>
        名稱比對難免出錯，例如同名的藝人。發現錯誤請到 <a href={ISSUE_URL} className="underline">GitHub 回報</a>。
      </p>
    </main>
  );
}
