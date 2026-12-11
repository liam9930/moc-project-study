"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatPerPerson } from "@/lib/format";
import type { ArtistSummary } from "@/lib/types";
import { makeMix } from "@/lib/wall";

/** 「用 N 元組歌單」：隨機湊出每人分攤加總剛好不超過 N 元的一組藝人。可以用 ?mix= 分享。 */
export function MixDialog({ list, budget }: { list: ArtistSummary[]; budget: number }) {
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [mix, setMix] = useState<ArtistSummary[]>([]);
  const [copied, setCopied] = useState(false);

  // 從分享連結進來：網址上有 ?mix=id,id,…，直接打開那一組
  useEffect(() => {
    const ids = params.get("mix")?.split(",") ?? [];
    if (ids.length === 0) return;
    const byId = new Map(list.map((a) => [a.id, a]));
    const shared = ids.map((id) => byId.get(id)).filter((a) => a !== undefined);
    if (shared.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 網址參數只能在掛載後讀
      setMix(shared);
      setOpen(true);
    }
  }, [params, list]);

  function reroll() {
    setMix(makeMix(list, budget, Math.floor(Math.random() * 1e9)));
    setCopied(false);
  }

  async function copy() {
    const url = `${location.origin}${location.pathname}?mix=${mix.map((a) => a.id).join(",")}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const sum = mix.reduce((s, a) => s + a.perPerson, 0);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o && mix.length === 0) reroll();
        setOpen(o);
      }}
    >
      <DialogTrigger render={<Button size="lg" />}>用 {budget} 元組歌單</DialogTrigger>
      <DialogContent className="max-h-[85vh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            你的 {budget} 元，相當於這 {mix.length} 組藝人
          </DialogTitle>
          <DialogDescription>
            隨機挑選，每人分攤合計 {formatPerPerson(sum)} 元。點名字看他們的補助與作品。
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-wrap content-start gap-1.5 overflow-y-auto py-1">
          {mix.map((a) => (
            <li key={a.id}>
              <Link
                href={`/artist/${a.id}`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm hover:bg-muted"
              >
                {a.name}
                <span className="text-xs text-muted-foreground tabular-nums">{formatPerPerson(a.perPerson)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={reroll}>
            換一組
          </Button>
          <Button variant="outline" onClick={copy}>
            {copied ? "已複製連結" : "複製連結"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
