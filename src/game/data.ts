import {
  BountyKind,
  BountyState,
  DivisionInfo,
  EnemyKind,
  ForgeModConfig,
  GameMode,
  HangarUpgradeConfig,
  HangarUpgradeId,
  HullConfig,
  HullId,
  KillstreakId,
  ModifierConfig,
  PerkConfig,
  PersistentStats,
  SecretLevelConfig,
  SecretLevelId,
  SectorConfig,
  SkinConfig,
  SkinId,
  SynergyConfig,
  UpgradeConfig,
} from "./types";

export const STATS_KEY = "keelbreak_stats_v4";
export const LEGACY_BEST_KEY = "keelbreak_best_score";
export const DEFAULT_HULL_ID: HullId = "kestrel";
export const TOTAL_CAMPAIGN_LEVELS = 20;

export const GAME_MODES: Array<{ id: GameMode; name: string; desc: string; tag: string }> = [
  { id: "campaign", name: "Campaign", desc: "20 brutal timed levels, 5 bosses & secret rifts", tag: "90s–420s" },
  { id: "heist", name: "Heist Rush", desc: "Intense 135s Vault raids & shrinking zone", tag: "2× Scrap" },
  { id: "gauntlet", name: "Boss Gauntlet", desc: "Escalated sector bosses & hidden finale", tag: "Apex RP" },
];

export const SKINS: SkinConfig[] = [
  {
    id: "standard",
    name: "Factory Issue",
    unlockHint: "Unlocked by default",
    hullColor: "",
    hullDark: "",
    hullLight: "",
    accent: "",
  },
  {
    id: "cobalt",
    name: "Cobalt Strike",
    unlockHint: "Reach Rank 2",
    hullColor: "#60a5fa",
    hullDark: "#142748",
    hullLight: "#2c5fa8",
    accent: "#a5f3fc",
  },
  {
    id: "crimson",
    name: "Crimson Fury",
    unlockHint: "Eliminate 100 hostiles total",
    hullColor: "#fb7185",
    hullDark: "#38121d",
    hullLight: "#9f2a42",
    accent: "#fde68a",
  },
  {
    id: "amethyst",
    name: "Void Amethyst",
    unlockHint: "Reach Level 8 or higher",
    hullColor: "#c084fc",
    hullDark: "#24113a",
    hullLight: "#6d32a8",
    accent: "#f5d0fe",
  },
  {
    id: "gold",
    name: "Solar Gold",
    unlockHint: "Score 15,000+ in one sortie",
    hullColor: "#ffd166",
    hullDark: "#362508",
    hullLight: "#a6761b",
    accent: "#fff7cc",
  },
  {
    id: "carbon",
    name: "Apex Carbon",
    unlockHint: "Reach Gold division or clear Campaign",
    hullColor: "#f8fafc",
    hullDark: "#0f172a",
    hullLight: "#334155",
    accent: "#38bdf8",
  },
  {
    id: "eclipse",
    name: "Secret Eclipse",
    unlockHint: "Clear any Secret Anomaly level",
    hullColor: "#fb7185",
    hullDark: "#14071c",
    hullLight: "#581c45",
    accent: "#fde047",
  },
];

export const HULLS: Record<HullId, HullConfig> = {
  kestrel: {
    id: "kestrel",
    name: "Kestrel",
    classLabel: "Interceptor",
    summary: "Fast auto-twin cannon with Blink dash",
    signatureName: "Phase Blink",
    signatureShort: "Blink",
    signatureDesc: "Brief invuln dash & clears tight shots",
    signatureCooldown: 7.5,
    maxHp: 100,
    speed: 375,
    fireRate: 7.2,
    damage: 14,
    heatPerShot: 2.35,
    coolRate: 18,
    magnetRadius: 118,
    crMult: 1.0,
    color: "#63e2ff",
    accent: "#b5f8ff",
    hullDark: "#122a40",
    hullLight: "#2e6d99",
  },
  anvil: {
    id: "anvil",
    name: "Anvil",
    classLabel: "Heavy Gunship",
    summary: "Reinforced armor & forward Plasma Wall",
    signatureName: "Bulwark Wall",
    signatureShort: "Wall",
    signatureDesc: "Projects a bullet-clearing front barrier",
    signatureCooldown: 9.0,
    maxHp: 138,
    speed: 300,
    fireRate: 5.0,
    damage: 25,
    heatPerShot: 3.35,
    coolRate: 15,
    magnetRadius: 105,
    crMult: 1.05,
    color: "#ffae5c",
    accent: "#ffe2a8",
    hullDark: "#382214",
    hullLight: "#8a4d22",
  },
  cinder: {
    id: "cinder",
    name: "Cinder",
    classLabel: "Salvage Corvette",
    summary: "High credit yield & Thermal Surge",
    signatureName: "Thermal Surge",
    signatureShort: "Surge",
    signatureDesc: "Snaps heat to sweet spot + bonus slag",
    signatureCooldown: 8.5,
    maxHp: 112,
    speed: 342,
    fireRate: 6.3,
    damage: 17,
    heatPerShot: 2.6,
    coolRate: 22,
    magnetRadius: 162,
    crMult: 1.32,
    color: "#4be3a8",
    accent: "#c4fce4",
    hullDark: "#123027",
    hullLight: "#26735a",
  },
  phantom: {
    id: "phantom",
    name: "Phantom",
    classLabel: "Stealth Raider",
    summary: "High crit rate & Shadow Cloak",
    signatureName: "Shadow Cloak",
    signatureShort: "Cloak",
    signatureDesc: "Phase stealth + 100% crit volley for 3s",
    signatureCooldown: 10.0,
    maxHp: 90,
    speed: 405,
    fireRate: 8.0,
    damage: 13,
    heatPerShot: 2.15,
    coolRate: 19,
    magnetRadius: 124,
    crMult: 1.12,
    color: "#c084fc",
    accent: "#f3e8ff",
    hullDark: "#24113a",
    hullLight: "#65319e",
  },
  valkyrie: {
    id: "valkyrie",
    name: "Valkyrie",
    classLabel: "Lancer Frame",
    summary: "Twin piercing rails & bullet-slicing Aegis Blade",
    signatureName: "Aegis Blade",
    signatureShort: "Blade",
    signatureDesc: "Wide energy arc slices bullets & slashes foes",
    signatureCooldown: 7.0,
    maxHp: 108,
    speed: 382,
    fireRate: 6.4,
    damage: 19,
    heatPerShot: 2.55,
    coolRate: 19,
    magnetRadius: 120,
    crMult: 1.08,
    color: "#38bdf8",
    accent: "#e0f2fe",
    hullDark: "#10243d",
    hullLight: "#1d6ca3",
  },
  tempest: {
    id: "tempest",
    name: "Tempest",
    classLabel: "Drone Carrier",
    summary: "Built-in Option drones & Swarm Barrage",
    signatureName: "Swarm Barrage",
    signatureShort: "Swarm",
    signatureDesc: "Launches 6 homing missiles & charges Options",
    signatureCooldown: 9.2,
    maxHp: 118,
    speed: 332,
    fireRate: 6.0,
    damage: 15,
    heatPerShot: 2.4,
    coolRate: 20,
    magnetRadius: 142,
    crMult: 1.15,
    color: "#facc15",
    accent: "#fef9c3",
    hullDark: "#31240a",
    hullLight: "#966f14",
  },
};

export const HULL_LIST: HullConfig[] = [
  HULLS.kestrel,
  HULLS.anvil,
  HULLS.cinder,
  HULLS.phantom,
  HULLS.valkyrie,
  HULLS.tempest,
];

export const UPGRADES: UpgradeConfig[] = [
  { id: "tripleshot", name: "Triple Shot", category: "Weapon", tier: "epic", desc: "Wing-pods fire angled bolts; pierces at Lv2 and quad-fans at Lv3.", maxStacks: 3 },
  { id: "plasma", name: "Plasma Cannon", category: "Weapon", tier: "epic", desc: "Periodic splash orb detonates on impact, scorching nearby hostiles.", maxStacks: 4 },
  { id: "lightning", name: "Chain Lightning", category: "Weapon", tier: "rare", desc: "Main & piercing hits arc high-voltage bolts across nearby enemies.", maxStacks: 4 },
  { id: "missiles", name: "Homing Missiles", category: "Weapon", tier: "rare", desc: "Splash seekers lock the toughest threat (2x at Lv2, 3x at Lv4).", maxStacks: 4 },
  { id: "piercing", name: "Piercing Rounds", category: "Weapon", tier: "common", desc: "Hardened slugs punch through extra targets with +15% damage.", maxStacks: 4 },
  { id: "foundry", name: "Slag Foundry", category: "Weapon", tier: "common", desc: "+2 homing shards per Redline Vent & +25% shard damage.", maxStacks: 4 },
  { id: "capacitor", name: "Arc Capacitor", category: "Weapon", tier: "legendary", desc: "+22% weapon damage & +18% fire rate across all systems.", maxStacks: 3 },
  { id: "shield", name: "Energy Shield", category: "Defence", tier: "epic", desc: "+1 regenerating barrier charge absorbing a full hit.", maxStacks: 3 },
  { id: "emergency", name: "Emergency Repair", category: "Defence", tier: "rare", desc: "Restores hull HP and triggers invuln once per level below 30% HP.", maxStacks: 3 },
  { id: "plating", name: "Reinforced Armour", category: "Defence", tier: "common", desc: "+24 max HP, heals +24 HP now, and adds +10% armor reduction.", maxStacks: 4 },
  { id: "phaseinvuln", name: "Phase Buffer", category: "Defence", tier: "rare", desc: "Longer post-hit invulnerability & shimmering grace after venting.", maxStacks: 3 },
  { id: "reactive", name: "Reactive Hull", category: "Defence", tier: "common", desc: "Repairs +14 HP, widens graze range & boosts Overbreak graze gain.", maxStacks: 4 },
  { id: "emp", name: "EMP Blast", category: "Special", tier: "legendary", desc: "Redline Vents emit an arena-wide shockwave stunning enemies.", maxStacks: 3 },
  { id: "timeslow", name: "Chrono Field", category: "Special", tier: "epic", desc: "Redline Vents briefly slow enemy shots and trigger micro bullet-time.", maxStacks: 3 },
  { id: "magnet", name: "Flux Magnet", category: "Special", tier: "common", desc: "+45% salvage magnet range & +22% credit yield.", maxStacks: 4 },
  { id: "redlineplus", name: "Enhanced Redline", category: "Special", tier: "rare", desc: "Expands the golden Redline sweet spot & blasts bigger waves.", maxStacks: 4 },
  { id: "permafrost", name: "Cryo Baffles", category: "Special", tier: "common", desc: "+26% passive cooling & faster recovery from overheat lock.", maxStacks: 4 },
  { id: "leech", name: "Salvage Leech", category: "Special", tier: "rare", desc: "Repair +5 HP on every Redline Vent & +22% credit drops.", maxStacks: 4 },
  { id: "welder", name: "Nano-Welder", category: "Special", tier: "common", desc: "Automatically repairs +12 HP after clearing each level.", maxStacks: 3 },
  { id: "drones", name: "Orbital Options", category: "Weapon", tier: "epic", desc: "Deploys orbiting gun pods that fire synchronized bolts.", maxStacks: 3 },
  { id: "railbeam", name: "Focus Railbeam", category: "Weapon", tier: "legendary", desc: "Fires a piercing full-screen vertical laser beam periodically.", maxStacks: 3 },
  { id: "flak", name: "Flak Mortar", category: "Weapon", tier: "rare", desc: "Bursting shrapnel shells detonate mid-flight to shred swarms.", maxStacks: 4 },
  { id: "polarity", name: "Bullet Converter", category: "Special", tier: "epic", desc: "Vents convert enemy bullets into homing golden counter-bolts.", maxStacks: 3 },
];

export const HANGAR_UPGRADES: HangarUpgradeConfig[] = [
  { id: "plating", name: "Hull Plating", desc: "+8 permanent max HP per rank.", baseCost: 40, costStep: 35, maxLevel: 5 },
  { id: "cooling", name: "Thermal Manifold", desc: "+6% passive cooling per rank.", baseCost: 45, costStep: 40, maxLevel: 5 },
  { id: "weapons", name: "Targeting Core", desc: "+5% base damage per rank.", baseCost: 50, costStep: 45, maxLevel: 5 },
  { id: "salvage", name: "Salvage Array", desc: "+10% credit yield & magnet per rank.", baseCost: 40, costStep: 35, maxLevel: 5 },
  { id: "capacitor", name: "Start Capacitor", desc: "Start every run with +20 CR per rank.", baseCost: 45, costStep: 40, maxLevel: 5 },
];

export function getHangarCost(cfg: HangarUpgradeConfig, currentLevel: number): number {
  return cfg.baseCost + currentLevel * cfg.costStep;
}

export const FORGE_MODS: ForgeModConfig[] = [
  { id: "autoloader", name: "Auto-Loader", desc: "+12% fire rate on every weapon", scrapCost: 90, alloyCost: 2 },
  { id: "cryosink", name: "Cryo-Sink", desc: "-22% overheat lock & +14% cooling", scrapCost: 95, alloyCost: 2 },
  { id: "critcore", name: "Precision Core", desc: "+14% critical hit chance", scrapCost: 120, alloyCost: 3 },
  { id: "shieldcell", name: "Aegis Cell", desc: "Start every run with 1 Energy Shield", scrapCost: 160, alloyCost: 4 },
  { id: "magcoil", name: "Mag Coil", desc: "+35% pull radius & +15% Scrap", scrapCost: 110, alloyCost: 3 },
  { id: "overdrive", name: "Overdrive Coil", desc: "+18% Overbreak charge rate", scrapCost: 150, alloyCost: 4 },
];

export const SYNERGIES: SynergyConfig[] = [
  { id: "arcstorm", name: "Arc Storm", desc: "Plasma explosions trigger Chain Lightning.", requires: ["plasma", "lightning"] },
  { id: "moltenhail", name: "Molten Hail", desc: "Redline Vents launch 2 bonus homing missiles.", requires: ["missiles", "redlineplus"] },
  { id: "aegissurge", name: "Aegis Surge", desc: "Shield breaks fire an EMP shockwave.", requires: ["shield", "emp"] },
  { id: "superconductor", name: "Superconductor", desc: "+20% fire rate inside Redline zone.", requires: ["capacitor", "permafrost"] },
  { id: "prismbeam", name: "Prism Beam", desc: "Focus Railbeam discharges Chain Lightning on hit.", requires: ["railbeam", "lightning"] },
  { id: "armada", name: "Drone Armada", desc: "Orbital Options fire free homing micro-missiles.", requires: ["drones", "missiles"] },
];

export const PERKS: PerkConfig[] = [
  { id: "scavenger", name: "Scavenger", desc: "+25% credits & stronger pickup pull" },
  { id: "ghost", name: "Ghost", desc: "Longer post-hit invuln & wider graze" },
  { id: "hardline", name: "Hardline", desc: "Streaks unlock 1 kill earlier" },
  { id: "sleight", name: "Quick Cool", desc: "+18% cooling & -25% overheat lock" },
];

export const KILLSTREAK_META: Record<KillstreakId, { label: string; short: string; baseKills: number; accent: string }> = {
  uav: { label: "Recon UAV", short: "UAV", baseKills: 3, accent: "#4be3a8" },
  strike: { label: "Orbital Strike", short: "Strike", baseKills: 5, accent: "#ff9f43" },
  wingman: { label: "Gunship Wing", short: "Wing", baseKills: 8, accent: "#63e2ff" },
  nuke: { label: "Nova EMP", short: "Nova", baseKills: 12, accent: "#ffd166" },
};

export const STANCE_META = {
  balanced: { label: "Balanced", short: "BAL", desc: "Standard output", accent: "#63e2ff", dmg: 1, rate: 1, heat: 1, cool: 1, speed: 1, reduce: 0 },
  assault: { label: "Assault", short: "ATK", desc: "+22% DMG · +12% SPD · +18% Heat", accent: "#fb7185", dmg: 1.22, rate: 1.08, heat: 1.18, cool: 0.94, speed: 1.12, reduce: -0.05 },
  fortress: { label: "Fortress", short: "DEF", desc: "+25% Armor · +28% Cool · -10% SPD", accent: "#4be3a8", dmg: 0.94, rate: 1, heat: 0.88, cool: 1.28, speed: 0.9, reduce: 0.25 },
} as const;

export const OVERCLOCK_OPTIONS: Array<{ id: "oc_dmg" | "oc_hull" | "oc_react"; name: string; desc: string }> = [
  { id: "oc_dmg", name: "Overclock: Weapons", desc: "+12% damage across all cannons, missiles & plasma." },
  { id: "oc_hull", name: "Overclock: Bulkhead", desc: "+25 max HP and full emergency hull restoration." },
  { id: "oc_react", name: "Overclock: Reactor", desc: "+10% fire rate, +16% cooling & +10% CR yield." },
];

export const DEFAULT_HANGAR: Record<HangarUpgradeId, number> = {
  plating: 0,
  cooling: 0,
  weapons: 0,
  salvage: 0,
  capacitor: 0,
};

export const MODIFIERS: ModifierConfig[] = [
  { id: "clear", name: "Open Lane", hint: "Balanced fleet engagement", rockMult: 0.9, crMult: 1.0, foeSpeed: 1.0, coolBonus: 0, heavyBias: 0, windX: 0 },
  { id: "drift", name: "Asteroid Drift", hint: "Rich ore rocks incoming", rockMult: 1.55, crMult: 1.1, foeSpeed: 1.0, coolBonus: 0, heavyBias: 0, windX: 0 },
  { id: "surge", name: "Salvage Surge", hint: "+55% credit yield", rockMult: 1.0, crMult: 1.55, foeSpeed: 1.0, coolBonus: 0, heavyBias: 0, windX: 0 },
  { id: "overclock", name: "Overclocked Foes", hint: "Faster hostiles · +25% CR", rockMult: 0.9, crMult: 1.25, foeSpeed: 1.18, coolBonus: 0, heavyBias: 0, windX: 0 },
  { id: "squall", name: "Ion Squall", hint: "Crosswind drift · +22% cooling", rockMult: 1.1, crMult: 1.2, foeSpeed: 1.04, coolBonus: 0.22, heavyBias: 0, windX: 28 },
  { id: "convoy", name: "Heavy Escort", hint: "Armoured hulls · +40% CR", rockMult: 0.85, crMult: 1.4, foeSpeed: 0.96, coolBonus: 0, heavyBias: 0.24, windX: 0 },
];

export const SECTORS: SectorConfig[] = [
  { id: "drift", name: "Outer Drift", levelStart: 1, levelEnd: 4, bossName: "Rustbound Carrier", bossStyle: "carrier", note: "Scattered scouts & ore belts", bgTop: "#060c18", bgBottom: "#0a1728", nebulaA: "rgba(38, 128, 196, 0.16)", nebulaB: "rgba(26, 72, 130, 0.12)", starTint: "#cfe2ff", ambientRootHz: 55 },
  { id: "storm", name: "Ion Storm", levelStart: 5, levelEnd: 8, bossName: "Arc Lancer", bossStyle: "lancer", note: "Lightning columns & raiders", bgTop: "#070b20", bgBottom: "#121a3e", nebulaA: "rgba(68, 152, 246, 0.18)", nebulaB: "rgba(88, 102, 232, 0.15)", starTint: "#d7ecff", ambientRootHz: 61.74 },
  { id: "graveyard", name: "Iron Graveyard", levelStart: 9, levelEnd: 12, bossName: "Iron Dreadnought", bossStyle: "dreadnought", note: "Derelict hulls & heavy armor", bgTop: "#130d13", bgBottom: "#25181e", nebulaA: "rgba(196, 112, 68, 0.16)", nebulaB: "rgba(116, 76, 86, 0.14)", starTint: "#f6dfcf", ambientRootHz: 49 },
  { id: "rift", name: "Void Rift", levelStart: 13, levelEnd: 16, bossName: "Void Weaver", bossStyle: "weaver", note: "Teleporting warpers & rifts", bgTop: "#0c071c", bgBottom: "#20103d", nebulaA: "rgba(164, 76, 240, 0.2)", nebulaB: "rgba(72, 92, 200, 0.14)", starTint: "#e7d8ff", ambientRootHz: 46.25 },
  { id: "siege", name: "Core Siege", levelStart: 17, levelEnd: 20, bossName: "Solaris Citadel", bossStyle: "citadel", note: "Final armada guarding the core", bgTop: "#17090b", bgBottom: "#301218", nebulaA: "rgba(232, 84, 68, 0.2)", nebulaB: "rgba(232, 162, 48, 0.14)", starTint: "#ffe3cc", ambientRootHz: 41.2 },
];

export interface EnemyTierSpec {
  kind: Exclude<EnemyKind, "boss">;
  tier: number;
  name: string;
  unlockLevel: number;
  baseHp: number;
  baseShield: number;
  armor: number;
  radius: number;
  baseSpeed: number;
  fireCd: number;
  score: number;
  accent: string;
  body: string;
}

export const ENEMY_TIER_SPECS: Record<Exclude<EnemyKind, "boss">, EnemyTierSpec> = {
  dart: { kind: "dart", tier: 1, name: "Scout Dart", unlockLevel: 1, baseHp: 40, baseShield: 10, armor: 0, radius: 14, baseSpeed: 132, fireCd: 1.4, score: 90, accent: "#ff6b6b", body: "#2f1c20" },
  sniper: { kind: "sniper", tier: 2, name: "Rail Sniper", unlockLevel: 2, baseHp: 56, baseShield: 24, armor: 0.05, radius: 15, baseSpeed: 92, fireCd: 1.62, score: 115, accent: "#f472b6", body: "#241d38" },
  raider: { kind: "raider", tier: 3, name: "Flank Raider", unlockLevel: 3, baseHp: 78, baseShield: 36, armor: 0.08, radius: 16, baseSpeed: 102, fireCd: 1.38, score: 135, accent: "#fb7185", body: "#2f1b24" },
  shielder: { kind: "shielder", tier: 4, name: "Aegis Shielder", unlockLevel: 4, baseHp: 96, baseShield: 88, armor: 0.12, radius: 19, baseSpeed: 82, fireCd: 1.5, score: 165, accent: "#67e8f9", body: "#1c2d45" },
  interceptor: { kind: "interceptor", tier: 5, name: "Pulse Interceptor", unlockLevel: 5, baseHp: 115, baseShield: 62, armor: 0.12, radius: 17, baseSpeed: 118, fireCd: 1.12, score: 190, accent: "#38bdf8", body: "#13293f" },
  bruiser: { kind: "bruiser", tier: 6, name: "Siege Bruiser", unlockLevel: 6, baseHp: 168, baseShield: 84, armor: 0.18, radius: 23, baseSpeed: 68, fireCd: 1.55, score: 230, accent: "#fb923c", body: "#3a2224" },
  bomber: { kind: "bomber", tier: 7, name: "Nova Bomber", unlockLevel: 7, baseHp: 195, baseShield: 96, armor: 0.2, radius: 24, baseSpeed: 64, fireCd: 1.75, score: 270, accent: "#facc15", body: "#362b14" },
  warper: { kind: "warper", tier: 8, name: "Phase Warper", unlockLevel: 8, baseHp: 152, baseShield: 115, armor: 0.18, radius: 18, baseSpeed: 90, fireCd: 1.65, score: 295, accent: "#c084fc", body: "#25123d" },
  vanguard: { kind: "vanguard", tier: 9, name: "Ion Vanguard", unlockLevel: 9, baseHp: 255, baseShield: 155, armor: 0.25, radius: 25, baseSpeed: 72, fireCd: 1.48, score: 350, accent: "#34d399", body: "#102e26" },
  dreadframe: { kind: "dreadframe", tier: 10, name: "Apex Dreadframe", unlockLevel: 10, baseHp: 360, baseShield: 220, armor: 0.3, radius: 29, baseSpeed: 54, fireCd: 1.35, score: 440, accent: "#f87171", body: "#32101a" },
  vault: { kind: "vault", tier: 5, name: "Vault Carrier", unlockLevel: 1, baseHp: 220, baseShield: 110, armor: 0.15, radius: 26, baseSpeed: 56, fireCd: 99, score: 750, accent: "#ffd166", body: "#2b2210" },
};

export const COMBAT_ENEMY_ORDER: Array<Exclude<EnemyKind, "boss" | "vault">> = [
  "dart",
  "sniper",
  "raider",
  "shielder",
  "interceptor",
  "bruiser",
  "bomber",
  "warper",
  "vanguard",
  "dreadframe",
];

export interface ApexBossConfig {
  level: number;
  name: string;
  style: SectorConfig["bossStyle"];
  hp: number;
  shieldRatio: number;
  armor: number;
  weaponCount: number;
  phaseShieldRestore: number;
  escortKinds: Array<Exclude<EnemyKind, "boss" | "vault">>;
  accent: string;
  rewardAlloy: number;
  rewardScrap: number;
}

export const APEX_BOSSES: Record<number, ApexBossConfig> = {
  8: {
    level: 8,
    name: "Vortex Overlord",
    style: "lancer",
    hp: 4200,
    shieldRatio: 0.48,
    armor: 0.16,
    weaponCount: 6,
    phaseShieldRestore: 0.55,
    escortKinds: ["interceptor", "shielder"],
    accent: "#60a5fa",
    rewardAlloy: 3,
    rewardScrap: 90,
  },
  9: {
    level: 9,
    name: "Iron Leviathan",
    style: "dreadnought",
    hp: 5800,
    shieldRatio: 0.52,
    armor: 0.22,
    weaponCount: 6,
    phaseShieldRestore: 0.6,
    escortKinds: ["bruiser", "bomber"],
    accent: "#fb923c",
    rewardAlloy: 4,
    rewardScrap: 120,
  },
  10: {
    level: 10,
    name: "Omega Eclipse",
    style: "citadel",
    hp: 7800,
    shieldRatio: 0.58,
    armor: 0.26,
    weaponCount: 7,
    phaseShieldRestore: 0.65,
    escortKinds: ["vanguard", "warper"],
    accent: "#fb7185",
    rewardAlloy: 6,
    rewardScrap: 180,
  },
};

export const SECRET_LEVELS: Record<SecretLevelId, SecretLevelConfig> = {
  null_sector: {
    id: "null_sector",
    name: "Gilded Maw",
    subtitle: "Secret Treasury Dimension",
    unlockHint: "Crack a Vault Carrier in combat",
    accent: "#ffd166",
    bgTop: "#140e04",
    bgBottom: "#301f07",
    nebulaA: "rgba(255, 209, 102, 0.25)",
    nebulaB: "rgba(251, 146, 60, 0.16)",
    durationSec: 110,
    scrapMult: 2.3,
    objectiveTag: "Vault Raid · Gold Rings",
  },
  eclipse_core: {
    id: "eclipse_core",
    name: "Crimson Furnace",
    subtitle: "Secret Overclock Reactor",
    unlockHint: "Hit 3 Redline Vents in one level",
    accent: "#fb7185",
    bgTop: "#180408",
    bgBottom: "#340812",
    nebulaA: "rgba(251, 113, 133, 0.28)",
    nebulaB: "rgba(253, 224, 71, 0.18)",
    durationSec: 120,
    scrapMult: 2.1,
    hasTunnel: true,
    objectiveTag: "Thermal Tunnel · Super Vents",
  },
  mirror_rift: {
    id: "mirror_rift",
    name: "Astral Prism",
    subtitle: "Secret Sovereign Boss Rift",
    unlockHint: "Earn 15 grazes or survive untouched",
    accent: "#c084fc",
    bgTop: "#0a0418",
    bgBottom: "#210b40",
    nebulaA: "rgba(192, 132, 252, 0.28)",
    nebulaB: "rgba(56, 189, 248, 0.2)",
    durationSec: 115,
    scrapMult: 2.5,
    bossName: "Prism Sovereign",
    bossStyle: "weaver",
    objectiveTag: "Phantom Boss Duel",
  },
  iron_trench: {
    id: "iron_trench",
    name: "Ouroboros Trench",
    subtitle: "Secret Canyon Gauntlet",
    unlockHint: "Fly through 4 Boost Rings or smash 2 Gates",
    accent: "#38bdf8",
    bgTop: "#071019",
    bgBottom: "#102536",
    nebulaA: "rgba(56, 189, 248, 0.24)",
    nebulaB: "rgba(251, 191, 36, 0.14)",
    durationSec: 115,
    scrapMult: 2.25,
    hasTunnel: true,
    objectiveTag: "Armored Trench · Laser Gates",
  },
  starlight_sanctum: {
    id: "starlight_sanctum",
    name: "Seraph Vault",
    subtitle: "Secret Rescue Corridor",
    unlockHint: "Extract 2 Escape Pods in one run",
    accent: "#4be3a8",
    bgTop: "#051412",
    bgBottom: "#0c2b27",
    nebulaA: "rgba(75, 227, 168, 0.22)",
    nebulaB: "rgba(125, 211, 252, 0.18)",
    durationSec: 110,
    scrapMult: 2.4,
    objectiveTag: "Rescue Escort · Alloy Surge",
  },
};

export const SECRET_LEVEL_LIST: SecretLevelConfig[] = [
  SECRET_LEVELS.null_sector,
  SECRET_LEVELS.eclipse_core,
  SECRET_LEVELS.mirror_rift,
  SECRET_LEVELS.iron_trench,
  SECRET_LEVELS.starlight_sanctum,
];

export function getSecretLevel(id: SecretLevelId): SecretLevelConfig {
  return SECRET_LEVELS[id];
}

const LEVEL_TITLES = [
  "Perimeter Watch", "Dust Belt", "Relay Skirmish", "Carrier Blockade",
  "Static Front", "Voltage Corridor", "Raider Ambush", "Lancer Spire",
  "Hulk Corridor", "Scrap Ambush", "Cruiser Line", "Dreadnought Bay",
  "Rift Crossing", "Phase Storm", "Null Phalanx", "Weaver Sanctum",
  "Outer Rampart", "Furnace Gate", "Citadel Fleet", "Core Finale",
];

export function getLevelTitle(wave: number): string {
  if (wave <= 0) return "Approach";
  if (wave <= LEVEL_TITLES.length) return LEVEL_TITLES[wave - 1];
  return `Endless Breach ${wave - LEVEL_TITLES.length}`;
}

export function getComboRank(combo: number): string | null {
  if (combo >= 16) return "APEX";
  if (combo >= 12) return "SAVAGE";
  if (combo >= 8) return "BLAZING";
  if (combo >= 4) return "HOT";
  return null;
}

export function getHull(id: string | undefined): HullConfig {
  if (
    id === "anvil" ||
    id === "cinder" ||
    id === "phantom" ||
    id === "kestrel" ||
    id === "valkyrie" ||
    id === "tempest"
  ) {
    return HULLS[id];
  }
  return HULLS[DEFAULT_HULL_ID];
}

export function getSkin(id: string | undefined): SkinConfig {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export function resolveHullColors(hull: HullConfig, skinId: SkinId): { color: string; hullDark: string; hullLight: string; accent: string } {
  const skin = getSkin(skinId);
  if (skin.id === "standard") {
    return { color: hull.color, hullDark: hull.hullDark, hullLight: hull.hullLight, accent: hull.accent };
  }
  return { color: skin.hullColor, hullDark: skin.hullDark, hullLight: skin.hullLight, accent: skin.accent };
}

export function getSectorIndex(wave: number): number {
  return Math.min(SECTORS.length - 1, Math.floor(Math.max(0, wave - 1) / 4));
}

export function getSector(wave: number): SectorConfig {
  return SECTORS[getSectorIndex(wave)];
}

export function isBossLevel(wave: number): boolean {
  return wave > 0 && (wave % 4 === 0 || wave === 9 || wave === 10);
}

export function isTunnelLevel(wave: number): boolean {
  return wave > 0 && (wave === 3 || wave === 7 || wave === 11 || wave === 15 || wave === 19);
}

export function getLevelDurationSec(wave: number, mode: GameMode = "campaign"): number {
  if (mode === "heist") return 135;
  if (mode === "gauntlet") return 90;
  const safeWave = Math.max(1, Math.floor(wave));
  return Math.min(420, 75 + safeWave * 15);
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

export function getPilotRankInfo(xp: number): { rank: number; current: number; next: number; pct: number } {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  let rank = 1;
  let remaining = safeXp;
  let needed = 200;
  while (remaining >= needed && rank < 99) {
    remaining -= needed;
    rank += 1;
    needed = 200 + (rank - 1) * 90;
  }
  return {
    rank,
    current: remaining,
    next: needed,
    pct: clamp(remaining / Math.max(1, needed), 0, 1),
  };
}

const DIVISIONS: Array<{ name: string; minRp: number; color: string }> = [
  { name: "Iron", minRp: 0, color: "#94a3b8" },
  { name: "Bronze", minRp: 150, color: "#cd7f32" },
  { name: "Silver", minRp: 350, color: "#cbd5e1" },
  { name: "Gold", minRp: 650, color: "#ffd166" },
  { name: "Platinum", minRp: 1050, color: "#67e8f9" },
  { name: "Diamond", minRp: 1600, color: "#c084fc" },
  { name: "Apex", minRp: 2400, color: "#fb7185" },
];

export function getDivisionInfo(rp: number): DivisionInfo {
  const safeRp = Math.max(0, Math.floor(rp || 0));
  let idx = 0;
  for (let i = 0; i < DIVISIONS.length; i++) {
    if (safeRp >= DIVISIONS[i].minRp) idx = i;
  }
  const cur = DIVISIONS[idx];
  const next = DIVISIONS[idx + 1];
  if (!next) {
    return { name: cur.name, color: cur.color, minRp: cur.minRp, nextRp: cur.minRp, pct: 1 };
  }
  return {
    name: cur.name,
    color: cur.color,
    minRp: cur.minRp,
    nextRp: next.minRp,
    pct: clamp((safeRp - cur.minRp) / Math.max(1, next.minRp - cur.minRp), 0, 1),
  };
}

const BOUNTY_TEMPLATES: Array<{ kind: BountyKind; title: string; target: number; rewardScrap: number }> = [
  { kind: "kills", title: "Eliminate 35 hostiles", target: 35, rewardScrap: 45 },
  { kind: "redlines", title: "Hit 4 Redline Vents", target: 4, rewardScrap: 50 },
  { kind: "grazes", title: "Graze 15 enemy shots", target: 15, rewardScrap: 45 },
  { kind: "supplies", title: "Claim 2 Supply Drops", target: 2, rewardScrap: 55 },
  { kind: "overbreaks", title: "Trigger Overbreak twice", target: 2, rewardScrap: 50 },
  { kind: "combo", title: "Reach an x8 combo", target: 8, rewardScrap: 55 },
];

let bountySeq = 1;

export function rollBounties(count = 3): BountyState[] {
  const pool = [...BOUNTY_TEMPLATES];
  const out: BountyState[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const tpl = pool.splice(idx, 1)[0];
    out.push({
      id: `${tpl.kind}_${Date.now()}_${bountySeq++}`,
      kind: tpl.kind,
      title: tpl.title,
      target: tpl.target,
      progress: 0,
      rewardScrap: tpl.rewardScrap,
      completed: false,
    });
  }
  return out;
}

export function defaultStats(): PersistentStats {
  let legacyBest = 0;
  try {
    const n = Number(window.localStorage.getItem(LEGACY_BEST_KEY));
    if (Number.isFinite(n) && n > 0) legacyBest = Math.floor(n);
  } catch {
    // ignore storage errors
  }
  return {
    bestScore: legacyBest,
    bestWave: legacyBest > 0 ? 1 : 0,
    bestHeist: 0,
    bestGauntlet: 0,
    totalRuns: 0,
    totalKills: 0,
    victories: 0,
    hullBest: { kestrel: 0, anvil: 0, cinder: 0, phantom: 0, valkyrie: 0, tempest: 0 },
    metaScrap: 0,
    alloy: 1,
    xp: 0,
    rp: 0,
    bounties: rollBounties(3),
    activePerk: "scavenger",
    equippedSkin: "standard",
    unlockedSkins: ["standard"],
    craftedMods: [],
    equippedMod: null,
    discoveredSecrets: [],
    secretsCleared: 0,
    hangar: { ...DEFAULT_HANGAR },
    sfxEnabled: true,
    musicEnabled: true,
    commsEnabled: true,
    volume: 0.7,
    sensitivity: 1.35,
    reducedShake: false,
    highContrast: false,
    autoVent: false,
  };
}

export function loadStats(): PersistentStats {
  const base = defaultStats();
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PersistentStats>;
    const clampLvl = (v: unknown) => Math.max(0, Math.min(5, Math.floor(Number(v) || 0)));
    const unlocked = Array.isArray(parsed.unlockedSkins)
      ? Array.from(new Set(["standard", ...parsed.unlockedSkins] as SkinId[]))
      : ["standard" as SkinId];
    return {
      bestScore: Math.max(base.bestScore, Number(parsed.bestScore) || 0),
      bestWave: Math.max(base.bestWave, Number(parsed.bestWave) || 0),
      bestHeist: Math.max(0, Number(parsed.bestHeist) || 0),
      bestGauntlet: Math.max(0, Number(parsed.bestGauntlet) || 0),
      totalRuns: Math.max(0, Number(parsed.totalRuns) || 0),
      totalKills: Math.max(0, Number(parsed.totalKills) || 0),
      victories: Math.max(0, Number(parsed.victories) || 0),
      hullBest: {
        kestrel: Math.max(0, Number(parsed.hullBest?.kestrel) || 0),
        anvil: Math.max(0, Number(parsed.hullBest?.anvil) || 0),
        cinder: Math.max(0, Number(parsed.hullBest?.cinder) || 0),
        phantom: Math.max(0, Number(parsed.hullBest?.phantom) || 0),
        valkyrie: Math.max(0, Number(parsed.hullBest?.valkyrie) || 0),
        tempest: Math.max(0, Number(parsed.hullBest?.tempest) || 0),
      },
      metaScrap: Math.max(0, Math.floor(Number(parsed.metaScrap) || 0)),
      alloy: Math.max(0, Math.floor(typeof parsed.alloy === "number" ? parsed.alloy : 1)),
      xp: Math.max(0, Math.floor(Number(parsed.xp) || 0)),
      rp: Math.max(0, Math.floor(Number(parsed.rp) || 0)),
      bounties:
        Array.isArray(parsed.bounties) && parsed.bounties.length === 3
          ? parsed.bounties
          : rollBounties(3),
      activePerk:
        parsed.activePerk === "ghost" ||
        parsed.activePerk === "hardline" ||
        parsed.activePerk === "sleight" ||
        parsed.activePerk === "scavenger"
          ? parsed.activePerk
          : "scavenger",
      equippedSkin: unlocked.includes(parsed.equippedSkin as SkinId)
        ? (parsed.equippedSkin as SkinId)
        : "standard",
      unlockedSkins: unlocked,
      craftedMods: Array.isArray(parsed.craftedMods) ? parsed.craftedMods : [],
      equippedMod: parsed.equippedMod ?? null,
      discoveredSecrets: Array.isArray(parsed.discoveredSecrets) ? parsed.discoveredSecrets : [],
      secretsCleared: Math.max(0, Math.floor(Number(parsed.secretsCleared) || 0)),
      hangar: {
        plating: clampLvl(parsed.hangar?.plating),
        cooling: clampLvl(parsed.hangar?.cooling),
        weapons: clampLvl(parsed.hangar?.weapons),
        salvage: clampLvl(parsed.hangar?.salvage),
        capacitor: clampLvl(parsed.hangar?.capacitor),
      },
      sfxEnabled: typeof parsed.sfxEnabled === "boolean" ? parsed.sfxEnabled : true,
      musicEnabled: typeof parsed.musicEnabled === "boolean" ? parsed.musicEnabled : true,
      commsEnabled: typeof parsed.commsEnabled === "boolean" ? parsed.commsEnabled : true,
      volume: clamp(typeof parsed.volume === "number" ? parsed.volume : 0.7, 0, 1),
      sensitivity: clamp(typeof parsed.sensitivity === "number" ? parsed.sensitivity : 1.35, 0.8, 2.2),
      reducedShake: typeof parsed.reducedShake === "boolean" ? parsed.reducedShake : false,
      highContrast: typeof parsed.highContrast === "boolean" ? parsed.highContrast : false,
      autoVent: typeof parsed.autoVent === "boolean" ? parsed.autoVent : false,
    };
  } catch {
    return base;
  }
}

export function saveStats(stats: PersistentStats): void {
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    window.localStorage.setItem(LEGACY_BEST_KEY, String(Math.floor(stats.bestScore)));
  } catch {
    // ignore storage errors
  }
}
