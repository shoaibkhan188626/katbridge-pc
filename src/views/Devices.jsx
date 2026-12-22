import React, { useRef, useState } from "react";
import {
  Bell,
  BellOff,
  ClipboardCopy,
  Flashlight,
  Globe,
  Lock,
  Monitor,
  Moon,
  Paperclip,
  Pause,
  Play,
  Power,
  RotateCcw,
  SkipForward,
  Smartphone,
  Square,
  Vibrate,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useKat } from "@/App";
import { invoke } from "@/lib/bridge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Stat } from "@/components/shared";

const OPEN_CMDS = {
  Zed: "Start-Process zed",
  Browser: "Start-Process 'https://www.google.com'",
  Explorer: "Start-Process explorer",
  Terminal: "Start-Process wt",
  "VS Code": "Start-Process code",
  Notepad: "Start-Process notepad",
};
const SENDKEYS = { "vol-up": 175, "vol-down": 174, mute: 173, "play-pause": 179, next: 176 };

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

export function PcCard() {
  const { status, act, ps, poll, confirm } = useKat();

  const sendKey = (key) =>
    act("Sent", async () => {
      await ps(`(New-Object -ComObject WScript.Shell).SendKeys([char]${SENDKEYS[key]}); 'ok'`);
      return "Done";
    });

  const power = async (kind) => {
    if (
      await confirm(
        `Really ${kind} the PC in 1 minute?`,
        "You can undo it with Cancel power timer within the minute."
      )
    )
      act("Power scheduled", async () => {
        await ps(`shutdown ${kind === "shutdown" ? "/s" : "/r"} /t 60; 'scheduled'`);
        return `${kind} in 1 minute — Cancel timer undoes it`;
      });
  };

  return (
    <Card className="mb-[18px]">
      <CardHeader>
        <CardTitle>
          <Monitor className="size-[18px] text-violet-300" /> PC
        </CardTitle>
        <CardDescription>
          {status.pcHost || "This PC"}
          {status.disk ? " · " + status.disk : ""} · Tailscale: {status.tailscale}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-2.5 flex flex-wrap gap-[9px]">
          <Button
            variant="default"
            onClick={() =>
              act("Bridge start requested", async () => {
                await ps(
                  "$dir=Join-Path $env:LOCALAPPDATA 'KatBridge'; $js=Join-Path $dir 'kat-bridge.js'; " +
                    "$listen=Get-NetTCPConnection -LocalPort 8788 -State Listen -ErrorAction SilentlyContinue; " +
                    "if($listen){'already running'} elseif(Test-Path $js){ Start-Process -FilePath 'node.exe' " +
                    "-ArgumentList ('\"'+$js+'\"') -WorkingDirectory $dir -WindowStyle Hidden; 'started hidden' } " +
                    "else { Start-Process -FilePath 'wscript.exe' -ArgumentList ('\"'+(Join-Path $dir 'start-hidden.vbs')+'\"') " +
                    "-WindowStyle Hidden; 'started via hidden launcher' }"
                );
                setTimeout(poll, 1200);
                return "PC bridge started (hidden, no window)";
              })
            }
          >
            <Play /> Start bridge
          </Button>
          <Button
            onClick={() =>
              act("Bridge stop requested", async () => {
                await ps(
                  "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object {$_.CommandLine -like '*kat-bridge*'} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }; 'stopped'"
                );
                setTimeout(poll, 800);
                return "PC bridge stop requested";
              })
            }
          >
            <Square /> Stop bridge
          </Button>
          <Button
            onClick={() =>
              act("PC locked", async () => {
                await ps("rundll32.exe user32.dll,LockWorkStation; 'locked'");
                return "PC locked";
              })
            }
          >
            <Lock /> Lock PC
          </Button>
          <Button onClick={() => sendKey("vol-up")}>
            <Volume2 /> Volume +
          </Button>
          <Button onClick={() => sendKey("vol-down")}>
            <Volume1 /> Volume −
          </Button>
          <Button onClick={() => sendKey("mute")}>
            <VolumeX /> Mute
          </Button>
          <Button onClick={() => sendKey("play-pause")}>
            <Pause /> Play/Pause
          </Button>
          <Button onClick={() => sendKey("next")}>
            <SkipForward /> Next track
          </Button>
        </div>
        <div className="mb-2.5 flex flex-wrap gap-[9px]">
          {Object.keys(OPEN_CMDS).map((app) => (
            <Button
              key={app}
              onClick={() =>
                act("Opening " + app, async () => {
                  await ps(OPEN_CMDS[app]);
                  return app + " opened";
                })
              }
            >
              Open {app}
            </Button>
          ))}
        </div>
        <div className="mb-2.5 flex flex-wrap gap-[9px]">
          <Button
            onClick={() =>
              act("Opening Tailscale", async () => {
                await ps(
                  "Start-Process 'C:\\Program Files\\Tailscale\\tailscale-ipn.exe' -ErrorAction SilentlyContinue; if(-not $?) { Start-Process 'https://login.tailscale.com/admin/machines' }; 'ok'"
                );
                return "Tailscale opened";
              })
            }
          >
            <Globe /> Open Tailscale
          </Button>
          <Button
            onClick={() =>
              act("Tailscale up", async () => {
                await ps("tailscale up; 'up'");
                setTimeout(poll, 1500);
                return "Tailscale connect requested";
              })
            }
          >
            Tailscale connect
          </Button>
          <Button
            onClick={() =>
              act("Tailscale down", async () => {
                await ps("tailscale down; 'down'");
                setTimeout(poll, 1500);
                return "Tailscale disconnected";
              })
            }
          >
            Tailscale disconnect
          </Button>
        </div>
        <div className="flex flex-wrap gap-[9px]">
          <Button variant="destructive" onClick={() => power("shutdown")}>
            <Power /> Shutdown in 1 min
          </Button>
          <Button variant="destructive" onClick={() => power("restart")}>
            <RotateCcw /> Restart in 1 min
          </Button>
          <Button
            onClick={() =>
              act("Timer cancelled", async () => {
                await ps("shutdown /a; 'cancelled'");
                return "Power timer cancelled";
              })
            }
          >
            Cancel power timer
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
        sub="Your PC and phone over your private Tailscale network."
      />
      <PhoneCard />
      <PcCard />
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

export function PcView() {
  return (
    <>
      <PageHeader title="PC" sub="This computer, controlled quietly — no console windows." />
      <PcCard />
    </>
  );
}
