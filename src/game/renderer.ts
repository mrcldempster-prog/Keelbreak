import { getHull, resolveHullColors } from "./data";
import {
  Asteroid,
  Enemy,
  EnemyBullet,
  FloatingText,
  HazardZone,
  Hitmarker,
  HomingMissile,
  HotZone,
  LightningArc,
  OrbitalStrike,
  Particle,
  Pickup,
  PlayerBullet,
  PlayerState,
  SecretLevelConfig,
  SecretPortal,
  SectorConfig,
  Shockwave,
  SkinId,
  SlagShard,
  SpinOffDebris,
  Star,
  UpgradeTier,
  Wreckage,
} from "./types";

export interface RenderContextState {
  width: number;
  height: number;
  time: number;
  sector: SectorConfig;
  sectorIndex: number;
  shakeX: number;
  shakeY: number;
  flashAlpha: number;
  flashColor: string;
  showTitleShip: boolean;
  equippedSkin: SkinId;
  stars: Star[];
  wreckage: Wreckage[];
  hazards: HazardZone[];
  asteroids: Asteroid[];
  pickups: Pickup[];
  enemies: Enemy[];
  playerBullets: PlayerBullet[];
  enemyBullets: EnemyBullet[];
  slagShards: SlagShard[];
  missiles: HomingMissile[];
  lightningArcs: LightningArc[];
  particles: Particle[];
  shockwaves: Shockwave[];
  texts: FloatingText[];
  hitmarkers: Hitmarker[];
  orbitalStrikes: OrbitalStrike[];
  hotZone: HotZone;
  uavActive: boolean;
  wingmanActive: boolean;
  overbreakCharge: number;
  overbreakActive: boolean;
  powerBoostActive: boolean;
  combo: number;
  nearBullet: boolean;
  showVentHint: boolean;
  highContrast: boolean;
  player: PlayerState;
  secretLevel: SecretLevelConfig | null;
  secretPortal: SecretPortal | null;
  spinOffs: SpinOffDebris[];
  playerDying: boolean;
  playerSpinAngle: number;
  warpTransition: number;
  levelIntroPct: number;
  levelClearing: boolean;
  bossAlertTimer: number;
}

const RARITY_COLOR: Record<UpgradeTier, string> = {
  common: "#94a3b8",
  rare: "#38bdf8",
  epic: "#c084fc",
  legendary: "#ffd166",
};

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export class KeelbreakRenderer {
  private bgCache: HTMLCanvasElement | null = null;
  private bgCacheKey = "";

  private ensureBackdrop(
    width: number,
    height: number,
    sector: SectorConfig,
    sectorIndex: number,
    secretLevel: SecretLevelConfig | null
  ): HTMLCanvasElement {
    const idKey = secretLevel ? `secret_${secretLevel.id}` : `${sector.id}_${sectorIndex}`;
    const key = `${Math.round(width)}x${Math.round(height)}_${idKey}`;
    if (this.bgCache && this.bgCacheKey === key) return this.bgCache;

    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(width));
    off.height = Math.max(1, Math.round(height));
    const c = off.getContext("2d");
    if (!c) return off;

    // Deep atmospheric gradient
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, secretLevel ? secretLevel.bgTop : sector.bgTop);
    sky.addColorStop(1, secretLevel ? secretLevel.bgBottom : sector.bgBottom);
    c.fillStyle = sky;
    c.fillRect(0, 0, width, height);

    // Subtle diagonal nebula blooms
    const nebA = c.createRadialGradient(width * 0.22, height * 0.24, 12, width * 0.22, height * 0.24, Math.max(width, height) * 0.6);
    nebA.addColorStop(0, secretLevel ? secretLevel.nebulaA : sector.nebulaA);
    nebA.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = nebA;
    c.fillRect(0, 0, width, height);

    const nebB = c.createRadialGradient(width * 0.82, height * 0.62, 18, width * 0.82, height * 0.62, Math.max(width, height) * 0.56);
    nebB.addColorStop(0, secretLevel ? secretLevel.nebulaB : sector.nebulaB);
    nebB.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = nebB;
    c.fillRect(0, 0, width, height);

    // Distinct sector or secret celestial landmark
    c.save();
    const lx = width * (sectorIndex % 2 === 0 ? 0.76 : 0.24);
    const ly = height * 0.21;
    const lr = Math.min(width, height) * 0.14;

    if (secretLevel?.id === "null_sector") {
      // Golden vault prism monument
      c.translate(width * 0.5, height * 0.2);
      c.strokeStyle = "rgba(255, 209, 102, 0.32)";
      c.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 8);
        c.strokeRect(-lr * (0.65 + i * 0.25), -lr * (0.65 + i * 0.25), lr * (1.3 + i * 0.5), lr * (1.3 + i * 0.5));
      }
    } else if (secretLevel?.id === "eclipse_core") {
      // Blood-gold total eclipse
      const glow = c.createRadialGradient(width * 0.5, height * 0.19, lr * 0.5, width * 0.5, height * 0.19, lr * 2.4);
      glow.addColorStop(0, "rgba(253, 224, 71, 0.5)");
      glow.addColorStop(0.38, "rgba(251, 113, 133, 0.28)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = glow;
      c.beginPath();
      c.arc(width * 0.5, height * 0.19, lr * 2.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#0b0206";
      c.beginPath();
      c.arc(width * 0.5, height * 0.19, lr * 0.78, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(253, 224, 71, 0.65)";
      c.lineWidth = 2.5;
      c.stroke();
    } else if (secretLevel?.id === "mirror_rift") {
      // Prismatic shattered mirror rings
      c.translate(width * 0.5, height * 0.22);
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        c.fillStyle = i % 2 === 0 ? "rgba(192, 132, 252, 0.14)" : "rgba(56, 189, 248, 0.12)";
        c.beginPath();
        c.moveTo(0, -lr * 0.35);
        c.lineTo(lr * 0.9, -lr * 1.1);
        c.lineTo(lr * 0.5, lr * 0.15);
        c.closePath();
        c.fill();
      }
    } else if (sector.id === "drift") {
      // Ringed gas giant
      const pGrad = c.createRadialGradient(lx - lr * 0.3, ly - lr * 0.3, lr * 0.15, lx, ly, lr);
      pGrad.addColorStop(0, "rgba(116, 182, 224, 0.34)");
      pGrad.addColorStop(0.65, "rgba(32, 72, 118, 0.28)");
      pGrad.addColorStop(1, "rgba(8, 16, 30, 0.05)");
      c.fillStyle = pGrad;
      c.beginPath();
      c.arc(lx, ly, lr, 0, Math.PI * 2);
      c.fill();
      c.translate(lx, ly);
      c.rotate(-0.34);
      c.strokeStyle = "rgba(165, 220, 255, 0.22)";
      c.lineWidth = Math.max(3, lr * 0.16);
      c.beginPath();
      c.ellipse(0, 0, lr * 1.9, lr * 0.34, 0, 0.12, Math.PI - 0.12);
      c.stroke();
      c.strokeStyle = "rgba(112, 178, 224, 0.14)";
      c.lineWidth = Math.max(1.5, lr * 0.07);
      c.beginPath();
      c.ellipse(0, 0, lr * 2.25, lr * 0.42, 0, 0.1, Math.PI - 0.1);
      c.stroke();
    } else if (sector.id === "storm") {
      // Ion Storm aurora ribbons
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        const baseY = height * (0.14 + i * 0.09);
        c.moveTo(0, baseY);
        for (let x = 0; x <= width; x += width / 8) {
          c.lineTo(x, baseY + Math.sin(x * 0.008 + i * 1.7) * 28);
        }
        c.strokeStyle = `rgba(96, 178, 255, ${0.09 - i * 0.015})`;
        c.lineWidth = 22 - i * 3;
        c.stroke();
      }
    } else if (sector.id === "graveyard") {
      // Shattered orbital megastructure ring
      c.translate(width * 0.5, height * 0.18);
      c.rotate(0.18);
      c.strokeStyle = "rgba(218, 152, 108, 0.14)";
      c.lineWidth = 10;
      c.setLineDash([42, 18, 14, 14]);
      c.beginPath();
      c.ellipse(0, 0, width * 0.52, height * 0.11, 0, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    } else if (sector.id === "rift") {
      // Gravitational lensing black hole
      const glow = c.createRadialGradient(lx, ly, lr * 0.45, lx, ly, lr * 1.85);
      glow.addColorStop(0, "rgba(196, 132, 252, 0.42)");
      glow.addColorStop(0.45, "rgba(126, 58, 242, 0.18)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = glow;
      c.beginPath();
      c.arc(lx, ly, lr * 1.85, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#04020a";
      c.beginPath();
      c.arc(lx, ly, lr * 0.58, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(232, 186, 255, 0.45)";
      c.lineWidth = 2.5;
      c.stroke();
    } else {
      // Solaris Citadel blazing corona
      const corona = c.createRadialGradient(width * 0.5, -lr * 0.25, lr * 0.3, width * 0.5, -lr * 0.25, Math.max(width, height) * 0.5);
      corona.addColorStop(0, "rgba(255, 206, 112, 0.38)");
      corona.addColorStop(0.32, "rgba(238, 92, 62, 0.18)");
      corona.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = corona;
      c.fillRect(0, 0, width, height);
    }
    c.restore();

    // Very subtle tactical scanline grid
    c.strokeStyle = "rgba(255,255,255,0.022)";
    c.lineWidth = 1;
    const step = 64;
    for (let x = step; x < width; x += step) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, height);
      c.stroke();
    }
    for (let y = step; y < height; y += step) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(width, y);
      c.stroke();
    }

    this.bgCache = off;
    this.bgCacheKey = key;
    return off;
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const { width, height, time } = state;
    ctx.save();
    ctx.translate(state.shakeX, state.shakeY);

    // 1. Cached atmospheric backdrop
    const bg = this.ensureBackdrop(width, height, state.sector, state.sectorIndex, state.secretLevel);
    ctx.drawImage(bg, 0, 0);

    // 2. Twinkling 3-layer starfield
    for (const s of state.stars) {
      const tw = 0.65 + 0.35 * Math.sin(time * (1.8 + s.layer * 0.9) + s.twinklePhase);
      ctx.globalAlpha = (0.35 + s.layer * 0.28) * tw;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2);
      ctx.fill();
      if (state.overbreakActive && s.layer === 2) {
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = s.tint;
        ctx.lineWidth = s.s * 0.8;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, s.y - 16);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // 2b. Animated Cover Scene (title screen live cinematics)
    if (state.showTitleShip) {
      this.drawCoverCinematics(ctx, width, height, time, state.player.x, state.player.y);
    }

    // 3. Drifting wreckage silhouettes
    for (const w of state.wreckage) {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.rot);
      ctx.globalAlpha = w.alpha;
      ctx.fillStyle = "#162030";
      ctx.strokeStyle = "rgba(180, 200, 225, 0.2)";
      ctx.lineWidth = 1;
      if (w.kind === "ring") {
        ctx.beginPath();
        ctx.arc(0, 0, w.w * 0.5, 0, Math.PI * 1.4);
        ctx.lineWidth = Math.max(4, w.h * 0.25);
        ctx.stroke();
      } else if (w.kind === "hulk") {
        ctx.beginPath();
        ctx.moveTo(0, -w.h * 0.6);
        ctx.lineTo(w.w * 0.45, w.h * 0.1);
        ctx.lineTo(w.w * 0.25, w.h * 0.55);
        ctx.lineTo(-w.w * 0.35, w.h * 0.4);
        ctx.lineTo(-w.w * 0.48, -w.h * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-w.w / 2, -w.h / 2, w.w, w.h);
        ctx.strokeRect(-w.w / 2, -w.h / 2, w.w, w.h);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 4. Shrinking Hot-Zone Ring (Heist Rush & special surges)
    if (state.hotZone.active) {
      const hz = state.hotZone;
      ctx.save();
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
      ctx.fillStyle = hz.playerInside ? "rgba(75, 227, 168, 0.06)" : "rgba(255, 196, 84, 0.05)";
      ctx.fill();
      ctx.strokeStyle = hz.playerInside ? "rgba(75, 227, 168, 0.68)" : "rgba(255, 196, 84, 0.6)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -time * 28;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = hz.playerInside ? "#4be3a8" : "#ffd166";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(hz.playerInside ? "HOT-ZONE ×1.5 ACTIVE" : "HOT-ZONE +50%", hz.x, Math.max(20, hz.y - hz.r - 8));
      ctx.restore();
    }

    // 5. Sector Hazards (Ion Storm lightning & Void Rifts)
    for (const h of state.hazards) {
      ctx.save();
      if (h.kind === "ionBolt") {
        if (h.telegraph > 0) {
          const p = 1 - h.telegraph / Math.max(0.01, h.maxTelegraph);
          ctx.fillStyle = `rgba(96, 188, 255, ${0.06 + p * 0.14})`;
          ctx.fillRect(h.x - h.w / 2, 0, h.w, height);
          ctx.strokeStyle = `rgba(145, 224, 255, ${0.35 + p * 0.45})`;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(h.x - h.w / 2, 0);
          ctx.lineTo(h.x - h.w / 2, height);
          ctx.moveTo(h.x + h.w / 2, 0);
          ctx.lineTo(h.x + h.w / 2, height);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const alpha = Math.max(0, h.active / Math.max(0.01, h.maxActive));
          const grad = ctx.createLinearGradient(h.x - h.w * 0.8, 0, h.x + h.w * 0.8, 0);
          grad.addColorStop(0, "rgba(80, 180, 255, 0)");
          grad.addColorStop(0.5, `rgba(215, 246, 255, ${alpha * 0.9})`);
          grad.addColorStop(1, "rgba(80, 180, 255, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(h.x - h.w * 0.8, 0, h.w * 1.6, height);
          ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(h.x, 0);
          for (let y = 30; y < height; y += 36) {
            ctx.lineTo(h.x + (Math.random() - 0.5) * h.w * 0.7, y);
          }
          ctx.lineTo(h.x, height);
          ctx.stroke();
        }
      } else {
        const rad = h.w * 0.5;
        if (h.telegraph > 0) {
          const p = 1 - h.telegraph / Math.max(0.01, h.maxTelegraph);
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.35 + p * 0.5})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.arc(h.x, h.y, rad * (0.65 + p * 0.35), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const alpha = Math.max(0, h.active / Math.max(0.01, h.maxActive));
          const g = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, rad);
          g.addColorStop(0, `rgba(24, 6, 42, ${alpha * 0.95})`);
          g.addColorStop(0.58, `rgba(168, 85, 247, ${alpha * 0.55})`);
          g.addColorStop(1, "rgba(168, 85, 247, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(h.x, h.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 6. UAV Recon Sonar Sweep
    if (state.uavActive && !state.showTitleShip) {
      const pulseR = ((time * 240) % Math.max(width, height)) * 0.9;
      ctx.save();
      ctx.strokeStyle = "rgba(75, 227, 168, 0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Player Laser Sight
    if (!state.showTitleShip) {
      ctx.save();
      const lGrad = ctx.createLinearGradient(state.player.x, state.player.y - 24, state.player.x, 0);
      lGrad.addColorStop(0, state.uavActive ? "rgba(75, 227, 168, 0.35)" : "rgba(99, 226, 255, 0.16)");
      lGrad.addColorStop(1, "rgba(99, 226, 255, 0)");
      ctx.strokeStyle = lGrad;
      ctx.lineWidth = state.uavActive ? 1.8 : 1;
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.moveTo(state.player.x, state.player.y - 26);
      ctx.lineTo(state.player.x, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 8. Orbital Strike Beams
    for (const st of state.orbitalStrikes) {
      ctx.save();
      if (st.telegraph > 0) {
        const pulse = 0.4 + 0.4 * Math.sin(time * 28);
        ctx.fillStyle = `rgba(255, 159, 67, ${0.12 * pulse})`;
        ctx.fillRect(st.x - st.width / 2, 0, st.width, height);
        ctx.strokeStyle = `rgba(255, 196, 84, ${0.75})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(st.x - st.width / 2, 0, st.width, height);
        ctx.setLineDash([]);
      } else {
        const a = Math.max(0, st.life / Math.max(0.01, st.maxLife));
        const bGrad = ctx.createLinearGradient(st.x - st.width * 0.7, 0, st.x + st.width * 0.7, 0);
        bGrad.addColorStop(0, "rgba(255, 140, 48, 0)");
        bGrad.addColorStop(0.28, `rgba(255, 178, 72, ${a * 0.85})`);
        bGrad.addColorStop(0.5, `rgba(255, 252, 224, ${a})`);
        bGrad.addColorStop(0.72, `rgba(255, 178, 72, ${a * 0.85})`);
        bGrad.addColorStop(1, "rgba(255, 140, 48, 0)");
        ctx.fillStyle = bGrad;
        ctx.fillRect(st.x - st.width * 0.7, 0, st.width * 1.4, height);
      }
      ctx.restore();
    }

    // 9. Asteroids & Derelicts
    for (const a of state.asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.beginPath();
      a.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      if (a.flash > 0) {
        ctx.fillStyle = "#ffffff";
      } else if (a.kind === "derelict") {
        ctx.fillStyle = "#3a3538";
      } else if (a.rich) {
        ctx.fillStyle = "#4c3b28";
      } else {
        ctx.fillStyle = "#2b3342";
      }
      ctx.fill();
      ctx.strokeStyle = a.rich ? "#ffd166" : a.kind === "derelict" ? "#a68a7a" : "#56637a";
      ctx.lineWidth = a.rich ? 2 : 1.3;
      ctx.stroke();

      for (const cr of a.craters) {
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.beginPath();
        ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (a.rich && a.flash <= 0) {
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(-a.r * 0.18, -a.r * 0.12, Math.max(2, a.r * 0.11), 0, Math.PI * 2);
        ctx.arc(a.r * 0.22, a.r * 0.14, Math.max(2, a.r * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. Pickups with Vertical Rarity Loot Beams
    for (const p of state.pickups) {
      ctx.save();
      if (p.kind === "supply" || p.kind === "alloy") {
        const beamColor = p.kind === "alloy" ? "#c084fc" : RARITY_COLOR[p.rarity || "rare"];
        const beamH = p.kind === "supply" ? 130 : 88;
        const bgGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y - beamH);
        bgGrad.addColorStop(0, beamColor + "cc");
        bgGrad.addColorStop(1, beamColor + "00");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(p.x - 5, p.y - beamH, 10, beamH);
        ctx.fillStyle = beamColor;
        ctx.fillRect(p.x - 1.2, p.y - beamH * 0.85, 2.4, beamH * 0.85);
      }

      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === "med") {
        ctx.fillStyle = "#112c22";
        ctx.strokeStyle = "#4be3a8";
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, -8, -8, 16, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#4be3a8";
        ctx.fillRect(-2, -5, 4, 10);
        ctx.fillRect(-5, -2, 10, 4);
      } else if (p.kind === "alloy") {
        ctx.fillStyle = "#2b1246";
        ctx.strokeStyle = "#d8b4fe";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3;
          const px = Math.cos(ang) * 9;
          const py = Math.sin(ang) * 9;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f3e8ff";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "supply") {
        const col = RARITY_COLOR[p.rarity || "rare"];
        ctx.fillStyle = "#171f2e";
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        drawRoundedRect(ctx, -11, -9, 22, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillRect(-11, -2, 22, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-3, -3, 6, 6);
      } else if (p.kind === "slag") {
        ctx.fillStyle = "#ffb84d";
        ctx.strokeStyle = "#fff2c2";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#fff6d6";
        ctx.lineWidth = 1.2;
        drawRoundedRect(ctx, -6, -6, 12, 12, 2.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 11. Shockwaves
    for (const sw of state.shockwaves) {
      const a = Math.max(0, Math.min(1, sw.life / Math.max(0.01, sw.maxLife)));
      const rad = Number.isFinite(sw.r) ? Math.max(0.5, sw.r) : 0.5;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(0.2, sw.lineWidth * a);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 11b. Swirling Secret Rift Portal
    if (state.secretPortal && state.secretPortal.active) {
      const sp = state.secretPortal;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, sp.r * 1.9);
      aura.addColorStop(0, sp.accent + "dd");
      aura.addColorStop(0.5, sp.accent + "44");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, sp.r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(time * 2.8);
      ctx.strokeStyle = sp.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, sp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-time * 4.2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, sp.r * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#080312";
      ctx.beginPath();
      ctx.arc(0, 0, sp.r * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "900 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = sp.accent;
      ctx.fillText(`SECRET: ${sp.label.toUpperCase()}`, 0, -sp.r - 12);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 9px system-ui, sans-serif";
      ctx.fillText("FLY IN", 0, 3);
      ctx.restore();
    }

    // 11c. Spin-Off Tumbling Ship Debris
    for (const d of state.spinOffs) {
      const a = Math.max(0, d.life / Math.max(0.01, d.maxLife));
      if (d.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 168, 76, ${a * 0.45})`;
        ctx.lineWidth = 2.5 * a;
        ctx.lineCap = "round";
        ctx.beginPath();
        d.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.scale(d.scale, d.scale);
      ctx.globalAlpha = a;
      ctx.fillStyle = d.color;
      ctx.strokeStyle = d.trim;
      ctx.lineWidth = 1.6;
      if (d.shape === "wing") {
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(14, 7);
        ctx.lineTo(-4, 5);
        ctx.closePath();
      } else if (d.shape === "turret") {
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
      } else if (d.shape === "prow") {
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(8, 6);
        ctx.lineTo(0, 2);
        ctx.lineTo(-8, 6);
        ctx.closePath();
      } else {
        ctx.beginPath();
        ctx.rect(-7, -5, 14, 10);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 11.5. T4 Aegis Shielder Shield-Link energy tethers (drawn beneath hulls)
    for (const s of state.enemies) {
      if (s.kind !== "shielder" || s.stunTimer > 0) continue;
      let linked = 0;
      for (const ally of state.enemies) {
        if (ally.id === s.id || ally.kind === "shielder" || ally.maxShield <= 0) continue;
        const dist = Math.hypot(ally.x - s.x, ally.y - s.y);
        if (dist <= 170) {
          ctx.save();
          ctx.strokeStyle = ally.shield < ally.maxShield ? "rgba(103, 232, 249, 0.7)" : "rgba(103, 232, 249, 0.28)";
          ctx.lineWidth = ally.shield < ally.maxShield ? 2.4 : 1.4;
          ctx.setLineDash([6, 6]);
          ctx.lineDashOffset = -time * 55;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(ally.x, ally.y);
          ctx.stroke();
          ctx.restore();
          linked++;
          if (linked >= 2) break;
        }
      }
    }

    // 12. Enemies & Bosses
    for (const e of state.enemies) {
      this.drawEnemy(ctx, e, time, state.uavActive);
    }

    // 13. Homing Missiles
    for (const m of state.missiles) {
      if (m.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 196, 112, 0.5)";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        m.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();
      }
      const ang = Math.atan2(m.vy, m.vx) + Math.PI / 2;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(ang);
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(3.5, 4);
      ctx.lineTo(-3.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 14. Slag Shards
    for (const s of state.slagShards) {
      if (s.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = s.superShard ? "rgba(255, 224, 120, 0.65)" : "rgba(255, 145, 70, 0.55)";
        ctx.lineWidth = s.superShard ? 3.2 : 2;
        ctx.beginPath();
        s.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.atan2(s.vy, s.vx));
      ctx.fillStyle = s.superShard ? "#fff3a8" : "#ff9b42";
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-5, -3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 15. Player Bullets
    for (const b of state.playerBullets) {
      ctx.save();
      ctx.strokeStyle = b.crit ? "#ffd166" : b.color;
      ctx.lineWidth = b.kind === "plasma" ? b.radius * 1.4 : b.kind === "pierce" ? 3.6 : 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.px, b.py);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.kind === "plasma" ? b.radius * 0.65 : b.crit ? 2.8 : 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 16. Gunship Wingmen Drones
    if (state.wingmanActive && !state.showTitleShip) {
      [-46, 46].forEach((ox) => {
        const wx = state.player.x + ox;
        const wy = state.player.y + 10 + Math.sin(time * 7 + ox) * 3;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.fillStyle = "#162d42";
        ctx.strokeStyle = "#63e2ff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(9, 7);
        ctx.lineTo(0, 3);
        ctx.lineTo(-9, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#b5f8ff";
        ctx.beginPath();
        ctx.arc(0, -1, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // 17. Player Ship (skin-tinted, detailed multi-layer)
    this.drawPlayer(ctx, state);

    // 18. Chain Lightning Arcs
    for (const arc of state.lightningArcs) {
      const a = Math.max(0, arc.life / Math.max(0.01, arc.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 3.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // 19. Enemy Bullets (high readability contrast halo)
    for (const eb of state.enemyBullets) {
      ctx.save();
      ctx.translate(eb.x, eb.y);
      if (state.highContrast) {
        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.arc(0, 0, eb.r + 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = eb.color;
      if (eb.kind === "lance") {
        ctx.rotate(Math.atan2(eb.vy, eb.vx) + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -eb.r * 2.1);
        ctx.lineTo(eb.r * 0.9, eb.r * 1.4);
        ctx.lineTo(-eb.r * 0.9, eb.r * 1.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-1.2, -eb.r, 2.4, eb.r * 1.4);
      } else if (eb.kind === "diamond") {
        ctx.rotate(time * 5);
        ctx.beginPath();
        ctx.moveTo(0, -eb.r * 1.35);
        ctx.lineTo(eb.r * 1.1, 0);
        ctx.lineTo(0, eb.r * 1.35);
        ctx.lineTo(-eb.r * 1.1, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, eb.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, eb.r + 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, eb.r * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 20. Particles
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      if (pt.shape === "spark") {
        ctx.fillRect(-pt.r * 1.8, -pt.r * 0.45, pt.r * 3.6, pt.r * 0.9);
      } else if (pt.shape === "shard") {
        ctx.beginPath();
        ctx.moveTo(pt.r * 1.3, 0);
        ctx.lineTo(-pt.r, pt.r * 0.8);
        ctx.lineTo(-pt.r, -pt.r * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (pt.shape === "ring") {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.5, pt.r * (1.8 - a * 0.8)), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.5, pt.r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 21. Diagonal × Hitmarkers / Killmarkers
    for (const hm of state.hitmarkers) {
      const a = Math.max(0, hm.life / Math.max(0.01, hm.maxLife));
      const d1 = hm.kind === "kill" ? 5 : 4;
      const d2 = hm.kind === "kill" ? 13 : hm.kind === "crit" ? 11 : 9;
      ctx.save();
      ctx.translate(hm.x, hm.y);
      ctx.globalAlpha = a;
      ctx.strokeStyle = hm.kind === "kill" ? "#ff4d6d" : hm.kind === "crit" ? "#ffd166" : "#ffffff";
      ctx.lineWidth = hm.kind === "kill" ? 2.6 : 1.9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-d2, -d2); ctx.lineTo(-d1, -d1);
      ctx.moveTo(d2, -d2); ctx.lineTo(d1, -d1);
      ctx.moveTo(-d2, d2); ctx.lineTo(-d1, d1);
      ctx.moveTo(d2, d2); ctx.lineTo(d1, d1);
      ctx.stroke();
      ctx.restore();
    }

    // 22. Floating Damage & Reward Texts
    for (const t of state.texts) {
      const p = 1 - t.life / Math.max(0.01, t.maxLife);
      const a = Math.max(0, t.life / Math.max(0.01, t.maxLife));
      const scale = t.pop ? (p < 0.16 ? 0.75 + p * 3.1 : 1.25 - (p - 0.16) * 0.3) : 1;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = a;
      ctx.font = `800 ${t.size}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillText(t.text, 1, 1.5);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();

    // 23. Screen-Space Overbreak / Overcharge / Low-HP Clutch Vignette
    if (state.overbreakActive || state.powerBoostActive) {
      ctx.save();
      const col = state.overbreakActive ? "rgba(255, 196, 84, 0.24)" : "rgba(192, 132, 252, 0.2)";
      const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.36, width / 2, height / 2, Math.max(width, height) * 0.72);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, col);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (!state.showTitleShip && state.player.hp / Math.max(1, state.player.maxHp) < 0.3) {
      const pulse = 0.14 + 0.1 * Math.sin(time * 8);
      ctx.save();
      const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.38, width / 2, height / 2, Math.max(width, height) * 0.7);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, `rgba(255, 62, 85, ${pulse})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Impact screen flash
    if (state.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillStyle = state.flashColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Hyperspace Spiral Warp Transition (Secret Rift / Sector Jump)
    if (state.warpTransition > 0.01) {
      const wt = Math.min(1, state.warpTransition);
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.fillStyle = `rgba(8, 4, 22, ${wt * 0.72})`;
      ctx.fillRect(-width * 0.6, -height * 0.6, width * 1.2, height * 1.2);
      const rays = 18;
      for (let i = 0; i < rays; i++) {
        const ang = (i / rays) * Math.PI * 2 + time * 9.5;
        ctx.strokeStyle = i % 2 === 0 ? `rgba(192, 132, 252, ${wt * 0.85})` : `rgba(255, 209, 102, ${wt * 0.85})`;
        ctx.lineWidth = 2 + wt * 3;
        ctx.beginPath();
        ctx.arc(0, 0, 24 + (i % 3) * 32 + (1 - wt) * 180, ang, ang + 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Level Intro Warp-In Speed Lines & Letterbox Sweep
    if (state.levelIntroPct > 0.01) {
      const lp = Math.min(1, state.levelIntroPct);
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 89 + time * 40) % width);
        const sy = ((time * 980 + i * 130) % (height + 120)) - 60;
        ctx.strokeStyle = `rgba(165, 232, 255, ${lp * 0.42})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 52 * lp);
        ctx.stroke();
      }
      const barH = Math.round(lp * 38);
      ctx.fillStyle = "rgba(4, 8, 16, 0.88)";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);
      ctx.strokeStyle = `rgba(99, 226, 255, ${lp * 0.65})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, barH);
      ctx.lineTo(width, barH);
      ctx.moveTo(0, height - barH);
      ctx.lineTo(width, height - barH);
      ctx.stroke();
      ctx.restore();
    }

    // Level Clear Hyper-Ascent Speed Lines
    if (state.levelClearing) {
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const sx = ((i * 67) % width);
        const sy = ((height - ((time * 1100 + i * 95) % (height + 100))));
        ctx.strokeStyle = "rgba(75, 227, 168, 0.42)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - 64);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Boss Alert Crimson Hazard Chevrons
    if (state.bossAlertTimer > 0) {
      const pulse = 0.45 + 0.55 * Math.sin(time * 16);
      ctx.save();
      ctx.fillStyle = `rgba(180, 28, 52, ${0.14 * pulse})`;
      ctx.fillRect(0, 82, width, 42);
      ctx.strokeStyle = `rgba(255, 86, 108, ${0.72 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 10]);
      ctx.lineDashOffset = -time * 140;
      ctx.beginPath();
      ctx.moveTo(0, 82);
      ctx.lineTo(width, 82);
      ctx.moveTo(0, 124);
      ctx.lineTo(width, 124);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private drawCoverCinematics(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number,
    shipX: number,
    shipY: number
  ): void {
    // Rotating tactical radar sweep behind title masthead
    ctx.save();
    const rx = width * 0.5;
    const ry = height * 0.52;
    const rr = Math.max(width, height) * 0.65;
    const sweepAng = time * 0.55;
    ctx.translate(rx, ry);
    ctx.strokeStyle = "rgba(99, 226, 255, 0.08)";
    ctx.lineWidth = 1;
    for (let r = 80; r < rr * 0.65; r += 85) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const cone = ctx.createRadialGradient(0, 0, 10, 0, 0, rr * 0.58);
    cone.addColorStop(0, "rgba(99, 226, 255, 0.14)");
    cone.addColorStop(1, "rgba(99, 226, 255, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rr * 0.58, sweepAng - 0.34, sweepAng);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Diagonal comet / meteor streaks
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const cycle = (time * (0.28 + i * 0.09) + i * 2.1) % 3.2;
      if (cycle < 1.1) {
        const p = cycle / 1.1;
        const cx = width * (0.15 + i * 0.33) + p * 180;
        const cy = -40 + p * (height * 0.9);
        const cg = ctx.createLinearGradient(cx, cy, cx - 58, cy - 88);
        cg.addColorStop(0, i === 1 ? "rgba(255, 209, 102, 0.72)" : "rgba(165, 232, 255, 0.72)");
        cg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.strokeStyle = cg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - 58, cy - 88);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Subtle distant battle laser tracers along upper horizon
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const t = (time * 1.4 + i * 1.7) % 2.8;
      if (t < 0.38) {
        const a = 1 - t / 0.38;
        const x1 = width * (0.12 + (i * 0.24));
        const y1 = height * (0.16 + (i % 2) * 0.1);
        const x2 = x1 + (i % 2 === 0 ? 74 : -68);
        const y2 = y1 + (i % 2 === 0 ? 18 : -12);
        ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 110, 125, ${a * 0.42})` : `rgba(99, 226, 255, ${a * 0.42})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Flanking V-formation escort fighters with wingtip contrails
    ctx.save();
    [-86, 86].forEach((ox, idx) => {
      const ex = shipX + ox + Math.sin(time * 1.4 + idx) * 8;
      const ey = shipY + 34 + Math.cos(time * 1.1 + idx) * 10;
      ctx.strokeStyle = "rgba(99, 226, 255, 0.22)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex, ey + 10);
      ctx.lineTo(ex, ey + 52);
      ctx.stroke();

      ctx.save();
      ctx.translate(ex, ey);
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = "#102136";
      ctx.strokeStyle = "#63e2ff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(11, 8);
      ctx.lineTo(0, 4);
      ctx.lineTo(-11, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const p = state.player;
    const hull = getHull(p.hullId);
    const col = resolveHullColors(hull, state.equippedSkin);

    ctx.save();
    ctx.translate(p.x, p.y);

    // Bulwark Wall signature barrier (Anvil)
    if (p.wallTimer > 0) {
      ctx.save();
      const wa = Math.min(1, p.wallTimer * 0.8);
      ctx.globalAlpha = wa;
      const wg = ctx.createLinearGradient(-56, -42, 56, -42);
      wg.addColorStop(0, "rgba(255, 174, 92, 0.2)");
      wg.addColorStop(0.5, "rgba(255, 226, 168, 0.95)");
      wg.addColorStop(1, "rgba(255, 174, 92, 0.2)");
      ctx.strokeStyle = wg;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-58, -36);
      ctx.quadraticCurveTo(0, -54, 58, -36);
      ctx.stroke();
      ctx.restore();
    }

    // Overbreak charge arc around ship
    if (!state.showTitleShip && state.overbreakCharge > 0.05) {
      ctx.save();
      ctx.strokeStyle = state.overbreakActive
        ? "#ffd166"
        : state.overbreakCharge >= 1
          ? "#ffd166"
          : "rgba(99, 226, 255, 0.32)";
      ctx.lineWidth = state.overbreakCharge >= 1 ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, state.overbreakCharge));
      ctx.stroke();
      ctx.restore();
    }

    // Wing Gun Pods when Triple Shot upgraded (retro torpedo pods)
    if (p.tripleShots > 0) {
      [-28, 28].forEach((ox) => {
        ctx.save();
        ctx.translate(ox, 5 + Math.sin(state.time * 8 + ox) * 1.4);
        this.drawTorpedoPod(
          ctx,
          0,
          0,
          5.2,
          17,
          -1,
          col.hullLight,
          col.hullDark,
          state.overbreakActive ? "#ffd166" : col.color,
          true,
          5 + Math.sin(state.time * 38 + ox) * 2
        );
        ctx.restore();
      });
    }

    if (state.playerDying) {
      ctx.rotate(state.playerSpinAngle);
    } else {
      ctx.rotate(p.bank * 0.22);
    }
    ctx.translate(0, p.recoil * 4);

    // Shadow Cloak translucency
    if (p.cloakTimer > 0) {
      ctx.globalAlpha = 0.5 + 0.15 * Math.sin(state.time * 18);
    } else if (p.invuln > 0 && Math.floor(state.time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    const trim = state.overbreakActive ? "#ffd166" : col.color;
    const flameBoost = state.overbreakActive ? 11 : 0;
    const flameBase = 14 + Math.sin(state.time * 44) * 4.5 + flameBoost;
    const exhaustTint = state.overbreakActive ? "#ffd166" : col.accent;

    // Metallic cylindrical fuselage gradient (left shade -> warm specular -> right shade)
    const hullGrad = (hw: number) => {
      const g = ctx.createLinearGradient(-hw, 0, hw, 0);
      g.addColorStop(0, col.hullDark);
      g.addColorStop(0.28, col.hullLight);
      g.addColorStop(0.46, "#fff7ed");
      g.addColorStop(0.66, col.hullLight);
      g.addColorStop(1, col.hullDark);
      return g;
    };
    const finGrad = (x0: number, x1: number) => {
      const g = ctx.createLinearGradient(x0, -4, x1, 16);
      g.addColorStop(0, col.hullLight);
      g.addColorStop(0.5, col.color);
      g.addColorStop(1, col.hullDark);
      return g;
    };

    if (p.hullId === "anvil") {
      // Heavy Retro-Industrial Twin-Booster Rocket Cruiser (Images 1 & 2)
      // Twin heavy outboard bell thrusters
      this.drawRibbedBell(ctx, -11, 14, 9.5, 10, 1, exhaustTint, flameBase * 0.96);
      this.drawRibbedBell(ctx, 11, 14, 9.5, 10, 1, exhaustTint, flameBase * 0.96);
      this.drawRibbedBell(ctx, 0, 15.5, 11, 11, 1, exhaustTint, flameBase * 1.12);

      // Heavy armored swept stabilizer fins
      [-1, 1].forEach((s) => {
        ctx.fillStyle = finGrad(0, s * 26);
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s * 9, -6);
        ctx.quadraticCurveTo(s * 22, -2, s * 24, 15);
        ctx.lineTo(s * 16, 17);
        ctx.quadraticCurveTo(s * 14, 10, s * 9, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Outboard gantry brace lines
        ctx.strokeStyle = "rgba(15, 23, 42, 0.72)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(s * 12, -2);
        ctx.lineTo(s * 19, 11);
        ctx.moveTo(s * 12, 6);
        ctx.lineTo(s * 19, 3);
        ctx.stroke();

        this.drawTorpedoPod(ctx, s * 24, 7, 5.4, 21, -1, col.hullLight, col.hullDark, trim, true, flameBase * 0.48);
      });

      // Short forward stabilizer canards
      [-1, 1].forEach((s) => {
        ctx.fillStyle = col.color;
        ctx.strokeStyle = col.hullDark;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(s * 6.5, -15);
        ctx.lineTo(s * 13, -10);
        ctx.lineTo(s * 12, -6);
        ctx.lineTo(s * 7.5, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Bulky banded torpedo hull
      ctx.fillStyle = hullGrad(12);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -29);
      ctx.lineTo(3.5, -23);
      ctx.quadraticCurveTo(12, -13, 12, 4);
      ctx.quadraticCurveTo(11.5, 13, 8.5, 16);
      ctx.lineTo(-8.5, 16);
      ctx.quadraticCurveTo(-11.5, 13, -12, 4);
      ctx.quadraticCurveTo(-12, -13, -3.5, -23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Banded nosecone & riveted collars
      this.drawRivetedBand(ctx, 0, -21, 9.5, 3, "#e2e8f0", "#111827");
      this.drawRivetedBand(ctx, 0, -9, 21, 3.8, "#e2e8f0", "#111827");
      this.drawRivetedBand(ctx, 0, 8, 22.5, 4, "#e2e8f0", "#111827");
      this.drawGantryTruss(ctx, -6.5, -6, 3.4, 12, "rgba(15,23,42,0.55)", "#cbd5e1");
      this.drawGantryTruss(ctx, 3.1, -6, 3.4, 12, "rgba(15,23,42,0.55)", "#cbd5e1");
      this.drawPorthole(ctx, 0, -1, 4.6, col.accent, "#1e293b");
    } else if (p.hullId === "cinder") {
      // Twin-Spire Crimson Chrome Retro Interceptor (Image 1)
      this.drawRibbedBell(ctx, -7, 13, 7.6, 10, 1, exhaustTint, flameBase * 1.02);
      this.drawRibbedBell(ctx, 7, 13, 7.6, 10, 1, exhaustTint, flameBase * 1.02);

      // Swept curved pulp retro wings
      [-1, 1].forEach((s) => {
        ctx.fillStyle = finGrad(0, s * 25);
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s * 7.5, -8);
        ctx.bezierCurveTo(s * 17, -5, s * 23, 4, s * 23.5, 16);
        ctx.lineTo(s * 15, 13);
        ctx.quadraticCurveTo(s * 12, 8, s * 7.5, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Outboard wingtip lance pods
        this.drawTorpedoPod(ctx, s * 22.5, 7, 4.8, 22, -1, col.hullLight, col.hullDark, "#fbbf24", true, flameBase * 0.56);
      });

      // Twin needle forward spires
      [-6.5, 6.5].forEach((sx) => {
        ctx.fillStyle = col.hullDark;
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, -27);
        ctx.lineTo(sx + 2.6, -12);
        ctx.lineTo(sx - 2.6, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fde68a";
        ctx.beginPath();
        ctx.arc(sx, -27, 1.3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Central teardrop fuselage
      ctx.fillStyle = hullGrad(10);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.quadraticCurveTo(10.5, -10, 10, 5);
      ctx.lineTo(8, 14.5);
      ctx.lineTo(-8, 14.5);
      ctx.lineTo(-10, 5);
      ctx.quadraticCurveTo(-10.5, -10, 0, -23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chrome specular ridge & banded collars
      this.drawRivetedBand(ctx, 0, -14, 12.5, 3.2, "#fde68a", "#111827");
      this.drawRivetedBand(ctx, 0, 5.5, 19.2, 3.6, "#fde68a", "#111827");
      this.drawPorthole(ctx, 0, -5, 4.1, col.accent, "#1e293b");
      this.drawPorthole(ctx, 0, 10, 2.2, "#fde68a", "#1e293b");
    } else if (p.hullId === "phantom") {
      // Needle-Spire Stealth Chrome Atomic Rocket (Images 1 & 3)
      this.drawRibbedBell(ctx, 0, 14, 9.8, 11.5, 1, exhaustTint, flameBase * 1.15);

      // Razor curved retro-atomic tri-fins
      [-1, 1].forEach((s) => {
        ctx.fillStyle = finGrad(0, s * 28);
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s * 6, -7);
        ctx.bezierCurveTo(s * 18, -1, s * 25, 6, s * 26.5, 16);
        ctx.quadraticCurveTo(s * 18, 11, s * 10, 11);
        ctx.lineTo(s * 6.5, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sleek elongated lance tip pods
        this.drawTorpedoPod(ctx, s * 25.5, 6, 4.2, 26, -1, col.hullLight, col.hullDark, trim, true, flameBase * 0.42);
      });

      // Tall needle nose spire
      ctx.fillStyle = "#1f2937";
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -35);
      ctx.lineTo(2.4, -20);
      ctx.lineTo(-2.4, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, -35, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Slender bullet fuselage
      ctx.fillStyle = hullGrad(9.2);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.bezierCurveTo(9.5, -13, 9.8, 2, 6.2, 14.5);
      ctx.lineTo(-6.2, 14.5);
      ctx.bezierCurveTo(-9.8, 2, -9.5, -13, 0, -23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Signature riveted collars & double portholes
      this.drawRivetedBand(ctx, 0, -16, 10.2, 2.8, "#f8fafc", "#0f172a");
      this.drawRivetedBand(ctx, 0, -6.5, 17, 3.2, "#f8fafc", "#0f172a");
      this.drawRivetedBand(ctx, 0, 7.5, 16, 3.4, "#f8fafc", "#0f172a");
      // Vent holes on nose shoulder
      [-4.2, 0, 4.2].forEach((vx) => {
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(vx, -12, 1.1, 0, Math.PI * 2);
        ctx.fill();
      });
      this.drawPorthole(ctx, 0, 0.5, 4.2, col.accent, "#0f172a");
    } else {
      // Kestrel — Classic Retro-Atomic Copper/Chrome Tri-Fin Rocket (Images 1 & 3)
      this.drawRibbedBell(ctx, -5.5, 13.5, 6.2, 8.5, 1, exhaustTint, flameBase * 0.8);
      this.drawRibbedBell(ctx, 5.5, 13.5, 6.2, 8.5, 1, exhaustTint, flameBase * 0.8);
      this.drawRibbedBell(ctx, 0, 14, 9.2, 10.5, 1, exhaustTint, flameBase * 1.12);

      // Swept curved retro wing fins with torpedo tip pods
      [-1, 1].forEach((s) => {
        ctx.fillStyle = finGrad(0, s * 24);
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s * 6.5, -5);
        ctx.bezierCurveTo(s * 16, -2, s * 21.5, 5, s * 22.5, 16);
        ctx.quadraticCurveTo(s * 14.5, 11, s * 9, 12);
        ctx.lineTo(s * 6, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Dark wing fillet accent
        ctx.fillStyle = "rgba(15, 23, 42, 0.58)";
        ctx.beginPath();
        ctx.moveTo(s * 8, 1);
        ctx.lineTo(s * 17.5, 9.5);
        ctx.lineTo(s * 12, 9);
        ctx.closePath();
        ctx.fill();

        this.drawTorpedoPod(ctx, s * 22, 8, 4.6, 20, -1, col.hullLight, col.hullDark, trim, true, flameBase * 0.4);
      });

      // Small forward pulp canards (Image 1)
      [-1, 1].forEach((s) => {
        ctx.fillStyle = col.color;
        ctx.strokeStyle = col.hullDark;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(s * 5, -14);
        ctx.lineTo(s * 10.5, -10.5);
        ctx.lineTo(s * 9.5, -7.5);
        ctx.lineTo(s * 6, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Needle spire nosecone
      ctx.fillStyle = "#1f2937";
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -33);
      ctx.lineTo(2.6, -19.5);
      ctx.lineTo(-2.6, -19.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.arc(0, -33, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Bullet torpedo fuselage
      ctx.fillStyle = hullGrad(9.8);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.bezierCurveTo(10.5, -12, 10.8, 3, 7, 14.5);
      ctx.lineTo(-7, 14.5);
      ctx.bezierCurveTo(-10.8, 3, -10.5, -12, 0, -23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Riveted collar bands (Image 3)
      this.drawRivetedBand(ctx, 0, -16, 11.2, 2.8, "#e2e8f0", "#111827");
      this.drawRivetedBand(ctx, 0, -8, 17.5, 3.2, "#e2e8f0", "#111827");
      this.drawRivetedBand(ctx, 0, 7, 17.8, 3.5, "#e2e8f0", "#111827");

      // Shoulder cooling vents
      [-4.2, -1.4, 1.4, 4.2].forEach((vx) => {
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(vx, -12, 0.95, 0, Math.PI * 2);
        ctx.fill();
      });

      // Center vertical fin spine glint
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-1, -14);
      ctx.lineTo(-1, 13);
      ctx.stroke();

      // Circular brass-rimmed glowing porthole window
      this.drawPorthole(ctx, 0, -1, 4.5, col.accent, "#1e293b");
    }

    // Shield bubble & recharging arc
    if (p.shieldCharges > 0 || p.shieldFlash > 0) {
      ctx.globalAlpha = p.shieldFlash > 0 ? 0.85 : 0.34;
      ctx.strokeStyle = p.shieldFlash > 0 ? "#ffffff" : "#7dd3fc";
      ctx.lineWidth = p.shieldFlash > 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shieldMax > 0 && p.shieldRechargeTimer > 0) {
      const rPct = Math.min(1, p.shieldRechargeTimer / Math.max(0.1, p.shieldRechargeDur));
      ctx.globalAlpha = 0.52;
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rPct);
      ctx.stroke();
    }

    // Phase Buffer vent grace shimmer
    if (p.ventInvuln > 0) {
      ctx.globalAlpha = 0.55 + Math.sin(state.time * 32) * 0.25;
      ctx.strokeStyle = "#a5f3fc";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 34, state.time * 4, state.time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.globalAlpha = 1;

    // Proximity focus hitbox core
    if (state.nearBullet && !state.showTitleShip) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Diegetic Redline VENT! indicator
    if (state.showVentHint && !state.showTitleShip) {
      ctx.save();
      ctx.font = "900 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = p.inSuperZone ? "#ffe58f" : "#ffd166";
      ctx.fillText(p.inSuperZone ? "SUPER!" : "VENT!", p.x, p.y - 38);
      ctx.restore();
    }
  }

  // --- Shared Retro-Atomic Hardware Helpers ---

  private drawRibbedBell(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    dir: 1 | -1,
    glowColor: string,
    flameLen: number
  ): void {
    // dir = 1 means nozzle widens downward (+Y, player stern)
    // dir = -1 means nozzle widens upward (-Y, enemy/boss stern)
    const tipY = y + dir * h;
    if (flameLen > 1) {
      const fGrad = ctx.createLinearGradient(x, tipY, x, tipY + dir * flameLen);
      fGrad.addColorStop(0, "#ffffff");
      fGrad.addColorStop(0.32, glowColor);
      fGrad.addColorStop(0.7, "#ea580c");
      fGrad.addColorStop(1, "rgba(234,88,12,0)");
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.44, tipY);
      ctx.lineTo(x, tipY + dir * flameLen);
      ctx.lineTo(x + w * 0.44, tipY);
      ctx.closePath();
      ctx.fill();
    }

    const bGrad = ctx.createLinearGradient(x - w * 0.55, y, x + w * 0.55, y);
    bGrad.addColorStop(0, "#1f2937");
    bGrad.addColorStop(0.32, "#d6a47d");
    bGrad.addColorStop(0.55, "#f5e6d3");
    bGrad.addColorStop(0.8, "#7c4a2d");
    bGrad.addColorStop(1, "#111827");

    ctx.fillStyle = bGrad;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.34, y);
    ctx.lineTo(x + w * 0.34, y);
    ctx.lineTo(x + w * 0.56, tipY);
    ctx.lineTo(x - w * 0.56, tipY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accordion horizontal cooling ribs
    ctx.strokeStyle = "rgba(15, 23, 42, 0.78)";
    ctx.lineWidth = 1.1;
    const ribs = 3;
    for (let i = 1; i <= ribs; i++) {
      const t = i / (ribs + 1);
      const ry = y + dir * h * t;
      const hw = w * (0.34 + 0.22 * t);
      ctx.beginPath();
      ctx.moveTo(x - hw, ry);
      ctx.lineTo(x + hw, ry);
      ctx.stroke();
    }

    // Inner incandescent throat rim
    ctx.fillStyle = glowColor;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x - w * 0.44, tipY - dir * 1.6, w * 0.88, 1.8);
    ctx.globalAlpha = 1;
  }

  private drawRivetedBand(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    rivetColor: string,
    bandColor: string
  ): void {
    ctx.fillStyle = bandColor;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(x - w / 2, y - h / 2, w, Math.max(0.7, h * 0.28));
    const count = Math.max(3, Math.round(w / 4.2));
    ctx.fillStyle = rivetColor;
    for (let i = 0; i < count; i++) {
      const rx = x - w / 2 + 1.8 + (i * Math.max(1, w - 3.6)) / Math.max(1, count - 1);
      ctx.beginPath();
      ctx.arc(rx, y, Math.max(0.55, Math.min(1.0, h * 0.26)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPorthole(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    glassColor: string,
    rimColor: string
  ): void {
    const outerR = Math.max(1.2, r);
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(x, y, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rim rivets on larger portholes
    if (outerR >= 3.6) {
      ctx.fillStyle = "#cbd5e1";
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * (outerR - 0.75), y + Math.sin(a) * (outerR - 0.75), 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const innerR = Math.max(0.7, outerR * 0.68);
    const g = ctx.createRadialGradient(x - innerR * 0.3, y - innerR * 0.3, 0.2, x, y, innerR);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, glassColor);
    g.addColorStop(1, "#0f172a");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, innerR, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawTorpedoPod(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    dir: 1 | -1,
    bodyLight: string,
    bodyDark: string,
    trim: string,
    tipNeedle: boolean,
    flameLen: number
  ): void {
    // dir = -1 means nose points UP (-Y, player); dir = 1 means nose points DOWN (+Y, enemy)
    const hw = w / 2;
    const hh = h / 2;
    const sternY = y - dir * hh;
    const noseY = y + dir * hh;

    if (flameLen > 0.5) {
      const fGrad = ctx.createLinearGradient(x, sternY, x, sternY - dir * flameLen);
      fGrad.addColorStop(0, "#fff7ed");
      fGrad.addColorStop(0.45, trim);
      fGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(x - hw * 0.55, sternY);
      ctx.lineTo(x, sternY - dir * flameLen);
      ctx.lineTo(x + hw * 0.55, sternY);
      ctx.closePath();
      ctx.fill();
    }

    const pg = ctx.createLinearGradient(x - hw, y, x + hw, y);
    pg.addColorStop(0, bodyDark);
    pg.addColorStop(0.45, bodyLight);
    pg.addColorStop(1, bodyDark);
    ctx.fillStyle = pg;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, noseY);
    ctx.quadraticCurveTo(x + hw, y + dir * hh * 0.35, x + hw * 0.72, sternY);
    ctx.lineTo(x - hw * 0.72, sternY);
    ctx.quadraticCurveTo(x - hw, y + dir * hh * 0.35, x, noseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark pod collar band
    ctx.fillStyle = "#111827";
    ctx.fillRect(x - hw * 0.88, y - dir * hh * 0.1, w * 0.88, 2);

    if (tipNeedle) {
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, noseY);
      ctx.lineTo(x, noseY + dir * 5.5);
      ctx.stroke();
    }
  }

  private drawGantryTruss(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    darkColor: string,
    braceColor: string
  ): void {
    ctx.fillStyle = darkColor;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = braceColor;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    const steps = Math.max(2, Math.floor(h / 5));
    for (let i = 0; i < steps; i++) {
      const y0 = y + (i * h) / steps;
      const y1 = y + ((i + 1) * h) / steps;
      ctx.moveTo(x, y0);
      ctx.lineTo(x + w, y1);
      ctx.moveTo(x + w, y0);
      ctx.lineTo(x, y1);
    }
    ctx.stroke();
  }

  private drawRadarMast(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    metalColor: string,
    glowColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Tall cross-braced mast tower
    ctx.strokeStyle = metalColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(-1.2, -16);
    ctx.lineTo(1.2, -16);
    ctx.lineTo(4, 6);
    ctx.stroke();

    // Cross braces
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-3.2, 1);
    ctx.lineTo(2.8, -5);
    ctx.moveTo(3.2, 1);
    ctx.lineTo(-2.8, -5);
    ctx.moveTo(-2.4, -7);
    ctx.lineTo(1.8, -12);
    ctx.moveTo(2.4, -7);
    ctx.lineTo(-1.8, -12);
    ctx.stroke();

    // Wide horizontal antenna yardarms
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, -11);
    ctx.lineTo(11, -11);
    ctx.moveTo(-7, -15);
    ctx.lineTo(7, -15);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -23);
    ctx.stroke();

    // glowing beacon tip
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(0, -23, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number, uavActive: boolean): void {
    ctx.save();
    ctx.translate(e.x, e.y);

    // Telegraph ring/beam
    if (e.telegraph > 0 && e.telegraphKind !== "none") {
      const p = 1 - e.telegraph / Math.max(0.01, e.telegraphMax);
      if (e.telegraphKind === "laser" || e.telegraphKind === "beam") {
        ctx.save();
        ctx.rotate(e.telegraphAngle);
        ctx.strokeStyle = `rgba(255, 86, 108, ${0.35 + p * 0.6})`;
        ctx.lineWidth = e.telegraphKind === "beam" ? 4 + p * 8 : 2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 560);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.telegraphKind === "ring") {
        ctx.strokeStyle = `rgba(255, 168, 76, ${0.3 + p * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.5, e.r + 18 * (1 - p)), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.rotate(e.hitTilt * 0.25);

    const flash = e.flash > 0;
    const flick = Math.sin(time * 38 + e.id * 2.1);
    const makeCylGrad = (hw: number, dark: string, mid: string, light: string) => {
      if (flash) return "#ffffff";
      const g = ctx.createLinearGradient(-hw, 0, hw, 0);
      g.addColorStop(0, dark);
      g.addColorStop(0.32, mid);
      g.addColorStop(0.5, light);
      g.addColorStop(0.72, mid);
      g.addColorStop(1, dark);
      return g;
    };

    if (e.kind === "boss") {
      this.drawBoss(ctx, e, time);
    } else if (e.kind === "vault") {
      // Gold-White Industrial Ark Freighter (Image 2 style)
      const r = e.r;
      [-r * 0.45, 0, r * 0.45].forEach((bx) => {
        this.drawRibbedBell(ctx, bx, -r * 0.62, 7.5, 8.5, -1, "#ffd166", 7 + flick * 2.5);
      });
      ctx.fillStyle = makeCylGrad(r, "#785315", "#e2e8f0", "#fef3c7");
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2.1;
      drawRoundedRect(ctx, -r * 0.92, -r * 0.66, r * 1.84, r * 1.38, 7);
      ctx.fill();
      ctx.stroke();
      this.drawGantryTruss(ctx, -r * 0.78, -r * 0.56, 4.5, r * 1.18, "rgba(15,23,42,0.7)", "#fbbf24");
      this.drawGantryTruss(ctx, r * 0.78 - 4.5, -r * 0.56, 4.5, r * 1.18, "rgba(15,23,42,0.7)", "#fbbf24");
      this.drawRivetedBand(ctx, 0, -r * 0.28, r * 1.82, 4, "#fde68a", "#291e08");
      this.drawRivetedBand(ctx, 0, r * 0.34, r * 1.82, 4, "#fde68a", "#291e08");
      this.drawPorthole(ctx, 0, 2, 6.2, "#4be3a8", "#1e293b");
      ctx.font = "900 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffd166";
      ctx.fillText("VAULT", 0, -r - 8);
    } else if (e.kind === "shielder") {
      // T4 Silver Orbital Bell-Hull Frigate (Images 2 & 3)
      const r = e.r;
      this.drawRibbedBell(ctx, -r * 0.35, -r * 0.65, 6.5, 7, -1, "#67e8f9", 6 + flick * 2);
      this.drawRibbedBell(ctx, r * 0.35, -r * 0.65, 6.5, 7, -1, "#67e8f9", 6 + flick * 2);
      [-1, 1].forEach((s) => {
        ctx.fillStyle = flash ? "#ffffff" : "#64748b";
        ctx.strokeStyle = "#67e8f9";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s * r * 0.6, -r * 0.3);
        ctx.quadraticCurveTo(s * r * 1.25, 0, s * r * 0.9, r * 0.65);
        ctx.lineTo(s * r * 0.55, r * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillStyle = makeCylGrad(r * 0.78, "#334155", "#cbd5e1", "#f8fafc");
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.76, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawRivetedBand(ctx, 0, -r * 0.34, r * 1.38, 3.2, "#a5f3fc", "#0f172a");
      this.drawRivetedBand(ctx, 0, r * 0.38, r * 1.32, 3.2, "#a5f3fc", "#0f172a");
      this.drawPorthole(ctx, 0, 1, r * 0.36, "#67e8f9", "#0f172a");
    } else if (e.kind === "bruiser") {
      // T6 Ceramic-White Heavy Silo Cruiser (Image 2)
      const r = e.r;
      [-r * 0.45, 0, r * 0.45].forEach((bx) => {
        this.drawRibbedBell(ctx, bx, -r * 0.76, 7, 8, -1, "#fb923c", 7.5 + flick * 2.5);
      });
      ctx.fillStyle = makeCylGrad(r * 0.8, "#475569", "#e2e8f0", "#ffffff");
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.06);
      ctx.quadraticCurveTo(r * 0.84, r * 0.72, r * 0.8, -r * 0.76);
      ctx.lineTo(-r * 0.8, -r * 0.76);
      ctx.quadraticCurveTo(-r * 0.84, r * 0.72, 0, r * 1.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // External gantry trusses + stenciled crimson stripe
      this.drawGantryTruss(ctx, -r * 0.62, -r * 0.66, 4.2, r * 1.25, "rgba(15,23,42,0.7)", "#94a3b8");
      this.drawGantryTruss(ctx, r * 0.62 - 4.2, -r * 0.66, 4.2, r * 1.25, "rgba(15,23,42,0.7)", "#94a3b8");
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-r * 0.25, -r * 0.2, r * 0.5, r * 0.2);
      this.drawRivetedBand(ctx, 0, r * 0.35, r * 1.44, 3.2, "#fed7aa", "#1f2937");
      this.drawPorthole(ctx, 0, -r * 0.38, 4.2, "#fb923c", "#1e293b");
      // Bow antenna needles
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      [-4, 4].forEach((ax) => {
        ctx.beginPath();
        ctx.moveTo(ax, r * 0.96);
        ctx.lineTo(ax, r * 1.26);
        ctx.stroke();
      });
    } else if (e.kind === "sniper") {
      // T2 Long-Needle Crimson Pulp Interceptor (Image 1)
      const r = e.r;
      this.drawRibbedBell(ctx, 0, -r * 0.65, 6.2, 7.5, -1, "#f472b6", 7.5 + flick * 2);
      [-1, 1].forEach((s) => {
        ctx.fillStyle = flash ? "#ffffff" : "#991b1b";
        ctx.strokeStyle = "#f472b6";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(s * 3.5, -r * 0.1);
        ctx.lineTo(s * r * 1.05, -r * 0.72);
        ctx.lineTo(s * r * 0.52, -r * 0.85);
        ctx.lineTo(s * 3, -r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawTorpedoPod(ctx, s * r * 0.92, -r * 0.55, 3.2, 12, 1, "#fca5a5", "#450a0a", "#f472b6", true, 0);
      });
      // Elongated banded needle nose pointing down
      ctx.fillStyle = makeCylGrad(r * 0.42, "#450a0a", "#dc2626", "#fecdd3");
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.48);
      ctx.lineTo(r * 0.42, r * 0.2);
      ctx.lineTo(r * 0.36, -r * 0.72);
      ctx.lineTo(-r * 0.36, -r * 0.72);
      ctx.lineTo(-r * 0.42, r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawRivetedBand(ctx, 0, r * 0.28, r * 0.78, 2.4, "#fbcfe8", "#18181b");
      this.drawPorthole(ctx, 0, -r * 0.18, 3.1, "#f472b6", "#0f172a");
    } else if (e.kind === "warper") {
      // T8 Chrome Spire Anomaly Battleship (Image 4)
      const r = e.r;
      this.drawRibbedBell(ctx, -r * 0.42, -r * 0.58, 6.2, 7.2, -1, "#c084fc", 6.5 + flick * 2.2);
      this.drawRibbedBell(ctx, r * 0.42, -r * 0.58, 6.2, 7.2, -1, "#c084fc", 6.5 + flick * 2.2);
      // Swept pearlescent chrome dish/hull
      ctx.fillStyle = makeCylGrad(r * 1.05, "#312e81", "#e2e8f0", "#ffffff");
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.02);
      ctx.bezierCurveTo(r * 1.15, r * 0.38, r * 1.08, -r * 0.65, 0, -r * 0.72);
      ctx.bezierCurveTo(-r * 1.08, -r * 0.65, -r * 1.15, r * 0.38, 0, r * 1.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Amber engine vent glow on rim
      ctx.fillStyle = "rgba(251, 146, 60, 0.55)";
      ctx.fillRect(-r * 0.65, -r * 0.46, r * 1.3, 3.5);
      // Tall cross-braced radar mast tower
      this.drawRadarMast(ctx, 0, 2, 0.72, "#1e293b", "#e879f9");
      this.drawPorthole(ctx, -r * 0.42, r * 0.14, 2.8, "#c084fc", "#0f172a");
      this.drawPorthole(ctx, r * 0.42, r * 0.14, 2.8, "#c084fc", "#0f172a");
    } else if (e.kind === "raider") {
      // T3 Twin-Pod Copper Atomic Flank Rocket (Image 3)
      const r = e.r;
      this.drawRibbedBell(ctx, 0, -r * 0.64, 7.2, 7.6, -1, "#fb7185", 6.5 + flick * 2);
      [-1, 1].forEach((s) => {
        ctx.fillStyle = flash ? "#ffffff" : "#9a3412";
        ctx.strokeStyle = "#fdba74";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(s * r * 0.38, 0);
        ctx.quadraticCurveTo(s * r * 1.02, -r * 0.18, s * r * 1.14, -r * 0.78);
        ctx.lineTo(s * r * 0.55, -r * 0.56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawTorpedoPod(ctx, s * r * 1.06, -r * 0.28, 4.1, 15, 1, "#fed7aa", "#431407", "#fb7185", true, 3);
      });
      ctx.fillStyle = makeCylGrad(r * 0.56, "#431407", "#d97706", "#ffedd5");
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.15);
      ctx.bezierCurveTo(r * 0.64, r * 0.45, r * 0.6, -r * 0.48, r * 0.36, -r * 0.72);
      ctx.lineTo(-r * 0.36, -r * 0.72);
      ctx.bezierCurveTo(-r * 0.6, -r * 0.48, -r * 0.64, r * 0.45, 0, r * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawRivetedBand(ctx, 0, r * 0.18, r * 1.02, 2.8, "#fed7aa", "#111827");
      this.drawPorthole(ctx, 0, -r * 0.2, 3.3, "#fecdd3", "#111827");
    } else if (e.kind === "interceptor") {
      // T5 Crimson Chrome Swept-Wing Cruiser (Image 1)
      const r = e.r;
      this.drawRibbedBell(ctx, -r * 0.28, -r * 0.72, 6.2, 7.6, -1, "#38bdf8", 7.5 + flick * 2.5);
      this.drawRibbedBell(ctx, r * 0.28, -r * 0.72, 6.2, 7.6, -1, "#38bdf8", 7.5 + flick * 2.5);
      [-1, 1].forEach((s) => {
        ctx.fillStyle = flash ? "#ffffff" : "#9f1239";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s * r * 0.38, r * 0.25);
        ctx.bezierCurveTo(s * r * 0.98, r * 0.12, s * r * 1.24, -r * 0.28, s * r * 1.18, -r * 0.85);
        ctx.lineTo(s * r * 0.56, -r * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawTorpedoPod(ctx, s * r * 1.14, -r * 0.24, 4.2, 18, 1, "#fecdd3", "#4c0519", "#38bdf8", true, 3.5);
      });
      // Main crimson-chrome stepped fuselage
      ctx.fillStyle = makeCylGrad(r * 0.54, "#4c0519", "#e11d48", "#ffe4e6");
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.26);
      ctx.lineTo(r * 0.3, r * 0.65);
      ctx.lineTo(r * 0.54, 0);
      ctx.lineTo(r * 0.44, -r * 0.76);
      ctx.lineTo(-r * 0.44, -r * 0.76);
      ctx.lineTo(-r * 0.54, 0);
      ctx.lineTo(-r * 0.3, r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawRivetedBand(ctx, 0, r * 0.42, r * 0.9, 2.8, "#e2e8f0", "#0f172a");
      this.drawRivetedBand(ctx, 0, -r * 0.3, r * 0.98, 3, "#e2e8f0", "#0f172a");
      this.drawPorthole(ctx, 0, r * 0.05, 3.8, "#38bdf8", "#0f172a");
    } else if (e.kind === "bomber") {
      // T7 Copper & Gunmetal Orbital Barge (Images 2 & 3)
      const r = e.r;
      [-r * 0.58, -r * 0.2, r * 0.2, r * 0.58].forEach((bx) => {
        this.drawRibbedBell(ctx, bx, -r * 0.66, 6.2, 7.2, -1, "#facc15", 7 + flick * 2.2);
      });
      ctx.fillStyle = makeCylGrad(r * 0.98, "#3f2e0d", "#d97706", "#fef08a");
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.2;
      drawRoundedRect(ctx, -r * 0.98, -r * 0.62, r * 1.96, r * 1.24, 9);
      ctx.fill();
      ctx.stroke();
      // Heavy industrial truss ribs
      this.drawGantryTruss(ctx, -r * 0.36, -r * 0.55, 3.8, r * 1.1, "rgba(15,23,42,0.7)", "#fde68a");
      this.drawGantryTruss(ctx, r * 0.36 - 3.8, -r * 0.55, 3.8, r * 1.1, "rgba(15,23,42,0.7)", "#fde68a");
      this.drawRivetedBand(ctx, 0, 0, r * 1.92, 4, "#fef08a", "#1c1917");
      [-r * 0.68, r * 0.68].forEach((ox) => {
        this.drawTorpedoPod(ctx, ox, r * 0.24, 5.2, 16, 1, "#fef08a", "#78350f", "#facc15", true, 0);
      });
      this.drawPorthole(ctx, 0, r * 0.28, 4.4, "#fef08a", "#1c1917");
    } else if (e.kind === "vanguard") {
      // T9 Brushed-Steel Space Battleship (Image 4)
      const r = e.r;
      [-r * 0.55, -r * 0.2, r * 0.2, r * 0.55].forEach((bx) => {
        this.drawRibbedBell(ctx, bx, -r * 0.72, 6.4, 8, -1, "#34d399", 8.5 + flick * 2.5);
      });
      // Swept steel battleship hull
      ctx.fillStyle = makeCylGrad(r * 1.12, "#1e293b", "#e2e8f0", "#ffffff");
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.24);
      ctx.lineTo(r * 0.54, r * 0.58);
      ctx.lineTo(r * 1.14, r * 0.14);
      ctx.lineTo(r * 0.96, -r * 0.78);
      ctx.lineTo(-r * 0.96, -r * 0.78);
      ctx.lineTo(-r * 1.14, r * 0.14);
      ctx.lineTo(-r * 0.54, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armor plate grid seams & warm amber vents (Image 4)
      ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.2);
      ctx.lineTo(r * 0.75, -r * 0.2);
      ctx.moveTo(-r * 0.65, r * 0.28);
      ctx.lineTo(r * 0.65, r * 0.28);
      ctx.moveTo(-r * 0.35, -r * 0.75);
      ctx.lineTo(-r * 0.35, r * 0.7);
      ctx.moveTo(r * 0.35, -r * 0.75);
      ctx.lineTo(r * 0.35, r * 0.7);
      ctx.stroke();
      [-r * 0.72, r * 0.72].forEach((vx) => {
        ctx.fillStyle = "#f97316";
        ctx.fillRect(vx - 3, -r * 0.62, 6, 4.5);
        this.drawTorpedoPod(ctx, vx, r * 0.14, 4.6, 17, 1, "#d1fae5", "#064e3b", "#34d399", true, 3.5);
      });
      this.drawRadarMast(ctx, 0, -2, 0.85, "#0f172a", "#34d399");
    } else if (e.kind === "dreadframe") {
      // T10 Imperial White Ark Warship (Image 2 mini-capital)
      const r = e.r;
      ctx.save();
      ctx.rotate(time * 1.8);
      ctx.strokeStyle = "rgba(248, 113, 113, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Bank of 5 glowing copper rocket nozzles at stern (-Y)
      [-r * 0.64, -r * 0.32, 0, r * 0.32, r * 0.64].forEach((bx) => {
        this.drawRibbedBell(ctx, bx, -r * 0.8, 6.2, 9.2, -1, "#fb923c", 9 + flick * 3);
      });
      // Towering segmented ceramic-white cylinder hull
      ctx.fillStyle = makeCylGrad(r * 0.92, "#475569", "#e2e8f0", "#ffffff");
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.18);
      ctx.quadraticCurveTo(r * 0.92, r * 0.82, r * 0.88, -r * 0.82);
      ctx.lineTo(-r * 0.88, -r * 0.82);
      ctx.quadraticCurveTo(-r * 0.92, r * 0.82, 0, r * 1.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin heavy external dark gantry trusses
      this.drawGantryTruss(ctx, -r * 0.72, -r * 0.74, 5, r * 1.48, "rgba(15,23,42,0.8)", "#cbd5e1");
      this.drawGantryTruss(ctx, r * 0.72 - 5, -r * 0.74, 5, r * 1.48, "rgba(15,23,42,0.8)", "#cbd5e1");
      // Segmented hull rings + crimson battle stencil
      this.drawRivetedBand(ctx, 0, -r * 0.36, r * 1.72, 3.6, "#fecaca", "#111827");
      this.drawRivetedBand(ctx, 0, r * 0.36, r * 1.66, 3.6, "#fecaca", "#111827");
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-r * 0.34, -4, r * 0.68, 8);
      // Bow antenna needle cluster
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.1;
      [-7, -2.5, 2.5, 7].forEach((ax, i) => {
        ctx.beginPath();
        ctx.moveTo(ax, r * 0.98);
        ctx.lineTo(ax, r * (1.2 + (i % 2 === 0 ? 0.14 : 0.28)));
        ctx.stroke();
      });
      this.drawPorthole(ctx, 0, 0, 5.2, "#f87171", "#0f172a");
    } else {
      // T1 Dart — Retro Copper & Chrome Pocket Rocket (Image 3)
      const r = e.r;
      this.drawRibbedBell(ctx, 0, -r * 0.62, 5.6, 6.2, -1, "#fb923c", 5.5 + flick * 2);
      [-1, 1].forEach((s) => {
        ctx.fillStyle = flash ? "#ffffff" : "#9a3412";
        ctx.strokeStyle = "#fdba74";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(s * r * 0.36, -r * 0.05);
        ctx.quadraticCurveTo(s * r * 0.95, -r * 0.22, s * r * 0.92, -r * 0.78);
        ctx.lineTo(s * r * 0.42, -r * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      // Copper-bronze bullet body pointing down
      ctx.fillStyle = makeCylGrad(r * 0.48, "#431407", "#d97706", "#ffedd5");
      ctx.strokeStyle = "#ff6b6b";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.18);
      ctx.bezierCurveTo(r * 0.58, r * 0.4, r * 0.56, -r * 0.48, r * 0.32, -r * 0.68);
      ctx.lineTo(-r * 0.32, -r * 0.68);
      ctx.bezierCurveTo(-r * 0.56, -r * 0.48, -r * 0.58, r * 0.4, 0, r * 1.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawRivetedBand(ctx, 0, -r * 0.14, r * 0.88, 2.2, "#fde68a", "#111827");
      this.drawPorthole(ctx, 0, r * 0.22, 2.6, "#ffedd5", "#111827");
    }

    // Enemy energy shield ring (scaled & pulsing with remaining charge)
    if (e.shield > 0 && e.maxShield > 0) {
      const spct = Math.max(0.2, Math.min(1, e.shield / e.maxShield));
      const pulse = 0.85 + Math.sin(time * 9 + e.id) * 0.15;
      ctx.save();
      ctx.strokeStyle = e.shieldFlash > 0 ? "#ffffff" : `rgba(103, 232, 249, ${(0.35 + spct * 0.52) * pulse})`;
      ctx.lineWidth = e.shieldFlash > 0 ? 3 : 1.6 + spct * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.5, e.r + 5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Stun crackle
    if (e.stunTimer > 0) {
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.5, e.r + 7 + Math.sin(time * 32) * 2), 0, Math.PI * 2);
      ctx.stroke();
    }

    // UAV lock reticle
    if (uavActive && e.kind !== "boss") {
      ctx.strokeStyle = "rgba(75, 227, 168, 0.75)";
      ctx.lineWidth = 1.3;
      const b = e.r + 5;
      ctx.strokeRect(-b, -b, b * 2, b * 2);
    }

    ctx.restore();

    // Compact shield + HP bars for damaged non-boss enemies
    if (e.kind !== "boss" && (e.hp < e.maxHp || e.shield < e.maxShield)) {
      const bw = Math.max(24, e.r * 1.65);
      const hpPct = Math.max(0, e.hp / Math.max(1, e.maxHp));
      const barY = e.y - e.r - 12;
      ctx.fillStyle = "rgba(0,0,0,0.68)";
      ctx.fillRect(e.x - bw / 2, barY, bw, 3.5);
      ctx.fillStyle = e.kind === "vault" ? "#ffd166" : "#ff6b6b";
      ctx.fillRect(e.x - bw / 2, barY, bw * hpPct, 3.5);
      if (e.maxShield > 0 && e.shield > 0) {
        const sPct = Math.max(0, Math.min(1, e.shield / e.maxShield));
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        ctx.fillRect(e.x - bw / 2, barY - 4.5, bw, 3);
        ctx.fillStyle = e.shieldFlash > 0 ? "#ffffff" : "#67e8f9";
        ctx.fillRect(e.x - bw / 2, barY - 4.5, bw * sPct, 3);
      }
      if ((e.tier ?? 1) >= 5 && e.kind !== "vault") {
        ctx.font = "800 8px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = (e.tier ?? 1) >= 9 ? "#fde047" : "#e2e8f0";
        ctx.fillText(`T${e.tier}`, e.x, barY - 6.5);
      }
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
    const style = e.bossStyle || "carrier";
    const flash = e.flash > 0;
    const flick = Math.sin(time * 40 + e.id);
    const palette =
      style === "lancer"
        ? { dark: "#1e293b", mid: "#cbd5e1", light: "#ffffff", trim: "#60a5fa", core: "#a5f3fc", exhaust: "#f97316" }
        : style === "dreadnought"
          ? { dark: "#475569", mid: "#e2e8f0", light: "#ffffff", trim: "#fb923c", core: "#fde68a", exhaust: "#ea580c" }
          : style === "weaver"
            ? { dark: "#312e81", mid: "#cbd5e1", light: "#f8fafc", trim: "#c084fc", core: "#f5d0fe", exhaust: "#c084fc" }
            : style === "citadel"
              ? { dark: "#450a0a", mid: "#e2e8f0", light: "#ffffff", trim: "#fb7185", core: "#ffd166", exhaust: "#fb923c" }
              : { dark: "#334155", mid: "#e2e8f0", light: "#ffffff", trim: "#ff8c66", core: "#ffd166", exhaust: "#ea580c" };

    const r = e.r;
    const cylGrad = (hw: number) => {
      if (flash) return "#ffffff";
      const g = ctx.createLinearGradient(-hw, 0, hw, 0);
      g.addColorStop(0, palette.dark);
      g.addColorStop(0.28, palette.mid);
      g.addColorStop(0.5, palette.light);
      g.addColorStop(0.75, palette.mid);
      g.addColorStop(1, palette.dark);
      return g;
    };

    // Rotating orbital armor ring around boss
    ctx.save();
    ctx.rotate(time * (0.9 + e.phase * 0.35));
    ctx.strokeStyle = palette.trim + "66";
    ctx.lineWidth = e.isApexBoss ? 3 : 2;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.5, r * 1.28), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const nodes = e.isApexBoss ? 6 : 4;
    for (let i = 0; i < nodes; i++) {
      const a = (i * Math.PI * 2) / nodes;
      ctx.fillStyle = palette.core;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28, e.isApexBoss ? 4.8 : 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Extra counter-rotating crown ring for Apex Bosses (Levels 8, 9, 10)
    if (e.isApexBoss) {
      ctx.save();
      ctx.rotate(-time * (1.3 + e.phase * 0.25));
      ctx.strokeStyle = palette.core + "88";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.5, r * 1.48), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (style === "citadel") {
      // L10 Omega Eclipse — Colossal Hybrid Flagship (Images 1 + 2 + 3 + 4)
      [-0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78].forEach((f) => {
        this.drawRibbedBell(ctx, f * r, -r * 0.72, 10.5, 13.5, -1, palette.exhaust, 16 + flick * 4.5);
      });
      // Swept crimson-chrome retro fins with torpedo wingtip lances (Image 1)
      [-1, 1].forEach((s) => {
        ctx.fillStyle = flash ? "#ffffff" : "#881337";
        ctx.strokeStyle = palette.trim;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(s * r * 0.56, r * 0.34);
        ctx.bezierCurveTo(s * r * 1.22, r * 0.2, s * r * 1.42, -r * 0.25, s * r * 1.32, -r * 0.78);
        ctx.lineTo(s * r * 0.72, -r * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawTorpedoPod(ctx, s * r * 1.26, -r * 0.14, 9.5, 34, 1, "#ffe4e6", "#4c0519", "#ffd166", true, 9 + flick * 2.5);
      });
      // Ceramic-white Ark central hull (Image 2)
      ctx.fillStyle = cylGrad(r * 0.78);
      ctx.strokeStyle = palette.trim;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.15);
      ctx.quadraticCurveTo(r * 0.88, r * 0.84, r * 0.82, -r * 0.74);
      ctx.lineTo(-r * 0.82, -r * 0.74);
      ctx.quadraticCurveTo(-r * 0.88, r * 0.84, 0, r * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawGantryTruss(ctx, -r * 0.66, -r * 0.66, 7.5, r * 1.35, "rgba(15,23,42,0.82)", "#e2e8f0");
      this.drawGantryTruss(ctx, r * 0.66 - 7.5, -r * 0.66, 7.5, r * 1.35, "rgba(15,23,42,0.82)", "#e2e8f0");
      this.drawRivetedBand(ctx, 0, -r * 0.36, r * 1.56, 5.2, "#fde68a", "#111827");
      this.drawRivetedBand(ctx, 0, r * 0.38, r * 1.48, 5.2, "#fde68a", "#111827");
      // Stenciled crimson markings & side portholes
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(-r * 0.44, -r * 0.14, r * 0.24, 5);
      ctx.fillRect(r * 0.2, -r * 0.14, r * 0.24, 5);
      this.drawPorthole(ctx, -r * 0.42, r * 0.14, 5.5, "#ffd166", "#0f172a");
      this.drawPorthole(ctx, r * 0.42, r * 0.14, 5.5, "#ffd166", "#0f172a");
      // Tall cross-braced radar mast (Image 4)
      this.drawRadarMast(ctx, 0, -r * 0.25, 1.35, "#0f172a", "#ffd166");
    } else if (style === "lancer" || style === "weaver") {
      // Chrome & Steel Retro-Battleship (Image 4)
      [-0.68, -0.34, 0, 0.34, 0.68].forEach((f) => {
        this.drawRibbedBell(ctx, f * r, -r * 0.68, 9.5, 12, -1, palette.exhaust, 14 + flick * 4);
      });
      ctx.fillStyle = cylGrad(r * 1.18);
      ctx.strokeStyle = palette.trim;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.12);
      ctx.lineTo(r * 0.56, r * 0.62);
      ctx.lineTo(r * 1.24, r * 0.04);
      ctx.lineTo(r * 0.98, -r * 0.7);
      ctx.lineTo(-r * 0.98, -r * 0.7);
      ctx.lineTo(-r * 1.24, r * 0.04);
      ctx.lineTo(-r * 0.56, r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Armor panel grid + warm amber rim vents
      ctx.strokeStyle = "rgba(15, 23, 42, 0.46)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, -r * 0.22);
      ctx.lineTo(r * 0.92, -r * 0.22);
      ctx.moveTo(-r * 0.85, r * 0.26);
      ctx.lineTo(r * 0.85, r * 0.26);
      ctx.moveTo(-r * 0.44, -r * 0.68);
      ctx.lineTo(-r * 0.44, r * 0.7);
      ctx.moveTo(r * 0.44, -r * 0.68);
      ctx.lineTo(r * 0.44, r * 0.7);
      ctx.stroke();
      [-r * 0.82, r * 0.82].forEach((tx) => {
        ctx.fillStyle = "#f97316";
        ctx.fillRect(tx - 6, -r * 0.56, 12, 6);
        this.drawTorpedoPod(ctx, tx, r * 0.14, 8, 28, 1, "#f1f5f9", "#1e293b", palette.trim, true, 6 + flick * 2);
      });
      this.drawRivetedBand(ctx, 0, -r * 0.48, r * 1.85, 4.4, palette.core, "#0f172a");
      this.drawRadarMast(ctx, 0, -r * 0.12, 1.4, "#0f172a", palette.core);
    } else {
      // Ceramic-White Industrial Ark Dreadnought (Image 2 — carrier & dreadnought)
      [-0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78].forEach((f) => {
        this.drawRibbedBell(ctx, f * r, -r * 0.74, 10, 13, -1, palette.exhaust, 15 + flick * 4);
      });
      // Armored flanking pod decks
      [-1, 1].forEach((s) => {
        ctx.fillStyle = flash ? "#ffffff" : "#64748b";
        ctx.strokeStyle = palette.trim;
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, s > 0 ? r * 0.62 : -r * 1.14, -r * 0.5, r * 0.52, r * 0.96, 6);
        ctx.fill();
        ctx.stroke();
        this.drawTorpedoPod(ctx, s * r * 1.05, r * 0.08, 7.5, 28, 1, "#e2e8f0", "#334155", palette.trim, true, 5);
      });
      // Segmented ceramic-white cylinder Ark core
      ctx.fillStyle = cylGrad(r * 0.8);
      ctx.strokeStyle = palette.trim;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.12);
      ctx.quadraticCurveTo(r * 0.86, r * 0.82, r * 0.8, -r * 0.76);
      ctx.lineTo(-r * 0.8, -r * 0.76);
      ctx.quadraticCurveTo(-r * 0.86, r * 0.82, 0, r * 1.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Exposed dark vertical gantry trusses
      this.drawGantryTruss(ctx, -r * 0.64, -r * 0.66, 7, r * 1.38, "rgba(15,23,42,0.8)", "#cbd5e1");
      this.drawGantryTruss(ctx, r * 0.64 - 7, -r * 0.66, 7, r * 1.38, "rgba(15,23,42,0.8)", "#cbd5e1");
      this.drawRivetedBand(ctx, 0, -r * 0.34, r * 1.56, 4.8, "#f8fafc", "#111827");
      this.drawRivetedBand(ctx, 0, r * 0.36, r * 1.48, 4.8, "#f8fafc", "#111827");
      // Stenciled red industrial stripes
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-r * 0.42, -r * 0.06, r * 0.16, r * 0.24);
      ctx.fillRect(r * 0.26, -r * 0.06, r * 0.16, r * 0.24);
      // Bow antenna needle masts
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.4;
      [-14, -7, 0, 7, 14].forEach((ax, i) => {
        ctx.beginPath();
        ctx.moveTo(ax, r * 0.94);
        ctx.lineTo(ax, r * (1.18 + (i % 2 === 0 ? 0.1 : 0.22)));
        ctx.stroke();
      });
    }

    // Pulsing weakpoint reactor core (framed in a brass/dark porthole turret)
    const pulse = 1 + 0.12 * Math.sin(time * (4 + e.phase * 2));
    this.drawPorthole(ctx, 0, 6, Math.max(10, 14 * pulse), palette.core, "#0f172a");
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 6, Math.max(2, 5.5 * pulse), 0, Math.PI * 2);
    ctx.fill();

    // Boss Core Exposed golden vulnerable target ring (+40% damage window)
    if ((e.exposedTimer ?? 0) > 0) {
      const expPulse = 0.5 + 0.5 * Math.sin(time * 18);
      const ringR = Math.max(22, 34 + expPulse * 8);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + expPulse * 0.4})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -time * 80;
      ctx.beginPath();
      ctx.arc(0, 6, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
