import React, { useEffect, useState } from "react";
import { History, Smartphone, Trash2, X } from "lucide-react";
import { useKat } from "@/App";
import { fmtClock, invoke, store } from "@/lib/bridge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, RowLine } from "@/components/shared";
import { ClipCard } from "@/views/Devices";

export default function ClipboardView() {
  const { act, phonePost, toast } = useKat();
  const [hist, setHist] = useState(() => store.get("clipHist", []));

  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const text = await invoke("clipboard_get");
        if (text && text.trim()) {
          setHist((prev) => {
            if (prev[0]?.text === text) return prev;
            const next = [
              { text: text.slice(0, 5000), ts: Date.now() },
              ...prev.filter((c) => c.text !== text),
            ].slice(0, 50);
            store.set("clipHist", next);
            return next;
          });
        }
      } catch {}
    }, 3000);
    return () => clearInterval(t);
  }, []);

  function remove(i) {
    const next = hist.filter((_, j) => j !== i);
    setHist(next);
    store.set("clipHist", next);
  }

  return (
    <>
      <PageHeader
        title="Clipboard"
        sub="History stays on this PC only. Click any item to copy it back."
      />
      <ClipCard />
      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <History className="size-[18px] text-violet-300" /> History
          </CardTitle>
          <CardDescription>
            {hist.length} item(s) · stored only on this PC · watching PC clipboard
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-2 flex flex-wrap gap-[9px]">
            <Button
              onClick={() => {
                setHist([]);
                store.set("clipHist", []);
                toast("Clipboard history cleared");
              }}
            >
              <Trash2 /> Clear history
            </Button>
          </div>
          {hist.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">
              Copy something anywhere on this PC — it will appear here.
            </p>
          ) : (
            hist.map((c, i) => (
              <RowLine key={c.ts + "-" + i}>
                <div className="min-w-0 flex-1">
                  <b className="block text-[13px] break-words whitespace-pre-wrap">
                    {c.text.slice(0, 300)}
                  </b>
                  <span className="text-xs text-muted-foreground">{fmtClock(c.ts)}</span>
                </div>
                <Button
                  size="sm"
                  onClick={() =>
                    act("Copied", async () => {
                      await invoke("clipboard_set", { text: c.text });
                      return "Copied to PC clipboard";
                    })
                  }
                >
                  Copy
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    act("Sent to phone", async () => {
                      await phonePost("/clipboard", { text: c.text });
                      return "Phone clipboard updated";
                    })
                  }
                >
                  <Smartphone /> Phone
                </Button>
                <Button size="sm" onClick={() => remove(i)}>
                  <X />
                </Button>
              </RowLine>
            ))
          )}
        </CardContent>
      </Card>
    </>
  );
}
