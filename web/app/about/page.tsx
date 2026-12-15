import type { Metadata } from "next";
import Link from "next/link";
import { ISSUE_URL, POPULATION, YEAR_COUNT } from "@/lib/constants";
import { getRiver, getStats } from "@/lib/data";
import { formatAmount } from "@/lib/format";

export const metadata: Metadata = { title: "算法與資料來源" };

export default function AboutPage() {
  const s = getStats();
  // 最新一年「文化部本部」（影視局以外的各司）的音樂補助，回答「文化部為什麼對不到藝人」
  const latest = getRiver().find((y) => !y.span);
  const mocHq = latest?.funders.find((f) => f.name === "文化部本部");
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 leading-relaxed [&_a]:text-apricot [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-black [&_li]:mt-1 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
      <p>
        <Link href="/" className="text-sm font-bold hover:underline">
          ← 首頁
        </Link>
      </p>
      <p className="rise kicker mt-6 text-grad">附錄</p>
      <h1 className="rise rise-1 mt-1.5 font-serif text-5xl font-black">算法與資料來源</h1>

      <h2>每一年補助了多少</h2>
      <p>下面是各單位每年公告的音樂補助，拆成「已對應到藝人」和「其他申請者」兩塊。</p>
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
                  <th className="py-2 text-right font-normal">已對應到藝人</th>
                  <th className="py-2 text-right font-normal">其他申請者</th>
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
        「已對應到藝人」是我們找得到是哪組藝人的補助，也就是「藝人」頁裡的那些人。其他的補助，在補助總覽裡列為「其他申請者」。
      </p>

      <h2>文化部和影視局，是同一個單位嗎？</h2>
      <p>
        這題很多人問！答案是：同一家，但分工不同。影視局的全名是「文化部影視及流行音樂產業局」，是文化部底下專門管影視和流行音樂的機關，所以影視局發的補助，其實也是文化部的錢。流行音樂的專輯、MV、巡演和行銷補助，大多是影視局發的，這也是本站主要收錄的部分。
      </p>
      <p>
        那網站上單獨寫「文化部本部」的是什麼？是影視局以外的各司：藝術發展司補助表演藝術團隊（管弦樂團、打擊樂團、合唱團等），文化交流司補助出國演出，人文及出版司補助臺語、客語等語言的創作與推廣，影視及流行音樂發展司則有演唱會票券實名制等計畫，補助對象是主辦單位。
      </p>
      {mocHq && latest && (
        <p>
          以 {latest.label} 年為例，文化部本部和音樂有關的補助共 {formatAmount(mocHq.total)}元，其中已對應到藝人的是 {formatAmount(mocHq.matched)}元。看到 0 先別緊張，這不是說錢沒有給音樂人，而是獲得補助的多是團隊、基金會和演出公司，名字和網站上的流行音樂藝人對應不上。這些補助都還在，「稅金之河」裡看得到。
        </p>
      )}

      <h2>「每人出了多少」怎麼算？</h2>
      <p>
        把金額除以 {(POPULATION / 1e4).toLocaleString("zh-TW")} 萬人（內政部戶籍人口，2024 年底）。老實說，這只是按人口比例換算，讓幾億元這種大數字變得好想像一點：稅金不是專款專用，每個人繳的稅也不一樣多。
      </p>

      <h2>藝人圖片</h2>
      <p>網站上的藝人圖片不是照片，是照名字自動畫出來的：同一個名字永遠是同一組顏色和月亮位置，再壓上名字的第一個字。照片的授權還沒談，所以先不放。</p>

      <h2>聽過了、追蹤演出</h2>
      <p>這些紀錄只存在你自己瀏覽器的 localStorage，不用登入，我們也收不到。換瀏覽器或清除資料就會不見喔。分享歌單的連結只帶著藝人名單。</p>

      <h2>資料範圍</h2>
      <ul>
        <li>
          目前收{s.funders.map((f) => f.full).join("、")}的音樂補助，民國 {s.firstYear}–{s.lastYear} 年（西元 {s.firstYear + 1911}–{s.lastYear + 1911}）。原民會沒有 {s.firstYear} 年的資料。
        </li>
        <li>
          客委會的資料包含社區歌謠研習、客家戲曲等，原民會包含母語歌謠競賽等，範圍比影視局的流行音樂補助廣。補助總覽會依補助項目列出。
        </li>
        <li>
          影視局的補助案對應到哪位藝人是用名稱比對推出來的，只採用信心為高、中的結果；其他單位只在申請者名稱和藝人完全相同時才算對應到，所以比例很低。沒有對應到藝人的補助（例如申請者是公司、案名沒寫藝人）列在「其他申請者」，也有算進總額。
        </li>
        <li>很多案子是經紀公司或唱片公司申請的，藝人頁會列出實際的申請者。</li>
        <li>藝人頁「其他單位的補助」是還沒放進單位切換的單位（國藝會、文化部本部各司、各縣市文化局等），不算進總額。</li>
        <li>金曲獎、金音創作獎的入圍名單來自中文維基百科（CC BY-SA 4.0）。</li>
        <li>演出紀錄只涵蓋 KKTIX 與 iNDIEVOX。</li>
        <li>「聽聽看」目前另開 Spotify 的搜尋結果，還沒有對應到精確的藝人頁面，也還沒有站內播放器。</li>
        <li>音樂相關的政府標案（採購）和補助分開，不算在任何金額裡。</li>
      </ul>

      <h2>發現資料有錯？</h2>
      <p>
        用名字比對難免會認錯人，像是同名的藝人。如果你發現哪裡怪怪的，歡迎到 <a href={ISSUE_URL} className="underline">GitHub 回報</a>。
      </p>
    </main>
  );
}
