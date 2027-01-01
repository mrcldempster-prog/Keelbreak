export type GamePhase = "title" | "play" | "upgrade" | "pause" | "over" | "victory";

export type GameMode = "campaign" | "heist" | "gauntlet";

export type HullId = "kestrel" | "anvil" | "cinder" | "phantom" | "valkyrie" | "tempest";

export type SkinId = "standard" | "cobalt" | "crimson" | "amethyst" | "gold" | "carbon" | "eclipse";

export type SecretLevelId =
  | "null_sector"
  | "eclipse_core"
  | "mirror_rift"
  | "iron_trench"
  | "starlight_sanctum";

export type EnemyKind =
  | "dart"
  | "sniper"
  | "raider"
  | "shielder"
  | "interceptor"
  | "bruiser"
  | "bomber"
  | "warper"
  | "vanguard"
  | "dreadframe"
  | "vault"
  | "boss";

export type UpgradeId =
  | "tripleshot"
  | "plasma"
  | "lightning"
  | "missiles"
  | "piercing"
  | "foundry"
  | "capacitor"
  | "shield"
  | "emergency"
  | "plating"
  | "phaseinvuln"
  | "reactive"
  | "emp"
  | "timeslow"
  | "magnet"
  | "redlineplus"
  | "permafrost"
  | "leech"
  | "welder"
  | "drones"
  | "railbeam"
  | "flak"
  | "polarity";

export type UpgradeCategory = "Weapon" | "Defence" | "Special";
export type UpgradeTier = "common" | "rare" | "epic" | "legendary";

export type HangarUpgradeId = "plating" | "cooling" | "weapons" | "salvage" | "capacitor";
export type ForgeModId = "autoloader" | "cryosink" | "critcore" | "shieldcell" | "magcoil" | "overdrive";
export type SynergyId = "arcstorm" | "moltenhail" | "aegissurge" | "superconductor" | "prismbeam" | "armada";
export type PerkId = "scavenger" | "ghost" | "hardline" | "sleight";
export type KillstreakId = "uav" | "strike" | "wingman" | "nuke";
export type BountyKind = "kills" | "redlines" | "grazes" | "supplies" | "overbreaks" | "combo";
export type CombatStance = "balanced" | "assault" | "fortress";
export type ContractKind = "shields" | "kills" | "superVents" | "untouched" | "grazes";
export type OverclockId = "oc_dmg" | "oc_hull" | "oc_react";

export interface LiveContract {
  kind: ContractKind;
  title: string;
  target: number;
  progress: number;
  rewardScrap: number;
  rewardAlloy: number;
  completed: boolean;
  failed: boolean;
}

export interface SkinConfig {
  id: SkinId;
  name: string;
  unlockHint: string;
  hullColor: string;
  hullDark: string;
  hullLight: string;
  accent: string;
}

export interface HullConfig {
  id: HullId;
  name: string;
  classLabel: string;
  summary: string;
  signatureName: string;
  signatureShort: string;
  signatureDesc: string;
  signatureCooldown: number;
  maxHp: number;
  speed: number;
  fireRate: number;
  damage: number;
  heatPerShot: number;
  coolRate: number;
  magnetRadius: number;
  crMult: number;
  color: string;
  accent: string;
  hullDark: string;
  hullLight: string;
}

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  category: UpgradeCategory;
  tier: UpgradeTier;
  desc: string;
  maxStacks: number;
}

export interface HangarUpgradeConfig {
  id: HangarUpgradeId;
  name: string;
  desc: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
}

export interface ForgeModConfig {
  id: ForgeModId;
  name: string;
  desc: string;
  scrapCost: number;
  alloyCost: number;
}

export interface SynergyConfig {
  id: SynergyId;
  name: string;
  desc: string;
  requires: [UpgradeId, UpgradeId];
}

export interface PerkConfig {
  id: PerkId;
  name: string;
  desc: string;
}

export interface BountyState {
  id: string;
  kind: BountyKind;
  title: string;
  target: number;
  progress: number;
  rewardScrap: number;
  completed: boolean;
}

export interface SectorConfig {
  id: "drift" | "storm" | "graveyard" | "rift" | "siege";
  name: string;
  levelStart: number;
  levelEnd: number;
  bossName: string;
  bossStyle: "carrier" | "lancer" | "dreadnought" | "weaver" | "citadel";
  note: string;
  bgTop: string;
  bgBottom: string;
  nebulaA: string;
  nebulaB: string;
  starTint: string;
  ambientRootHz: number;
}

export interface SecretLevelConfig {
  id: SecretLevelId;
  name: string;
  subtitle: string;
  unlockHint: string;
  accent: string;
  bgTop: string;
  bgBottom: string;
  nebulaA: string;
  nebulaB: string;
  durationSec: number;
  scrapMult: number;
  bossName?: string;
  bossStyle?: SectorConfig["bossStyle"];
  hasTunnel?: boolean;
  objectiveTag?: string;
}

export interface ModifierConfig {
  id: string;
  name: string;
  hint: string;
  rockMult: number;
  crMult: number;
  foeSpeed: number;
  coolBonus: number;
  heavyBias: number;
  windX: number;
}

export interface DivisionInfo {
  name: string;
  color: string;
  minRp: number;
  nextRp: number;
  pct: number;
}

export interface PersistentStats {
  bestScore: number;
  bestWave: number;
  bestHeist: number;
  bestGauntlet: number;
  totalRuns: number;
  totalKills: number;
  victories: number;
  hullBest: Record<HullId, number>;
  metaScrap: number;
  alloy: number;
  xp: number;
  rp: number;
  bounties: BountyState[];
  activePerk: PerkId;
  equippedSkin: SkinId;
  unlockedSkins: SkinId[];
  craftedMods: ForgeModId[];
  equippedMod: ForgeModId | null;
  discoveredSecrets: SecretLevelId[];
  secretsCleared: number;
  hangar: Record<HangarUpgradeId, number>;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  commsEnabled: boolean;
  volume: number;
  sensitivity: number;
  reducedShake: boolean;
  highContrast: boolean;
  autoVent: boolean;
}

export interface PlayerState {
  hullId: HullId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bank: number;
  hp: number;
  maxHp: number;
  heat: number;
  overheated: boolean;
  lockTimer: number;
  lockDuration: number;
  fireCooldown: number;
  shotCount: number;
  invuln: number;
  extraInvuln: number;
  ventInvuln: number;
  cloakTimer: number;
  wallTimer: number;
  bladeTimer: number;
  recoil: number;
  grazeFlash: number;
  inRedline: boolean;
  inSuperZone: boolean;
  signatureCd: number;
  signatureMaxCd: number;
  bombs: number;
  maxBombs: number;
  // Combat multipliers & weapons
  damageMult: number;
  rateMult: number;
  coolMult: number;
  speedMult: number;
  crMult: number;
  critChance: number;
  dmgReduce: number;
  magnetRadius: number;
  tripleShots: number;
  plasmaLevel: number;
  plasmaCd: number;
  lightningLevel: number;
  missileLevel: number;
  missileCd: number;
  pierceBonus: number;
  droneLevel: number;
  droneCd: number;
  droneMissileCd: number;
  railBeamLevel: number;
  railBeamCd: number;
  railBeamActive: number;
  flakLevel: number;
  flakCd: number;
  polarityLevel: number;
  // Defence
  shieldMax: number;
  shieldCharges: number;
  shieldRechargeTimer: number;
  shieldRechargeDur: number;
  shieldFlash: number;
  emergencyLevel: number;
  emergencyUsedThisWave: boolean;
  // Special
  empLevel: number;
  timeSlowLevel: number;
  bonusShards: number;
  shardDmgMult: number;
  shardSpeedMult: number;
  ventHeal: number;
  ventRadius: number;
  redlineMin: number;
  superMin: number;
  superMax: number;
  waveHeal: number;
  upgrades: Partial<Record<UpgradeId, number>>;
}

export interface PlayerBullet {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  dmg: number;
  color: string;
  pierce: number;
  hitIds: Set<number>;
  radius: number;
  kind: "bolt" | "plasma" | "pierce" | "side" | "flak" | "counter";
  splash: number;
  overcharged?: boolean;
  crit?: boolean;
}

export interface HomingMissile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
  speed: number;
  trail: Array<{ x: number; y: number }>;
}

export interface LightningArc {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

export interface EnemyBullet {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  kind: "orb" | "lance" | "diamond" | "plasma" | "ion";
  color: string;
  grazed: boolean;
  life: number;
}

export interface SlagShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
  maxLife: number;
  speed: number;
  superShard: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldFlash: number;
  r: number;
  fireCd: number;
  telegraph: number;
  telegraphMax: number;
  telegraphAngle: number;
  telegraphKind: "none" | "laser" | "ring" | "warp" | "beam";
  flash: number;
  stunTimer: number;
  phase: 1 | 2 | 3;
  age: number;
  patternIdx: number;
  targetY: number;
  hitTilt: number;
  warpCd: number;
  trail: Array<{ x: number; y: number }>;
  bossName?: string;
  bossStyle?: SectorConfig["bossStyle"];
  deathTimer?: number;
  tier?: number;
  weaponRank?: number;
  armor?: number;
  isApexBoss?: boolean;
  exposedTimer?: number;
}

export interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  r: number;
  hp: number;
  maxHp: number;
  flash: number;
  rich: boolean;
  kind: "rock" | "derelict";
  pts: Array<{ x: number; y: number }>;
  craters: Array<{ x: number; y: number; r: number }>;
}

export interface HazardZone {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "ionBolt" | "rift";
  telegraph: number;
  active: number;
  maxTelegraph: number;
  maxActive: number;
  didHit: boolean;
}

export interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  val: number;
  scoreVal: number;
  kind: "crate" | "slag" | "med" | "alloy" | "supply";
  rarity?: UpgradeTier;
  life: number;
  rot: number;
  magnetized: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  r: number;
  drag: number;
  shape: "circle" | "spark" | "shard" | "smoke" | "ring";
  rot: number;
  vrot: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface SpinOffDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  scale: number;
  life: number;
  maxLife: number;
  color: string;
  trim: string;
  shape: "wing" | "plate" | "pod" | "prow" | "turret";
  trail: Array<{ x: number; y: number }>;
  popCd: number;
}

export interface SecretPortal {
  active: boolean;
  secretId: SecretLevelId;
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  label: string;
  accent: string;
}

export interface TunnelSegment {
  y: number;
  left: number;
  right: number;
  turretSide?: "left" | "right" | "both";
  turretFireCd?: number;
  turretDestroyedL?: boolean;
  turretDestroyedR?: boolean;
  stripe?: boolean;
}

export interface TunnelGate {
  id: number;
  y: number;
  left: number;
  right: number;
  coreX: number;
  hp: number;
  maxHp: number;
  flash: number;
  broken: boolean;
}

export interface TunnelState {
  active: boolean;
  blend: number; // 0 = open space, 1 = fully inside armored trench
  scroll: number;
  center: number;
  halfWidth: number;
  theme: "steel" | "gold" | "ember" | "prism";
  segments: TunnelSegment[];
  gates: TunnelGate[];
  scrapeCd: number;
}

export interface BoostRing {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  collected: boolean;
  missed: boolean;
  chainIdx: number;
}

export interface EscapePod {
  id: number;
  x: number;
  y: number;
  vy: number;
  r: number;
  capturePct: number;
  rescued: boolean;
  bobPhase: number;
}

export interface RelayBeacon {
  id: number;
  x: number;
  y: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  flash: number;
  destroyed: boolean;
}

export interface MuzzleFlash {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  vx?: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  pop?: boolean;
}

export interface Hitmarker {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  kind: "normal" | "crit" | "kill";
}

export interface OrbitalStrike {
  x: number;
  width: number;
  telegraph: number;
  life: number;
  maxLife: number;
  didDamage: boolean;
}

export interface HotZone {
  active: boolean;
  x: number;
  y: number;
  r: number;
  targetR: number;
  playerInside: boolean;
}

export interface Star {
  x: number;
  y: number;
  layer: 0 | 1 | 2;
  s: number;
  v: number;
  twinklePhase: number;
  tint: string;
}

export interface Wreckage {
  x: number;
  y: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  kind: "girder" | "panel" | "ring" | "hulk";
  alpha: number;
}

export interface BannerEvent {
  id: number;
  title: string;
  subtitle: string;
  accent: string;
}

export interface ElimEvent {
  id: number;
  title: string;
  subtitle?: string;
  accent: string;
}

export interface MatchMedal {
  id: string;
  title: string;
  desc: string;
  accent: string;
}

export interface UISnapshot {
  phase: GamePhase;
  mode: GameMode;
  selectedHullId: HullId;
  hp: number;
  maxHp: number;
  shieldCharges: number;
  shieldMax: number;
  shieldRechargePct: number;
  heat: number;
  overheated: boolean;
  redlineMin: number;
  superMin: number;
  superMax: number;
  inRedline: boolean;
  inSuperZone: boolean;
  signatureName: string;
  signatureShort: string;
  signatureCd: number;
  signatureMaxCd: number;
  wave: number;
  levelTitle: string;
  endless: boolean;
  waveProgress: number;
  levelElapsed: number;
  levelDuration: number;
  timeRemaining: number;
  objective: string;
  levelClearing: boolean;
  enemiesRemaining: number;
  sectorIndex: number;
  sectorName: string;
  sectorNote: string;
  modifierName: string;
  modifierHint: string;
  score: number;
  salvage: number;
  combo: number;
  comboTimerPct: number;
  grazes: number;
  redlineVents: number;
  kills: number;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    shield?: number;
    maxShield?: number;
    phase: 1 | 2 | 3;
    style: SectorConfig["bossStyle"];
  } | null;
  bayChoices: UpgradeConfig[];
  upgrades: Partial<Record<UpgradeId, number>>;
  repairCost: number;
  rerollCost: number;
  isNewBest: boolean;
  lastRunScrap: number;
  lastRunAlloy: number;
  lastRunXp: number;
  lastRunRpDelta: number;
  newlyUnlockedSkins: SkinId[];
  overbreakCharge: number;
  overbreakActive: boolean;
  overbreakTimeLeft: number;
  activeSynergies: SynergyId[];
  pilotRank: number;
  rankXpPct: number;
  division: DivisionInfo;
  powerBoostLeft: number;
  uavTimeLeft: number;
  wingmanTimeLeft: number;
  killstreakCount: number;
  bestStreak: number;
  readyStreak: KillstreakId | null;
  nextStreakAt: number;
  hotZoneActive: boolean;
  hotZoneInside: boolean;
  isSecretLevel: boolean;
  secretLevelId: SecretLevelId | null;
  secretLevelName: string | null;
  pendingSecretId: SecretLevelId | null;
  pendingSecretName: string | null;
  elimToast: ElimEvent | null;
  medals: MatchMedal[];
  commanderLine: string | null;
  commanderSpeaking: boolean;
  immortalMode: boolean;
  stance: CombatStance;
  contract: LiveContract | null;
  contractsCompleted: number;
  shieldsBroken: number;
  bossExposedLeft: number;
  overclockOptions: Array<{ id: OverclockId; name: string; desc: string }>;
  bombs: number;
  maxBombs: number;
  tunnelActive: boolean;
  objectiveProgress: {
    ringsHit: number;
    podsRescued: number;
    beaconsDestroyed: number;
    gatesBroken: number;
  };
  stats: PersistentStats;
  banner: BannerEvent | null;
}
