import React, { useEffect, useRef, useState } from "react";
import {
  COMBAT_ENEMY_ORDER,
  ENEMY_TIER_SPECS,
  FORGE_MODS,
  formatClock,
  GAME_MODES,
  getComboRank,
  getHangarCost,
  getHull,
  getSkin,
  HANGAR_UPGRADES,
  HULL_LIST,
  KILLSTREAK_META,
  PERKS,
  resolveHullColors,
  SECRET_LEVEL_LIST,
  SECTORS,
  SKINS,
  STANCE_META,
  SYNERGIES,
  UPGRADES,
} from "./game/data";
import { KeelbreakEngine } from "./game/engine";
import { HullId, SkinId, UISnapshot, UpgradeTier } from "./game/types";

declare global {
  interface Window {
    __KEELBREAK_STANDALONE__?: boolean;
  }
}

type HubTab = "play" | "loadout" | "forge" | "rank";

const TIER_BORDER: Record<UpgradeTier, string> = {
  common: "border-slate-500/40 bg-slate-900/80",
  rare: "border-sky-400/50 bg-sky-950/50",
  epic: "border-purple-400/55 bg-purple-950/50",
  legendary: "border-amber-300/65 bg-amber-950/45",
};

const TIER_TEXT: Record<UpgradeTier, string> = {
  common: "text-slate-300",
  rare: "text-sky-300",
  epic: "text-purple-300",
  legendary: "text-amber-300",
};

function HullEmblem({ hullId, skinId, size = 34 }: { hullId: HullId; skinId: SkinId; size?: number }) {
  const hull = getHull(hullId);
  const col = resolveHullColors(hull, skinId);
  return (
    <svg width={size} height={size} viewBox="-26 -28 52 52" aria-hidden="true">
      {hullId === "anvil" ? (
        <polygon points="0,-22 10,-12 20,-3 20,13 11,16 6,12 -6,12 -11,16 -20,13 -20,-3 -10,-12" fill={col.hullDark} stroke={col.color} strokeWidth="2.2" />
      ) : hullId === "cinder" ? (
        <polygon points="-7,-22 -2,-9 2,-9 7,-22 17,-4 20,13 9,16 0,9 -9,16 -20,13 -17,-4" fill={col.hullDark} stroke={col.color} strokeWidth="2.2" />
      ) : hullId === "phantom" ? (
        <polygon points="0,-24 8,-6 23,10 14,16 6,10 0,15 -6,10 -14,16 -23,10 -8,-6" fill={col.hullDark} stroke={col.color} strokeWidth="2.2" />
      ) : (
        <polygon points="0,-23 9,-6 19,10 11,16 5,10 0,14 -5,10 -11,16 -19,10 -9,-6" fill={col.hullDark} stroke={col.color} strokeWidth="2.2" />
      )}
      <ellipse cx="0" cy="-4" rx="3.4" ry="7" fill={col.accent} />
    </svg>
  );
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<KeelbreakEngine | null>(null);
  const [snap, setSnap] = useState<UISnapshot | null>(null);
  const [hubTab, setHubTab] = useState<HubTab>("play");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportHtml, setExportHtml] = useState("");
  const [exportStatus, setExportStatus] = useState("");
  const [auditUnlocked, setAuditUnlocked] = useState(false);
  const secretTapRef = useRef({ count: 0, lastAt: 0 });
  const isStandalone = typeof window !== "undefined" && Boolean(window.__KEELBREAK_STANDALONE__);

  const handleSecretTap = () => {
    const now = Date.now();
    if (now - secretTapRef.current.lastAt > 1800) {
      secretTapRef.current.count = 0;
    }
    secretTapRef.current.lastAt = now;
    secretTapRef.current.count += 1;
    if (secretTapRef.current.count >= 5) {
      secretTapRef.current.count = 0;
      setAuditUnlocked(true);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new KeelbreakEngine(canvas, (next) => setSnap(next));
    engineRef.current = engine;

    const onResize = () => engine.resize(canvas.clientWidth || 420, canvas.clientHeight || 740);
    const onKeyDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
        e.preventDefault();
      }
      engine.setKey(e.code, true);
    };
    const onKeyUp = (e: KeyboardEvent) => engine.setKey(e.code, false);
    const onBlur = () => engine.clearInputs();
    const onVis = () => {
      if (document.hidden) engine.pauseIfPlaying();
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    onResize();

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const openExport = async () => {
    setExportOpen(true);
    setExportStatus("Loading offline bundle...");
    try {
      const res = await fetch("./keelbreak.html", { cache: "no-store" });
      if (!res.ok) throw new Error("Bundle unavailable");
      const text = await res.text();
      setExportHtml(text);
      setExportStatus("Ready to share or save offline.");
    } catch {
      setExportStatus("Open /keelbreak.html directly from your browser.");
    }
  };

  const shareBundle = async () => {
    if (!exportHtml) return;
    try {
      const file = new File([exportHtml], "keelbreak.html", { type: "text/html" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "KEELBREAK" });
        setExportStatus("Shared successfully.");
        return;
      }
    } catch {
      // fall back to download
    }
    downloadBundle();
  };

  const downloadBundle = () => {
    if (!exportHtml) return;
    const blob = new Blob([exportHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "keelbreak.html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportStatus("Saved keelbreak.html.");
  };

  const copyRawHtml = async () => {
    if (!exportHtml) return;
    try {
      await navigator.clipboard.writeText(exportHtml);
      setExportStatus("Raw HTML copied to clipboard.");
    } catch {
      setExportStatus("Select the text below and copy manually.");
    }
  };

  const copyBundleLink = async () => {
    const url = new URL("./keelbreak.html", window.location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      setExportStatus("Link copied.");
    } catch {
      setExportStatus(url);
    }
  };

  const engine = engineRef.current;
  const activeHull = getHull(snap?.selectedHullId);
  const comboRank = snap ? getComboRank(snap.combo) : null;
  const installedList = snap
    ? Object.entries(snap.upgrades)
        .filter(([, n]) => (n || 0) > 0)
        .map(([id, n]) => ({ cfg: UPGRADES.find((u) => u.id === id), n: n || 0 }))
        .filter((x) => x.cfg)
    : [];

  return (
    <div className="min-h-dvh w-full bg-[#040810] text-slate-100 flex items-center justify-center overflow-hidden select-none">
      <div className="w-full max-w-[1260px] h-dvh flex items-stretch justify-center gap-4 lg:p-3">
        {/* Desktop Left Rail */}
        {snap && (
          <aside className="hidden lg:flex flex-col w-[260px] shrink-0 rounded-xl border border-white/10 bg-[#08111f]/90 p-4 gap-4 overflow-y-auto">
            <div className="flex items-center gap-3 pb-3 border-b border-white/10">
              <HullEmblem hullId={snap.selectedHullId} skinId={snap.stats.equippedSkin} size={42} />
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-wide text-white truncate">{activeHull.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {activeHull.classLabel} · {getSkin(snap.stats.equippedSkin).name}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Signature</span>
                <span className="font-semibold text-sky-300">{snap.signatureName}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">{activeHull.signatureDesc}</p>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Rank {snap.pilotRank}</span>
                <span className="font-bold" style={{ color: snap.division.color }}>
                  {snap.division.name} · {snap.stats.rp} RP
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${Math.round(snap.rankXpPct * 100)}%` }} />
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full transition-all" style={{ width: `${Math.round(snap.division.pct * 100)}%`, backgroundColor: snap.division.color }} />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Active Bounties</div>
              {snap.stats.bounties.map((b) => (
                <div key={`rail-bounty-${b.id}`} className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <span className={b.completed ? "text-emerald-300 line-through" : "text-slate-200"}>{b.title}</span>
                    <span className="text-amber-300 tabular-nums font-semibold">+{b.rewardScrap}</span>
                  </div>
                  <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full ${b.completed ? "bg-emerald-400" : "bg-amber-400"}`}
                      style={{ width: `${Math.min(100, Math.round((b.progress / Math.max(1, b.target)) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-auto pt-3 border-t border-white/10 space-y-1.5 text-[11px] text-slate-400">
              <div className="flex justify-between"><span>Move</span><span className="text-slate-200 font-mono">WASD / Drag</span></div>
              <div className="flex justify-between"><span>Vent Heat</span><span className="text-amber-300 font-mono">Space / E</span></div>
              <div className="flex justify-between"><span>Signature</span><span className="text-sky-300 font-mono">Shift / X</span></div>
              <div className="flex justify-between"><span>Overbreak</span><span className="text-amber-200 font-mono">B / Q</span></div>
              <div className="flex justify-between"><span>Killstreak</span><span className="text-emerald-300 font-mono">C / 1</span></div>
              <div className="flex justify-between"><span>Pause</span><span className="text-slate-200 font-mono">P / Esc</span></div>
            </div>
          </aside>
        )}

        {/* Center Portrait Arcade Playfield */}
        <main className="relative w-full max-w-[460px] h-full lg:rounded-xl overflow-hidden border-x lg:border border-white/15 bg-[#060c18] shadow-2xl">
          <canvas
            ref={canvasRef}
            className="w-full h-full block touch-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              engine?.beginDrag(e.pointerId, e.clientX - rect.left, e.clientY - rect.top);
            }}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              engine?.moveDrag(e.pointerId, e.clientX - rect.left, e.clientY - rect.top);
            }}
            onPointerUp={(e) => engine?.endDrag(e.pointerId)}
            onPointerCancel={(e) => engine?.endDrag(e.pointerId)}
          />

          {/* In-Game HUD */}
          {snap && snap.phase === "play" && (
            <>
              {/* Hairline level progress */}
              <div className="pointer-events-none absolute top-0 left-0 right-0 h-1 bg-white/10">
                <div className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-150" style={{ width: `${Math.round(snap.waveProgress * 100)}%` }} />
              </div>

              <div className="pointer-events-none absolute top-2 left-2.5 right-2.5 flex items-start justify-between gap-2">
                {/* HP / Shield / Heat */}
                <div className="flex-1 max-w-[165px] space-y-1 bg-[#050b16]/75 backdrop-blur-xs rounded-lg p-2 border border-white/10">
                  <div className="flex items-center justify-between text-[10px] font-bold tabular-nums">
                    <span className={snap.hp / Math.max(1, snap.maxHp) < 0.3 ? "text-rose-400" : "text-emerald-300"}>
                      HP {snap.hp}/{snap.maxHp}
                    </span>
                    {snap.shieldMax > 0 && (
                      <span className="text-sky-300">SHD {snap.shieldCharges}/{snap.shieldMax}</span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all ${snap.hp / Math.max(1, snap.maxHp) < 0.3 ? "bg-rose-500" : "bg-emerald-400"}`}
                      style={{ width: `${Math.round((snap.hp / Math.max(1, snap.maxHp)) * 100)}%` }}
                    />
                  </div>
                  <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all ${snap.overheated ? "bg-rose-500" : snap.inSuperZone ? "bg-amber-200" : snap.inRedline ? "bg-amber-400" : "bg-sky-400"}`}
                      style={{ width: `${snap.heat}%` }}
                    />
                    <div className="absolute top-0 bottom-0 bg-amber-300/35 border-l border-amber-300" style={{ left: `${snap.redlineMin}%`, right: "0%" }} />
                    <div className="absolute top-0 bottom-0 bg-white/35" style={{ left: `${snap.superMin}%`, width: `${snap.superMax - snap.superMin}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[9px] text-slate-400 tabular-nums">
                    <span>{snap.overheated ? "LOCKED" : snap.inSuperZone ? "SUPER" : snap.inRedline ? "REDLINE" : "HEAT"}</span>
                    <span>{snap.heat}%</span>
                  </div>
                </div>

                {/* Level, Timer & Live Contract */}
                <div className="flex flex-col items-center gap-1 min-w-0">
                  <div className={`text-center bg-[#050b16]/75 backdrop-blur-xs rounded-lg px-2.5 py-1.5 border ${snap.isSecretLevel ? "border-purple-400/60" : "border-white/10"}`}>
                    <div className={`text-[10px] uppercase tracking-wider font-bold leading-none ${snap.isSecretLevel ? "text-purple-300" : "text-sky-300"}`}>
                      {snap.isSecretLevel
                        ? `SECRET · ${snap.secretLevelName}`
                        : `${snap.mode === "gauntlet" ? `G-${snap.wave}` : snap.mode === "heist" ? "HEIST" : `L${snap.wave}`} · ${snap.sectorName}`}
                    </div>
                    <div className="text-base font-black text-white tabular-nums leading-tight mt-0.5">
                      {formatClock(snap.timeRemaining)}
                    </div>
                  </div>
                  {snap.contract && (
                    <div
                      className={`max-w-full rounded-full px-2 py-0.5 border text-[8.5px] font-bold uppercase tracking-wide flex items-center gap-1 whitespace-nowrap backdrop-blur-xs ${
                        snap.contract.completed
                          ? "border-emerald-400/70 bg-emerald-950/85 text-emerald-200"
                          : snap.contract.failed
                            ? "border-rose-400/50 bg-rose-950/75 text-rose-300 line-through opacity-80"
                            : "border-amber-300/45 bg-[#050b16]/80 text-amber-200"
                      }`}
                    >
                      <span className="truncate">{snap.contract.title}</span>
                      <span className="tabular-nums text-white/90 shrink-0">
                        {snap.contract.completed ? "DONE" : snap.contract.failed ? "FAIL" : `${snap.contract.progress}/${snap.contract.target}`}
                      </span>
                      {!snap.contract.completed && !snap.contract.failed && (
                        <span className="text-sky-300 tabular-nums shrink-0">+{snap.contract.rewardScrap}</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Score & Controls */}
                <div className="flex flex-col items-end gap-1">
                  <div className="bg-[#050b16]/75 backdrop-blur-xs rounded-lg px-2.5 py-1.5 border border-white/10 text-right">
                    <div className="text-xs font-black text-white tabular-nums leading-none">{snap.score.toLocaleString()}</div>
                    <div className="text-[10px] text-amber-300 tabular-nums mt-0.5">
                      {snap.salvage} CR{snap.combo > 1 ? ` · ×${snap.combo}` : ""}
                    </div>
                  </div>
                  <div className="pointer-events-auto flex items-center gap-1">
                    <button
                      onClick={() => engine?.cycleStance()}
                      className="h-8 px-1.5 rounded-md border bg-[#050b16]/85 text-[9px] font-black uppercase tracking-wide hover:bg-white/10 whitespace-nowrap"
                      style={{
                        borderColor: STANCE_META[snap.stance].accent + "99",
                        color: STANCE_META[snap.stance].accent,
                      }}
                      title={`${STANCE_META[snap.stance].label}: ${STANCE_META[snap.stance].desc} (Tab)`}
                    >
                      {STANCE_META[snap.stance].short}
                    </button>
                    {snap.immortalMode && (
                      <button
                        onClick={() => engine?.toggleImmortal()}
                        className="h-8 px-1.5 rounded-md border border-amber-400/70 bg-amber-950/85 text-[9px] font-black text-amber-200 hover:bg-amber-900/80 whitespace-nowrap"
                        title="Immortal Mode Active (click to turn off)"
                      >
                        IMM
                      </button>
                    )}
                    <button
                      onClick={() => engine?.toggleSfx()}
                      className="h-8 w-8 rounded-md border border-white/15 bg-[#050b16]/85 text-[10px] font-bold text-slate-200 hover:bg-white/10 whitespace-nowrap"
                      title="Toggle SFX"
                    >
                      {snap.stats.sfxEnabled ? "SFX" : "MUTE"}
                    </button>
                    <button
                      onClick={() => engine?.togglePause()}
                      className="h-8 w-8 rounded-md border border-white/15 bg-[#050b16]/85 text-xs font-bold text-slate-200 hover:bg-white/10"
                      title="Pause"
                    >
                      II
                    </button>
                  </div>
                </div>
              </div>

              {/* Boss Health & Shield Bar */}
              {snap.boss && (
                <div className="pointer-events-none absolute top-[92px] left-4 right-4 bg-[#14070d]/85 border border-rose-400/50 rounded-lg px-3 py-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider mb-1">
                    <span className="flex items-center gap-1.5 text-rose-300">
                      <span>{snap.boss.name}</span>
                      {snap.bossExposedLeft > 0 && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-400/20 border border-amber-300/80 text-amber-200 text-[9px] font-black tabular-nums animate-pulse">
                          EXPOSED +40% · {snap.bossExposedLeft.toFixed(1)}s
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums flex items-center gap-1.5">
                      {(snap.boss.maxShield ?? 0) > 0 && (snap.boss.shield ?? 0) > 0 && (
                        <span className="text-cyan-300">SHD {snap.boss.shield?.toLocaleString()}</span>
                      )}
                      <span className="text-amber-200">P{snap.boss.phase} · {snap.boss.hp.toLocaleString()}</span>
                    </span>
                  </div>
                  {(snap.boss.maxShield ?? 0) > 0 && (
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mb-1">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-sky-200 transition-all"
                        style={{ width: `${Math.round(((snap.boss.shield ?? 0) / Math.max(1, snap.boss.maxShield ?? 1)) * 100)}%` }}
                      />
                    </div>
                  )}
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all" style={{ width: `${Math.round((snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100)}%` }} />
                  </div>
                </div>
              )}

              {/* Active Status Strip */}
              <div className="pointer-events-none absolute top-[128px] left-3 right-3 flex flex-wrap justify-center gap-1.5 text-[10px] font-bold">
                {snap.hotZoneActive && (
                  <span className={`px-2 py-0.5 rounded border ${snap.hotZoneInside ? "border-emerald-400/60 bg-emerald-950/70 text-emerald-300" : "border-amber-400/50 bg-amber-950/60 text-amber-200"}`}>
                    {snap.hotZoneInside ? "HOT-ZONE ×1.5" : "ENTER HOT-ZONE"}
                  </span>
                )}
                {snap.powerBoostLeft > 0 && (
                  <span className="px-2 py-0.5 rounded border border-purple-400/60 bg-purple-950/70 text-purple-200 tabular-nums">
                    OVERCHARGE {snap.powerBoostLeft.toFixed(1)}s
                  </span>
                )}
                {snap.uavTimeLeft > 0 && (
                  <span className="px-2 py-0.5 rounded border border-emerald-400/60 bg-emerald-950/70 text-emerald-200 tabular-nums">
                    UAV {snap.uavTimeLeft.toFixed(1)}s
                  </span>
                )}
                {snap.wingmanTimeLeft > 0 && (
                  <span className="px-2 py-0.5 rounded border border-sky-400/60 bg-sky-950/70 text-sky-200 tabular-nums">
                    WING {snap.wingmanTimeLeft.toFixed(1)}s
                  </span>
                )}
                {comboRank && (
                  <span className="px-2 py-0.5 rounded border border-amber-300/60 bg-amber-950/70 text-amber-200">
                    {comboRank} ×{snap.combo}
                  </span>
                )}
              </div>

              {/* Prefixed Banners & Elim Toasts (never duplicate React keys) */}
              {snap.banner && (
                <div
                  key={`banner-${snap.banner.id}`}
                  className="pointer-events-none absolute top-[172px] left-4 right-4 text-center bg-[#060c18]/80 border rounded-lg px-3 py-2"
                  style={{ borderColor: snap.banner.accent + "88" }}
                >
                  <div className="text-sm font-black tracking-wider uppercase" style={{ color: snap.banner.accent }}>{snap.banner.title}</div>
                  <div className="text-[11px] text-slate-300">{snap.banner.subtitle}</div>
                </div>
              )}

              {snap.commanderLine && (
                <div className="pointer-events-none absolute top-[224px] left-3 right-3 rounded-lg border border-sky-400/45 bg-[#040c18]/88 backdrop-blur-xs px-3 py-2 flex items-center gap-2.5 shadow-lg">
                  <div className="flex items-end gap-[2px] h-4 shrink-0" aria-hidden="true">
                    <span className={`w-[3px] rounded-sm bg-sky-300 ${snap.commanderSpeaking ? "h-3.5 animate-pulse" : "h-1.5 opacity-60"}`} />
                    <span className={`w-[3px] rounded-sm bg-amber-300 ${snap.commanderSpeaking ? "h-4 animate-pulse" : "h-2 opacity-60"}`} />
                    <span className={`w-[3px] rounded-sm bg-sky-300 ${snap.commanderSpeaking ? "h-2.5 animate-pulse" : "h-1 opacity-60"}`} />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="text-[9px] font-black uppercase tracking-widest text-sky-300 leading-none">Commander</div>
                    <div className="text-[11px] text-slate-100 leading-snug mt-0.5 line-clamp-2">{snap.commanderLine}</div>
                  </div>
                </div>
              )}

              {snap.elimToast && (
                <div
                  key={`elim-${snap.elimToast.id}`}
                  className="pointer-events-none absolute bottom-[84px] left-1/2 -translate-x-1/2 bg-[#060c18]/90 border rounded-lg px-3 py-1.5 text-center whitespace-nowrap"
                  style={{ borderColor: snap.elimToast.accent + "88" }}
                >
                  <div className="text-[11px] font-black tracking-wider" style={{ color: snap.elimToast.accent }}>{snap.elimToast.title}</div>
                  {snap.elimToast.subtitle && <div className="text-[10px] text-slate-300">{snap.elimToast.subtitle}</div>}
                </div>
              )}

              {/* Ready Killstreak Floating Call-In */}
              {snap.readyStreak && (
                <button
                  onClick={() => engine?.triggerKillstreak()}
                  className="absolute bottom-[74px] right-3 min-h-[42px] px-3 rounded-lg border-2 font-black text-xs uppercase tracking-wider shadow-lg whitespace-nowrap"
                  style={{
                    borderColor: KILLSTREAK_META[snap.readyStreak].accent,
                    backgroundColor: "#0a1220ee",
                    color: KILLSTREAK_META[snap.readyStreak].accent,
                  }}
                >
                  Call {KILLSTREAK_META[snap.readyStreak].short}
                </button>
              )}

              {/* Bottom Thumb Controls */}
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-2">
                <button
                  onClick={() => engine?.triggerSignature()}
                  disabled={snap.signatureCd > 0}
                  className={`flex-1 min-h-[46px] rounded-lg border font-bold text-xs whitespace-nowrap transition ${
                    snap.signatureCd > 0
                      ? "border-white/10 bg-[#070d18]/75 text-slate-500"
                      : "border-sky-400/70 bg-sky-950/80 text-sky-200 active:scale-95"
                  }`}
                >
                  {snap.signatureCd > 0 ? `${snap.signatureShort} ${snap.signatureCd.toFixed(1)}s` : snap.signatureShort}
                </button>
                <button
                  onClick={() => engine?.triggerOverbreak()}
                  disabled={snap.overbreakCharge < 1 || snap.overbreakActive}
                  className={`flex-1 min-h-[46px] rounded-lg border font-bold text-xs whitespace-nowrap transition ${
                    snap.overbreakCharge >= 1 && !snap.overbreakActive
                      ? "border-amber-300 bg-amber-500/25 text-amber-100 active:scale-95"
                      : "border-white/10 bg-[#070d18]/75 text-slate-400"
                  }`}
                >
                  {snap.overbreakActive
                    ? `BREAK ${snap.overbreakTimeLeft.toFixed(0)}s`
                    : snap.overbreakCharge >= 1
                      ? "BREAK!"
                      : `BRK ${Math.round(snap.overbreakCharge * 100)}%`}
                </button>
                <button
                  onClick={() => engine?.triggerVent()}
                  className={`flex-[1.2] min-h-[46px] rounded-lg border font-black text-xs uppercase tracking-wider whitespace-nowrap transition active:scale-95 ${
                    snap.inSuperZone
                      ? "border-amber-200 bg-amber-400 text-slate-950"
                      : snap.inRedline
                        ? "border-amber-300 bg-amber-500/80 text-slate-950"
                        : "border-white/20 bg-white/10 text-white"
                  }`}
                >
                  {snap.inSuperZone ? "SUPER VENT" : snap.inRedline ? "VENT!" : "Vent"}
                </button>
              </div>
            </>
          )}

          {/* Title Hub Overlay */}
          {snap && snap.phase === "title" && (
            <div className="absolute inset-0 bg-[#050a14]/78 backdrop-blur-xs flex flex-col p-4 overflow-y-auto">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
                <div>
                  <h1
                    onClick={handleSecretTap}
                    className="text-2xl font-black tracking-tight bg-gradient-to-r from-white via-sky-200 to-amber-200 bg-clip-text text-transparent leading-none select-none cursor-default"
                  >
                    KEELBREAK
                  </h1>
                  <p className="text-[11px] text-slate-400 mt-1">Tactical Space Shooter · 5 Sectors · 3 Modes</p>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-bold" style={{ color: snap.division.color }}>
                    {snap.division.name}
                  </div>
                  <div className="text-[10px] text-slate-400 tabular-nums">
                    R{snap.pilotRank} · {snap.stats.metaScrap} CR · {snap.stats.alloy} Alloy
                  </div>
                </div>
              </div>

              {/* Hub Tabs */}
              <div className="grid grid-cols-4 gap-1 mt-3 bg-white/[0.04] p-1 rounded-lg border border-white/10">
                {(["play", "loadout", "forge", "rank"] as HubTab[]).map((t) => (
                  <button
                    key={`tab-${t}`}
                    onClick={() => setHubTab(t)}
                    className={`min-h-[36px] rounded-md text-xs font-bold capitalize whitespace-nowrap transition ${
                      hubTab === t ? "bg-sky-500/25 text-sky-200 border border-sky-400/50" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {hubTab === "play" && (
                <div className="mt-3 flex-1 flex flex-col gap-3">
                  {/* Modes */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {GAME_MODES.map((m) => (
                      <button
                        key={`mode-${m.id}`}
                        onClick={() => engine?.setMode(m.id)}
                        className={`rounded-lg border p-2 text-left transition ${
                          snap.mode === m.id
                            ? "border-sky-400 bg-sky-950/60 text-white"
                            : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]"
                        }`}
                      >
                        <div className="text-[11px] font-bold leading-tight">{m.name}</div>
                        <div className="text-[9px] text-amber-300 mt-0.5">{m.tag}</div>
                      </button>
                    ))}
                  </div>

                  {/* 4 Hull Selector */}
                  <div className="grid grid-cols-2 gap-2">
                    {HULL_LIST.map((h) => {
                      const active = snap.selectedHullId === h.id;
                      return (
                        <button
                          key={`hull-${h.id}`}
                          onClick={() => engine?.selectHull(h.id)}
                          className={`rounded-lg border p-2.5 text-left transition ${
                            active
                              ? "border-sky-400 bg-sky-950/50"
                              : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <HullEmblem hullId={h.id} skinId={snap.stats.equippedSkin} size={30} />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white leading-none">{h.name}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{h.classLabel}</div>
                            </div>
                          </div>
                          <div className="text-[10px] text-sky-300 mt-1.5 font-semibold">{h.signatureName}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-auto space-y-2 pt-2">
                    <button
                      onClick={() => engine?.startRun()}
                      className="w-full min-h-[48px] rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-sm uppercase tracking-wider shadow-lg transition active:scale-[0.98]"
                    >
                      Launch {GAME_MODES.find((m) => m.id === snap.mode)?.name}
                    </button>
                    <div className="flex items-center gap-2">
                      {!isStandalone && (
                        <button
                          onClick={openExport}
                          className="flex-1 min-h-[40px] rounded-lg border border-white/15 bg-white/[0.05] text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap"
                        >
                          Download HTML
                        </button>
                      )}
                      <button
                        onClick={() => engine?.toggleSfx()}
                        className="min-h-[40px] px-3 rounded-lg border border-white/15 bg-white/[0.05] text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap"
                      >
                        SFX {snap.stats.sfxEnabled ? "On" : "Off"}
                      </button>
                      <button
                        onClick={() => engine?.toggleMusic()}
                        className="min-h-[40px] px-2.5 rounded-lg border border-white/15 bg-white/[0.05] text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap"
                      >
                        BGM {snap.stats.musicEnabled ? "On" : "Off"}
                      </button>
                      <button
                        onClick={() => engine?.toggleComms()}
                        className={`min-h-[40px] px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                          snap.stats.commsEnabled
                            ? "border-sky-400/50 bg-sky-950/50 text-sky-200"
                            : "border-white/15 bg-white/[0.05] text-slate-400"
                        }`}
                      >
                        VO {snap.stats.commsEnabled ? "On" : "Off"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {hubTab === "loadout" && (
                <div className="mt-3 flex-1 space-y-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-2">Ship Skins</div>
                    <div className="grid grid-cols-2 gap-2">
                      {SKINS.map((sk) => {
                        const unlocked = snap.stats.unlockedSkins.includes(sk.id);
                        const equipped = snap.stats.equippedSkin === sk.id;
                        return (
                          <button
                            key={`skin-${sk.id}`}
                            disabled={!unlocked}
                            onClick={() => engine?.equipSkin(sk.id)}
                            className={`rounded-lg border p-2 text-left transition ${
                              equipped
                                ? "border-amber-300 bg-amber-950/40"
                                : unlocked
                                  ? "border-white/15 bg-white/[0.04] hover:bg-white/[0.08]"
                                  : "border-white/10 bg-black/30 opacity-60"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <HullEmblem hullId={snap.selectedHullId} skinId={sk.id} size={26} />
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-white truncate">{sk.name}</div>
                                <div className="text-[9px] text-slate-400 truncate">
                                  {equipped ? "Equipped" : unlocked ? "Tap to equip" : sk.unlockHint}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-2">Tactical Perk</div>
                    <div className="grid grid-cols-2 gap-2">
                      {PERKS.map((pk) => {
                        const active = snap.stats.activePerk === pk.id;
                        return (
                          <button
                            key={`perk-${pk.id}`}
                            onClick={() => engine?.setPerk(pk.id)}
                            className={`rounded-lg border p-2.5 text-left transition ${
                              active ? "border-emerald-400 bg-emerald-950/45" : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                            }`}
                          >
                            <div className="text-xs font-bold text-white">{pk.name}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{pk.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {hubTab === "forge" && (
                <div className="mt-3 flex-1 space-y-4">
                  <div className="flex items-center justify-between text-xs bg-white/[0.04] rounded-lg px-3 py-2 border border-white/10">
                    <span className="text-amber-300 font-bold tabular-nums">{snap.stats.metaScrap} Scrap</span>
                    <span className="text-purple-300 font-bold tabular-nums">{snap.stats.alloy} Alloy</span>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">Forge Mods (Equip 1)</div>
                    <div className="space-y-1.5">
                      {FORGE_MODS.map((m) => {
                        const crafted = snap.stats.craftedMods.includes(m.id);
                        const equipped = snap.stats.equippedMod === m.id;
                        const canCraft = snap.stats.metaScrap >= m.scrapCost && snap.stats.alloy >= m.alloyCost;
                        return (
                          <button
                            key={`mod-${m.id}`}
                            onClick={() => engine?.craftOrEquipMod(m.id)}
                            disabled={!crafted && !canCraft}
                            className={`w-full rounded-lg border p-2 text-left flex items-center justify-between gap-2 transition ${
                              equipped
                                ? "border-purple-400 bg-purple-950/45"
                                : crafted
                                  ? "border-white/20 bg-white/[0.05] hover:bg-white/[0.09]"
                                  : canCraft
                                    ? "border-amber-400/50 bg-amber-950/30 hover:bg-amber-950/45"
                                    : "border-white/10 bg-black/25 opacity-60"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white">{m.name}</div>
                              <div className="text-[10px] text-slate-400">{m.desc}</div>
                            </div>
                            <div className="text-[10px] font-bold shrink-0 text-right tabular-nums">
                              {equipped ? (
                                <span className="text-purple-300">ACTIVE</span>
                              ) : crafted ? (
                                <span className="text-sky-300">EQUIP</span>
                              ) : (
                                <span className="text-amber-300">{m.scrapCost} CR · {m.alloyCost} Al</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">Permanent Hangar</div>
                    <div className="space-y-1.5">
                      {HANGAR_UPGRADES.map((u) => {
                        const lvl = snap.stats.hangar[u.id] || 0;
                        const max = lvl >= u.maxLevel;
                        const cost = getHangarCost(u, lvl);
                        return (
                          <button
                            key={`hangar-${u.id}`}
                            disabled={max || snap.stats.metaScrap < cost}
                            onClick={() => engine?.buyHangarUpgrade(u.id)}
                            className="w-full rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] disabled:opacity-55 p-2 flex items-center justify-between gap-2 text-left"
                          >
                            <div>
                              <div className="text-xs font-bold text-white">{u.name} <span className="text-slate-400 font-normal">Lv {lvl}/{u.maxLevel}</span></div>
                              <div className="text-[10px] text-slate-400">{u.desc}</div>
                            </div>
                            <div className="text-[11px] font-bold text-amber-300 tabular-nums whitespace-nowrap">
                              {max ? "MAX" : `${cost} CR`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {hubTab === "rank" && (
                <div className="mt-3 flex-1 space-y-3">
                  <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold" style={{ color: snap.division.color }}>{snap.division.name} Division</span>
                      <span className="text-slate-300 tabular-nums">{snap.stats.rp} RP</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full" style={{ width: `${Math.round(snap.division.pct * 100)}%`, backgroundColor: snap.division.color }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                      <span>Pilot Rank {snap.pilotRank}</span>
                      <span className="tabular-nums">{Math.round(snap.rankXpPct * 100)}% to R{snap.pilotRank + 1}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-sky-400" style={{ width: `${Math.round(snap.rankXpPct * 100)}%` }} />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <div className="text-[9px] text-slate-400 uppercase">Campaign</div>
                      <div className="text-xs font-bold text-white tabular-nums mt-0.5">{snap.stats.bestScore.toLocaleString()}</div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <div className="text-[9px] text-slate-400 uppercase">Heist</div>
                      <div className="text-xs font-bold text-amber-300 tabular-nums mt-0.5">{snap.stats.bestHeist.toLocaleString()}</div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <div className="text-[9px] text-slate-400 uppercase">Gauntlet</div>
                      <div className="text-xs font-bold text-rose-300 tabular-nums mt-0.5">{snap.stats.bestGauntlet.toLocaleString()}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 flex justify-between">
                      <span className="text-slate-400">Kills</span>
                      <span className="font-bold tabular-nums">{snap.stats.totalKills}</span>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 flex justify-between">
                      <span className="text-slate-400">Victories</span>
                      <span className="font-bold text-emerald-300 tabular-nums">{snap.stats.victories}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-purple-300 font-bold">Secret Anomalies</span>
                      <span className="text-[10px] text-slate-400 tabular-nums">{snap.stats.secretsCleared} cleared</span>
                    </div>
                    {SECRET_LEVEL_LIST.map((sec) => {
                      const found = snap.stats.discoveredSecrets.includes(sec.id);
                      return (
                        <div key={`rank-sec-${sec.id}`} className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                          <span className={found ? "font-bold" : "text-slate-400"} style={found ? { color: sec.accent } : undefined}>
                            {found ? sec.name : "???"}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate">{sec.unlockHint}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Sector Progress</div>
                    <div className="grid grid-cols-5 gap-1">
                      {SECTORS.map((s) => {
                        const unlocked = snap.stats.bestWave >= s.levelStart;
                        return (
                          <div
                            key={`rank-sec-${s.id}`}
                            className={`rounded-md border px-1 py-1.5 text-center ${
                              unlocked ? "border-sky-400/50 bg-sky-950/45 text-sky-200" : "border-white/10 bg-white/[0.02] text-slate-500"
                            }`}
                            title={`${s.name} (L${s.levelStart}-${s.levelEnd})`}
                          >
                            <div className="text-[9px] font-black tabular-nums">L{s.levelStart}</div>
                            <div className="text-[8px] truncate mt-0.5">{s.name.split(" ")[0]}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-sky-300 font-bold">Fleet Bestiary</span>
                      <span className="text-[10px] text-slate-400 tabular-nums">10 Tiers</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {COMBAT_ENEMY_ORDER.map((kind) => {
                        const spec = ENEMY_TIER_SPECS[kind];
                        const seen = snap.stats.bestWave >= spec.unlockLevel;
                        return (
                          <div
                            key={`bestiary-${kind}`}
                            className={`rounded-lg border px-2 py-1.5 ${
                              seen ? "border-white/10 bg-white/[0.03]" : "border-white/5 bg-white/[0.015] opacity-65"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold truncate" style={{ color: seen ? spec.accent : "#94a3b8" }}>
                                T{spec.tier} · {seen ? spec.name : "Classified"}
                              </span>
                              <span className="text-[9px] text-slate-500 tabular-nums shrink-0">L{spec.unlockLevel}</span>
                            </div>
                            <div className="text-[9px] text-slate-400 tabular-nums mt-0.5">
                              {seen ? `HP ${spec.baseHp} · SHD ${spec.baseShield} · ARM ${Math.round(spec.armor * 100)}%` : "Reach level to scan"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Active Bounties</div>
                    {snap.stats.bounties.map((b) => (
                      <div key={`rank-bounty-${b.id}`} className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className={b.completed ? "text-emerald-300 line-through" : "text-slate-200"}>{b.title}</span>
                          <span className="text-amber-300 font-bold tabular-nums">+{b.rewardScrap}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">{b.progress}/{b.target}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Salvage Bay Upgrade Overlay */}
          {snap && snap.phase === "upgrade" && (
            <div className="absolute inset-0 bg-[#050a14]/88 backdrop-blur-xs p-4 flex flex-col justify-center gap-3">
              <div className="text-center">
                <div className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">Salvage Bay · {snap.salvage} CR</div>
                <h2 className="text-xl font-black text-white mt-0.5">Select System Upgrade</h2>
              </div>
              <div className="space-y-2">
                {snap.bayChoices.length > 0 ? (
                  snap.bayChoices.map((u) => {
                    const cur = snap.upgrades[u.id] || 0;
                    return (
                      <button
                        key={`bay-${u.id}`}
                        onClick={() => engine?.pickUpgrade(u.id)}
                        className={`w-full rounded-xl border p-3 text-left transition hover:brightness-110 active:scale-[0.98] ${TIER_BORDER[u.tier]}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{u.name}</span>
                          <span className={`text-[10px] font-bold uppercase ${TIER_TEXT[u.tier]}`}>
                            {u.tier} · {cur + 1}/{u.maxStacks}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1">{u.desc}</p>
                      </button>
                    );
                  })
                ) : (
                  <>
                    <div className="text-center text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      All Systems Maxed · Choose Overclock Tuning
                    </div>
                    {snap.overclockOptions.map((opt) => (
                      <button
                        key={`bay-oc-${opt.id}`}
                        onClick={() => engine?.pickOverclock(opt.id)}
                        className="w-full rounded-xl border border-amber-300/60 bg-amber-950/45 p-3 text-left transition hover:brightness-110 active:scale-[0.98]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-amber-100">{opt.name}</span>
                          <span className="text-[10px] font-bold uppercase text-amber-300">Overclock</span>
                        </div>
                        <p className="text-[11px] text-slate-200 mt-1">{opt.desc}</p>
                      </button>
                    ))}
                  </>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => engine?.repairInBay()}
                  disabled={snap.salvage < snap.repairCost || snap.hp >= snap.maxHp}
                  className="min-h-[42px] rounded-lg border border-emerald-400/50 bg-emerald-950/50 text-xs font-bold text-emerald-200 disabled:opacity-45"
                >
                  Repair 30% ({snap.repairCost} CR)
                </button>
                <button
                  onClick={() => engine?.rerollBay()}
                  disabled={snap.salvage < snap.rerollCost}
                  className="min-h-[42px] rounded-lg border border-white/20 bg-white/10 text-xs font-bold text-white disabled:opacity-45"
                >
                  Reroll ({snap.rerollCost} CR)
                </button>
              </div>
              {snap.pendingSecretId && (
                <button
                  onClick={() => engine?.enterPendingSecret()}
                  className="w-full min-h-[44px] rounded-xl border border-purple-300/70 bg-purple-900/55 text-xs font-black uppercase tracking-wider text-purple-100 hover:bg-purple-800/65"
                >
                  Enter Secret Rift: {snap.pendingSecretName}
                </button>
              )}
            </div>
          )}

          {/* Pause Overlay */}
          {snap && snap.phase === "pause" && (
            <div className="absolute inset-0 bg-[#050a14]/86 backdrop-blur-xs p-5 flex flex-col justify-center gap-3">
              <h2
                onClick={handleSecretTap}
                className="text-xl font-black text-center text-white select-none cursor-default"
              >
                Paused
              </h2>
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Sound Effects</span>
                  <button onClick={() => engine?.toggleSfx()} className="px-3 py-1 rounded bg-white/10 font-bold">{snap.stats.sfxEnabled ? "ON" : "OFF"}</button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Music</span>
                  <button onClick={() => engine?.toggleMusic()} className="px-3 py-1 rounded bg-white/10 font-bold">{snap.stats.musicEnabled ? "ON" : "OFF"}</button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Commander Voice</span>
                  <button onClick={() => engine?.toggleComms()} className="px-3 py-1 rounded bg-white/10 font-bold">{snap.stats.commsEnabled ? "ON" : "OFF"}</button>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-300">Volume</span>
                  <input type="range" min={0} max={1} step={0.05} value={snap.stats.volume} onChange={(e) => engine?.setVolume(Number(e.target.value))} className="flex-1 accent-sky-400" />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-300">Drag Sens</span>
                  <input type="range" min={0.8} max={2.2} step={0.05} value={snap.stats.sensitivity} onChange={(e) => engine?.setSensitivity(Number(e.target.value))} className="flex-1 accent-sky-400" />
                </div>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <button onClick={() => engine?.toggleReducedShake()} className={`py-1.5 rounded border text-[10px] font-bold ${snap.stats.reducedShake ? "border-sky-400 bg-sky-950/60 text-sky-200" : "border-white/10 text-slate-400"}`}>Low Shake</button>
                  <button onClick={() => engine?.toggleHighContrast()} className={`py-1.5 rounded border text-[10px] font-bold ${snap.stats.highContrast ? "border-sky-400 bg-sky-950/60 text-sky-200" : "border-white/10 text-slate-400"}`}>Hi-Contrast</button>
                  <button onClick={() => engine?.toggleAutoVent()} className={`py-1.5 rounded border text-[10px] font-bold ${snap.stats.autoVent ? "border-amber-400 bg-amber-950/60 text-amber-200" : "border-white/10 text-slate-400"}`}>Auto-Vent</button>
                </div>
                {(auditUnlocked || snap.immortalMode) && (
                  <div className="grid grid-cols-2 gap-1.5 pt-2 mt-1 border-t border-amber-400/20">
                    <button
                      onClick={() => engine?.toggleImmortal()}
                      className={`py-1.5 rounded border text-[10px] font-black uppercase ${snap.immortalMode ? "border-amber-400 bg-amber-950/70 text-amber-200" : "border-white/15 bg-white/5 text-slate-300"}`}
                    >
                      Immortal: {snap.immortalMode ? "ON" : "OFF"}
                    </button>
                    <button
                      onClick={() => engine?.auditSkipLevel()}
                      disabled={!snap.immortalMode}
                      className={`py-1.5 rounded border text-[10px] font-black uppercase ${snap.immortalMode ? "border-emerald-400/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/60" : "border-white/10 text-slate-600 cursor-not-allowed"}`}
                    >
                      Skip Level →
                    </button>
                  </div>
                )}
              </div>
              <button onClick={() => engine?.togglePause()} className="min-h-[46px] rounded-xl bg-sky-400 text-slate-950 font-black text-sm uppercase">Resume</button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => engine?.startRun()} className="min-h-[42px] rounded-lg border border-white/15 bg-white/10 text-xs font-bold">Restart</button>
                <button onClick={() => engine?.returnToTitle()} className="min-h-[42px] rounded-lg border border-white/15 bg-white/10 text-xs font-bold">Hub</button>
              </div>
            </div>
          )}

          {/* Game Over / Victory After-Action Report */}
          {snap && (snap.phase === "over" || snap.phase === "victory") && (
            <div className="absolute inset-0 bg-[#050a14]/90 backdrop-blur-xs p-5 flex flex-col justify-center gap-3 overflow-y-auto">
              <div className="text-center">
                <div className={`text-[11px] font-bold uppercase tracking-widest ${snap.phase === "victory" ? "text-emerald-300" : "text-rose-400"}`}>
                  {snap.phase === "victory" ? "Mission Accomplished" : "Hull Destroyed"}
                  {snap.isNewBest ? " · New Best" : ""}
                </div>
                <h2 className="text-3xl font-black text-white tabular-nums mt-0.5">{snap.score.toLocaleString()}</h2>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2">
                  <div className="text-[9px] text-slate-400">Level</div>
                  <div className="font-bold tabular-nums">{snap.wave}</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2">
                  <div className="text-[9px] text-slate-400">Kills</div>
                  <div className="font-bold tabular-nums">{snap.kills}</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2">
                  <div className="text-[9px] text-slate-400">Vents</div>
                  <div className="font-bold text-amber-300 tabular-nums">{snap.redlineVents}</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2">
                  <div className="text-[9px] text-slate-400">Streak</div>
                  <div className="font-bold text-sky-300 tabular-nums">{snap.bestStreak}</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2">
                  <div className="text-[9px] text-slate-400">Contracts</div>
                  <div className="font-bold text-emerald-300 tabular-nums">{snap.contractsCompleted}</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2">
                  <div className="text-[9px] text-slate-400">Shields</div>
                  <div className="font-bold text-cyan-300 tabular-nums">{snap.shieldsBroken}</div>
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 flex items-center justify-between text-xs font-bold tabular-nums">
                <span className="text-amber-300">+{snap.lastRunScrap} CR</span>
                <span className="text-purple-300">+{snap.lastRunAlloy} Alloy</span>
                <span className="text-sky-300">+{snap.lastRunXp} XP</span>
                <span style={{ color: snap.division.color }}>+{snap.lastRunRpDelta} RP</span>
              </div>

              {snap.newlyUnlockedSkins.length > 0 && (
                <div className="rounded-lg border border-amber-300/50 bg-amber-950/35 px-3 py-2 text-center text-xs text-amber-200 font-bold">
                  Skin Unlocked: {snap.newlyUnlockedSkins.map((id) => getSkin(id).name).join(", ")}
                </div>
              )}

              {snap.medals.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5">
                  {snap.medals.map((m) => (
                    <div
                      key={`${snap.phase}-medal-${m.id}`}
                      className="rounded-md border px-2 py-1 text-[10px] font-bold"
                      style={{ borderColor: m.accent + "77", color: m.accent, backgroundColor: "#0a1220cc" }}
                    >
                      {m.title}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 pt-1">
                {snap.phase === "victory" && snap.mode === "campaign" && !snap.endless && (
                  <button
                    onClick={() => engine?.continueEndless()}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider"
                  >
                    Continue Endless
                  </button>
                )}
                <button
                  onClick={() => engine?.startRun()}
                  className="w-full min-h-[46px] rounded-xl bg-sky-400 text-slate-950 font-black text-sm uppercase tracking-wider"
                >
                  Deploy Again (R)
                </button>
                <button
                  onClick={() => engine?.returnToTitle()}
                  className="w-full min-h-[42px] rounded-lg border border-white/15 bg-white/10 text-xs font-bold text-white"
                >
                  Return to Hub
                </button>
              </div>
            </div>
          )}

          {/* Standalone Export Modal */}
          {exportOpen && (
            <div className="absolute inset-0 bg-[#050a14]/94 backdrop-blur-sm p-4 flex flex-col gap-3 z-50">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white">Offline HTML Export</h3>
                <button onClick={() => setExportOpen(false)} className="px-2.5 py-1 rounded border border-white/15 text-xs text-slate-300">Close</button>
              </div>
              <p className="text-xs text-slate-300">{exportStatus}</p>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={shareBundle} className="min-h-[40px] rounded-lg bg-sky-400 text-slate-950 font-bold text-xs">Share / Save</button>
                <button onClick={downloadBundle} className="min-h-[40px] rounded-lg border border-white/15 bg-white/10 font-bold text-xs">Download</button>
                <button onClick={copyBundleLink} className="min-h-[40px] rounded-lg border border-white/15 bg-white/10 font-bold text-xs">Copy Link</button>
                <button onClick={copyRawHtml} className="min-h-[40px] rounded-lg border border-white/15 bg-white/10 font-bold text-xs">Copy HTML</button>
              </div>
              <textarea
                readOnly
                value={exportHtml ? exportHtml.slice(0, 6000) + (exportHtml.length > 6000 ? "\n... (truncated preview)" : "") : ""}
                className="flex-1 rounded-lg bg-black/50 border border-white/10 p-2 text-[10px] font-mono text-slate-300 resize-none"
              />
            </div>
          )}
        </main>

        {/* Desktop Right Rail */}
        {snap && (
          <aside className="hidden lg:flex flex-col w-[260px] shrink-0 rounded-xl border border-white/10 bg-[#08111f]/90 p-4 gap-4 overflow-y-auto">
            <div className="pb-3 border-b border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Objective</div>
              <div className="text-xs font-bold text-white mt-1">{snap.objective}</div>
              <div className="text-[11px] text-amber-300 mt-1">{snap.modifierName} · <span className="text-slate-400">{snap.modifierHint}</span></div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[10px] text-slate-400">Kills</div>
                <div className="text-sm font-bold tabular-nums">{snap.kills}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[10px] text-slate-400">Grazes</div>
                <div className="text-sm font-bold text-sky-300 tabular-nums">{snap.grazes}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[10px] text-slate-400">Redlines</div>
                <div className="text-sm font-bold text-amber-300 tabular-nums">{snap.redlineVents}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[10px] text-slate-400">Streak</div>
                <div className="text-sm font-bold text-emerald-300 tabular-nums">{snap.killstreakCount}/{snap.nextStreakAt}</div>
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Installed Systems</div>
              {installedList.length === 0 ? (
                <div className="text-[11px] text-slate-500">Clear a level to pick upgrades.</div>
              ) : (
                installedList.map(({ cfg, n }) =>
                  cfg ? (
                    <div key={`inst-${cfg.id}`} className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-200">{cfg.name}</span>
                      <span className={`font-bold tabular-nums ${TIER_TEXT[cfg.tier]}`}>Lv {n}</span>
                    </div>
                  ) : null
                )
              )}
            </div>

            {snap.activeSynergies.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-purple-300 font-semibold">Synergies</div>
                {snap.activeSynergies.map((sid) => {
                  const s = SYNERGIES.find((x) => x.id === sid);
                  return s ? (
                    <div key={`syn-${sid}`} className="rounded border border-purple-400/40 bg-purple-950/35 px-2 py-1 text-[10px]">
                      <div className="font-bold text-purple-200">{s.name}</div>
                      <div className="text-slate-400">{s.desc}</div>
                    </div>
                  ) : null;
                })}
              </div>
            )}

            <div className="mt-auto pt-3 border-t border-white/10 space-y-2 text-xs">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Audio Deck</div>
              <div className="flex gap-1.5">
                <button onClick={() => engine?.toggleSfx()} className="flex-1 py-1.5 rounded border border-white/15 bg-white/5 text-[11px] font-bold">
                  SFX {snap.stats.sfxEnabled ? "On" : "Off"}
                </button>
                <button onClick={() => engine?.toggleMusic()} className="flex-1 py-1.5 rounded border border-white/15 bg-white/5 text-[11px] font-bold">
                  BGM {snap.stats.musicEnabled ? "On" : "Off"}
                </button>
                <button onClick={() => engine?.toggleComms()} className="flex-1 py-1.5 rounded border border-white/15 bg-white/5 text-[11px] font-bold">
                  VO {snap.stats.commsEnabled ? "On" : "Off"}
                </button>
              </div>
              <button
                onClick={() => engine?.replayBriefing()}
                className="w-full py-1.5 rounded border border-sky-400/40 bg-sky-950/40 text-[11px] font-bold text-sky-200 hover:bg-sky-900/50"
              >
                Replay Commander Brief
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={snap.stats.volume}
                onChange={(e) => engine?.setVolume(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

export default App;
