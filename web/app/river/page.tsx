import type { Metadata } from "next";
import { River } from "@/components/river";
import { getRiver } from "@/lib/data";

export const metadata: Metadata = {
  title: "稅金之河",
  description: "歷年音樂補助從各單位流向誰：選一個年度，看每個單位的錢有多少對得到藝人、拿最多的是哪些藝人。",
};

export default function RiverPage() {
  return (
    <main className="mx-auto max-w-[90rem] px-5 pt-5 pb-6 md:px-10 md:pt-7">
      <River
        years={getRiver()}
        heading={
          <section>
            <p className="rise kicker text-grad">稅金之河</p>
            <h1 className="rise rise-1 mt-1.5 font-serif text-5xl leading-[1.1] font-black tracking-[-0.02em] lg:text-[4.75rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
              你的稅，
              <br />
              流到了<span className="text-grad">哪裡</span>。
            </h1>
            <p className="rise rise-2 mt-3.5 max-w-xl text-soft">選一個年度，看那一年的音樂補助從各單位流向誰。點一個單位，看它的錢流到哪裡。</p>
          </section>
        }
      />
    </main>
  );
}
