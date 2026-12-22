import React, { useEffect, useRef, useState } from "react";
import {
  FolderOpen,
  Headphones,
  Music2,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Square,
  Trash2,
  Volume1,
  Volume2,
} from "lucide-react";
import { useKat } from "@/App";
import { fmtT } from "@/lib/bridge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { PageHeader, RowGrow, RowLine } from "@/components/shared";

function TransportButton({ main, active, title, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        "flex items-center justify-center rounded-full border border-border bg-secondary text-foreground transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#22222F]",
        main
          ? "size-16 border-transparent bg-[linear-gradient(135deg,#7D6EF0,#5B4BD6)] text-white shadow-[0_12px_32px_rgba(108,92,231,0.5)]"
          : "size-12",
        active && "border-primary text-violet-300"
      )}
    >
      {children}
    </button>
  );
}

export default function MusicView() {
  const { act, phoneGet, phonePost, toast } = useKat();
  const [phoneMeta, setPhoneMeta] = useState("Controls whatever is playing on your phone.");
  const [phoneVol, setPhoneVol] = useState(60);
  const volTimer = useRef(null);

  const [playlist, setPlaylist] = useState([]);
  const [curIdx, setCurIdx] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const [localVol, setLocalVol] = useState(85);
  const audioRef = useRef(null);
  const fileRef = useRef(null);
  const vizRef = useRef(null);
  const audioCtxRef = useRef({ ctx: null, analyser: null });
  const stateRef = useRef({});
  stateRef.current = { playlist, curIdx, shuffle, repeat };

  useEffect(() => {
    phoneGet("/health")
      .then(() =>
        setPhoneMeta("Phone connected — controls whatever is playing there.")
      )
      .catch(() => setPhoneMeta("Phone offline — local player still works."));
  }, [phoneGet]);

  const mediaKey = (action) =>
    act("Phone music", async () => {
      const v = await phonePost("/media", { action });
      setPhoneMeta(
        v.musicActive
          ? "Music is playing on phone"
          : "No music active on phone right now."
      );
      return "Sent: " + action;
    });

  function initViz() {
    try {
      const audio = audioRef.current;
      if (!audioCtxRef.current.ctx) {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        ctx.createMediaElementSource(audio).connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = { ctx, analyser };
      }
      if (audioCtxRef.current.ctx.state === "suspended")
        audioCtxRef.current.ctx.resume();
    } catch {}
  }

  useEffect(() => {
    let raf;
    const draw = () => {
      const c = vizRef.current;
      if (c) {
        const ctx = c.getContext("2d");
        ctx.clearRect(0, 0, c.width, c.height);
        const bars = 56;
        const bw = c.width / bars;
        let data = null;
        const analyser = audioCtxRef.current.analyser;
        if (analyser && audioRef.current && !audioRef.current.paused) {
          data = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(data);
        }
        for (let i = 0; i < bars; i++) {
          const v = data
            ? data[Math.floor((i / bars) * data.length * 0.72)] / 255
            : 0.05 + 0.03 * Math.sin(Date.now() / 600 + i);
          const h = Math.max(3, v * c.height);
          const g = ctx.createLinearGradient(0, c.height, 0, c.height - h);
          g.addColorStop(0, "#10B981");
          g.addColorStop(1, "#8B5CF6");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(i * bw + 2, c.height - h, bw - 4, h, 3);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  function playTrack(i, list = stateRef.current.playlist) {
    if (!list[i]) return;
    setCurIdx(i);
    const audio = audioRef.current;
    audio.src = list[i].url;
    audio.play();
    initViz();
  }

  function nextTrack() {
    const { playlist: list, curIdx: idx, shuffle: sh } = stateRef.current;
    if (!list.length) return;
    playTrack(sh ? Math.floor(Math.random() * list.length) : (idx + 1) % list.length, list);
  }

  function onPickFiles(e) {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    const added = files.map((f) => ({
      name: f.name.replace(/\.[^.]+$/, ""),
      url: URL.createObjectURL(f),
      size: f.size,
    }));
    const next = [...playlist, ...added];
    setPlaylist(next);
    if (curIdx < 0 && next.length) playTrack(0, next);
    toast(next.length + " track(s) in playlist");
  }

  const current = playlist[curIdx];

  return (
    <>
      <PageHeader
        title="Music"
        sub="Strictly your downloaded music — control the phone, or play local files here."
      />
      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <Smartphone className="size-[18px] text-violet-300" /> Phone music remote
          </CardTitle>
          <CardDescription>{phoneMeta}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="my-1.5 flex items-center justify-center gap-4">
            <TransportButton title="Previous" onClick={() => mediaKey("prev")}>
              <SkipBack className="size-5" />
            </TransportButton>
            <TransportButton main title="Play / pause" onClick={() => mediaKey("playpause")}>
              <Play className="size-6" />
            </TransportButton>
            <TransportButton title="Next" onClick={() => mediaKey("next")}>
              <SkipForward className="size-5" />
            </TransportButton>
            <TransportButton title="Stop" onClick={() => mediaKey("stop")}>
              <Square className="size-5" />
            </TransportButton>
          </div>
          <div className="flex items-center justify-center gap-3">
            <Volume1 className="size-4 text-muted-foreground" />
            <Slider
              className="w-[240px]"
              value={[phoneVol]}
              max={100}
              onValueChange={([v]) => {
                setPhoneVol(v);
                clearTimeout(volTimer.current);
                volTimer.current = setTimeout(
                  () => phonePost("/volume", { level: v, stream: "music" }).catch(() => {}),
                  180
                );
              }}
            />
            <Volume2 className="size-4 text-muted-foreground" />
          </div>
        </CardContent>
      </Card>

      <Card className="mb-[18px]">
        <CardContent>
          <div className="px-0 pt-2 pb-0.5 text-center">
            <div
              className={cn(
                "mx-auto mt-1.5 mb-4 flex size-[150px] items-center justify-center rounded-full border border-violet-400/45 bg-[radial-gradient(circle_at_50%_50%,#2A2456_0_18%,#14141E_19%_62%,#232336_63%_64%,#101018_65%)] shadow-[0_24px_60px_rgba(0,0,0,0.55),0_0_0_8px_rgba(108,92,231,0.07)]",
                playing && "disc-spin"
              )}
            >
              <Music2 className="size-10 text-violet-300" />
            </div>
            <div className="grad-text text-[21px] font-[750] tracking-[-0.4px]">
              {current ? current.name : "No local track loaded"}
            </div>
            <p className="mt-1.5 mb-4 text-[12.5px] text-muted-foreground">
              {current
                ? `Track ${curIdx + 1} of ${playlist.length} · local file`
                : "Pick downloaded audio files from this PC — nothing streams."}
            </p>
            <canvas ref={vizRef} width={860} height={64} className="block h-16 w-full" />
            <div className="flex items-center gap-3">
              <span className="tabular-nums">{fmtT(cur)}</span>
              <Slider
                className="flex-1"
                value={[dur ? Math.round((cur / dur) * 1000) : 0]}
                max={1000}
                onValueChange={([v]) => {
                  const audio = audioRef.current;
                  if (audio?.duration) audio.currentTime = (v / 1000) * audio.duration;
                }}
              />
              <span className="tabular-nums">{fmtT(dur)}</span>
            </div>
            <div className="my-3.5 flex items-center justify-center gap-4">
              <TransportButton
                title="Shuffle"
                active={shuffle}
                onClick={() => {
                  setShuffle(!shuffle);
                  toast("Shuffle " + (!shuffle ? "on" : "off"));
                }}
              >
                <Shuffle className="size-5" />
              </TransportButton>
              <TransportButton
                onClick={() => {
                  const audio = audioRef.current;
                  if (audio.currentTime > 3) audio.currentTime = 0;
                  else if (playlist.length)
                    playTrack((curIdx - 1 + playlist.length) % playlist.length);
                }}
              >
                <SkipBack className="size-5" />
              </TransportButton>
              <TransportButton
                main
                onClick={() => {
                  const audio = audioRef.current;
                  if (curIdx < 0) {
                    if (playlist.length) playTrack(0);
                    else fileRef.current?.click();
                  } else if (audio.paused) audio.play();
                  else audio.pause();
                }}
              >
                {playing ? <Pause className="size-6" /> : <Play className="size-6" />}
              </TransportButton>
              <TransportButton onClick={nextTrack}>
                <SkipForward className="size-5" />
              </TransportButton>
              <TransportButton
                title="Repeat"
                active={repeat}
                onClick={() => {
                  setRepeat(!repeat);
                  toast("Repeat " + (!repeat ? "on" : "off"));
                }}
              >
                <Repeat className="size-5" />
              </TransportButton>
            </div>
            <div className="flex items-center justify-center gap-3">
              <Volume1 className="size-4 text-muted-foreground" />
              <Slider
                className="w-[200px]"
                value={[localVol]}
                max={100}
                onValueChange={([v]) => {
                  setLocalVol(v);
                  if (audioRef.current) audioRef.current.volume = v / 100;
                }}
              />
              <Volume2 className="size-4 text-muted-foreground" />
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-[9px]">
              <Button variant="default" onClick={() => fileRef.current?.click()}>
                <FolderOpen /> Add downloaded music
              </Button>
              <Button
                onClick={() => {
                  setPlaylist([]);
                  setCurIdx(-1);
                  const audio = audioRef.current;
                  audio.pause();
                  audio.removeAttribute("src");
                }}
              >
                Clear playlist
              </Button>
            </div>
          </div>

          <div className="mt-2">
            {playlist.length === 0 ? (
              <p className="mt-3.5 text-[12.5px] text-muted-foreground">
                Playlist empty — add your downloaded music.
              </p>
            ) : (
              playlist.map((t, i) => (
                <RowLine
                  key={i}
                  className={cn(
                    "cursor-pointer",
                    i === curIdx && "rounded-[10px] bg-primary/15"
                  )}
                  onClick={() => playTrack(i)}
                >
                  {i === curIdx && playing ? (
                    <Music2 className="size-[18px] shrink-0 text-violet-300" />
                  ) : (
                    <Headphones className="size-[18px] shrink-0 text-muted-foreground" />
                  )}
                  <RowGrow
                    title={t.name}
                    sub={`${(t.size / 1048576).toFixed(1)} MB · downloaded file`}
                  />
                  <Button
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlaylist(playlist.filter((_, j) => j !== i));
                    }}
                  >
                    <Trash2 />
                  </Button>
                </RowLine>
              ))
            )}
          </div>

          <audio
            ref={audioRef}
            preload="metadata"
            onTimeUpdate={(e) => setCur(e.target.currentTime)}
            onLoadedMetadata={(e) => setDur(e.target.duration)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              const audio = audioRef.current;
              if (stateRef.current.repeat) {
                audio.currentTime = 0;
                audio.play();
              } else nextTrack();
            }}
          />
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={onPickFiles}
          />
        </CardContent>
      </Card>
    </>
  );
}
