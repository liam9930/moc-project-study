import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ISSUE_URL, POPULATION, REPO_URL, YEAR_COUNT } from "@/lib/constants";
import { getRiver, getStats } from "@/lib/data";
import { formatAmount } from "@/lib/format";

export const metadata: Metadata = pageMetadata({ title: "資料來源與排序", description: "網站上的補助、得獎、演出資料從哪裡來，年份怎麼算，各頁的清單又是照什麼排的。", path: "/about", ogPath: "/" });

/** 資料從哪裡來：一列一種資料。 */
const SOURCES: { what: string; from: { label: string; href?: string }[]; note: string }[] = [
  {
    what: "影視局補助",
    from: [{ label: "文化部獎補助資訊網", href: "https://grants.moc.gov.tw/Web/" }],
    note: "流行音樂產業組的獲補助名單公告，逐則抓下來。網站的主要資料。",
  },
  {
    what: "客委會補助",
    from: [{ label: "客家委員會獎補助結果", href: "https://www.hakka.gov.tw/chhakka/app/data/list?id=326" }],
    note: "每季補助情形公告（PDF）。所有補助混在一起，用關鍵字挑出和音樂有關的。",
  },
  {
    what: "原民會補助",
    from: [{ label: "原住民族委員會補助團體私人情形報表", href: "https://www.cip.gov.tw/zh-tw/news/data-list/A0B9313839EF53DE/index.html?cumid=A0B9313839EF53DE" }],
    note: "每季報表（PDF），同樣用關鍵字挑出和音樂有關的。",
  },
  {
    what: "臺中市新聞局補助",
    from: [{ label: "流行音樂補助歷年核定結果", href: "https://www.news.taichung.gov.tw/14786/14864/1519161/1519171/1519173/1519567/post" }],
    note: "核定結果 PDF，人工整理。",
  },
  {
    what: "國藝會補助",
    from: [{ label: "國家文化藝術基金會補助名單", href: "https://www.ncafroc.org.tw/search_founding_list.html" }],
    note: "常態補助的音樂類，加上專案與國際交流裡和音樂有關的。申請者名稱看得出是演出團體的（樂團、合唱團、樂集……），網站上建了音樂人頁；個人、協會、基金會、公司列在「其他申請者」。",
  },
  {
    what: "其他單位的補助",
    from: [
      { label: "文化部其他司處（同上獎補助資訊網）", href: "https://grants.moc.gov.tw/Web/" },
      { label: "各縣市政府公開的補助明細表", href: `${REPO_URL}#資料來源` },
    ],
    note: "出現在稅金之河，和音樂人頁的「其他單位的補助」，還沒放進單位切換。各縣市的來源網址列在原始碼的說明文件。",
  },
  {
    what: "金曲獎、金音創作獎",
    from: [{ label: "中文維基百科各屆入圍名單", href: "https://zh.wikipedia.org/wiki/金曲獎" }],
    note: "依 CC BY-SA 4.0 授權使用。樂團團員個人的得獎，要人工確認是團員、而且是這個團的作品才算。",
  },
  {
    what: "近期演出",
    from: [
      { label: "KKTIX", href: "https://kktix.com/" },
      { label: "iNDIEVOX", href: "https://www.indievox.com/" },
      { label: "文化部藝文活動開放資料", href: "https://data.gov.tw/dataset/6017" },
    ],
    note: "每天自動更新。KKTIX、iNDIEVOX 收場館或主辦單位的售票場次；文化部藝文活動收國家音樂廳、衛武營這類場館的音樂節目（票大多在 OPENTIX 賣），只留對得上網站音樂人的。",
  },
  {
    what: "場館座標",
    from: [
      { label: "臺北市門牌資料", href: "https://data.taipei/" },
      { label: "OpenStreetMap", href: "https://www.openstreetmap.org/copyright" },
    ],
    note: "臺北市的場館比對門牌，其他用 Nominatim 查（© OpenStreetMap contributors）。",
  },
  {
    what: "每人換算的人口",
    from: [{ label: "內政部戶政司人口統計", href: "https://www.ris.gov.tw/app/portal/346" }],
    note: "2024 年底戶籍人口。",
  },
  {
    what: "聽聽看",
    from: [{ label: "Spotify 嵌入播放器" }, { label: "Spotify、StreetVoice、YouTube 的搜尋結果" }],
    note: "少數專輯已經核對過，音樂人頁可以直接試聽，按下後才會連到 Spotify。其他的還沒對應到，先帶你去搜尋結果。",
  },
  {
    what: "音樂標案",
    from: [{ label: "政府電子採購網決標公告", href: "https://web.pcc.gov.tw/prkms/tender/common/agent/indexTenderAgent" }],
    note: "政府向廠商買服務，不是補助。已經收集，但還沒放上網站，也不算在任何金額裡。",
  },
];

/** 各頁怎麼排序：一列一個清單。 */
const SORTS: { page: string; list: string; rule: string }[] = [
  { page: "首頁", list: "年度焦點與本期目錄", rule: "最新一年獲得影視局補助、找得到作品名稱的音樂人，依當年補助金額由多到少。第一組是年度焦點，接下來 12 組是目錄。" },
  { page: "音樂人", list: "預設排序「有作品的優先」", rule: "所選範圍內有作品名稱的排前面，同一層再依所選範圍的補助金額由多到少。" },
  { page: "音樂人", list: "其他排序", rule: "「金額」只看所選範圍的補助金額；「隨機」每次打開不同，但同一次瀏覽中不會一直跳。" },
  { page: "補助總覽", list: "獲得最多補助的音樂人", rule: "該單位、該年度補助金額最多的 6 組。" },
  { page: "補助總覽", list: "補助了哪些項目", rule: "依金額由多到少，列前 7 項，其餘合併成一列。" },
  { page: "補助總覽", list: "其他申請者", rule: "同一位申請者的案子加總，依合計金額由多到少，列前 40 位，每位最多 6 個案名，其餘只給人數和合計。" },
  { page: "稅金之河", list: "年度", rule: "「全部」在最前，接著由新到舊；2018 年以前資料少，合成一段。" },
  { page: "稅金之河", list: "音樂人", rule: "各單位合計金額最多的 6 組；點進單位時是該單位最多的 5 組。其他申請者列前 20 位，每位最多 4 個案名。" },
  { page: "現場", list: "演出", rule: "依開演時間，早的在前。同一場有好幾組音樂人時，歷年獲得補助較多的寫在前面。城市按鈕依場次多寡排。" },
  { page: "音樂人頁", list: "作品與補助紀錄", rule: "由新到舊，同一年金額大的在前。" },
  { page: "音樂人頁", list: "金曲／金音紀錄", rule: "由新到舊。" },
  { page: "音樂人頁", list: "其他單位的補助", rule: "依金額由多到少。" },
  { page: "音樂人頁", list: "也是你的稅金支持的", rule: "主要補助類型相同、獲得補助的年份有重疊的音樂人中，歷年補助金額最接近的 3 組。" },
  { page: "我的", list: "聽過了", rule: "最近按「聽過了」的在前。" },
];

export default function AboutPage() {
  const s = getStats();
  // 最新一年「文化部本部」（影視局以外的各司）的音樂補助，回答「文化部為什麼對不到藝人」
  const latest = getRiver().find((y) => !y.span);
  const mocHq = latest?.funders.find((f) => f.name === "文化部本部");
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 leading-relaxed [&_a]:text-apricot [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-black [&_li]:mt-1 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
      <p>
        <Link href="/" className="tap text-sm font-bold hover:underline">
          ← 首頁
        </Link>
      </p>
      <p className="rise kicker mt-6 text-grad">附錄</p>
      <h1 className="rise rise-1 mt-1.5 font-serif text-5xl font-black">資料來源與排序</h1>
      <p className="text-soft">網站上的每個數字都有出處。這一頁說明資料從哪裡來、年份怎麼算，還有各頁的清單是照什麼排的。</p>
      <nav aria-label="本頁目錄" className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold">
        <a href="#sources">資料從哪裡來</a>
        <a href="#year">年份怎麼算</a>
        <a href="#sorting">各頁怎麼排序</a>
        <a href="#totals">每一年補助了多少</a>
      </nav>

      <h2 id="sources">資料從哪裡來</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-paper/20 text-left text-dim">
              <th className="py-2 pr-3 font-normal whitespace-nowrap">資料</th>
              <th className="py-2 font-normal">來源與說明</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.map((r) => (
              <tr key={r.what} className="border-b border-paper/10 align-top">
                <td className="py-2.5 pr-3 font-bold whitespace-nowrap">{r.what}</td>
                <td className="py-2.5">
                  {r.from.map((f, i) => (
                    <span key={f.label}>
                      {i > 0 && "、"}
                      {f.href ? (
                        <a href={f.href} target="_blank" rel="noreferrer" className="underline">
                          {f.label}
                          <span className="sr-only">（另開分頁）</span>
                        </a>
                      ) : (
                        f.label
                      )}
                    </span>
                  ))}
                  <span className="mt-0.5 block text-dim">{r.note}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>補助金額都出自各單位的公告，音樂人頁每一筆補助都寫了出處公告的名稱，公告有日期的也一併附上。國藝會的名單出自它的補助查詢系統，沒有個別公告，出處寫補助類別、年度和期別。</p>

      <h2 id="year">年份怎麼算</h2>
      <p>
        影視局補助的年份，看的是<b>名單公告的日期</b>，不是計畫或徵案的年度。例如影視局「113 年文化黑潮之國際流行音樂節目徵案」的名單在 2025 年 1 月公告，網站上就算在 2025 年。所以有些年度的計畫，要等隔年名單出來才會出現。國藝會看補助的年度；客委會、原民會和地方政府的季報表，看報表所屬的年度。
      </p>
      <p>演出看開演日期；金曲獎、金音創作獎看頒獎的年份。</p>

      <h2 id="sorting">各頁怎麼排序</h2>
      <p>金額只是排序的依據之一，不代表作品的好壞。</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-paper/20 text-left text-dim">
              <th className="py-2 pr-3 font-normal whitespace-nowrap">頁面</th>
              <th className="py-2 pr-3 font-normal">清單</th>
              <th className="py-2 font-normal">排序方式</th>
            </tr>
          </thead>
          <tbody>
            {SORTS.map((r) => (
              <tr key={r.page + r.list} className="border-b border-paper/10 align-top">
                <td className="py-2.5 pr-3 whitespace-nowrap text-dim">{r.page}</td>
                <td className="py-2.5 pr-3 font-bold">{r.list}</td>
                <td className="py-2.5">{r.rule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="totals">每一年補助了多少</h2>
      <p>下面是各單位每年公告的音樂補助，拆成「已對應到音樂人」和「其他申請者」兩塊。</p>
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
                  <th className="py-2 text-right font-normal">已對應到音樂人</th>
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
        「已對應到音樂人」是我們找得到是哪組音樂人的補助，也就是「音樂人」頁裡的那些人。其他的補助，在補助總覽裡列為「其他申請者」。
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
          以 {latest.label} 年為例，文化部本部和音樂有關的補助共 {formatAmount(mocHq.total)}元，其中已對應到音樂人的是 {formatAmount(mocHq.matched)}元。看到 0 先別緊張，這不是說錢沒有給音樂人，而是獲得補助的多是團隊、基金會和演出公司，名字和網站上的流行音樂藝人對應不上。這些補助都還在，「稅金之河」裡看得到。
        </p>
      )}

      <h2>「每人出了多少」怎麼算？</h2>
      <p>
        把金額除以 {(POPULATION / 1e4).toLocaleString("zh-TW")} 萬人（內政部戶籍人口，2024 年底）。老實說，這只是按人口比例換算，讓幾億元這種大數字變得好想像一點：稅金不是專款專用，每個人繳的稅也不一樣多。
      </p>

      <h2>音樂人圖片</h2>
      <p>網站上的音樂人圖片不是照片，是照名字自動畫出來的：同一個名字永遠是同一組顏色和月亮位置，再壓上名字的第一個字。照片的授權還沒談，所以先不放。</p>

      <h2>聽過了、追蹤演出</h2>
      <p>這些紀錄只存在你自己瀏覽器的 localStorage，不用登入，我們也收不到。換瀏覽器或清除資料就會不見喔。分享歌單的連結只帶著音樂人名單。</p>

      <h2>資料範圍</h2>
      <ul>
        <li>
          目前收{s.funders.map((f) => f.full).join("、")}的音樂補助，民國 {s.firstYear}–{s.lastYear} 年（西元 {s.firstYear + 1911}–{s.lastYear + 1911}）。原民會沒有 {s.firstYear} 年的資料。
        </li>
        <li>
          客委會的資料包含社區歌謠研習、客家戲曲等，原民會包含母語歌謠競賽等，範圍比影視局的流行音樂補助廣。補助總覽會依補助項目列出。
        </li>
        <li>
          影視局的補助案對應到哪位音樂人是用名稱比對推出來的，只採用信心為高、中的結果。國藝會的申請者名稱看得出是演出團體的，就當成一組音樂人；其他單位只在申請者名稱和音樂人完全相同時才算對應到，所以比例很低。沒有對應到音樂人的補助（例如申請者是公司、案名沒寫音樂人）列在「其他申請者」，也有算進總額。
        </li>
        <li>很多案子是經紀公司或唱片公司申請的，音樂人頁會列出實際的申請者。</li>
        <li>音樂人頁「其他單位的補助」是還沒放進單位切換的單位（文化部本部各司、各縣市文化局等），不算進總額。</li>
      </ul>

      <h2>發現資料有錯？</h2>
      <p>
        用名字比對難免會認錯人，像是同名的音樂人。如果你發現哪裡怪怪的，歡迎到 <a href={ISSUE_URL} className="underline">GitHub 回報</a>。
      </p>
    </main>
  );
}
