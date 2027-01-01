import { audio } from "./audio";
import { CommanderVoice } from "./commander";
import {
  APEX_BOSSES,
  clamp,
  COMBAT_ENEMY_ORDER,
  DEFAULT_HULL_ID,
  ENEMY_TIER_SPECS,
  FORGE_MODS,
  getDivisionInfo,
  getHangarCost,
  getHull,
  getLevelDurationSec,
  getLevelTitle,
  getPilotRankInfo,
  getSector,
  getSectorIndex,
  HANGAR_UPGRADES,
  isBossLevel,
  KILLSTREAK_META,
  loadStats,
  MODIFIERS,
  OVERCLOCK_OPTIONS,
  resolveHullColors,
  rollBounties,
  saveStats,
  getSecretLevel,
  SECTORS,
  SKINS,
  STANCE_META,
  SYNERGIES,
  TOTAL_CAMPAIGN_LEVELS,
  UPGRADES,
} from "./data";
import { KeelbreakRenderer } from "./renderer";
import {
  Asteroid,
  BannerEvent,
  BountyKind,
  CombatStance,
  ContractKind,
  ElimEvent,
  Enemy,
  EnemyBullet,
  EnemyKind,
  FloatingText,
  ForgeModId,
  GameMode,
  GamePhase,
  HangarUpgradeId,
  HazardZone,
  Hitmarker,
  HomingMissile,
  HotZone,
  HullId,
  KillstreakId,
  LightningArc,
  LiveContract,
  MatchMedal,
  ModifierConfig,
  OrbitalStrike,
  OverclockId,
  Particle,
  PerkId,
  PersistentStats,
  Pickup,
  PlayerBullet,
  PlayerState,
  SecretLevelId,
  SecretPortal,
  Shockwave,
  SkinId,
  SlagShard,
  SpinOffDebris,
  Star,
  SynergyId,
  UISnapshot,
  UpgradeConfig,
  UpgradeId,
  UpgradeTier,
  Wreckage,
} from "./types";

const MAX_PARTICLES = 180;
const MAX_ENEMY_BULLETS = 160;
const MAX_PLAYER_BULLETS = 96;
const MAX_MISSILES = 20;
const MAX_SLAG_SHARDS = 36;
const MAX_SHOCKWAVES = 24;
const MAX_LIGHTNING_ARCS = 28;
const MAX_HITMARKERS = 24;
const MAX_TEXTS = 28;
const MAX_PICKUPS = 48;
const MAX_ASTEROIDS = 18;
const FIXED_DT_CAP = 0.05;

export class KeelbreakEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new KeelbreakRenderer();
  private onSnapshot: (snap: UISnapshot) => void;

  private width = 420;
  private height = 740;
  private dpr = 1;
  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private snapshotTimer = 0;
  private disposed = false;

  private stats: PersistentStats;
  private phase: GamePhase = "title";
  private mode: GameMode = "campaign";
  private selectedHullId: HullId = DEFAULT_HULL_ID;

  private wave = 1;
  private endless = false;
  private levelElapsed = 0;
  private levelDuration = 60;
  private levelClearing = false;
  private levelClearTimer = 0;
  private modifier: ModifierConfig = MODIFIERS[0];

  private score = 0;
  private salvage = 0;
  private runScrapEarned = 0;
  private runAlloyEarned = 0;
  private lastRunScrap = 0;
  private lastRunAlloy = 0;
  private lastRunXp = 0;
  private lastRunRpDelta = 0;
  private newlyUnlockedSkins: SkinId[] = [];
  private isNewBest = false;

  private combo = 1;
  private maxCombo = 1;
  private comboTimer = 0;
  private grazes = 0;
  private redlineVents = 0;
  private kills = 0;
  private bossesDefeated = 0;
  private vaultsBroken = 0;
  private hitsTaken = 0;
  private killstreakCount = 0;
  private bestStreak = 0;
  private readyStreak: KillstreakId | null = null;
  private streakAwarded = new Set<KillstreakId>();

  private overbreakCharge = 0;
  private overbreakTimer = 0;
  private powerBoostTimer = 0;
  private uavTimer = 0;
  private wingmanTimer = 0;
  private wingmanFireCd = 0;
  private timeSlowTimer = 0;
  private hitstopTimer = 0;
  private ventBufferTimer = 0;
  private screenShake = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashAlpha = 0;
  private flashColor = "#ffffff";

  private spawnTimer = 1.0;
  private asteroidTimer = 2.6;
  private hazardTimer = 5.5;
  private supplyTimer = 18;
  private vaultTimer = 14;
  private bossSpawned = false;
  private nextEnemyId = 1;
  private bannerSeq = 1;
  private elimSeq = 1;
  private banner: BannerEvent | null = null;
  private bannerTimer = 0;
  private elimToast: ElimEvent | null = null;
  private elimTimer = 0;
  private bayChoices: UpgradeConfig[] = [];
  private rerollCount = 0;
  private activeSynergies = new Set<SynergyId>();
  private medals: MatchMedal[] = [];

  private hotZone: HotZone = { active: false, x: 210, y: 420, r: 150, targetR: 110, playerInside: false };
  private hotZoneTimer = 0;

  private player: PlayerState;
  private stars: Star[] = [];
  private wreckage: Wreckage[] = [];
  private hazards: HazardZone[] = [];
  private asteroids: Asteroid[] = [];
  private pickups: Pickup[] = [];
  private enemies: Enemy[] = [];
  private playerBullets: PlayerBullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private slagShards: SlagShard[] = [];
  private missiles: HomingMissile[] = [];
  private lightningArcs: LightningArc[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private texts: FloatingText[] = [];
  private hitmarkers: Hitmarker[] = [];
  private orbitalStrikes: OrbitalStrike[] = [];
  private spinOffs: SpinOffDebris[] = [];
  private secretPortal: SecretPortal | null = null;
  private activeSecretId: SecretLevelId | null = null;
  private pendingSecretId: SecretLevelId | null = null;
  private levelVents = 0;
  private levelGrazes = 0;
  private levelHitsTaken = 0;
  private dyingTimer = 0;
  private playerSpinAngle = 0;
  private warpTransition = 0;
  private returnWaveAfterSecret = 1;
  private levelIntroTimer = 0;
  private bossAlertTimer = 0;
  private lastBriefing = "";
  private immortalMode = false;
  private stance: CombatStance = "balanced";
  private contract: LiveContract | null = null;
  private contractsCompleted = 0;
  private shieldsBroken = 0;
  private commander: CommanderVoice;
  private prevPlayerX = 210;
  private prevPlayerY = 580;
  private playerEstVx = 0;
  private playerEstVy = 0;
  private shieldHitAt = new Map<number, number>();
  private bossShieldPhaseDone = new Map<number, number>();

  private keys = new Set<string>();
  private dragActive = false;
  private dragPointerId: number | null = null;
  private dragLastX = 0;
  private dragLastY = 0;
  private lastTapAt = 0;

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: UISnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable");
    this.ctx = ctx;
    this.onSnapshot = onSnapshot;
    this.commander = new CommanderVoice(() => this.emitSnapshot(false));
    this.stats = loadStats();
    this.player = this.createPlayer(this.selectedHullId);

    this.syncAudioPrefs();

    this.resize(canvas.clientWidth || 420, canvas.clientHeight || 740);
    this.seedBackdrop();
    this.emitSnapshot(true);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private createPlayer(hullId: HullId): PlayerState {
    const h = getHull(hullId);
    const hg = this.stats.hangar;
    const mod = this.stats.equippedMod;
    const perk = this.stats.activePerk;

    const maxHp = h.maxHp + hg.plating * 8;
    const speedMult = 1;
    const damageMult = 1 + hg.weapons * 0.05;
    const rateMult = 1 + (mod === "autoloader" ? 0.12 : 0);
    const coolMult =
      1 + hg.cooling * 0.06 + (perk === "sleight" ? 0.18 : 0) + (mod === "cryosink" ? 0.14 : 0);
    const crMult =
      h.crMult *
      (1 + hg.salvage * 0.1) *
      (perk === "scavenger" ? 1.25 : 1) *
      (mod === "magcoil" ? 1.15 : 1);
    const magnetRadius =
      h.magnetRadius *
      (1 + hg.salvage * 0.1) *
      (perk === "scavenger" ? 1.22 : 1) *
      (mod === "magcoil" ? 1.35 : 1);
    const critChance = (hullId === "phantom" ? 0.18 : 0.05) + (mod === "critcore" ? 0.14 : 0);
    const shieldMax = mod === "shieldcell" ? 1 : 0;

    return {
      hullId,
      x: this.width * 0.5,
      y: this.height * 0.78,
      vx: 0,
      vy: 0,
      bank: 0,
      hp: maxHp,
      maxHp,
      heat: 0,
      overheated: false,
      lockTimer: 0,
      lockDuration: 1.55 * (perk === "sleight" ? 0.75 : 1) * (mod === "cryosink" ? 0.78 : 1),
      fireCooldown: 0,
      shotCount: 0,
      invuln: 0,
      extraInvuln: perk === "ghost" ? 0.35 : 0,
      ventInvuln: 0,
      cloakTimer: 0,
      wallTimer: 0,
      recoil: 0,
      grazeFlash: 0,
      inRedline: false,
      inSuperZone: false,
      signatureCd: 0,
      signatureMaxCd: h.signatureCooldown,
      damageMult,
      rateMult,
      coolMult,
      speedMult,
      crMult,
      critChance,
      dmgReduce: 0,
      magnetRadius,
      tripleShots: 0,
      plasmaLevel: 0,
      plasmaCd: 0.9,
      lightningLevel: 0,
      missileLevel: 0,
      missileCd: 2.2,
      pierceBonus: 0,
      shieldMax,
      shieldCharges: shieldMax,
      shieldRechargeTimer: 0,
      shieldRechargeDur: 13,
      shieldFlash: 0,
      emergencyLevel: 0,
      emergencyUsedThisWave: false,
      empLevel: 0,
      timeSlowLevel: 0,
      bonusShards: 0,
      shardDmgMult: 1,
      shardSpeedMult: 1,
      ventHeal: 0,
      ventRadius: 1,
      redlineMin: 70,
      superMin: 84,
      superMax: 95,
      waveHeal: 0,
      upgrades: {},
    };
  }

  private seedBackdrop(): void {
    this.stars = [];
    const tints = ["#ffffff", "#cfe4ff", "#ffe9d2", "#dfc8ff"];
    for (let i = 0; i < 82; i++) {
      const layer = (i < 42 ? 0 : i < 68 ? 1 : 2) as 0 | 1 | 2;
      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        layer,
        s: layer === 0 ? 0.8 + Math.random() * 0.6 : layer === 1 ? 1.2 + Math.random() * 0.8 : 1.7 + Math.random() * 1.1,
        v: layer === 0 ? 18 + Math.random() * 14 : layer === 1 ? 42 + Math.random() * 24 : 88 + Math.random() * 38,
        twinklePhase: Math.random() * Math.PI * 2,
        tint: tints[Math.floor(Math.random() * tints.length)],
      });
    }
    this.wreckage = [];
    for (let i = 0; i < 5; i++) {
      const kinds: Wreckage["kind"][] = ["girder", "panel", "ring", "hulk"];
      this.wreckage.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vy: 14 + Math.random() * 18,
        w: 28 + Math.random() * 44,
        h: 12 + Math.random() * 24,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
        alpha: 0.14 + Math.random() * 0.16,
      });
    }
  }

  public resize(cssW: number, cssH: number): void {
    const w = Math.max(240, Math.round(cssW));
    const h = Math.max(360, Math.round(cssH));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.player) {
      this.player.x = clamp(this.player.x, 26, this.width - 26);
      this.player.y = clamp(this.player.y, 44, this.height - 44);
    }
  }

  // ---------- Public UI Actions ----------

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.emitSnapshot(true);
  }

  public selectHull(id: HullId): void {
    this.selectedHullId = id;
    if (this.phase === "title") {
      this.player = this.createPlayer(id);
      this.player.x = this.width * 0.5;
      this.player.y = this.height * 0.72;
    }
    this.emitSnapshot(true);
  }

  public setPerk(id: PerkId): void {
    this.stats.activePerk = id;
    saveStats(this.stats);
    audio.playUiClick();
    this.emitSnapshot(true);
  }

  public equipSkin(id: SkinId): void {
    if (!this.stats.unlockedSkins.includes(id)) return;
    this.stats.equippedSkin = id;
    saveStats(this.stats);
    audio.playUiClick();
    this.emitSnapshot(true);
  }

  public buyHangarUpgrade(id: HangarUpgradeId): void {
    const cfg = HANGAR_UPGRADES.find((u) => u.id === id);
    if (!cfg) return;
    const cur = this.stats.hangar[id] || 0;
    if (cur >= cfg.maxLevel) return;
    const cost = getHangarCost(cfg, cur);
    if (this.stats.metaScrap < cost) return;
    this.stats.metaScrap -= cost;
    this.stats.hangar[id] = cur + 1;
    saveStats(this.stats);
    audio.playHangarBuy();
    this.emitSnapshot(true);
  }

  public craftOrEquipMod(id: ForgeModId): void {
    const cfg = FORGE_MODS.find((m) => m.id === id);
    if (!cfg) return;
    if (this.stats.craftedMods.includes(id)) {
      this.stats.equippedMod = this.stats.equippedMod === id ? null : id;
      saveStats(this.stats);
      audio.playUiClick();
      this.emitSnapshot(true);
      return;
    }
    if (this.stats.metaScrap < cfg.scrapCost || this.stats.alloy < cfg.alloyCost) return;
    this.stats.metaScrap -= cfg.scrapCost;
    this.stats.alloy -= cfg.alloyCost;
    this.stats.craftedMods.push(id);
    this.stats.equippedMod = id;
    saveStats(this.stats);
    audio.playForgeCraft();
    this.emitSnapshot(true);
  }

  public startRun(hullId?: HullId, mode?: GameMode): void {
    audio.unlock();
    if (hullId) this.selectedHullId = hullId;
    if (mode) this.mode = mode;

    this.phase = "play";
    this.wave = 1;
    this.endless = false;
    this.score = 0;
    this.salvage = this.stats.hangar.capacitor * 20;
    this.runScrapEarned = 0;
    this.runAlloyEarned = 0;
    this.lastRunScrap = 0;
    this.lastRunAlloy = 0;
    this.lastRunXp = 0;
    this.lastRunRpDelta = 0;
    this.newlyUnlockedSkins = [];
    this.isNewBest = false;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.grazes = 0;
    this.redlineVents = 0;
    this.kills = 0;
    this.bossesDefeated = 0;
    this.vaultsBroken = 0;
    this.hitsTaken = 0;
    this.killstreakCount = 0;
    this.bestStreak = 0;
    this.readyStreak = null;
    this.streakAwarded.clear();
    this.overbreakCharge = 0;
    this.overbreakTimer = 0;
    this.powerBoostTimer = 0;
    this.uavTimer = 0;
    this.wingmanTimer = 0;
    this.timeSlowTimer = 0;
    this.hitstopTimer = 0;
    this.ventBufferTimer = 0;
    this.activeSynergies.clear();
    this.medals = [];
    this.rerollCount = 0;

    this.hazards = [];
    this.asteroids = [];
    this.pickups = [];
    this.enemies = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.slagShards = [];
    this.missiles = [];
    this.lightningArcs = [];
    this.particles = [];
    this.shockwaves = [];
    this.texts = [];
    this.hitmarkers = [];
    this.orbitalStrikes = [];
    this.spinOffs = [];
    this.secretPortal = null;
    this.activeSecretId = null;
    this.pendingSecretId = null;
    this.dyingTimer = 0;
    this.playerSpinAngle = 0;
    this.warpTransition = 0;

    this.player = this.createPlayer(this.selectedHullId);
    this.prevPlayerX = this.player.x;
    this.prevPlayerY = this.player.y;
    this.playerEstVx = 0;
    this.playerEstVy = 0;
    this.shieldHitAt.clear();
    this.bossShieldPhaseDone.clear();
    this.stance = "balanced";
    this.contract = null;
    this.contractsCompleted = 0;
    this.shieldsBroken = 0;
    this.beginLevel(1);
    this.syncMusic();
    this.emitSnapshot(true);
  }

  public enterPendingSecret(): void {
    if (!this.pendingSecretId) return;
    const id = this.pendingSecretId;
    this.pendingSecretId = null;
    this.startSecretLevel(id);
  }

  public continueEndless(): void {
    this.endless = true;
    this.phase = "play";
    this.beginLevel(this.wave + 1);
    this.syncMusic();
    this.emitSnapshot(true);
  }

  public returnToTitle(): void {
    this.phase = "title";
    this.commander.cancel();
    this.enemies = [];
    this.enemyBullets = [];
    this.playerBullets = [];
    this.hazards = [];
    this.orbitalStrikes = [];
    this.hotZone.active = false;
    this.levelIntroTimer = 0;
    this.bossAlertTimer = 0;
    this.shieldHitAt.clear();
    this.bossShieldPhaseDone.clear();
    this.player = this.createPlayer(this.selectedHullId);
    this.player.x = this.width * 0.5;
    this.player.y = this.height * 0.72;
    this.prevPlayerX = this.player.x;
    this.prevPlayerY = this.player.y;
    this.playerEstVx = 0;
    this.playerEstVy = 0;
    this.syncMusic();
    this.emitSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === "play") {
      this.phase = "pause";
      this.commander.cancel();
      this.clearInputs();
      this.syncMusic();
      this.emitSnapshot(true);
    } else if (this.phase === "pause") {
      this.phase = "play";
      this.syncMusic();
      this.emitSnapshot(true);
    }
  }

  public pauseIfPlaying(): void {
    if (this.phase === "play") this.togglePause();
  }

  public pickUpgrade(id: UpgradeId): void {
    if (this.phase !== "upgrade") return;
    const cfg = UPGRADES.find((u) => u.id === id);
    if (!cfg) return;
    const cur = this.player.upgrades[id] || 0;
    if (cur >= cfg.maxStacks) return;

    this.player.upgrades[id] = cur + 1;
    this.applyUpgradeEffect(id);
    this.checkSynergies();
    audio.playUpgrade();

    this.phase = "play";
    this.beginLevel(this.wave + 1);
    this.syncMusic();
    this.emitSnapshot(true);
  }

  public pickOverclock(id: OverclockId): void {
    if (this.phase !== "upgrade") return;
    const p = this.player;
    if (id === "oc_dmg") {
      p.damageMult += 0.12;
      this.pushElim("OVERCLOCK: WEAPONS", "+12% all weapon damage", "#fb7185");
    } else if (id === "oc_hull") {
      p.maxHp += 25;
      p.hp = p.maxHp;
      this.pushElim("OVERCLOCK: BULKHEAD", "+25 Max HP & Full Repair", "#4be3a8");
    } else {
      p.rateMult += 0.1;
      p.coolMult += 0.16;
      p.crMult *= 1.1;
      this.pushElim("OVERCLOCK: REACTOR", "+10% Rate · +16% Cool · +10% CR", "#ffd166");
    }
    audio.playUpgrade();
    this.phase = "play";
    this.beginLevel(this.wave + 1);
    this.syncMusic();
    this.emitSnapshot(true);
  }

  public cycleStance(): void {
    audio.unlock();
    const order: CombatStance[] = ["balanced", "assault", "fortress"];
    const next = order[(order.indexOf(this.stance) + 1) % order.length];
    this.stance = next;
    const meta = STANCE_META[next];
    audio.playUiClick();
    if (this.phase === "play") {
      this.addText(this.player.x, this.player.y - 30, `STANCE: ${meta.label.toUpperCase()}`, meta.accent, 11, true);
    }
    this.emitSnapshot(true);
  }

  public repairInBay(): void {
    if (this.phase !== "upgrade") return;
    const cost = this.getRepairCost();
    if (this.salvage < cost || this.player.hp >= this.player.maxHp) return;
    this.salvage -= cost;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.3));
    audio.playPickup("med");
    this.emitSnapshot(true);
  }

  public rerollBay(): void {
    if (this.phase !== "upgrade") return;
    const cost = this.getRerollCost();
    if (this.salvage < cost) return;
    this.salvage -= cost;
    this.rerollCount += 1;
    this.bayChoices = this.rollBayChoices();
    audio.playUiClick();
    this.emitSnapshot(true);
  }

  public triggerVent(): void {
    audio.unlock();
    if (this.phase !== "play") return;
    if (this.player.overheated || this.player.heat < 12) {
      this.ventBufferTimer = 0.18;
      return;
    }
    this.executeVent();
  }

  public triggerSignature(): void {
    audio.unlock();
    if (this.phase !== "play") return;
    const p = this.player;
    if (p.signatureCd > 0) return;
    p.signatureCd = p.signatureMaxCd;
    audio.playSignature(p.hullId);

    if (p.hullId === "kestrel") {
      // Phase Blink: short invuln + clear bullets nearby + upward surge
      p.invuln = Math.max(p.invuln, 0.85);
      p.y = clamp(p.y - 68, 60, this.height - 46);
      this.clearBulletsInRadius(p.x, p.y, 130, true);
      this.spawnShockwave(p.x, p.y, 130, "#63e2ff", 4);
      this.addText(p.x, p.y - 28, "BLINK!", "#b5f8ff", 13, true);
    } else if (p.hullId === "anvil") {
      // Bulwark Wall: 3.8s forward plasma wall that vaporizes enemy bullets
      p.wallTimer = 3.8;
      this.spawnShockwave(p.x, p.y - 34, 95, "#ffae5c", 4);
      this.addText(p.x, p.y - 36, "BULWARK!", "#ffe2a8", 13, true);
    } else if (p.hullId === "cinder") {
      // Thermal Surge: jump into sweet spot & launch slag volley
      p.overheated = false;
      p.heat = (p.superMin + p.superMax) * 0.5;
      p.inRedline = true;
      p.inSuperZone = true;
      this.spawnSlagVolley(5, true);
      this.addText(p.x, p.y - 28, "SURGE!", "#4be3a8", 13, true);
    } else {
      // Phantom Shadow Cloak: 3s invuln stealth + guaranteed crits
      p.cloakTimer = 3.0;
      p.invuln = Math.max(p.invuln, 3.0);
      this.spawnShockwave(p.x, p.y, 100, "#c084fc", 3);
      this.addText(p.x, p.y - 28, "CLOAK!", "#f3e8ff", 13, true);
    }
    this.emitSnapshot(true);
  }

  public triggerOverbreak(): void {
    audio.unlock();
    if (this.phase !== "play" || this.overbreakCharge < 1 || this.overbreakTimer > 0) return;
    this.overbreakCharge = 0;
    this.overbreakTimer = 6.5;
    this.player.heat = 0;
    this.player.overheated = false;
    this.clearBulletsInRadius(this.player.x, this.player.y, 320, true);
    this.spawnShockwave(this.player.x, this.player.y, 260, "#ffd166", 6);
    this.addShake(11);
    this.flash("#ffd166", 0.24);
    this.advanceBounty("overbreaks", 1);
    audio.playOverbreakStart();
    this.showBanner("OVERBREAK ENGAGED", "Zero heat · Heavy firepower", "#ffd166");
    this.emitSnapshot(true);
  }

  public triggerKillstreak(): void {
    audio.unlock();
    if (this.phase !== "play" || !this.readyStreak) return;
    const id = this.readyStreak;
    this.readyStreak = null;
    if (id === "uav") {
      this.uavTimer = 11;
      audio.playUavPing();
      this.pushElim("RECON UAV", "Auto-targeting & +25% crit", "#4be3a8");
    } else if (id === "strike") {
      audio.playOrbitalStrike();
      const xs = [this.width * 0.24, this.width * 0.5, this.width * 0.76];
      for (const x of xs) {
        this.orbitalStrikes.push({ x, width: 62, telegraph: 0.45, life: 0.65, maxLife: 0.65, didDamage: false });
      }
      this.pushElim("ORBITAL STRIKE", "3 plasma beams inbound", "#ff9f43");
    } else if (id === "wingman") {
      this.wingmanTimer = 12;
      audio.playUavPing();
      this.pushElim("GUNSHIP WING", "Twin escort drones online", "#63e2ff");
    } else {
      audio.playNovaBlast();
      this.enemyBullets = [];
      this.flash("#ffd166", 0.42);
      this.addShake(16);
      this.spawnShockwave(this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height), "#ffd166", 8);
      for (const e of [...this.enemies]) {
        this.damageEnemy(e, e.kind === "boss" ? e.maxHp * 0.22 : 9999, true);
      }
      // Restart killstreak cycle so skilled players keep earning streaks across long runs
      this.killstreakCount = 0;
      this.streakAwarded.clear();
      this.pushElim("NOVA EMP", "Arena wiped · Streaks cycled", "#ffd166");
    }
    this.emitSnapshot(true);
  }

  public toggleSfx(): void {
    this.stats.sfxEnabled = !this.stats.sfxEnabled;
    this.syncAudioPrefs();
    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  public toggleMusic(): void {
    this.stats.musicEnabled = !this.stats.musicEnabled;
    this.syncAudioPrefs();
    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  public toggleComms(): void {
    this.stats.commsEnabled = !this.stats.commsEnabled;
    this.syncAudioPrefs();
    saveStats(this.stats);
    if (this.stats.commsEnabled) {
      this.commander.speak(this.lastBriefing || "Commander comms online. Ready for launch.", true);
    }
    this.emitSnapshot(true);
  }

  public replayBriefing(): void {
    const line =
      this.lastBriefing ||
      "Commander online. Select your hull and mode to launch sortie.";
    this.commander.speak(line, true);
    this.emitSnapshot(true);
  }

  public setVolume(v: number): void {
    this.stats.volume = clamp(v, 0, 1);
    this.syncAudioPrefs();
    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  public setSensitivity(v: number): void {
    this.stats.sensitivity = clamp(v, 0.8, 2.2);
    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  public toggleReducedShake(): void {
    this.stats.reducedShake = !this.stats.reducedShake;
    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  public toggleHighContrast(): void {
    this.stats.highContrast = !this.stats.highContrast;
    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  public toggleAutoVent(): void {
    this.stats.autoVent = !this.stats.autoVent;
    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  public toggleImmortal(): void {
    this.immortalMode = !this.immortalMode;
    if (this.immortalMode) {
      this.player.hp = this.player.maxHp;
      this.player.overheated = false;
      this.dyingTimer = 0;
      this.pushElim("AUDIT: IMMORTAL ON", "Invulnerable across all levels", "#fde047");
      this.addText(this.player.x, this.player.y - 32, "IMMORTAL ON", "#fde047", 12, true);
    } else {
      this.pushElim("AUDIT: IMMORTAL OFF", "Standard damage restored", "#94a3b8");
      this.addText(this.player.x, this.player.y - 32, "IMMORTAL OFF", "#cbd5e1", 11, false);
    }
    this.emitSnapshot(true);
  }

  public auditSkipLevel(): void {
    if (!this.immortalMode) return;
    if (this.phase !== "play" && this.phase !== "pause") return;
    this.enemies = [];
    this.enemyBullets = [];
    this.hazards = [];
    this.asteroids = [];
    this.playerBullets = [];
    this.missiles = [];
    this.slagShards = [];
    this.dyingTimer = 0;
    this.player.hp = this.player.maxHp;
    this.levelElapsed = this.levelDuration;
    this.levelClearing = false;
    this.phase = "play";
    this.completeLevel();
    this.syncMusic();
    this.emitSnapshot(true);
  }

  public setKey(code: string, down: boolean): void {
    if (down) {
      this.keys.add(code);
      if (this.phase === "title" && code === "Enter") {
        this.startRun();
      } else if ((this.phase === "over" || this.phase === "victory") && code === "KeyR") {
        this.startRun();
      } else if (code === "KeyI" && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.phase === "pause")) {
        this.toggleImmortal();
      } else if (code === "Tab" && this.phase === "play") {
        this.cycleStance();
      } else if (code === "KeyP" || code === "Escape") {
        if (this.phase === "play" || this.phase === "pause") this.togglePause();
      } else if (this.phase === "play") {
        if (code === "Space" || code === "KeyE") this.triggerVent();
        if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyX") this.triggerSignature();
        if (code === "KeyB" || code === "KeyQ" || code === "KeyF") this.triggerOverbreak();
        if (code === "KeyC" || code === "Digit1") this.triggerKillstreak();
      }
    } else {
      this.keys.delete(code);
    }
  }

  public clearInputs(): void {
    this.keys.clear();
    this.dragActive = false;
    this.dragPointerId = null;
  }

  public beginDrag(pointerId: number, x: number, y: number): void {
    audio.unlock();
    this.dragActive = true;
    this.dragPointerId = pointerId;
    this.dragLastX = x;
    this.dragLastY = y;
    const now = performance.now();
    if (this.phase === "play" && now - this.lastTapAt < 260) {
      this.triggerVent();
    }
    this.lastTapAt = now;
  }

  public moveDrag(pointerId: number, x: number, y: number): void {
    if (!this.dragActive || this.dragPointerId !== pointerId || this.phase !== "play") return;
    const dx = (x - this.dragLastX) * this.stats.sensitivity;
    const dy = (y - this.dragLastY) * this.stats.sensitivity;
    this.dragLastX = x;
    this.dragLastY = y;
    this.player.x = clamp(this.player.x + dx, 24, this.width - 24);
    this.player.y = clamp(this.player.y + dy, 46, this.height - 46);
    this.player.bank = clamp(dx * 0.08, -1, 1);
  }

  public endDrag(pointerId: number): void {
    if (this.dragPointerId === pointerId) {
      this.dragActive = false;
      this.dragPointerId = null;
    }
  }

  public destroy(): void {
    this.disposed = true;
    this.commander.dispose();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
  }

  // ---------- Level & Mode Orchestration ----------

  private beginLevel(level: number): void {
    this.wave = level;
    this.activeSecretId = null;
    this.secretPortal = null;
    this.levelVents = 0;
    this.levelGrazes = 0;
    this.levelHitsTaken = 0;
    this.levelElapsed = 0;
    this.levelDuration = getLevelDurationSec(level, this.mode);
    this.levelClearing = false;
    this.levelClearTimer = 0;
    this.bossSpawned = false;
    this.shieldHitAt.clear();
    this.bossShieldPhaseDone.clear();
    this.player.emergencyUsedThisWave = false;
    this.spawnTimer = 0.6;
    this.asteroidTimer = 2.0;
    this.hazardTimer = 4.2;
    this.supplyTimer = this.mode === "heist" ? 13 : 19;
    this.vaultTimer = this.mode === "heist" ? 8 : 22;
    this.modifier = level === 1 ? MODIFIERS[0] : MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];

    // Hot-Zone active on Heist Rush and every odd sector surge in Campaign
    if (this.mode === "heist" || (this.mode === "campaign" && level % 3 === 0)) {
      this.hotZone = {
        active: true,
        x: this.width * (0.3 + Math.random() * 0.4),
        y: this.height * (0.58 + Math.random() * 0.16),
        r: Math.min(this.width, this.height) * 0.34,
        targetR: Math.min(this.width, this.height) * 0.19,
        playerInside: false,
      };
      this.hotZoneTimer = 0;
    } else {
      this.hotZone.active = false;
      this.hotZone.playerInside = false;
    }

    this.levelIntroTimer = 1.5;
    this.bossAlertTimer = 0;
    this.contract = this.rollLevelContract(level);

    const sectorIdx = this.mode === "gauntlet" ? (level - 1) % SECTORS.length : getSectorIndex(level);
    const sector = SECTORS[sectorIdx];

    if (this.mode === "gauntlet") {
      this.spawnBoss(sectorIdx, true);
      this.bossAlertTimer = 2.4;
      this.showBanner(`GAUNTLET ${level}`, sector.bossName, "#fb7185");
      this.brief(`Gauntlet wave ${level}. Capital hostile detected: ${sector.bossName}. Destroy the flagship.`, true);
    } else if (this.mode === "heist") {
      this.showBanner("HEIST RUSH", "Crack Vault Carriers · Hold the Zone", "#ffd166");
      this.brief("Heist Rush engaged. Crack armored Vault Carriers and hold the Hot-Zone for bonus salvage.", true);
    } else {
      const bossWave = isBossLevel(level);
      if (bossWave) {
        const apex = APEX_BOSSES[level];
        const bossLabel = apex ? apex.name : sector.bossName;
        this.spawnBoss(sectorIdx, false);
        this.bossAlertTimer = 2.6;
        audio.playBossWarning();
        this.showBanner(
          apex ? `LEVEL ${level} · APEX BOSS` : `LEVEL ${level} · BOSS`,
          bossLabel,
          apex ? apex.accent : "#fb7185"
        );
        this.brief(
          apex
            ? `Critical alert! Apex capital warship ${bossLabel} entering Level ${level}. Multiple heavy weapon systems and high-capacity shields detected. Break its barrier and watch for escorts!`
            : `Warning! Boss encounter on Level ${level}, ${sector.name}. Target: ${bossLabel}. Focus fire on the core.`,
          true
        );
      } else {
        this.showBanner(`LEVEL ${level} · ${sector.name.toUpperCase()}`, getLevelTitle(level), "#63e2ff");
        this.brief(`Entering Level ${level}, ${sector.name}. ${getLevelTitle(level)}. Objective: hold the line and clear all hostiles.`, true);
      }
    }
    this.syncMusic();
  }

  private rollLevelContract(level: number): LiveContract {
    const pool: LiveContract[] = [
      { kind: "shields", title: "Crack 6 shields", target: 6 + Math.min(8, Math.floor(level * 0.6)), progress: 0, rewardScrap: 55 + level * 5, rewardAlloy: 1, completed: false, failed: false },
      { kind: "kills", title: "Destroy hostiles", target: 14 + Math.min(20, level * 2), progress: 0, rewardScrap: 50 + level * 4, rewardAlloy: 0, completed: false, failed: false },
      { kind: "superVents", title: "Land 2 Super Vents", target: 2, progress: 0, rewardScrap: 65 + level * 5, rewardAlloy: 1, completed: false, failed: false },
      { kind: "grazes", title: "Graze 10 shots", target: 10 + Math.min(10, Math.floor(level * 0.5)), progress: 0, rewardScrap: 55 + level * 4, rewardAlloy: 0, completed: false, failed: false },
      { kind: "untouched", title: "Clear without hits", target: 1, progress: 0, rewardScrap: 90 + level * 6, rewardAlloy: 1, completed: false, failed: false },
    ];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick.kind === "shields") pick.title = `Crack ${pick.target} shields`;
    else if (pick.kind === "kills") pick.title = `Destroy ${pick.target} ships`;
    else if (pick.kind === "grazes") pick.title = `Graze ${pick.target} shots`;
    return pick;
  }

  private advanceContract(kind: ContractKind, delta = 1): void {
    const c = this.contract;
    if (!c || c.completed || c.failed || c.kind !== kind) return;
    c.progress = Math.min(c.target, c.progress + delta);
    if (c.progress >= c.target) {
      c.completed = true;
      this.contractsCompleted += 1;
      this.salvage += c.rewardScrap;
      this.runScrapEarned += Math.round(c.rewardScrap * 0.5);
      if (c.rewardAlloy > 0) this.runAlloyEarned += c.rewardAlloy;
      audio.playSynergy();
      this.pushElim(
        "CONTRACT COMPLETE",
        `+${c.rewardScrap} CR${c.rewardAlloy > 0 ? ` · +${c.rewardAlloy} Alloy` : ""}`,
        "#4be3a8"
      );
      this.brief("Contract complete! Bonus salvage transferred.", false);
    }
  }

  private startSecretLevel(id: SecretLevelId): void {
    const cfg = getSecretLevel(id);
    this.returnWaveAfterSecret = this.wave;
    this.activeSecretId = id;
    this.secretPortal = null;
    this.enemies = [];
    this.enemyBullets = [];
    this.hazards = [];
    this.hotZone.active = false;
    this.hotZone.playerInside = false;
    this.levelElapsed = 0;
    this.levelDuration = cfg.durationSec;
    this.levelClearing = false;
    this.levelClearTimer = 0;
    this.levelIntroTimer = 1.4;
    this.bossSpawned = Boolean(cfg.bossName);
    this.spawnTimer = 0.45;
    this.vaultTimer = id === "null_sector" ? 5 : 18;
    this.hazardTimer = 3.6;
    this.warpTransition = 1.0;
    this.phase = "play";
    if (!this.stats.discoveredSecrets.includes(id)) {
      this.stats.discoveredSecrets.push(id);
      saveStats(this.stats);
    }
    if (cfg.bossName) {
      const hp = Math.round(1450 * (1 + this.wave * 0.14));
      const secretShield = Math.max(340, Math.round(hp * 0.28));
      this.shieldHitAt.clear();
      this.bossShieldPhaseDone.clear();
      this.enemies.push({
        id: this.nextEnemyId++,
        kind: "boss",
        x: this.width * 0.5,
        y: -90,
        vx: 105,
        vy: 68,
        hp,
        maxHp: hp,
        shield: secretShield,
        maxShield: secretShield,
        shieldFlash: 0,
        r: 46,
        fireCd: 1.1,
        telegraph: 0,
        telegraphMax: 0.7,
        telegraphAngle: 0,
        telegraphKind: "none",
        flash: 0,
        stunTimer: 0,
        phase: 1,
        age: 0,
        patternIdx: 0,
        targetY: 132,
        hitTilt: 0,
        warpCd: 4.5,
        trail: [],
        bossName: cfg.bossName,
        bossStyle: cfg.bossStyle || "weaver",
      });
      audio.playBossWarning();
    } else {
      audio.playSynergy();
    }
    this.levelIntroTimer = 1.5;
    if (cfg.bossName) this.bossAlertTimer = 2.4;
    this.showBanner(`SECRET: ${cfg.name.toUpperCase()}`, cfg.subtitle, cfg.accent);
    this.brief(
      `Anomaly jump complete. Secret level: ${cfg.name}. ${cfg.bossName ? `Eliminate ${cfg.bossName} and ` : ""}extract maximum salvage before the rift closes.`,
      true
    );
    this.syncMusic();
    this.emitSnapshot(true);
  }

  private maybeUnlockSecret(id: SecretLevelId): void {
    if (this.activeSecretId || this.secretPortal?.active || this.pendingSecretId === id) return;
    if (this.mode === "gauntlet") return;
    const cfg = getSecretLevel(id);
    this.pendingSecretId = id;
    this.secretPortal = {
      active: true,
      secretId: id,
      x: clamp(this.width * 0.5 + (Math.random() - 0.5) * 140, 68, this.width - 68),
      y: clamp(this.height * 0.34, 140, this.height * 0.5),
      r: 34,
      life: 16,
      maxLife: 16,
      label: cfg.name,
      accent: cfg.accent,
    };
    if (!this.stats.discoveredSecrets.includes(id)) {
      this.stats.discoveredSecrets.push(id);
      saveStats(this.stats);
    }
    audio.playSynergy();
    this.pushElim("SECRET RIFT OPENED", `Fly into ${cfg.name} portal!`, cfg.accent);
    this.brief(`Alert! A Secret Rift to ${cfg.name} has opened. Fly into the portal or enter from the Salvage Bay.`, false);
  }

  private completeLevel(): void {
    this.levelClearing = false;
    if (this.contract?.kind === "untouched" && !this.contract.failed && !this.contract.completed) {
      this.advanceContract("untouched", 1);
    }
    if (this.player.waveHeal > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.waveHeal);
    }

    if (this.activeSecretId) {
      this.stats.secretsCleared += 1;
      this.runScrapEarned += 140;
      this.runAlloyEarned += 2;
      this.score += 2400;
      this.activeSecretId = null;
      this.warpTransition = 0.85;
      this.wave = this.returnWaveAfterSecret;
      if (!this.stats.unlockedSkins.includes("eclipse")) {
        this.stats.unlockedSkins.push("eclipse");
        this.newlyUnlockedSkins.push("eclipse");
      }
      saveStats(this.stats);
      this.pushElim("SECRET CLEARED", "+140 CR · +2 Alloy · Eclipse Skin!", "#fde047");
    } else if (this.levelHitsTaken === 0 && this.wave >= 4 && !this.pendingSecretId) {
      this.maybeUnlockSecret("mirror_rift");
    }

    if (this.mode === "heist") {
      this.finishRun("victory");
      return;
    }
    if (this.mode === "gauntlet" && this.wave >= SECTORS.length) {
      this.finishRun("victory");
      return;
    }
    if (this.mode === "campaign" && this.wave === TOTAL_CAMPAIGN_LEVELS && !this.endless) {
      this.finishRun("victory");
      return;
    }

    this.rerollCount = 0;
    this.bayChoices = this.rollBayChoices();
    this.phase = "upgrade";
    this.syncMusic();
    this.emitSnapshot(true);
  }

  private finishRun(outcome: "over" | "victory"): void {
    this.phase = outcome;
    this.clearInputs();
    if (outcome === "victory") audio.playVictory();
    else audio.playPlayerDeath();
    this.syncMusic();

    // Calculate Rewards
    const scrapBonus = outcome === "victory" ? (this.mode === "gauntlet" ? 160 : 120) : 0;
    const totalScrap = Math.max(12, Math.round(this.runScrapEarned + this.score / 180 + scrapBonus));
    const totalAlloy = this.runAlloyEarned + (outcome === "victory" ? 2 : 0) + (this.bossesDefeated > 0 ? 1 : 0);
    const totalXp = Math.round(this.kills * 6 + this.bossesDefeated * 120 + this.wave * 35 + (outcome === "victory" ? 250 : 0));
    const rpDelta = Math.round(
      this.kills * 1.4 +
        this.bossesDefeated * 45 +
        this.vaultsBroken * 18 +
        this.wave * 10 +
        (this.mode === "gauntlet" ? 40 : 0) +
        (outcome === "victory" ? 110 : 0)
    );

    this.lastRunScrap = totalScrap;
    this.lastRunAlloy = totalAlloy;
    this.lastRunXp = totalXp;
    this.lastRunRpDelta = rpDelta;

    this.isNewBest = this.score > this.stats.bestScore;
    if (this.isNewBest) this.stats.bestScore = this.score;
    if (this.wave > this.stats.bestWave) this.stats.bestWave = this.wave;
    if (this.mode === "heist" && this.score > this.stats.bestHeist) this.stats.bestHeist = this.score;
    if (this.mode === "gauntlet" && this.score > this.stats.bestGauntlet) this.stats.bestGauntlet = this.score;
    if (this.score > (this.stats.hullBest[this.selectedHullId] || 0)) {
      this.stats.hullBest[this.selectedHullId] = this.score;
    }

    this.stats.totalRuns += 1;
    this.stats.totalKills += this.kills;
    if (outcome === "victory") this.stats.victories += 1;
    this.stats.metaScrap += totalScrap;
    this.stats.alloy += totalAlloy;
    this.stats.xp += totalXp;
    this.stats.rp += rpDelta;

    // Check Skin Unlocks
    const unlockedNow: SkinId[] = [];
    const rank = getPilotRankInfo(this.stats.xp).rank;
    const div = getDivisionInfo(this.stats.rp).name;
    const checks: Array<[SkinId, boolean]> = [
      ["cobalt", rank >= 2],
      ["crimson", this.stats.totalKills >= 100],
      ["amethyst", this.stats.bestWave >= 8],
      ["gold", this.stats.bestScore >= 15000],
      ["carbon", ["Gold", "Platinum", "Diamond", "Apex"].includes(div) || this.stats.victories > 0],
      ["eclipse", this.stats.secretsCleared > 0],
    ];
    for (const [skinId, cond] of checks) {
      if (cond && !this.stats.unlockedSkins.includes(skinId)) {
        this.stats.unlockedSkins.push(skinId);
        unlockedNow.push(skinId);
      }
    }
    this.newlyUnlockedSkins = unlockedNow;

    // Award After-Action Medals
    this.medals = [];
    if (outcome === "victory") this.medals.push({ id: "vict", title: "Mission Complete", desc: `${this.mode.toUpperCase()} cleared`, accent: "#4be3a8" });
    if (this.bossesDefeated > 0) this.medals.push({ id: "boss", title: "Capital Killer", desc: `${this.bossesDefeated} boss${this.bossesDefeated > 1 ? "es" : ""} felled`, accent: "#fb7185" });
    if (this.redlineVents >= 5) this.medals.push({ id: "red", title: "Redline Master", desc: `${this.redlineVents} golden vents`, accent: "#ffd166" });
    if (this.bestStreak >= 8) this.medals.push({ id: "str", title: "Relentless", desc: `${this.bestStreak} kill streak`, accent: "#63e2ff" });
    if (this.vaultsBroken > 0) this.medals.push({ id: "vlt", title: "Vault Breaker", desc: `${this.vaultsBroken} heist vault${this.vaultsBroken > 1 ? "s" : ""}`, accent: "#c084fc" });
    if (this.hitsTaken === 0 && this.kills >= 10) this.medals.push({ id: "flaw", title: "Untouchable", desc: "Zero hull damage taken", accent: "#a5f3fc" });

    // Refresh completed bounties
    if (this.stats.bounties.every((b) => b.completed)) {
      this.stats.bounties = rollBounties(3);
    }

    saveStats(this.stats);
    this.emitSnapshot(true);
  }

  // ---------- Main Simulation Loop ----------

  private loop = (ts: number): void => {
    if (this.disposed) return;
    try {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Number.isFinite(rawDt) && rawDt >= 0 ? clamp(rawDt, 0, FIXED_DT_CAP) : 0.016;

      this.time += dt;
      this.updateBackdrop(dt);

      if (this.warpTransition > 0) this.warpTransition = Math.max(0, this.warpTransition - dt * 1.15);
      if (this.levelIntroTimer > 0) this.levelIntroTimer = Math.max(0, this.levelIntroTimer - dt);
      if (this.bossAlertTimer > 0) this.bossAlertTimer = Math.max(0, this.bossAlertTimer - dt);

      if (this.phase === "play") {
        if (this.dyingTimer > 0) {
          // Dramatic spin-off death spiral before Game Over
          this.dyingTimer -= dt;
          this.playerSpinAngle += dt * 15;
          this.player.y += dt * 32;
          this.player.x += Math.sin(this.playerSpinAngle * 0.7) * dt * 42;
          if (Math.random() < 0.75) {
            this.spawnParticles(this.player.x, this.player.y, 2, Math.random() < 0.5 ? "#ffd166" : "#ff4d6d", "spark");
          }
          this.updateEffects(dt);
          if (this.dyingTimer <= 0) {
            this.spawnShockwave(this.player.x, this.player.y, 180, "#ff4d6d", 6);
            this.spawnSpinOffs(this.player.x, this.player.y, "#1a283d", "#63e2ff", 5, 1.0);
            this.finishRun("over");
          }
        } else if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          this.stepGame(dt);
        }
      } else if (this.phase === "title") {
        this.player.x = this.width * 0.5 + Math.sin(this.time * 0.9) * 28;
        this.player.y = this.height * 0.72 + Math.cos(this.time * 1.3) * 8;
        this.player.bank = Math.cos(this.time * 0.9) * 0.4;
      }

      // Decay screen shake & flash
      if (this.screenShake > 0.1) {
        const mag = this.screenShake * (this.stats.reducedShake ? 0.3 : 1);
        this.shakeX = (Math.random() - 0.5) * mag;
        this.shakeY = (Math.random() - 0.5) * mag;
        this.screenShake *= Math.pow(0.04, dt);
      } else {
        this.shakeX = 0;
        this.shakeY = 0;
        this.screenShake = 0;
      }
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.2);

      // Enforce clean canvas transform before each frame
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const sectorIdx = this.mode === "gauntlet" ? (this.wave - 1) % SECTORS.length : getSectorIndex(this.wave);
      this.renderer.render(this.ctx, {
        width: this.width,
        height: this.height,
        time: this.time,
        sector: SECTORS[sectorIdx],
        sectorIndex: sectorIdx,
        shakeX: this.shakeX,
        shakeY: this.shakeY,
        flashAlpha: this.flashAlpha,
        flashColor: this.flashColor,
        showTitleShip: this.phase === "title",
        equippedSkin: this.stats.equippedSkin,
        stars: this.stars,
        wreckage: this.wreckage,
        hazards: this.hazards,
        asteroids: this.asteroids,
        pickups: this.pickups,
        enemies: this.enemies,
        playerBullets: this.playerBullets,
        enemyBullets: this.enemyBullets,
        slagShards: this.slagShards,
        missiles: this.missiles,
        lightningArcs: this.lightningArcs,
        particles: this.particles,
        shockwaves: this.shockwaves,
        texts: this.texts,
        hitmarkers: this.hitmarkers,
        orbitalStrikes: this.orbitalStrikes,
        hotZone: this.hotZone,
        uavActive: this.uavTimer > 0,
        wingmanActive: this.wingmanTimer > 0,
        overbreakCharge: this.overbreakCharge,
        overbreakActive: this.overbreakTimer > 0,
        powerBoostActive: this.powerBoostTimer > 0,
        combo: this.combo,
        nearBullet: this.isBulletNearPlayer(),
        showVentHint: this.player.inRedline && !this.player.overheated,
        highContrast: this.stats.highContrast,
        player: this.player,
        secretLevel: this.activeSecretId ? getSecretLevel(this.activeSecretId) : null,
        secretPortal: this.secretPortal,
        spinOffs: this.spinOffs,
        playerDying: this.dyingTimer > 0,
        playerSpinAngle: this.playerSpinAngle,
        warpTransition: this.warpTransition,
        levelIntroPct: Math.min(1, this.levelIntroTimer / 1.5),
        levelClearing: this.levelClearing,
        bossAlertTimer: this.bossAlertTimer,
      });

      this.snapshotTimer += dt;
      if (this.snapshotTimer >= 0.08) {
        this.snapshotTimer = 0;
        this.emitSnapshot(false);
      }
    } catch (err) {
      console.error("Keelbreak frame recovery:", err);
      // Trim transient visual pools to recover smoothly if memory/canvas spiked
      if (this.particles.length > 40) this.particles.length = 40;
      if (this.shockwaves.length > 8) this.shockwaves.length = 8;
      if (this.lightningArcs.length > 8) this.lightningArcs.length = 8;
      if (this.hitmarkers.length > 8) this.hitmarkers.length = 8;
      if (this.texts.length > 10) this.texts.length = 10;
    }

    if (!this.disposed) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private updateBackdrop(dt: number): void {
    const mult = this.overbreakTimer > 0 ? 1.85 : this.phase === "play" ? 1.0 : 0.45;
    for (const s of this.stars) {
      s.y += s.v * dt * mult;
      if (s.y > this.height + 6) {
        s.y = -6;
        s.x = Math.random() * this.width;
      }
    }
    for (const w of this.wreckage) {
      w.y += w.vy * dt * mult;
      w.rot += w.vrot * dt;
      if (w.y > this.height + 60) {
        w.y = -60;
        w.x = Math.random() * this.width;
      }
    }
  }

  private stepGame(dt: number): void {
    const p = this.player;
    const h = getHull(p.hullId);
    const enemyTimeScale = this.timeSlowTimer > 0 ? 0.52 : 1.0;

    // Timers
    this.levelElapsed += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }
    if (this.elimTimer > 0) {
      this.elimTimer -= dt;
      if (this.elimTimer <= 0) this.elimToast = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    if (this.overbreakTimer > 0) this.overbreakTimer -= dt;
    if (this.powerBoostTimer > 0) this.powerBoostTimer -= dt;
    if (this.uavTimer > 0) this.uavTimer -= dt;
    if (this.wingmanTimer > 0) this.wingmanTimer -= dt;
    if (this.timeSlowTimer > 0) this.timeSlowTimer -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.ventInvuln > 0) p.ventInvuln -= dt;
    if (p.cloakTimer > 0) p.cloakTimer -= dt;
    if (p.wallTimer > 0) p.wallTimer -= dt;
    if (p.signatureCd > 0) p.signatureCd = Math.max(0, p.signatureCd - dt);
    if (p.shieldFlash > 0) p.shieldFlash -= dt;
    if (p.grazeFlash > 0) p.grazeFlash -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 8);

    // Shield recharge
    if (p.shieldMax > 0 && p.shieldCharges < p.shieldMax) {
      p.shieldRechargeTimer += dt;
      if (p.shieldRechargeTimer >= p.shieldRechargeDur) {
        p.shieldRechargeTimer = 0;
        p.shieldCharges += 1;
        this.addText(p.x, p.y - 26, "SHIELD READY", "#7dd3fc", 11);
      }
    }

    // Vent input buffer
    if (this.ventBufferTimer > 0) {
      this.ventBufferTimer -= dt;
      if (!p.overheated && p.heat >= 12) {
        this.ventBufferTimer = 0;
        this.executeVent();
      }
    }

    // Keyboard movement
    let mx = 0;
    let my = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) mx -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) mx += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) my -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) my += 1;
    const stanceMeta = STANCE_META[this.stance];
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my) || 1;
      mx /= len;
      my /= len;
      p.x = clamp(p.x + mx * h.speed * p.speedMult * stanceMeta.speed * dt, 24, this.width - 24);
      p.y = clamp(p.y + my * h.speed * p.speedMult * stanceMeta.speed * dt, 46, this.height - 46);
      p.bank = p.bank * 0.8 + mx * 0.2;
    } else if (!this.dragActive) {
      p.bank *= Math.pow(0.01, dt);
    }

    // Crosswind modifier
    if (this.modifier.windX !== 0) {
      p.x = clamp(p.x + this.modifier.windX * dt * 0.5, 24, this.width - 24);
    }

    // Track smoothed player velocity for predictive enemy lead-aiming (works for keyboard + touch/drag)
    const invDt = 1 / Math.max(0.008, dt);
    const rawVx = clamp((p.x - this.prevPlayerX) * invDt, -420, 420);
    const rawVy = clamp((p.y - this.prevPlayerY) * invDt, -420, 420);
    this.playerEstVx = this.playerEstVx * 0.72 + rawVx * 0.28;
    this.playerEstVy = this.playerEstVy * 0.72 + rawVy * 0.28;
    this.prevPlayerX = p.x;
    this.prevPlayerY = p.y;

    // Hot-Zone update
    if (this.hotZone.active) {
      this.hotZoneTimer += dt;
      this.hotZone.r = Math.max(this.hotZone.targetR, this.hotZone.r - dt * 2.2);
      if (this.hotZoneTimer > 16) {
        this.hotZoneTimer = 0;
        this.hotZone.x = this.width * (0.28 + Math.random() * 0.44);
        this.hotZone.y = this.height * (0.56 + Math.random() * 0.18);
      }
      this.hotZone.playerInside = Math.hypot(p.x - this.hotZone.x, p.y - this.hotZone.y) <= this.hotZone.r;
    } else {
      this.hotZone.playerInside = false;
    }

    // Heat & Overheat logic
    const coolRate = (h.coolRate + this.modifier.coolBonus * 25) * p.coolMult * stanceMeta.cool;
    if (p.overheated) {
      p.lockTimer -= dt;
      p.heat = Math.max(0, (p.lockTimer / Math.max(0.1, p.lockDuration)) * 100);
      if (p.lockTimer <= 0) {
        p.overheated = false;
        p.heat = 0;
      }
    } else {
      p.heat = Math.max(0, p.heat - coolRate * dt);
      p.inRedline = p.heat >= p.redlineMin;
      p.inSuperZone = p.heat >= p.superMin && p.heat <= p.superMax;
      if (this.stats.autoVent && p.inSuperZone) {
        this.executeVent();
      }
    }

    // Auto-fire main cannon
    const synergyRate = this.activeSynergies.has("superconductor") && p.inRedline ? 1.2 : 1;
    const boostRate = (this.overbreakTimer > 0 ? 1.55 : 1) * (this.powerBoostTimer > 0 ? 1.25 : 1);
    const rate = h.fireRate * p.rateMult * synergyRate * boostRate * stanceMeta.rate;
    p.fireCooldown -= dt;
    if (!p.overheated && p.fireCooldown <= 0) {
      p.fireCooldown = 1 / rate;
      this.fireMainVolley();
      const heatAdd = this.overbreakTimer > 0 ? 0 : h.heatPerShot * stanceMeta.heat;
      p.heat = Math.min(100, p.heat + heatAdd);
      if (p.heat >= 100) {
        p.overheated = true;
        p.lockTimer = p.lockDuration;
        this.addText(p.x, p.y - 26, "OVERHEAT", "#ff5c72", 12, true);
        audio.playOverheat();
      }
    }

    // Secondary auto-weapons (scaled by Overbreak, PowerBoost, Stance, and crits)
    const secMult = (this.overbreakTimer > 0 ? 1.5 : 1) * (this.powerBoostTimer > 0 ? 1.3 : 1) * stanceMeta.dmg;
    const secCritChance = p.critChance + (p.cloakTimer > 0 ? 1 : 0) + (this.uavTimer > 0 ? 0.25 : 0);

    if (p.plasmaLevel > 0) {
      p.plasmaCd -= dt;
      if (p.plasmaCd <= 0 && this.playerBullets.length < MAX_PLAYER_BULLETS) {
        p.plasmaCd = Math.max(0.7, 1.9 - p.plasmaLevel * 0.25);
        const crit = Math.random() < secCritChance;
        const pDmg = h.damage * (1.85 + p.plasmaLevel * 0.55) * p.damageMult * secMult * (crit ? 1.65 : 1);
        this.playerBullets.push({
          x: p.x,
          y: p.y - 20,
          px: p.x,
          py: p.y - 16,
          vx: 0,
          vy: -430,
          dmg: pDmg,
          color: crit ? "#f0abfc" : "#c084fc",
          pierce: 0,
          hitIds: new Set(),
          radius: 7 + p.plasmaLevel * 1.2,
          kind: "plasma",
          splash: 68 + p.plasmaLevel * 14,
          overcharged: this.overbreakTimer > 0,
          crit,
        });
      }
    }

    if (p.missileLevel > 0) {
      p.missileCd -= dt;
      if (p.missileCd <= 0 && this.enemies.length > 0 && this.missiles.length < MAX_MISSILES) {
        p.missileCd = Math.max(1.1, 2.75 - p.missileLevel * 0.34);
        const count = p.missileLevel >= 4 ? 3 : p.missileLevel >= 2 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          if (this.missiles.length >= MAX_MISSILES) break;
          const spreadIdx = i - (count - 1) * 0.5;
          this.missiles.push({
            x: p.x + spreadIdx * 16,
            y: p.y - 6,
            vx: spreadIdx * 95,
            vy: -230,
            dmg: (36 + p.missileLevel * 16) * p.damageMult * secMult,
            life: 4.2,
            speed: 470,
            trail: [],
          });
        }
      }
    }

    if (this.wingmanTimer > 0) {
      this.wingmanFireCd -= dt;
      if (this.wingmanFireCd <= 0 && this.playerBullets.length < MAX_PLAYER_BULLETS) {
        this.wingmanFireCd = 0.2;
        [-46, 46].forEach((ox) => {
          if (this.playerBullets.length >= MAX_PLAYER_BULLETS) return;
          const crit = Math.random() < secCritChance;
          this.playerBullets.push({
            x: p.x + ox,
            y: p.y - 4,
            px: p.x + ox,
            py: p.y + 4,
            vx: 0,
            vy: -780,
            dmg: 16 * p.damageMult * secMult * (crit ? 1.65 : 1),
            color: this.overbreakTimer > 0 ? "#ffd166" : "#63e2ff",
            pierce: 0,
            hitIds: new Set(),
            radius: crit ? 4.2 : 3.5,
            kind: "side",
            splash: 0,
            overcharged: this.overbreakTimer > 0,
            crit,
          });
        });
      }
    }

    // Spawners — more frequent multi-ship waves capped for smooth 60 FPS
    const timeUp = this.levelElapsed >= this.levelDuration;
    if (!timeUp && this.mode !== "gauntlet") {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const pace = clamp(0.86 - this.wave * 0.042, 0.26, 0.86);
        this.spawnTimer =
          pace *
          (this.hasBoss() ? 1.25 : 1) *
          (this.activeSecretId === "eclipse_core" ? 0.68 : 1);
        const maxOnScreen = this.hasBoss() ? 11 : 15;
        if (this.enemies.length < maxOnScreen) {
          this.spawnWaveEnemy();
          // Frequent wing pairs starting Level 1, tri-wings & strike squads escalating with level
          const pairChance = Math.min(0.82, 0.34 + this.wave * 0.05);
          if (this.enemies.length < maxOnScreen && Math.random() < pairChance) {
            this.spawnWaveEnemy();
          }
          if (this.wave >= 3 && this.enemies.length < maxOnScreen && Math.random() < Math.min(0.58, 0.16 + this.wave * 0.04)) {
            this.spawnWaveEnemy();
          }
          if (this.wave >= 7 && this.enemies.length < maxOnScreen && Math.random() < Math.min(0.4, 0.12 + (this.wave - 7) * 0.04)) {
            this.spawnWaveEnemy();
          }
        }
      }
    }

    // Secret Portal collision & countdown
    if (this.secretPortal && this.secretPortal.active) {
      this.secretPortal.life -= dt;
      if (Math.hypot(this.player.x - this.secretPortal.x, this.player.y - this.secretPortal.y) <= this.secretPortal.r + 16) {
        const sid = this.secretPortal.secretId;
        this.pendingSecretId = null;
        this.startSecretLevel(sid);
        return;
      }
      if (this.secretPortal.life <= 0) {
        this.secretPortal = null;
      }
    }

    // Vault Carriers (Null Vault flooded, Heist Rush frequent, Campaign rare high-value)
    this.vaultTimer -= dt;
    if (!timeUp && this.vaultTimer <= 0 && this.mode !== "gauntlet") {
      this.vaultTimer = this.activeSecretId === "null_sector" ? 6.5 : this.mode === "heist" ? 11 : 25;
      this.spawnSpecificEnemy("vault");
      this.pushElim("VAULT DETECTED", "Break it for Scrap & Alloy!", "#ffd166");
    }

    // Asteroids / derelicts
    this.asteroidTimer -= dt;
    if (!timeUp && this.asteroidTimer <= 0) {
      this.asteroidTimer = (3.4 / Math.max(0.6, this.modifier.rockMult));
      this.spawnAsteroid();
    }

    // Sector Hazards (Ion Storm & Void Rift)
    const sectorIdx = getSectorIndex(this.wave);
    if (sectorIdx === 1 || sectorIdx === 3) {
      this.hazardTimer -= dt;
      if (!timeUp && this.hazardTimer <= 0) {
        this.hazardTimer = 6.2;
        if (sectorIdx === 1) {
          this.hazards.push({
            x: clamp(p.x + (Math.random() - 0.5) * 160, 44, this.width - 44),
            y: 0,
            w: 44,
            h: this.height,
            kind: "ionBolt",
            telegraph: 1.15,
            active: 0.45,
            maxTelegraph: 1.15,
            maxActive: 0.45,
            didHit: false,
          });
        } else {
          this.hazards.push({
            x: clamp(Math.random() * this.width, 60, this.width - 60),
            y: clamp(140 + Math.random() * (this.height - 260), 120, this.height - 120),
            w: 96,
            h: 96,
            kind: "rift",
            telegraph: 1.0,
            active: 1.5,
            maxTelegraph: 1.0,
            maxActive: 1.5,
            didHit: false,
          });
        }
      }
    }

    // Vertical Supply Drops
    this.supplyTimer -= dt;
    if (this.supplyTimer <= 0) {
      this.supplyTimer = this.mode === "heist" ? 14 : 21;
      const roll = Math.random();
      const rarity: UpgradeTier = roll > 0.85 ? "legendary" : roll > 0.52 ? "epic" : "rare";
      this.pickups.push({
        x: clamp(50 + Math.random() * (this.width - 100), 40, this.width - 40),
        y: -24,
        vx: 0,
        vy: 96,
        val: rarity === "legendary" ? 65 : rarity === "epic" ? 40 : 25,
        scoreVal: 200,
        kind: "supply",
        rarity,
        life: 16,
        rot: 0,
        magnetized: false,
      });
    }

    // Update entities
    this.updateOrbitalStrikes(dt);
    this.updateHazards(dt);
    this.updatePlayerBullets(dt);
    this.updateMissiles(dt);
    this.updateSlagShards(dt);
    this.updateEnemies(dt * enemyTimeScale);
    this.updateAsteroids(dt * enemyTimeScale);
    this.updateEnemyBullets(dt * enemyTimeScale);
    this.updatePickups(dt);
    this.updateEffects(dt);

    // Check level completion rules
    const bossAlive = this.hasBoss();
    const canClear =
      this.mode === "gauntlet"
        ? !bossAlive
        : this.levelElapsed >= this.levelDuration && !bossAlive;
    if (canClear && !this.levelClearing) {
      this.levelClearing = true;
      this.levelClearTimer = 1.2;
      this.enemyBullets = [];
      this.showBanner("SECTOR CLEAR", this.mode === "heist" ? "Exfiltrating vault haul..." : "Approaching Salvage Bay", "#4be3a8");
      this.brief(this.mode === "heist" ? "Heist complete. Extracting vault haul." : "Sector clear. Docking at Salvage Bay for upgrades.", true);
      audio.playWaveClear();
    }
    if (this.levelClearing) {
      this.levelClearTimer -= dt;
      if (this.levelClearTimer <= 0) this.completeLevel();
    }
  }

  private fireMainVolley(): void {
    const p = this.player;
    const h = getHull(p.hullId);
    const col = resolveHullColors(h, this.stats.equippedSkin);
    const crit = Math.random() < p.critChance + (p.cloakTimer > 0 ? 1 : 0) + (this.uavTimer > 0 ? 0.25 : 0);
    const dmgBase =
      h.damage *
      p.damageMult *
      STANCE_META[this.stance].dmg *
      (this.overbreakTimer > 0 ? 1.5 : 1) *
      (this.powerBoostTimer > 0 ? 1.3 : 1);
    const dmg = crit ? dmgBase * 1.75 : dmgBase;

    const offsets = p.hullId === "anvil" ? [-10, 10] : p.hullId === "cinder" ? [-12, 0, 12] : [-8, 8];
    for (const ox of offsets) {
      if (this.playerBullets.length >= MAX_PLAYER_BULLETS) break;
      this.playerBullets.push({
        x: p.x + ox,
        y: p.y - 20,
        px: p.x + ox,
        py: p.y - 12,
        vx: 0,
        vy: -820,
        dmg,
        color: this.overbreakTimer > 0 ? "#ffd166" : col.color,
        pierce: p.pierceBonus,
        hitIds: new Set(),
        radius: p.pierceBonus > 0 ? 4.5 : 3.5,
        kind: p.pierceBonus > 0 ? "pierce" : "bolt",
        splash: 0,
        overcharged: this.overbreakTimer > 0,
        crit,
      });
    }

    // Flanking Wing Pods from Triple Shot upgrade (scales to piercing pods at stack 2 and quad fan at stack 3)
    if (p.tripleShots > 0) {
      const sideAngles = p.tripleShots >= 3 ? [-205, -105, 105, 205] : [-135, 135];
      sideAngles.forEach((vx, idx) => {
        if (this.playerBullets.length >= MAX_PLAYER_BULLETS) return;
        const ox = vx < 0 ? -26 : 26;
        this.playerBullets.push({
          x: p.x + ox,
          y: p.y - (idx % 2 === 0 ? 4 : 8),
          px: p.x + ox,
          py: p.y + 4,
          vx,
          vy: -750,
          dmg: dmg * (0.52 + p.tripleShots * 0.14),
          color: this.overbreakTimer > 0 ? "#ffd166" : col.accent,
          pierce: p.tripleShots >= 2 ? 1 : 0,
          hitIds: new Set(),
          radius: p.tripleShots >= 2 ? 3.8 : 3.2,
          kind: "side",
          splash: 0,
          overcharged: this.overbreakTimer > 0,
          crit,
        });
      });
    }

    p.recoil = 0.7;
    p.shotCount += 1;
    audio.playShot(p.hullId, p.heat, this.overbreakTimer > 0);
  }

  private executeVent(): void {
    const p = this.player;
    const isSuper = p.inSuperZone;
    const isRedline = p.inRedline;
    p.heat = 0;
    p.overheated = false;
    p.inRedline = false;
    p.inSuperZone = false;

    if (isSuper || isRedline) {
      this.redlineVents += 1;
      this.levelVents += 1;
      if (this.levelVents >= 3 && this.wave >= 2) this.maybeUnlockSecret("eclipse_core");
      this.advanceBounty("redlines", 1);
      if (isSuper) this.advanceContract("superVents", 1);
      const radius = (isSuper ? 210 : 145) * p.ventRadius;
      this.clearBulletsInRadius(p.x, p.y, radius, true);
      this.spawnShockwave(p.x, p.y, radius, isSuper ? "#ffe58f" : "#ffd166", isSuper ? 6 : 4);
      this.spawnSlagVolley((isSuper ? 6 : 4) + p.bonusShards, isSuper);
      this.chargeOverbreak(isSuper ? 0.18 : 0.12);
      if (p.ventHeal > 0) p.hp = Math.min(p.maxHp, p.hp + p.ventHeal);
      if (p.extraInvuln > 0) p.ventInvuln = Math.max(p.ventInvuln, 0.45 + p.extraInvuln * 0.65);
      if (p.timeSlowLevel > 0) this.timeSlowTimer = Math.max(this.timeSlowTimer, 1.8 + p.timeSlowLevel * 0.55);
      if (p.empLevel > 0) {
        for (const e of [...this.enemies]) {
          e.stunTimer = Math.max(e.stunTimer, 1.1 + p.empLevel * 0.45);
          this.damageEnemy(e, 34 * p.empLevel, false, true);
        }
      }
      if (this.activeSynergies.has("moltenhail")) {
        const boost = (this.overbreakTimer > 0 ? 1.5 : 1) * (this.powerBoostTimer > 0 ? 1.3 : 1);
        for (let i = 0; i < 2; i++) {
          if (this.missiles.length >= MAX_MISSILES) break;
          this.missiles.push({
            x: p.x + (i === 0 ? -16 : 16),
            y: p.y - 10,
            vx: i === 0 ? -120 : 120,
            vy: -240,
            dmg: 48 * p.damageMult * boost,
            life: 4.2,
            speed: 490,
            trail: [],
          });
        }
      }
      this.addShake(isSuper ? 9 : 6);
      this.flash(isSuper ? "#ffe58f" : "#ffd166", isSuper ? 0.18 : 0.1);
      this.addText(p.x, p.y - 30, isSuper ? "SUPER VENT!" : "REDLINE VENT!", isSuper ? "#fff3a8" : "#ffd166", 14, true);
      audio.playVent(isSuper ? "super" : "redline");
    } else {
      this.spawnShockwave(p.x, p.y, 70, "#63e2ff", 2.5);
      audio.playVent("cool");
    }
  }

  private spawnSlagVolley(count: number, superShard: boolean): void {
    const p = this.player;
    for (let i = 0; i < count; i++) {
      if (this.slagShards.length >= MAX_SLAG_SHARDS) this.slagShards.shift();
      const ang = -Math.PI * 0.5 + (i - (count - 1) * 0.5) * 0.28;
      this.slagShards.push({
        x: p.x,
        y: p.y - 8,
        vx: Math.cos(ang) * 320,
        vy: Math.sin(ang) * 320,
        dmg: (superShard ? 36 : 24) * p.shardDmgMult,
        life: 3.4,
        maxLife: 3.4,
        speed: (superShard ? 520 : 460) * p.shardSpeedMult,
        superShard,
        trail: [],
      });
    }
  }

  private spawnWaveEnemy(): void {
    const heavyBias = this.modifier.heavyBias;
    const effectiveLevel = this.activeSecretId ? Math.max(this.wave, 10) : this.wave;
    // Build weighted pool across all unlocked tiers (1..10)
    const pool = COMBAT_ENEMY_ORDER.filter((k) => ENEMY_TIER_SPECS[k].unlockLevel <= effectiveLevel);
    if (pool.length === 0) {
      this.spawnSpecificEnemy("dart");
      return;
    }
    const weights = pool.map((k) => {
      const spec = ENEMY_TIER_SPECS[k];
      const dist = Math.max(0, effectiveLevel - spec.tier);
      // Newer & higher-tier ships weigh more heavily while keeping earlier tiers in the mix
      let w = Math.max(0.45, 2.2 - dist * 0.22);
      if (spec.tier >= 5) w *= 1 + heavyBias * 1.4;
      if (spec.tier === effectiveLevel) w *= 1.55;
      return w;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let pick = Math.random() * total;
    let kind: EnemyKind = pool[0];
    for (let i = 0; i < pool.length; i++) {
      pick -= weights[i];
      if (pick <= 0) {
        kind = pool[i];
        break;
      }
    }
    this.spawnSpecificEnemy(kind);
  }

  private spawnSpecificEnemy(kind: EnemyKind): void {
    if (kind === "boss") return;
    const spec = ENEMY_TIER_SPECS[kind];
    const x = clamp(40 + Math.random() * (this.width - 80), 36, this.width - 36);
    const hpScale = (1 + (this.wave - 1) * 0.24) * (this.activeSecretId ? 1.3 : 1);
    const shieldScale = (1 + (this.wave - 1) * 0.28) * (this.activeSecretId ? 1.35 : 1);
    const weaponRank = Math.min(5, 1 + Math.floor((this.wave - 1) / 2) + (this.activeSecretId ? 1 : 0));

    const hp = Math.round(spec.baseHp * hpScale);
    const shield = Math.round(spec.baseShield * shieldScale);
    const baseCd = spec.fireCd * Math.max(0.68, 1 - (this.wave - 1) * 0.028);

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x,
      y: -spec.radius - 12,
      vx: (Math.random() - 0.5) * 48,
      vy: spec.baseSpeed * this.modifier.foeSpeed,
      hp,
      maxHp: hp,
      shield,
      maxShield: shield,
      shieldFlash: 0,
      r: spec.radius,
      fireCd: Math.max(0.45, baseCd * (0.55 + Math.random() * 0.45)),
      telegraph: 0,
      telegraphMax: kind === "vanguard" ? 0.72 : 0.62,
      telegraphAngle: 0,
      telegraphKind: "none",
      flash: 0,
      stunTimer: 0,
      phase: 1,
      age: 0,
      patternIdx: 0,
      targetY: kind === "dreadframe" ? 95 + Math.random() * 75 : 78 + Math.random() * (this.height * 0.34),
      hitTilt: 0,
      warpCd: 3.3,
      trail: [],
      tier: spec.tier,
      weaponRank,
      armor: spec.armor,
    });
  }

  private spawnBoss(sectorIdx: number, gauntlet: boolean): void {
    const sector = SECTORS[sectorIdx];
    const apex = !gauntlet ? APEX_BOSSES[this.wave] : undefined;
    // Smooth escalating curve so L12, L16, L20 and Endless bosses ALWAYS outrank L10 Omega Eclipse (7800 HP)
    const lateBossHp =
      this.wave >= 20 ? 14500 + (this.wave - 20) * 1400 :
      this.wave >= 16 ? 11400 :
      this.wave >= 12 ? 9200 :
      Math.round(1150 * (1.4 + sectorIdx * 0.7));
    const hp = apex
      ? apex.hp
      : gauntlet
        ? Math.round(1900 * (1 + (this.wave - 1) * 0.85))
        : lateBossHp;
    const shieldRatio = apex ? apex.shieldRatio : this.wave >= 12 ? 0.56 : 0.34;
    const bossShield = Math.round(hp * shieldRatio);
    const weaponRank = Math.min(5, 2 + Math.floor(this.wave / 3));
    const isApexTier = Boolean(apex) || (!gauntlet && this.wave >= 12);
    this.bossSpawned = true;
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: "boss",
      x: this.width * 0.5,
      y: -96,
      vx: isApexTier ? 92 + Math.min(48, Math.max(0, this.wave - 8) * 6) : 78,
      vy: 60,
      hp,
      maxHp: hp,
      shield: bossShield,
      maxShield: bossShield,
      shieldFlash: 0,
      r: isApexTier ? 54 + (this.wave >= 16 ? 4 : 0) : 48,
      fireCd: isApexTier ? 1.02 : 1.28,
      telegraph: 0,
      telegraphMax: 0.82,
      telegraphAngle: 0,
      telegraphKind: "none",
      flash: 0,
      stunTimer: 0,
      phase: 1,
      age: 0,
      patternIdx: 0,
      targetY: isApexTier ? 136 : 132,
      hitTilt: 0,
      warpCd: 6,
      trail: [],
      bossName: apex ? apex.name : sector.bossName,
      bossStyle: apex ? apex.style : sector.bossStyle,
      tier: apex ? apex.level : Math.max(4, this.wave),
      weaponRank,
      armor: apex ? apex.armor : Math.min(0.32, 0.1 + sectorIdx * 0.045),
      isApexBoss: isApexTier,
      exposedTimer: 0,
    });
  }

  private spawnAsteroid(): void {
    if (this.asteroids.length >= MAX_ASTEROIDS) return;
    const rich = Math.random() < 0.35;
    const r = 16 + Math.random() * 14;
    const pts: Array<{ x: number; y: number }> = [];
    const sides = 7;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rad = r * (0.78 + Math.random() * 0.34);
      pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
    }
    this.asteroids.push({
      x: clamp(32 + Math.random() * (this.width - 64), 32, this.width - 32),
      y: -r - 12,
      vx: (Math.random() - 0.5) * 32,
      vy: 66 + Math.random() * 44,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 1.6,
      r,
      hp: Math.round(r * (rich ? 2.4 : 1.7)),
      maxHp: Math.round(r * (rich ? 2.4 : 1.7)),
      flash: 0,
      rich,
      kind: getSectorIndex(this.wave) === 2 && Math.random() < 0.5 ? "derelict" : "rock",
      pts,
      craters: [{ x: -r * 0.25, y: r * 0.15, r: r * 0.2 }],
    });
  }

  // ---------- Entity Updates ----------

  private updateOrbitalStrikes(dt: number): void {
    for (let i = this.orbitalStrikes.length - 1; i >= 0; i--) {
      const st = this.orbitalStrikes[i];
      if (st.telegraph > 0) {
        st.telegraph -= dt;
      } else {
        st.life -= dt;
        if (!st.didDamage) {
          st.didDamage = true;
          this.addShake(10);
          for (const e of [...this.enemies]) {
            if (Math.abs(e.x - st.x) < st.width * 0.65 + e.r) {
              this.damageEnemy(e, e.kind === "boss" ? 180 : 9999, true);
            }
          }
          this.enemyBullets = this.enemyBullets.filter((b) => Math.abs(b.x - st.x) > st.width * 0.6);
        }
        if (st.life <= 0) this.orbitalStrikes.splice(i, 1);
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      if (hz.telegraph > 0) {
        hz.telegraph -= dt;
      } else {
        hz.active -= dt;
        if (!hz.didHit) {
          const hit =
            hz.kind === "ionBolt"
              ? Math.abs(this.player.x - hz.x) < hz.w * 0.45
              : Math.hypot(this.player.x - hz.x, this.player.y - hz.y) < hz.w * 0.44;
          if (hit) {
            hz.didHit = true;
            this.damagePlayer(18);
          }
        }
        if (hz.active <= 0) this.hazards.splice(i, 1);
      }
    }
  }

  private updatePlayerBullets(dt: number): void {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -30 || b.x < -30 || b.x > this.width + 30) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      let consumed = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (!e || b.hitIds.has(e.id)) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) <= e.r + b.radius) {
          b.hitIds.add(e.id);
          if (b.kind === "plasma") {
            this.spawnShockwave(b.x, b.y, b.splash, "#c084fc", 4);
            let arcTriggered = false;
            const splashTargets = this.enemies.filter(
              (o) => Math.hypot(o.x - b.x, o.y - b.y) <= b.splash + o.r
            );
            for (const o of splashTargets) {
              this.damageEnemy(o, b.dmg * 0.72, Boolean(b.crit), true);
              // Cap Arc Storm synergy to 1 chain trigger per plasma blast to prevent hit/audio cascades
              if (!arcTriggered && this.activeSynergies.has("arcstorm")) {
                arcTriggered = true;
                this.triggerLightning(o, b.dmg * 0.45);
              }
            }
            consumed = true;
          } else {
            this.damageEnemy(e, b.dmg, Boolean(b.crit));
            // Trigger Chain Lightning on both standard and piercing main bolts
            if ((b.kind === "bolt" || b.kind === "pierce") && this.player.lightningLevel > 0) {
              this.triggerLightning(e, b.dmg * 0.45);
            }
            if (b.pierce > 0) b.pierce -= 1;
            else consumed = true;
          }
          if (consumed) break;
        }
      }

      if (!consumed) {
        for (let k = this.asteroids.length - 1; k >= 0; k--) {
          const a = this.asteroids[k];
          if (!a) continue;
          if (Math.hypot(b.x - a.x, b.y - a.y) <= a.r + b.radius) {
            if (b.kind === "plasma") {
              this.spawnShockwave(b.x, b.y, b.splash, "#c084fc", 3.5);
              for (const ao of [...this.asteroids]) {
                if (Math.hypot(ao.x - b.x, ao.y - b.y) <= b.splash + ao.r) {
                  ao.hp -= b.dmg * 0.72;
                  ao.flash = 0.08;
                  if (ao.hp <= 0) this.destroyAsteroid(ao);
                }
              }
              for (const o of [...this.enemies]) {
                if (Math.hypot(o.x - b.x, o.y - b.y) <= b.splash + o.r) {
                  this.damageEnemy(o, b.dmg * 0.72, Boolean(b.crit), true);
                }
              }
            } else {
              a.hp -= b.dmg;
              a.flash = 0.08;
              this.spawnParticles(b.x, b.y, 3, a.rich ? "#ffd166" : "#94a3b8", "spark");
              if (a.hp <= 0) this.destroyAsteroid(a);
            }
            consumed = true;
            break;
          }
        }
      }

      if (consumed) this.playerBullets.splice(i, 1);
    }
  }

  private updateMissiles(dt: number): void {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.life -= dt;
      if (m.life <= 0) {
        this.missiles.splice(i, 1);
        continue;
      }
      // Prioritize toughest threats (bosses, dreadframes, high-HP ships)
      const target = this.findToughestEnemy(m.x, m.y);
      if (target) {
        const ang = Math.atan2(target.y - m.y, target.x - m.x);
        m.vx += Math.cos(ang) * 1650 * dt;
        m.vy += Math.sin(ang) * 1650 * dt;
        const mag = Math.hypot(m.vx, m.vy) || 1;
        m.vx = (m.vx / mag) * m.speed;
        m.vy = (m.vy / mag) * m.speed;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 8) m.trail.shift();

      if (target && Math.hypot(target.x - m.x, target.y - m.y) <= target.r + 12) {
        const splashR = 52;
        this.spawnShockwave(m.x, m.y, splashR, "#ffd166", 3.5);
        this.spawnParticles(m.x, m.y, 7, "#ffd166", "spark");
        for (const o of [...this.enemies]) {
          if (o === target) {
            this.damageEnemy(o, m.dmg, false, true);
          } else if (Math.hypot(o.x - m.x, o.y - m.y) <= splashR + o.r) {
            this.damageEnemy(o, m.dmg * 0.55, false, true);
          }
        }
        this.missiles.splice(i, 1);
      }
    }
  }

  private updateSlagShards(dt: number): void {
    for (let i = this.slagShards.length - 1; i >= 0; i--) {
      const s = this.slagShards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.slagShards.splice(i, 1);
        continue;
      }
      const target = this.findNearestEnemy(s.x, s.y);
      if (target) {
        const ang = Math.atan2(target.y - s.y, target.x - s.x);
        s.vx += Math.cos(ang) * 1500 * dt;
        s.vy += Math.sin(ang) * 1500 * dt;
        const mag = Math.hypot(s.vx, s.vy) || 1;
        s.vx = (s.vx / mag) * s.speed;
        s.vy = (s.vy / mag) * s.speed;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 6) s.trail.shift();

      if (target && Math.hypot(target.x - s.x, target.y - s.y) <= target.r + 9) {
        this.damageEnemy(target, s.dmg, s.superShard);
        this.spawnParticles(s.x, s.y, 5, "#ffb84d", "shard");
        this.slagShards.splice(i, 1);
      }
    }
  }

  private aimAtPlayerLead(fromX: number, fromY: number, bulletSpeed: number, leadFactor = 0.72): number {
    const dx0 = this.player.x - fromX;
    const dy0 = this.player.y - fromY;
    const dist = Math.hypot(dx0, dy0);
    const t = clamp(dist / Math.max(80, bulletSpeed), 0, 0.95);
    const tx = clamp(this.player.x + this.playerEstVx * t * leadFactor, 20, this.width - 20);
    const ty = clamp(this.player.y + this.playerEstVy * t * leadFactor, 36, this.height - 36);
    return Math.atan2(ty - fromY, tx - fromX);
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (i >= this.enemies.length) i = this.enemies.length - 1;
      if (i < 0) break;
      const e = this.enemies[i];
      if (!e) continue;
      e.age += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.shieldFlash > 0) e.shieldFlash -= dt;
      if ((e.exposedTimer ?? 0) > 0) e.exposedTimer = Math.max(0, (e.exposedTimer ?? 0) - dt);
      if (e.hitTilt !== 0) e.hitTilt *= Math.pow(0.05, dt);

      // Enemy shield regeneration after 3.8s without damage
      if (e.maxShield > 0 && e.shield < e.maxShield) {
        const lastHit = this.shieldHitAt.get(e.id) ?? -99;
        if (this.time - lastHit > 3.8) {
          const regenRate = e.kind === "boss" ? 0.045 : 0.09;
          e.shield = Math.min(e.maxShield, e.shield + e.maxShield * regenRate * dt);
        }
      }

      // T4 Aegis Shielder actively links & restores nearby ally shields (kill Shielder first!)
      if (e.kind === "shielder" && e.stunTimer <= 0) {
        let linked = 0;
        for (const ally of this.enemies) {
          if (ally.id === e.id || ally.kind === "shielder" || ally.maxShield <= 0) continue;
          if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 170) {
            if (ally.shield < ally.maxShield) {
              ally.shield = Math.min(ally.maxShield, ally.shield + ally.maxShield * 0.065 * dt);
            }
            linked += 1;
            if (linked >= 2) break;
          }
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      if (e.kind === "boss") {
        const pct = e.hp / Math.max(1, e.maxHp);
        const newPhase: 1 | 2 | 3 = pct < 0.35 ? 3 : pct < 0.7 ? 2 : 1;
        if (newPhase > e.phase) {
          const done = this.bossShieldPhaseDone.get(e.id) ?? 1;
          if (newPhase > done && e.maxShield > 0) {
            this.bossShieldPhaseDone.set(e.id, newPhase);
            const apexCfg = e.isApexBoss ? APEX_BOSSES[e.tier || this.wave] : undefined;
            const restorePct = apexCfg ? apexCfg.phaseShieldRestore : 0.45;
            e.shield = Math.min(e.maxShield, e.shield + e.maxShield * restorePct);
            e.shieldFlash = 0.28;
            this.spawnShockwave(e.x, e.y, e.r + 42, "#67e8f9", 4.5);
            audio.playShieldAbsorb();
            this.addText(e.x, e.y - e.r - 16, apexCfg ? "APEX SHIELD SURGE!" : "SHIELD RECHARGED", "#67e8f9", 13, true);
            // Apex bosses summon flanking escorts on phase shifts
            if (apexCfg && this.enemies.length < 13) {
              apexCfg.escortKinds.forEach((ek) => this.spawnSpecificEnemy(ek));
              this.pushElim("REINFORCEMENTS", `${apexCfg.name} called escorts!`, apexCfg.accent);
            }
          }
        }
        e.phase = newPhase;
        if (e.y < e.targetY) e.y += e.vy * dt;
        else {
          e.x += e.vx * (1 + (e.phase - 1) * (e.isApexBoss ? 0.36 : 0.32)) * dt;
          if (e.x < 68 || e.x > this.width - 68) e.vx *= -1;
        }
        if (e.telegraph > 0) {
          e.telegraph -= dt;
          if (e.telegraph > 0.22) {
            e.telegraphAngle = this.aimAtPlayerLead(e.x, e.y + 18, 430, 0.78) - Math.PI / 2;
          }
          if (e.telegraph <= 0) {
            e.telegraph = 0;
            e.telegraphKind = "none";
            const beamAng = e.telegraphAngle + Math.PI / 2;
            const dmgMult = 1 + (this.wave - 1) * 0.08;
            [-0.14, -0.07, 0, 0.07, 0.14].forEach((off) => {
              this.spawnEnemyBullet(e.x, e.y + 18, beamAng + off, 430, 6.2, Math.round(24 * dmgMult), "lance", "#38bdf8");
            });
            e.fireCd = Math.max(0.55, 0.92 - (e.phase - 1) * 0.16);
          }
        } else {
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            this.fireBossPattern(e);
            if (e.telegraph <= 0) {
              const baseCd = e.isApexBoss ? 1.12 : 1.38;
              e.fireCd = Math.max(e.isApexBoss ? 0.48 : 0.62, baseCd - (e.phase - 1) * 0.24);
            }
          }
        }
      } else {
        if (e.kind === "vault") {
          e.y += e.vy * dt;
          e.x += Math.sin(e.age * 1.6) * 42 * dt;
        } else if (e.kind === "warper") {
          if (e.y < e.targetY) e.y += e.vy * dt;
          else if (Math.abs(e.x - this.player.x) < 44) {
            e.x += (e.x < this.player.x ? -1 : 1) * 58 * dt;
          }
          e.warpCd -= dt;
          if (e.warpCd <= 0) {
            e.warpCd = 3.8;
            const nx = clamp(50 + Math.random() * (this.width - 100), 40, this.width - 40);
            const ny = clamp(90 + Math.random() * (this.height * 0.34), 80, this.height * 0.45);
            if (Math.hypot(nx - this.player.x, ny - this.player.y) > 120) {
              this.spawnShockwave(e.x, e.y, 28, "#c084fc", 2);
              e.x = nx;
              e.y = ny;
              this.spawnShockwave(e.x, e.y, 32, "#c084fc", 2.5);
              const spokes = 6 + Math.min(4, Math.floor((e.weaponRank || 1) / 2) * 2);
              const spd = 235 * (1 + Math.min(0.42, (this.wave - 1) * 0.025));
              const dmg = Math.round(17 * (1 + (this.wave - 1) * 0.08));
              const baseAng = this.aimAtPlayerLead(e.x, e.y, spd, 0.7);
              for (let s = 0; s < spokes; s++) {
                this.spawnEnemyBullet(e.x, e.y, baseAng + s * ((Math.PI * 2) / spokes), spd, 5.2, dmg, "diamond", "#c084fc");
              }
              e.fireCd = Math.max(e.fireCd, 1.3);
            }
          }
        } else if (e.kind === "sniper" || e.kind === "vanguard") {
          if (e.y < e.targetY) e.y += e.vy * dt;
          else if (e.telegraph <= 0) {
            if (Math.abs(e.x - this.player.x) < 48) {
              e.x += (e.x < this.player.x ? -1 : 1) * (e.kind === "vanguard" ? 56 : 64) * dt;
            } else {
              e.x += Math.sin(e.age * 1.6 + e.id) * 44 * dt;
            }
          }
        } else if (e.kind === "interceptor") {
          if (e.y < e.targetY) e.y += e.vy * dt;
          e.x += Math.sin(e.age * 3.8 + e.id) * 112 * dt;
        } else if (e.kind === "dreadframe") {
          if (e.y < e.targetY) e.y += e.vy * dt;
          else e.x += Math.sin(e.age * 0.9 + e.id) * 68 * dt;
        } else if (e.y < e.targetY || e.kind === "dart") {
          e.y += e.vy * dt;
          e.x += Math.sin(e.age * (e.kind === "raider" ? 2.9 : 2.2) + e.id) * (e.kind === "raider" ? 90 : 36) * dt;
        } else {
          e.x += Math.sin(e.age * (e.kind === "raider" ? 2.5 : 1.55) + e.id) * (e.kind === "raider" ? 80 : 54) * dt;
        }
        e.x = clamp(e.x, 24, this.width - 24);

        if (e.kind !== "vault" && e.y > 24 && e.y < this.height - 120) {
          if ((e.kind === "sniper" || e.kind === "vanguard") && e.telegraph > 0) {
            e.telegraph -= dt;
            const spd = e.kind === "vanguard" ? 375 : 420;
            if (e.telegraph > 0.18) {
              const lockAng = this.aimAtPlayerLead(e.x, e.y, spd, 0.78);
              e.telegraphAngle = lockAng - Math.PI / 2;
            }
            if (e.telegraph <= 0) {
              e.telegraph = 0;
              e.telegraphKind = "none";
              const fireAng = e.telegraphAngle + Math.PI / 2;
              const dmg = Math.round((e.kind === "vanguard" ? 22 : 20) * (1 + (this.wave - 1) * 0.08));
              if (e.kind === "vanguard") {
                [-0.2, -0.1, 0, 0.1, 0.2].forEach((off) => {
                  this.spawnEnemyBullet(e.x, e.y + 12, fireAng + off, spd, 5.4, dmg, "lance", "#34d399");
                });
                [-0.45, 0.45].forEach((off) => {
                  this.spawnEnemyBullet(e.x, e.y + 10, fireAng + off, spd * 0.74, 5.8, dmg - 2, "orb", "#67e8f9");
                });
              } else {
                this.spawnEnemyBullet(e.x, e.y + 10, fireAng, spd, 5.2, dmg, "lance", "#f472b6");
              }
              const spec = ENEMY_TIER_SPECS[e.kind];
              e.fireCd = spec.fireCd * Math.max(0.68, 1 - (this.wave - 1) * 0.028);
            }
          } else {
            e.fireCd -= dt;
            if (e.fireCd <= 0) {
              if (e.kind === "sniper" || e.kind === "vanguard") {
                e.telegraphMax = e.kind === "vanguard" ? 0.72 : 0.62;
                e.telegraph = e.telegraphMax;
                e.telegraphKind = "laser";
                e.telegraphAngle = this.aimAtPlayerLead(e.x, e.y, e.kind === "vanguard" ? 375 : 420, 0.78) - Math.PI / 2;
              } else {
                this.fireEnemyShot(e);
                const spec = ENEMY_TIER_SPECS[e.kind];
                e.fireCd = Math.max(0.65, spec.fireCd * Math.max(0.66, 1 - (this.wave - 1) * 0.028));
              }
            }
          }
        }
      }

      // Collision with player
      if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= e.r + 14) {
        this.damagePlayer(e.kind === "boss" ? 28 : e.kind === "dreadframe" ? 24 : 18);
        if (this.dyingTimer > 0) return;
      }

      if (e.y > this.height + 64) {
        this.shieldHitAt.delete(e.id);
        this.bossShieldPhaseDone.delete(e.id);
        this.enemies.splice(i, 1);
      }
    }
  }

  private fireEnemyShot(e: Enemy): void {
    const rank = e.weaponRank || 1;
    const dmgScale = 1 + (this.wave - 1) * 0.08;
    const spdScale = 1 + Math.min(0.42, (this.wave - 1) * 0.025);
    const dmg = (base: number) => Math.round(base * dmgScale);

    if (e.kind === "dreadframe") {
      e.patternIdx = (e.patternIdx + 1) % 2;
      if (e.patternIdx === 0) {
        const count = 8 + Math.min(6, rank * 2);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + e.age;
          this.spawnEnemyBullet(e.x, e.y + 8, a, 210 * spdScale, 5.8, dmg(20), "diamond", "#f87171");
        }
      } else {
        [-e.r * 0.65, e.r * 0.65].forEach((ox) => {
          const a = this.aimAtPlayerLead(e.x + ox, e.y + 12, 275 * spdScale, 0.78);
          [-0.14, 0, 0.14].forEach((off) => {
            this.spawnEnemyBullet(e.x + ox, e.y + 12, a + off, 275 * spdScale, 6, dmg(21), "orb", "#fda4af");
          });
        });
      }
    } else if (e.kind === "bomber") {
      const ang = this.aimAtPlayerLead(e.x, e.y + 12, 210 * spdScale, 0.68);
      const count = 5 + Math.min(4, rank);
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) * 0.5) * 0.19;
        this.spawnEnemyBullet(e.x, e.y + 12, ang + off, 195 * spdScale, 6.8, dmg(22), "orb", "#facc15");
      }
      [-0.55, 0.55].forEach((off) => {
        this.spawnEnemyBullet(e.x, e.y + 6, ang + off, 235 * spdScale, 5.2, dmg(17), "diamond", "#fb923c");
      });
    } else if (e.kind === "interceptor") {
      const ang = this.aimAtPlayerLead(e.x, e.y + 10, 310 * spdScale, 0.76);
      const spread = rank >= 3 ? [-0.18, -0.06, 0.06, 0.18] : [-0.12, 0, 0.12];
      spread.forEach((off) => {
        this.spawnEnemyBullet(e.x, e.y + 10, ang + off, 310 * spdScale, 4.8, dmg(16), "lance", "#38bdf8");
      });
    } else if (e.kind === "bruiser") {
      const ang = this.aimAtPlayerLead(e.x, e.y + 10, 255 * spdScale, 0.72);
      const spread = rank >= 4
        ? [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54]
        : [-0.42, -0.21, 0, 0.21, 0.42];
      spread.forEach((off) => {
        this.spawnEnemyBullet(e.x, e.y + 10, ang + off, 255 * spdScale, 5.5, dmg(18), "orb", "#fb923c");
      });
      this.spawnEnemyBullet(e.x, e.y + 12, ang, 265 * spdScale, 7, dmg(21), "orb", "#fde047");
    } else if (e.kind === "sniper") {
      const ang = this.aimAtPlayerLead(e.x, e.y + 10, 420 * spdScale, 0.78);
      this.spawnEnemyBullet(e.x, e.y + 10, ang, 420 * spdScale, 5.2, dmg(20), "lance", "#f472b6");
    } else if (e.kind === "shielder") {
      const ang = this.aimAtPlayerLead(e.x, e.y + 10, 275 * spdScale, 0.72);
      const offs = rank >= 4 ? [-0.3, -0.15, 0, 0.15, 0.3] : [-0.22, 0, 0.22];
      offs.forEach((off) => {
        this.spawnEnemyBullet(e.x, e.y + 10, ang + off, 275 * spdScale, 5.2, dmg(17), "lance", "#67e8f9");
      });
    } else if (e.kind === "raider") {
      const ang = this.aimAtPlayerLead(e.x, e.y + 10, 265 * spdScale, 0.7);
      const offs = rank >= 4 ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.32, -0.11, 0.11, 0.32];
      offs.forEach((off) => {
        this.spawnEnemyBullet(e.x, e.y + 10, ang + off, 265 * spdScale, 5, dmg(16), "orb", "#fb7185");
      });
    } else if (e.kind === "warper") {
      const ang = this.aimAtPlayerLead(e.x, e.y, 235 * spdScale, 0.65);
      const spokes = 6 + Math.min(4, Math.floor(rank / 2) * 2);
      for (let i = 0; i < spokes; i++) {
        this.spawnEnemyBullet(e.x, e.y, ang + i * ((Math.PI * 2) / spokes), 235 * spdScale, 5.2, dmg(17), "diamond", "#c084fc");
      }
    } else if (e.kind === "vanguard") {
      const ang = this.aimAtPlayerLead(e.x, e.y + 12, 360 * spdScale, 0.76);
      [-0.22, -0.11, 0, 0.11, 0.22].forEach((off) => {
        this.spawnEnemyBullet(e.x, e.y + 12, ang + off, 360 * spdScale, 5.4, dmg(21), "lance", "#34d399");
      });
    } else {
      const ang = this.aimAtPlayerLead(e.x, e.y + 10, 265 * spdScale, 0.68);
      const offs = rank >= 3 ? [-0.14, 0, 0.14] : [-0.08, 0.08];
      offs.forEach((off) => {
        this.spawnEnemyBullet(e.x, e.y + 10, ang + off, 265 * spdScale, 4.8, dmg(15), "orb", "#ff6b6b");
      });
    }
  }

  private fireBossPattern(e: Enemy): void {
    const apexCfg = e.isApexBoss ? APEX_BOSSES[e.tier || this.wave] : undefined;
    const totalPatterns = apexCfg ? apexCfg.weaponCount : 4;
    e.patternIdx = (e.patternIdx + 1) % totalPatterns;
    const dmgScale = 1 + (this.wave - 1) * 0.08;
    const dmg = (base: number) => Math.round(base * dmgScale);
    const spdScale = 1 + Math.min(0.35, (this.wave - 1) * 0.02);
    const baseAng = this.aimAtPlayerLead(e.x, e.y + 16, 285 * spdScale, 0.75);

    if (e.patternIdx === 0) {
      // Weapon 1: Rotating Diamond Plasma Ring
      const count = (apexCfg ? 12 : 8) + e.phase * 3;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + e.age;
        this.spawnEnemyBullet(e.x, e.y + 12, a, (182 + e.phase * 18) * spdScale, 6, dmg(19), "diamond", "#ffd166");
      }
    } else if (e.patternIdx === 1) {
      // Weapon 2: Predictive Rail-Lance Fan
      const spread = (apexCfg ? 4 : 3) + e.phase;
      for (let i = -spread; i <= spread; i++) {
        this.spawnEnemyBullet(e.x, e.y + 16, baseAng + i * 0.12, 285 * spdScale, 5.5, dmg(20), "lance", "#fb7185");
      }
    } else if (e.patternIdx === 2) {
      // Weapon 3: Twin Wing Turret Plasma Tri-Bursts
      [-e.r * 0.68, e.r * 0.68].forEach((ox) => {
        const a = this.aimAtPlayerLead(e.x + ox, e.y + 12, 295 * spdScale, 0.78);
        [-0.14, 0, 0.14].forEach((off) => {
          this.spawnEnemyBullet(e.x + ox, e.y + 12, a + off, 295 * spdScale, 6.2, dmg(21), "orb", "#c084fc");
        });
      });
    } else if (e.patternIdx === 3) {
      // Weapon 4: Staggered Counter-Spiral Volley
      const count = (apexCfg ? 14 : 10) + e.phase * 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 - e.age * 1.4;
        const speed = (i % 2 === 0 ? 255 + e.phase * 15 : 198 + e.phase * 12) * spdScale;
        const color = i % 2 === 0 ? "#67e8f9" : "#f472b6";
        this.spawnEnemyBullet(e.x, e.y + 10, a, speed, 5.8, dmg(19), i % 2 === 0 ? "orb" : "diamond", color);
      }
    } else if (e.patternIdx === 4) {
      // Weapon 5 (Apex L8–10): Lock-On Ion Laser Beam Barrage
      e.telegraphMax = 0.78;
      e.telegraph = 0.78;
      e.telegraphKind = "beam";
      e.telegraphAngle = this.aimAtPlayerLead(e.x, e.y + 18, 430, 0.78) - Math.PI / 2;
      audio.playShieldAbsorb();
    } else if (e.patternIdx === 5) {
      // Weapon 6 (Apex L8–10): Heavy Cluster Mortar Curtain
      const count = 6 + e.phase * 2;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) * 0.5) * 0.16;
        this.spawnEnemyBullet(e.x, e.y + 18, baseAng + off, 195 * spdScale, 7.6, dmg(24), "orb", "#facc15");
        this.spawnEnemyBullet(e.x, e.y + 18, baseAng + off * 1.5, 265 * spdScale, 5.2, dmg(19), "diamond", "#fb923c");
      }
    } else {
      // Weapon 7 (Apex L10 Omega Eclipse): Nova Burst Star
      const spokes = 16 + e.phase * 4;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + e.age * 0.8;
        this.spawnEnemyBullet(e.x, e.y + 8, a, 240 * spdScale, 6.2, dmg(22), i % 2 === 0 ? "lance" : "orb", i % 2 === 0 ? "#fb7185" : "#fde047");
      }
      this.spawnShockwave(e.x, e.y, e.r + 60, "#fb7185", 4);
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    ang: number,
    speed: number,
    r: number,
    dmg: number,
    kind: EnemyBullet["kind"],
    color: string
  ): void {
    if (this.enemyBullets.length >= MAX_ENEMY_BULLETS) return;
    this.enemyBullets.push({
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r,
      dmg,
      kind,
      color,
      grazed: false,
      life: 6,
    });
  }

  private updateAsteroids(dt: number): void {
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const a = this.asteroids[i];
      if (!a) continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vrot * dt;
      if (a.flash > 0) a.flash -= dt;
      if (Math.hypot(a.x - this.player.x, a.y - this.player.y) <= a.r + 12) {
        this.damagePlayer(14);
        this.destroyAsteroid(a);
        continue;
      }
      if (a.y > this.height + 50) this.asteroids.splice(i, 1);
    }
  }

  private updateEnemyBullets(dt: number): void {
    const p = this.player;
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      if (i >= this.enemyBullets.length) i = this.enemyBullets.length - 1;
      if (i < 0) break;
      const b = this.enemyBullets[i];
      if (!b) continue;
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (b.life <= 0 || b.y > this.height + 24 || b.y < -24 || b.x < -24 || b.x > this.width + 24) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      // Anvil Bulwark Wall clears incoming bullets
      if (p.wallTimer > 0 && Math.abs(b.x - p.x) < 58 && Math.abs(b.y - (p.y - 42)) < 22) {
        this.spawnParticles(b.x, b.y, 3, "#ffe2a8", "spark");
        this.enemyBullets.splice(i, 1);
        continue;
      }

      const reactiveLvl = p.upgrades.reactive || 0;
      const grazePad = (this.stats.activePerk === "ghost" ? 42 : 30) + reactiveLvl * 8;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d <= b.r + 7) {
        // Remove before damagePlayer because death or Aegis Surge mutates this.enemyBullets.
        const hitDmg = b.dmg;
        this.enemyBullets.splice(i, 1);
        this.damagePlayer(hitDmg);
        if (this.dyingTimer > 0 || this.enemyBullets.length === 0) break;
      } else if (!b.grazed && d <= b.r + grazePad) {
        b.grazed = true;
        this.grazes += 1;
        this.levelGrazes += 1;
        if (this.levelGrazes >= 15 && this.wave >= 3) this.maybeUnlockSecret("mirror_rift");
        p.grazeFlash = 0.2;
        this.chargeOverbreak(0.035 * (1 + reactiveLvl * 0.18));
        this.score += 15 + reactiveLvl * 5;
        this.advanceBounty("grazes", 1);
        this.advanceContract("grazes", 1);
        audio.playGraze(this.combo);
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.rot += dt * (pk.kind === "alloy" ? 1.8 : 0.8);
      if (pk.life <= 0 || pk.y > this.height + 40) {
        this.pickups.splice(i, 1);
        continue;
      }
      const d = Math.hypot(pk.x - p.x, pk.y - p.y);
      if (d <= p.magnetRadius || pk.magnetized) {
        pk.magnetized = true;
        const spd = 460;
        const a = Math.atan2(p.y - pk.y, p.x - pk.x);
        pk.x += Math.cos(a) * spd * dt;
        pk.y += Math.sin(a) * spd * dt;
      } else {
        pk.y += pk.vy * dt;
      }

      if (Math.hypot(pk.x - p.x, pk.y - p.y) <= 24) {
        const hzMult = this.hotZone.playerInside ? 1.5 : 1;
        if (pk.kind === "med") {
          p.hp = Math.min(p.maxHp, p.hp + pk.val);
          this.addText(pk.x, pk.y, `+${pk.val} HP`, "#4be3a8", 12, true);
          audio.playPickup("med");
        } else if (pk.kind === "alloy") {
          this.runAlloyEarned += pk.val;
          this.addText(pk.x, pk.y, `+${pk.val} ALLOY`, "#d8b4fe", 13, true);
          this.pushElim("ALLOY CORE", `+${pk.val} crafting material`, "#c084fc");
          audio.playAlloyPickup();
        } else if (pk.kind === "supply") {
          this.advanceBounty("supplies", 1);
          const cr = Math.round(pk.val * p.crMult * hzMult);
          this.salvage += cr;
          this.runScrapEarned += Math.round(cr * 0.45);
          this.powerBoostTimer = Math.max(this.powerBoostTimer, 6.5);
          this.addText(pk.x, pk.y, `SUPPLY +${cr}`, "#ffd166", 13, true);
          this.pushElim(`${(pk.rarity || "rare").toUpperCase()} DROP`, "Overcharge +6.5s", "#ffd166");
          audio.playSupplyPickup(pk.rarity || "rare");
        } else {
          const cr = Math.round(pk.val * p.crMult * hzMult);
          this.salvage += cr;
          this.runScrapEarned += Math.round(cr * 0.25);
          this.score += Math.round(pk.scoreVal * hzMult);
          audio.playPickup(pk.kind === "slag" ? "slag" : "crate");
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(pt.drag, dt * 60);
      pt.vy *= Math.pow(pt.drag, dt * 60);
      pt.rot += pt.vrot * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const p = Math.max(0, Math.min(1, 1 - sw.life / Math.max(0.01, sw.maxLife)));
      sw.r = Math.max(0.5, sw.maxR * p);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.hitmarkers.length - 1; i >= 0; i--) {
      this.hitmarkers[i].life -= dt;
      if (this.hitmarkers[i].life <= 0) this.hitmarkers.splice(i, 1);
    }
    for (let i = this.spinOffs.length - 1; i >= 0; i--) {
      const d = this.spinOffs[i];
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      d.vx *= Math.pow(0.84, dt);
      d.vy *= Math.pow(0.84, dt);
      d.trail.push({ x: d.x, y: d.y });
      if (d.trail.length > 8) d.trail.shift();
      d.popCd -= dt;
      if (d.popCd <= 0) {
        d.popCd = 0.2 + Math.random() * 0.25;
        this.spawnParticles(d.x, d.y, 2, "#ffb84d", "spark");
      }
      if (d.life <= 0) this.spinOffs.splice(i, 1);
    }
  }

  private spawnSpinOffs(x: number, y: number, color: string, trim: string, count: number, scale: number): void {
    const shapes: SpinOffDebris["shape"][] = ["wing", "plate", "pod", "prow", "turret"];
    for (let i = 0; i < count; i++) {
      if (this.spinOffs.length >= 34) this.spinOffs.shift();
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const spd = 85 + Math.random() * 140;
      this.spinOffs.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 9),
        scale: scale * (0.75 + Math.random() * 0.45),
        life: 0.75 + Math.random() * 0.55,
        maxLife: 1.3,
        color,
        trim,
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        trail: [],
        popCd: 0.14,
      });
    }
  }

  // ---------- Damage & Rewards ----------

  private damageEnemy(e: Enemy, amount: number, crit: boolean, isShieldBreaker = false): void {
    if (e.hp <= 0) return;
    if (e.shield > 0) {
      const prevShield = e.shield;
      const shieldDmg = isShieldBreaker ? amount * 1.35 : amount;
      e.shield -= shieldDmg;
      e.shieldFlash = 0.12;
      this.shieldHitAt.set(e.id, this.time);
      this.pushHitmarker(e.x, e.y, 0.14, e.shield <= 0 ? "crit" : "normal");
      if (this.texts.length < MAX_TEXTS) {
        this.addText(
          e.x + (Math.random() - 0.5) * 16,
          e.y - e.r * 0.6,
          String(Math.round(shieldDmg)),
          isShieldBreaker ? "#a5f3fc" : "#67e8f9",
          isShieldBreaker ? 13 : 11,
          isShieldBreaker
        );
      }
      if (prevShield > 0 && e.shield <= 0) {
        e.shield = 0;
        this.shieldsBroken += 1;
        this.advanceContract("shields", 1);
        audio.playShieldCrack();
        this.spawnShockwave(e.x, e.y, e.r + 24, "#67e8f9", 3);
        this.spawnParticles(e.x, e.y, 7, "#67e8f9", "spark");
        if (e.kind === "boss") {
          e.exposedTimer = 3.8;
          this.spawnShockwave(e.x, e.y, e.r + 48, "#ffd166", 4.5);
          this.addText(e.x, e.y - e.r - 12, "CORE EXPOSED +40%!", "#ffd166", 13, true);
        } else {
          this.addText(e.x, e.y - e.r - 10, "SHIELD BREAK!", "#a5f3fc", 12, true);
        }
      } else {
        audio.playShieldAbsorb();
      }
      return;
    }
    const rawArmor = Math.max(0, Math.min(0.45, e.armor ?? 0));
    const exposedMult = (e.exposedTimer ?? 0) > 0 ? 1.4 : 1;
    const armorMult = crit ? 1 - rawArmor * 0.4 : 1 - rawArmor;
    const hullDmg = Math.max(1, amount * armorMult * exposedMult);
    e.hp -= hullDmg;
    e.flash = 0.08;
    e.hitTilt = (Math.random() - 0.5) * 0.6;
    this.pushHitmarker(e.x, e.y, 0.16, e.hp <= 0 ? "kill" : crit || exposedMult > 1 ? "crit" : "normal");
    audio.playHitmarker(e.hp <= 0 ? "kill" : crit || exposedMult > 1 ? "crit" : "normal");

    if (this.texts.length < 28) {
      this.addText(
        e.x + (Math.random() - 0.5) * 18,
        e.y - e.r * 0.5,
        String(Math.round(hullDmg)),
        crit ? "#ffd166" : "#f1f5f9",
        crit ? 14 : 11,
        crit
      );
    }

    if (e.hp <= 0) {
      this.shieldHitAt.delete(e.id);
      this.bossShieldPhaseDone.delete(e.id);
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);
      this.onEnemyDestroyed(e);
    }
  }

  private onEnemyDestroyed(e: Enemy): void {
    this.kills += 1;
    this.killstreakCount += 1;
    if (this.killstreakCount > this.bestStreak) this.bestStreak = this.killstreakCount;
    this.combo = Math.min(25, this.combo + 1);
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = 4.2;

    this.advanceBounty("kills", 1);
    this.advanceContract("kills", 1);
    this.advanceBounty("combo", this.combo, true);

    const hzMult = this.hotZone.playerInside ? 1.5 : 1;
    const basePts =
      e.kind === "boss" ? (e.isApexBoss ? 3600 + ((e.tier || 8) - 8) * 900 : 1800) :
      ENEMY_TIER_SPECS[e.kind].score;
    this.score += Math.round(basePts * (1 + this.combo * 0.08) * hzMult);
    this.chargeOverbreak(e.kind === "boss" ? 0.48 : e.kind === "vault" ? 0.25 : 0.055 + (e.tier || 1) * 0.006);

    // Check Killstreak unlocks
    const offset = this.stats.activePerk === "hardline" ? 1 : 0;
    const order: KillstreakId[] = ["uav", "strike", "wingman", "nuke"];
    for (const sid of order) {
      const req = Math.max(2, KILLSTREAK_META[sid].baseKills - offset);
      if (this.killstreakCount >= req && !this.streakAwarded.has(sid)) {
        this.streakAwarded.add(sid);
        this.readyStreak = sid;
        audio.playStreakReady();
        this.pushElim(`${KILLSTREAK_META[sid].label.toUpperCase()} READY`, "Press C or tap Streak", KILLSTREAK_META[sid].accent);
      }
    }

    if (e.kind === "boss") {
      const apexCfg = e.isApexBoss ? APEX_BOSSES[e.tier || this.wave] : undefined;
      this.bossesDefeated += 1;
      this.hitstopTimer = 0.09;
      this.addShake(apexCfg ? 20 : 16);
      this.flash("#ffd166", 0.36);
      this.spawnShockwave(e.x, e.y, apexCfg ? 280 : 220, "#ffd166", 7);
      this.spawnParticles(e.x, e.y, apexCfg ? 42 : 32, "#ff9f43", "shard");
      this.spawnSpinOffs(e.x, e.y, "#2a1e2e", "#ffd166", apexCfg ? 8 : 6, apexCfg ? 1.55 : 1.35);
      this.pickups.push({ x: e.x, y: e.y, vx: 0, vy: 58, val: apexCfg ? apexCfg.rewardAlloy : 2, scoreVal: 300, kind: "alloy", life: 18, rot: 0, magnetized: false });
      const crates = apexCfg ? 8 : 6;
      for (let i = 0; i < crates; i++) {
        this.pickups.push({
          x: e.x + (Math.random() - 0.5) * 64,
          y: e.y + (Math.random() - 0.5) * 44,
          vx: 0,
          vy: 75 + Math.random() * 25,
          val: apexCfg ? Math.round(apexCfg.rewardScrap / crates) : 20,
          scoreVal: 60,
          kind: "crate",
          life: 14,
          rot: 0,
          magnetized: false,
        });
      }
      audio.playExplosion("boss", this.combo);
      this.pushElim(apexCfg ? "APEX BOSS DESTROYED!" : "BOSS ELIMINATED", e.bossName || "Capital ship down", "#ffd166");
    } else if (e.kind === "vault") {
      this.vaultsBroken += 1;
      if (this.wave >= 2) this.maybeUnlockSecret("null_sector");
      this.addShake(10);
      this.spawnShockwave(e.x, e.y, 120, "#ffd166", 5);
      this.spawnParticles(e.x, e.y, 20, "#ffd166", "shard");
      this.spawnSpinOffs(e.x, e.y, "#2b2210", "#ffd166", 4, 1.0);
      this.pickups.push({ x: e.x, y: e.y, vx: 0, vy: 58, val: 1, scoreVal: 200, kind: "alloy", life: 16, rot: 0, magnetized: false });
      for (let i = 0; i < 5; i++) {
        this.pickups.push({
          x: e.x + (Math.random() - 0.5) * 44,
          y: e.y + (Math.random() - 0.5) * 28,
          vx: 0,
          vy: 82 + Math.random() * 25,
          val: 18,
          scoreVal: 55,
          kind: "crate",
          life: 12,
          rot: 0,
          magnetized: false,
        });
      }
      audio.playExplosion("medium", this.combo);
      this.pushElim("VAULT CRACKED", "+Alloy & Jackpot Scrap", "#ffd166");
    } else {
      this.addShake(e.kind === "bruiser" ? 6 : 3);
      this.spawnParticles(e.x, e.y, 11, "#ff8c66", "spark");
      this.spawnSpinOffs(
        e.x,
        e.y,
        "#2f1c24",
        e.kind === "warper" ? "#c084fc" : e.kind === "bruiser" ? "#fb923c" : "#ff6b6b",
        e.kind === "bruiser" ? 3 : 2,
        e.kind === "bruiser" ? 0.95 : 0.72
      );
      audio.playExplosion(e.kind === "bruiser" ? "medium" : "small", this.combo);
      if (Math.random() < 0.42 && this.pickups.length < MAX_PICKUPS) {
        this.pickups.push({
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 90,
          val: e.kind === "bruiser" ? 16 : 9,
          scoreVal: 35,
          kind: Math.random() < 0.14 ? "med" : "crate",
          life: 10,
          rot: 0,
          magnetized: false,
        });
      }
    }
  }

  private destroyAsteroid(a: Asteroid): void {
    const idx = this.asteroids.indexOf(a);
    if (idx !== -1) this.asteroids.splice(idx, 1);
    this.spawnParticles(a.x, a.y, 10, a.rich ? "#ffd166" : "#94a3b8", "shard");
    audio.playExplosion("small", this.combo);
    if (a.rich) {
      this.pickups.push({ x: a.x, y: a.y, vx: 0, vy: 82, val: 16, scoreVal: 50, kind: "crate", life: 10, rot: 0, magnetized: false });
      if (Math.random() < 0.18) {
        this.pickups.push({ x: a.x, y: a.y, vx: 0, vy: 70, val: 1, scoreVal: 120, kind: "alloy", life: 14, rot: 0, magnetized: false });
      }
    }
  }

  private damagePlayer(rawDmg: number): void {
    const p = this.player;
    if (this.immortalMode) {
      p.hp = p.maxHp;
      return;
    }
    if (p.invuln > 0 || p.ventInvuln > 0 || p.cloakTimer > 0) return;

    if (p.shieldCharges > 0) {
      p.shieldCharges -= 1;
      p.shieldFlash = 0.45;
      p.invuln = 0.9;
      if (this.activeSynergies.has("aegissurge")) {
        this.clearBulletsInRadius(p.x, p.y, 210, true);
        this.spawnShockwave(p.x, p.y, 210, "#7dd3fc", 5.5);
        const empDmg = 65 * Math.max(1, p.empLevel);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= 220 + e.r) {
            e.stunTimer = Math.max(e.stunTimer, 1.6);
            this.damageEnemy(e, empDmg, false, true);
          }
        }
        this.addText(p.x, p.y - 32, "AEGIS EMP!", "#7dd3fc", 13, true);
      }
      audio.playHit(true);
      this.addShake(6);
      return;
    }

    const reduceTotal = clamp(p.dmgReduce + STANCE_META[this.stance].reduce, -0.1, 0.6);
    const dmg = Math.max(4, Math.round(rawDmg * (1 - reduceTotal)));
    p.hp = Math.max(0, p.hp - dmg);
    this.hitsTaken += 1;
    this.levelHitsTaken += 1;
    if (this.contract?.kind === "untouched" && !this.contract.completed) {
      this.contract.failed = true;
    }
    this.killstreakCount = 0;
    this.streakAwarded.clear();
    this.combo = 1;
    p.invuln = 1.05 + p.extraInvuln;
    this.addShake(11);
    this.flash("#ff4d6d", 0.25);
    audio.playPlayerHit();

    if (p.emergencyLevel > 0 && !p.emergencyUsedThisWave && p.hp > 0 && p.hp < p.maxHp * 0.3) {
      p.emergencyUsedThisWave = true;
      const heal = Math.round(p.maxHp * (0.28 + p.emergencyLevel * 0.08));
      p.hp = Math.min(p.maxHp, p.hp + heal);
      p.invuln = 2.0;
      this.addText(p.x, p.y - 30, `REPAIR +${heal}`, "#4be3a8", 13, true);
    }

    if (p.hp <= 0 && this.dyingTimer <= 0) {
      this.dyingTimer = 1.05;
      this.playerSpinAngle = 0;
      this.enemyBullets = [];
      this.clearInputs();
      audio.playPlayerDeath();
      this.addShake(14);
    }
  }

  private triggerLightning(source: Enemy, dmg: number): void {
    const visited = new Set<number>([source.id]);
    let cur = source;
    const maxJumps = 1 + this.player.lightningLevel;
    for (let j = 0; j < maxJumps; j++) {
      let next: Enemy | null = null;
      let bestD = 155;
      for (const e of this.enemies) {
        if (visited.has(e.id)) continue;
        const d = Math.hypot(e.x - cur.x, e.y - cur.y);
        if (d < bestD) {
          bestD = d;
          next = e;
        }
      }
      if (!next) break;
      visited.add(next.id);
      if (this.lightningArcs.length >= MAX_LIGHTNING_ARCS) this.lightningArcs.shift();
      this.lightningArcs.push({
        points: [
          { x: cur.x, y: cur.y },
          { x: (cur.x + next.x) * 0.5 + (Math.random() - 0.5) * 20, y: (cur.y + next.y) * 0.5 + (Math.random() - 0.5) * 20 },
          { x: next.x, y: next.y },
        ],
        life: 0.16,
        maxLife: 0.16,
        color: "#7dd3fc",
      });
      this.damageEnemy(next, dmg, false, true);
      cur = next;
    }
  }

  private applyUpgradeEffect(id: UpgradeId): void {
    const p = this.player;
    switch (id) {
      case "tripleshot": p.tripleShots += 1; break;
      case "plasma": p.plasmaLevel += 1; break;
      case "lightning": p.lightningLevel += 1; break;
      case "missiles": p.missileLevel += 1; break;
      case "piercing": p.pierceBonus += 1; p.damageMult += 0.15; break;
      case "foundry": p.bonusShards += 2; p.shardDmgMult += 0.25; break;
      case "capacitor": p.damageMult += 0.22; p.rateMult += 0.18; break;
      case "shield": p.shieldMax += 1; p.shieldCharges = Math.min(p.shieldMax, p.shieldCharges + 1); break;
      case "emergency": p.emergencyLevel += 1; break;
      case "plating": p.maxHp += 24; p.hp += 24; p.dmgReduce = Math.min(0.45, p.dmgReduce + 0.1); break;
      case "phaseinvuln": p.extraInvuln += 0.28; break;
      case "reactive": p.hp = Math.min(p.maxHp, p.hp + 14); break;
      case "emp": p.empLevel += 1; break;
      case "timeslow": p.timeSlowLevel += 1; break;
      case "magnet": p.magnetRadius *= 1.45; p.crMult *= 1.22; break;
      case "redlineplus": p.redlineMin = Math.max(54, p.redlineMin - 5); p.ventRadius += 0.2; break;
      case "permafrost": p.coolMult += 0.26; p.lockDuration = Math.max(0.6, p.lockDuration * 0.85); break;
      case "leech": p.ventHeal += 5; p.crMult *= 1.22; break;
      case "welder": p.waveHeal += 12; break;
    }
  }

  private checkSynergies(): void {
    for (const s of SYNERGIES) {
      if (this.activeSynergies.has(s.id)) continue;
      if ((this.player.upgrades[s.requires[0]] || 0) > 0 && (this.player.upgrades[s.requires[1]] || 0) > 0) {
        this.activeSynergies.add(s.id);
        audio.playSynergy();
        this.pushElim(`SYNERGY: ${s.name.toUpperCase()}`, s.desc, "#c084fc");
      }
    }
  }

  private rollBayChoices(): UpgradeConfig[] {
    const avail = UPGRADES.filter((u) => (this.player.upgrades[u.id] || 0) < u.maxStacks);
    // Slightly boost synergy partner upgrades when the player already owns the other half
    const partnerIds = new Set<UpgradeId>();
    for (const s of SYNERGIES) {
      if (this.activeSynergies.has(s.id)) continue;
      const [a, b] = s.requires;
      if ((this.player.upgrades[a] || 0) > 0 && (this.player.upgrades[b] || 0) === 0) partnerIds.add(b);
      if ((this.player.upgrades[b] || 0) > 0 && (this.player.upgrades[a] || 0) === 0) partnerIds.add(a);
    }
    const out: UpgradeConfig[] = [];
    const pool = [...avail];
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const weights = pool.map((u) => (partnerIds.has(u.id) ? 2.4 : 1));
      const total = weights.reduce((s, w) => s + w, 0);
      let r = Math.random() * total;
      let idx = 0;
      for (let k = 0; k < pool.length; k++) {
        r -= weights[k];
        if (r <= 0) {
          idx = k;
          break;
        }
      }
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  private advanceBounty(kind: BountyKind, delta: number, absolute = false): void {
    for (const b of this.stats.bounties) {
      if (b.completed || b.kind !== kind) continue;
      b.progress = absolute ? Math.max(b.progress, delta) : b.progress + delta;
      if (b.progress >= b.target) {
        b.completed = true;
        this.stats.metaScrap += b.rewardScrap;
        this.pushElim("BOUNTY COMPLETE", `+${b.rewardScrap} Scrap`, "#4be3a8");
        audio.playBountyComplete();
      }
    }
  }

  // ---------- Helpers ----------

  private clearBulletsInRadius(x: number, y: number, r: number, convertSlag: boolean): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      if (!b) continue;
      if (Math.hypot(b.x - x, b.y - y) <= r) {
        if (convertSlag && Math.random() < 0.35 && this.pickups.length < MAX_PICKUPS) {
          this.pickups.push({ x: b.x, y: b.y, vx: 0, vy: 80, val: 6, scoreVal: 20, kind: "slag", life: 7, rot: 0, magnetized: true });
        }
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  private chargeOverbreak(delta: number): void {
    if (this.overbreakTimer > 0) return;
    const prev = this.overbreakCharge;
    const mult = this.stats.equippedMod === "overdrive" ? 1.18 : 1;
    this.overbreakCharge = Math.min(1, this.overbreakCharge + delta * mult);
    if (prev < 1 && this.overbreakCharge >= 1) {
      audio.playOverbreakReady();
      this.pushElim("OVERBREAK READY", "Press B or tap Break", "#ffd166");
    }
  }

  private findNearestEnemy(x: number, y: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private findToughestEnemy(x: number, y: number): Enemy | null {
    let best: Enemy | null = null;
    let bestScore = -Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      const priority =
        (e.kind === "boss" ? 10000 : e.kind === "vault" ? 4200 : (e.tier || 1) * 320) +
        e.hp +
        e.shield * 1.2 -
        d * 0.65;
      if (priority > bestScore) {
        bestScore = priority;
        best = e;
      }
    }
    return best;
  }

  private isBulletNearPlayer(): boolean {
    const p = this.player;
    for (const b of this.enemyBullets) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < 58) return true;
    }
    return false;
  }

  private hasBoss(): boolean {
    return this.enemies.some((e) => e.kind === "boss");
  }

  private getRepairCost(): number {
    return 40 + this.wave * 6;
  }

  private getRerollCost(): number {
    return 25 + this.rerollCount * 20;
  }

  private spawnParticles(x: number, y: number, count: number, color: string, shape: Particle["shape"]): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.3 + Math.random() * 0.32,
        maxLife: 0.62,
        color,
        r: 2 + Math.random() * 3,
        drag: 0.92,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private spawnShockwave(x: number, y: number, maxR: number, color: string, lineWidth: number): void {
    if (this.shockwaves.length >= MAX_SHOCKWAVES) this.shockwaves.shift();
    const safeR = Number.isFinite(maxR) ? Math.max(8, maxR) : 24;
    this.shockwaves.push({ x, y, r: 8, maxR: safeR, life: 0.38, maxLife: 0.38, color, lineWidth });
  }

  private pushHitmarker(x: number, y: number, life: number, kind: Hitmarker["kind"]): void {
    if (this.hitmarkers.length >= MAX_HITMARKERS) this.hitmarkers.shift();
    this.hitmarkers.push({ x, y, life, maxLife: life, kind });
  }

  private addText(x: number, y: number, text: string, color: string, size: number, pop = false): void {
    if (this.texts.length >= MAX_TEXTS) this.texts.shift();
    this.texts.push({ x, y, vy: -42, text, color, size, life: 0.72, maxLife: 0.72, pop });
  }

  private showBanner(title: string, subtitle: string, accent: string): void {
    this.banner = { id: this.bannerSeq++, title, subtitle, accent };
    this.bannerTimer = 2.6;
  }

  private pushElim(title: string, subtitle: string, accent: string): void {
    this.elimToast = { id: this.elimSeq++, title, subtitle, accent };
    this.elimTimer = 2.2;
  }

  private addShake(amt: number): void {
    this.screenShake = Math.min(20, this.screenShake + amt);
  }

  private syncAudioPrefs(): void {
    audio.setPreferences(this.stats.sfxEnabled, this.stats.musicEnabled, this.stats.volume);
    this.commander.setPreferences(this.stats.commsEnabled, this.stats.volume);
  }

  private brief(line: string, priority = false): void {
    this.lastBriefing = line;
    this.commander.speak(line, priority);
  }

  private syncMusic(): void {
    const sectorIdx = this.mode === "gauntlet" ? (this.wave - 1) % SECTORS.length : getSectorIndex(this.wave);
    const sector = SECTORS[sectorIdx];
    audio.setAmbientState(
      this.phase === "play",
      sector.ambientRootHz,
      this.hasBoss() || this.mode === "gauntlet",
      sectorIdx,
      this.overbreakTimer > 0
    );
    audio.setIntensity(this.combo, this.overbreakTimer > 0);
  }

  private flash(color: string, alpha: number): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  private emitSnapshot(force: boolean): void {
    if (!force && this.disposed) return;
    const p = this.player;
    const hull = getHull(p.hullId);
    const sectorIdx = this.mode === "gauntlet" ? (this.wave - 1) % SECTORS.length : getSectorIndex(this.wave);
    const sector = SECTORS[sectorIdx];
    const boss = this.enemies.find((e) => e.kind === "boss") || null;
    const rankInfo = getPilotRankInfo(this.stats.xp);
    const div = getDivisionInfo(this.stats.rp);
    const offset = this.stats.activePerk === "hardline" ? 1 : 0;
    const nextReq =
      (["uav", "strike", "wingman", "nuke"] as KillstreakId[])
        .map((id) => Math.max(2, KILLSTREAK_META[id].baseKills - offset))
        .find((req) => req > this.killstreakCount) || Math.max(2, KILLSTREAK_META.nuke.baseKills - offset);

    const timeRem = Math.max(0, this.levelDuration - this.levelElapsed);
    const objective =
      this.mode === "gauntlet"
        ? `Defeat ${sector.bossName}`
        : this.mode === "heist"
          ? "Break Vault Carriers & hold Hot-Zone"
          : boss
            ? `Defeat ${boss.bossName || sector.bossName}`
            : "Survive & clear hostiles";

    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      selectedHullId: this.selectedHullId,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      shieldCharges: p.shieldCharges,
      shieldMax: p.shieldMax,
      shieldRechargePct: p.shieldMax > 0 ? clamp(p.shieldRechargeTimer / Math.max(0.1, p.shieldRechargeDur), 0, 1) : 0,
      heat: Math.round(p.heat),
      overheated: p.overheated,
      redlineMin: p.redlineMin,
      superMin: p.superMin,
      superMax: p.superMax,
      inRedline: p.inRedline,
      inSuperZone: p.inSuperZone,
      signatureName: hull.signatureName,
      signatureShort: hull.signatureShort,
      signatureCd: p.signatureCd,
      signatureMaxCd: p.signatureMaxCd,
      wave: this.wave,
      levelTitle: getLevelTitle(this.wave),
      endless: this.endless,
      waveProgress: this.mode === "gauntlet" && boss ? clamp(1 - boss.hp / Math.max(1, boss.maxHp), 0, 1) : clamp(this.levelElapsed / Math.max(1, this.levelDuration), 0, 1),
      levelElapsed: this.levelElapsed,
      levelDuration: this.levelDuration,
      timeRemaining: timeRem,
      objective,
      levelClearing: this.levelClearing,
      enemiesRemaining: this.enemies.length,
      sectorIndex: sectorIdx,
      sectorName: sector.name,
      sectorNote: sector.note,
      modifierName: this.modifier.name,
      modifierHint: this.modifier.hint,
      score: this.score,
      salvage: this.salvage,
      combo: this.combo,
      comboTimerPct: clamp(this.comboTimer / 4.2, 0, 1),
      grazes: this.grazes,
      redlineVents: this.redlineVents,
      kills: this.kills,
      boss: boss
        ? {
            name: boss.bossName || sector.bossName,
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            shield: Math.max(0, Math.ceil(boss.shield)),
            maxShield: boss.maxShield,
            phase: boss.phase,
            style: boss.bossStyle || sector.bossStyle,
          }
        : null,
      bayChoices: this.bayChoices,
      upgrades: { ...p.upgrades },
      repairCost: this.getRepairCost(),
      rerollCost: this.getRerollCost(),
      isNewBest: this.isNewBest,
      lastRunScrap: this.lastRunScrap,
      lastRunAlloy: this.lastRunAlloy,
      lastRunXp: this.lastRunXp,
      lastRunRpDelta: this.lastRunRpDelta,
      newlyUnlockedSkins: this.newlyUnlockedSkins,
      overbreakCharge: this.overbreakCharge,
      overbreakActive: this.overbreakTimer > 0,
      overbreakTimeLeft: Math.max(0, this.overbreakTimer),
      activeSynergies: Array.from(this.activeSynergies),
      pilotRank: rankInfo.rank,
      rankXpPct: rankInfo.pct,
      division: div,
      powerBoostLeft: Math.max(0, this.powerBoostTimer),
      uavTimeLeft: Math.max(0, this.uavTimer),
      wingmanTimeLeft: Math.max(0, this.wingmanTimer),
      killstreakCount: this.killstreakCount,
      bestStreak: this.bestStreak,
      readyStreak: this.readyStreak,
      nextStreakAt: nextReq,
      hotZoneActive: this.hotZone.active,
      hotZoneInside: this.hotZone.playerInside,
      isSecretLevel: Boolean(this.activeSecretId),
      secretLevelId: this.activeSecretId,
      secretLevelName: this.activeSecretId ? getSecretLevel(this.activeSecretId).name : null,
      pendingSecretId: this.pendingSecretId,
      pendingSecretName: this.pendingSecretId ? getSecretLevel(this.pendingSecretId).name : null,
      elimToast: this.elimToast,
      medals: this.medals,
      commanderLine: this.commander.getCurrentLine(),
      commanderSpeaking: this.commander.isSpeaking(),
      immortalMode: this.immortalMode,
      stance: this.stance,
      contract: this.contract ? { ...this.contract } : null,
      contractsCompleted: this.contractsCompleted,
      shieldsBroken: this.shieldsBroken,
      bossExposedLeft: Math.max(0, boss?.exposedTimer ?? 0),
      overclockOptions: OVERCLOCK_OPTIONS,
      stats: {
        ...this.stats,
        hangar: { ...this.stats.hangar },
        unlockedSkins: [...this.stats.unlockedSkins],
        craftedMods: [...this.stats.craftedMods],
        discoveredSecrets: [...this.stats.discoveredSecrets],
        bounties: this.stats.bounties.map((b) => ({ ...b })),
      },
      banner: this.banner,
    });
  }
}
