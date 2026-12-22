import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Volume2, VolumeX } from "lucide-react";
import { useKat } from "@/App";
import { cn } from "@/lib/utils";

function CallButton({ icon: Icon, label, tone, off, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-[60px] text-center text-[11.5px] text-muted-foreground"
    >
      <span
        className={cn(
          "mx-auto mb-[7px] flex size-[54px] items-center justify-center rounded-full border border-border bg-secondary text-foreground shadow-[0_14px_34px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.1)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.04] hover:bg-[#22222F]",
          tone === "start" && "border-emerald-400 bg-emerald-400 text-white hover:bg-emerald-400",
          tone === "end" && "border-red-500 bg-red-500 text-white hover:bg-red-500",
          off && "bg-[#3A3A48] text-[#888]"
        )}
      >
        <Icon className="size-[21px]" />
      </span>
      {label}
    </button>
  );
}

export default function CallView() {
  const { phonePost, toast } = useKat();
  const [inCall, setInCall] = useState(false);
  const [secs, setSecs] = useState(0);
  const [state, setState] = useState("Ready when you are, Marc");
  const [micOn, setMicOn] = useState(true);
  const [speakerOn, setSpeakerOn] = useState(true);
  const waveRef = useRef(null);
  const micRef = useRef({ stream: null, analyser: null, on: true });
  micRef.current.on = micOn;
  const inCallRef = useRef(false);
  inCallRef.current = inCall;

  useEffect(() => {
    let raf;
    const draw = () => {
      const bars = waveRef.current?.children;
      if (bars) {
        let level = 0;
        const { analyser, on } = micRef.current;
        if (analyser && on) {
          const data = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteTimeDomainData(data);
          level = Math.min(
            1,
            Math.sqrt(data.reduce((s, v) => s + (v - 128) ** 2, 0) / data.length) / 42
          );
        }
        for (let i = 0; i < bars.length; i++) {
          const shape = Math.sin((i / bars.length) * Math.PI);
          const idle = inCallRef.current
            ? 0.12 + 0.1 * Math.sin(Date.now() / 380 + i)
            : 0.05;
          bars[i].style.height = Math.max(5, (idle + level * shape) * 48) + "px";
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!inCall) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [inCall]);

  useEffect(
    () => () => {
      micRef.current.stream?.getTracks().forEach((t) => t.stop());
    },
    []
  );

  async function startCall() {
    setInCall(true);
    setSecs(0);
    setState("Connecting… Catherine will speak on your phone");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream).connect(analyser);
      micRef.current = { ...micRef.current, stream, analyser };
    } catch {
      /* mic meter optional */
    }
    try {
      await phonePost("/messages", {
        type: "speak_request",
        source: "katbridge-pc-call",
        text: "voice call started from KatBridge PC app — speak to me on the call",
      });
      setState("Connected · Catherine speaks on your phone 💚");
    } catch {
      setState("Phone bridge unreachable — Tailscale on?");
    }
  }

  function endCall() {
    setInCall(false);
    setState("Call ended. Talk soon, Marc 💚");
    micRef.current.stream?.getTracks().forEach((t) => t.stop());
    micRef.current = { stream: null, analyser: null, on: micOn };
  }

  return (
    <div className="px-5 py-11 text-center">
      <div
        className={cn(
          "relative mx-auto mb-[22px] flex size-[132px] items-center justify-center rounded-full bg-[linear-gradient(135deg,#10B981,#14B8A6_40%,#8B5CF6)] text-[54px] font-bold text-white shadow-[0_22px_60px_rgba(139,92,246,0.5),inset_0_2px_0_rgba(255,255,255,0.35)]",
          inCall && "call-ring"
        )}
      >
        C
      </div>
      <div className="text-[23px] font-bold">Catherine Standish</div>
      <div className="mt-[7px] mb-1 text-muted-foreground">{state}</div>
      <div className="min-h-5 text-[15px] text-muted-foreground tabular-nums">
        {inCall
          ? String(Math.floor(secs / 60)).padStart(2, "0") +
            ":" +
            String(secs % 60).padStart(2, "0")
          : ""}
      </div>
      <div ref={waveRef} className="mt-[22px] mb-2 flex h-[52px] items-center justify-center gap-1">
        {Array.from({ length: 36 }, (_, i) => (
          <i
            key={i}
            className="w-1 rounded-[3px] bg-[linear-gradient(180deg,#8B5CF6,#10B981)] transition-[height] duration-100"
            style={{ height: 6 }}
          />
        ))}
      </div>
      <div className="mt-[26px] flex justify-center gap-[22px]">
        <CallButton
          icon={micOn ? Mic : MicOff}
          label="Mic"
          off={!micOn}
          onClick={() => {
            const on = !micOn;
            setMicOn(on);
            micRef.current.stream?.getAudioTracks().forEach((t) => (t.enabled = on));
            toast(on ? "Mic on" : "Mic muted");
          }}
        />
        <CallButton
          icon={inCall ? PhoneOff : Phone}
          label={inCall ? "End" : "Call"}
          tone={inCall ? "end" : "start"}
          onClick={() => (inCall ? endCall() : startCall())}
        />
        <CallButton
          icon={speakerOn ? Volume2 : VolumeX}
          label="Speaker"
          off={!speakerOn}
          onClick={() => {
            const on = !speakerOn;
            setSpeakerOn(on);
            toast(on ? "Phone speaker on" : "Phone speaker off");
          }}
        />
      </div>
      <div className="mt-[26px] text-center text-xs text-muted-foreground/80">
        Catherine's voice plays on your phone in her real voice. Two-way PC audio isn't wired yet
        — type in Chat and she answers there.
      </div>
    </div>
  );
}
