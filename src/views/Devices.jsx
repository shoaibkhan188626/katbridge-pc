import React, { useRef, useState } from "react";
import {
  Bell,
  BellOff,
  ClipboardCopy,
  Flashlight,
  Moon,
  Paperclip,
  Smartphone,
  Vibrate,
} from "lucide-react";
import { useKat } from "@/App";
import { invoke } from "@/lib/bridge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Stat } from "@/components/shared";


export function PhoneCard() {
  const { status, phoneUrl, act, phonePost, torchOn, setTorchOn, dndOn, setDndOn } = useKat();
  const [toastText, setToastText] = useState("");
  const [speakText, setSpeakText] = useState("");

  return (
    <Card className="mb-[18px]">
      <CardHeader>
        <CardTitle>
          <Smartphone className="size-[18px] text-violet-300" /> Phone
        </CardTitle>
        <CardDescription>
          Tailscale · {phoneUrl.replace("http://", "")}
          {status.phoneVersion ? " · KatBridge v" + status.phoneVersion : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-[18px] flex flex-wrap gap-x-11 gap-y-4">
          <Stat label="BATTERY" value={status.battery} />
          <Stat label="STORAGE FREE" value={status.storage} />
          <Stat label="STEPS TODAY" value={status.steps} />
          <Stat label="NETWORK" value={status.network} />
        </div>
        <div className="mb-2.5 flex flex-wrap gap-[9px]">
          <Button
            variant="default"
            onClick={() =>
              act("Ringing phone…", async () => {
                await phonePost("/ring", { seconds: 60 });
                return "Phone is ringing";
              })
            }
          >
            <Bell /> Ring phone
          </Button>
          <Button
            onClick={() =>
              act("Ring stopped", async () => {
                await phonePost("/ring/stop");
                return "Ring stopped";
              })
            }
          >
            <BellOff /> Stop ring
          </Button>
          <Button
            onClick={() => {
              const on = !torchOn;
              setTorchOn(on);
              act("Torch", async () => {
                await phonePost("/flashlight", { on });
                return on ? "Torch on" : "Torch off";
              });
            }}
          >
            <Flashlight /> Torch {torchOn ? "off" : "on"}
          </Button>
          <Button
            onClick={() => {
              const on = !dndOn;
              setDndOn(on);
              act("DND", async () => {
                await phonePost("/dnd", { on });
                return on ? "Do Not Disturb on" : "Do Not Disturb off";
              });
            }}
          >
            <Moon /> DND {dndOn ? "off" : "on"}
          </Button>
          <Button
            onClick={() =>
              act("Vibrated", async () => {
                await phonePost("/vibrate", { ms: 600 });
                return "Phone vibrated";
              })
            }
          >
            <Vibrate /> Vibrate
          </Button>
        </div>
        <div className="mb-2.5 flex gap-[9px]">
          <Input
            className="max-w-[420px] flex-1"
            placeholder="Toast text for phone…"
            value={toastText}
            onChange={(e) => setToastText(e.target.value)}
          />
          <Button
            onClick={() => {
              const t = toastText.trim();
              if (t)
                act("Toast sent", async () => {
                  await phonePost("/toast", { text: t });
                  return "Toast sent to phone 💚";
                });
            }}
          >
            Send toast
          </Button>
        </div>
        <div className="flex gap-[9px]">
          <Input
            className="max-w-[420px] flex-1"
            placeholder="Text for phone to speak…"
            value={speakText}
            onChange={(e) => setSpeakText(e.target.value)}
          />
          <Button
            onClick={() => {
              const t = speakText.trim();
              if (t)
                act("Speaking", async () => {
                  await phonePost("/speak", { text: t });
                  return "Phone is speaking";
                });
            }}
          >
            Speak
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function ClipCard() {
  const { act, phoneGet, phonePost, toast } = useKat();
  const [text, setText] = useState("");
  const fileRef = useRef(null);

  async function onFile(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) {
      toast("File too big — 50 MB cap", true);
      return;
    }
    act("Sending file…", async () => {
      const buf = new Uint8Array(await f.arrayBuffer());
      let bin = "";
      const CH = 0x8000;
      for (let i = 0; i < buf.length; i += CH)
        bin += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
      await phonePost("/file/upload", {
        path: "/sdcard/Download/" + f.name,
        base64: btoa(bin),
        data: btoa(bin),
      });
      return `${f.name} sent to phone Download`;
    });
  }

  return (
    <Card className="mb-[18px]">
      <CardHeader>
        <CardTitle>
          <ClipboardCopy className="size-[18px] text-violet-300" /> Clipboard &amp; files
        </CardTitle>
        <CardDescription>
          Sync text PC ↔ phone, or drop a file into phone Download/ (50 MB cap).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Textarea
          placeholder="Clipboard text…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-[9px]">
          <Button
            onClick={() =>
              act("Clipboard read", async () => {
                setText(await invoke("clipboard_get"));
                return "PC clipboard in the box";
              })
            }
          >
            PC clipboard → box
          </Button>
          <Button
            onClick={() =>
              act("Clipboard set", async () => {
                await invoke("clipboard_set", { text });
                return "Copied to PC clipboard";
              })
            }
          >
            Box → PC clipboard
          </Button>
          <Button
            onClick={() =>
              act("Sent to phone", async () => {
                await phonePost("/clipboard", { text });
                return "Phone clipboard updated";
              })
            }
          >
            Box → phone clipboard
          </Button>
          <Button
            onClick={() =>
              act("Phone clipboard read", async () => {
                const v = await phoneGet("/clipboard");
                setText(v.text ?? v.clipboard ?? "");
                return "Phone clipboard in the box";
              })
            }
          >
            Phone clipboard → box
          </Button>
          <Button variant="default" onClick={() => fileRef.current?.click()}>
            <Paperclip /> Send file to phone
          </Button>
          <input ref={fileRef} type="file" className="hidden" onChange={onFile} />
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardView() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        sub="Your phone over your private Tailscale network."
      />
      <PhoneCard />
      <ClipCard />
    </>
  );
}

export function PhoneView() {
  return (
    <>
      <PageHeader title="Phone" sub="KatBridge Android controls." />
      <PhoneCard />
    </>
  );
}
