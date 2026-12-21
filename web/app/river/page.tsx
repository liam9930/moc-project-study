import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { River } from "@/components/river";
import { TaxDrop } from "@/components/tax-drop";
import { getRiver } from "@/lib/data";

export const metadata: Metadata = pageMetadata({ title: "稅金之河", description: "源自萬戶，流向千家。歷年的音樂補助從各單位流向哪些音樂：選一個年度，看每個單位的補助流向哪些音樂人。", path: "/river" });

export default function RiverPage() {
  const years = getRiver();
  const all = years.find((y) => y.key === "all");
  return (
    <main className="mx-auto max-w-[90rem] px-5 pt-5 pb-6 md:px-10 md:pt-7">
      <River
        years={years}
        heading={
          <section>
            <p className="rise kicker text-grad">稅金之河</p>
            <h1 className="rise rise-1 mt-1.5 font-serif whitespace-nowrap text-5xl leading-[1.1] font-black tracking-[-0.02em] lg:text-[4.75rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
              {/* 平仄：源自萬戶（平仄仄仄），流向千家（平仄平平）；萬戶對千家。 */}
              源自萬戶，
              <br />
              流向<span className="text-grad">千家</span>。
            </h1>
            <p className="rise rise-2 mt-3.5 max-w-xl text-soft">大家繳的稅，從各個單位分流出去，最後流進錄音室、排練室和舞臺。挑一個年度，看看那年的水往哪裡跑；點一個單位，看它這一條流向哪些作品和舞臺。</p>
          </section>
        }
      />
      {all && (
        <div className="mt-14 border-t border-paper/16 pt-10 lg:mt-20 lg:pt-14">
          <TaxDrop year={all} />
        </div>
      )}
    </main>
  );
}
