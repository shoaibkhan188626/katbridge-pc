import React, { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useKat } from "@/App";
import { store } from "@/lib/bridge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export default function ChatView() {
  const { act, phoneGet, phonePost, toast } = useKat();
  const [chat, setChat] = useState(() => store.get("chat", []));
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat]);

  async function sendChat() {
    const value = text.trim();
    if (!value) return;
    setText("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    const next = [...chat, { me: true, text: value }];
    setChat(next);
    store.set("chat", next);
    setSending(true);
    try {
      await phonePost("/messages", { type: "message", source: "katbridge-pc", text: value });
      toast("Sent to Catherine 💚");
    } catch (e) {
      toast("Send failed — phone bridge/Tailscale on? " + e, true);
    }
    setSending(false);
    inputRef.current?.focus();
  }

  return (
    <div className="mx-auto flex h-full max-w-[820px] flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-1 pt-2 pb-5">
        {chat.length === 0 ? (
          <div className="px-5 py-[70px] text-center text-muted-foreground">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-[linear-gradient(135deg,#10B981,#8B5CF6)] text-[28px] font-bold text-white shadow-[0_22px_60px_rgba(139,92,246,0.5),inset_0_2px_0_rgba(255,255,255,0.35)]">
              C
            </div>
            <h2 className="mb-2 text-xl font-semibold text-foreground">Hi Marc 💚</h2>
            <p>
              Talk to me from here — no browser needed.
              <br />
              Your message lands in our main chat.
            </p>
          </div>
        ) : (
          chat.map((m, i) => (
            <div key={i} className={cn("my-[18px] flex gap-3", m.me && "flex-row-reverse")}>
              <div
                className={cn(
                  "flex size-[30px] shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white",
                  m.me
                    ? "bg-primary"
                    : "bg-[linear-gradient(135deg,#10B981,#14B8A6)]"
                )}
              >
                {m.me ? "M" : "C"}
              </div>
              <div className="max-w-[72%]">
                <div
                  className={cn(
                    "mb-1 text-[11px] text-muted-foreground/80",
                    m.me && "text-right"
                  )}
                >
                  {m.me ? "Marc" : "Catherine"}
                </div>
                <div
                  className={cn(
                    "rounded-2xl px-[15px] py-[11px] text-sm leading-[1.55] break-words whitespace-pre-wrap shadow-[0_10px_28px_rgba(0,0,0,0.35)]",
                    m.me
                      ? "rounded-br-[5px] bg-[linear-gradient(135deg,#3B3480,#26224A)]"
                      : "rounded-bl-[5px] border border-border bg-[linear-gradient(160deg,rgba(34,34,50,0.9),rgba(20,20,30,0.95))]"
                  )}
                >
                  {m.text}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="glass rounded-[20px] border border-border px-2.5 pt-2.5 pb-2 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)] transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          placeholder="Message Catherine…"
          className="max-h-[140px] min-h-6 w-full resize-none bg-transparent px-1.5 py-1 text-[14.5px] outline-none placeholder:text-muted-foreground/60"
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendChat();
            }
          }}
        />
        <div className="flex items-center gap-2 pt-1">
          <Button
            size="sm"
            onClick={() =>
              act("Checking…", async () => {
                const v = await phoneGet("/messages/pending?peek=1");
                const n = (v.messages ?? v.pending ?? []).length;
                return n
                  ? `${n} queued item(s) — Catherine replies in main chat`
                  : "No replies queued — Catherine answers in main chat 💚";
              })
            }
          >
            Check for replies
          </Button>
          <span className="text-[11.5px] text-muted-foreground/80">
            Enter to send · Shift+Enter for new line
          </span>
          <button
            type="button"
            title="Send"
            disabled={sending}
            onClick={sendChat}
            className="ml-auto flex size-[34px] items-center justify-center rounded-full bg-[linear-gradient(135deg,#7D6EF0,#5B4BD6)] text-white shadow-[0_8px_22px_rgba(108,92,231,0.5)] transition-transform hover:scale-110 disabled:cursor-default disabled:opacity-45"
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
      </div>
      <div className="pt-2.5 pb-0.5 text-center text-xs text-muted-foreground/80">
        Messages land in your main Muse chat — Catherine replies there (and can toast/speak on
        your phone). No reply channel back into this app yet.
      </div>
    </div>
  );
}
