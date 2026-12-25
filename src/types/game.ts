export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type FishSpeciesId =
  | 'clownfish'
  | 'bluetang'
  | 'butterfly'
  | 'starfish'
  | 'purplepuffer'
  | 'goldpuffer'
  | 'seahorse'
  | 'jellyfish'
  | 'spikefish'
  | 'reefshark'
  | 'turtle'
  | 'octopus'
  | 'dragoncroc'
  | 'shark'
  | 'goldboss';

export type MovementPolicy =
  | 'school_sine'
  | 'bezier_glide'
  | 'jelly_pulse'
  | 'seahorse_bob'
  | 'dart_pause'
  | 'boss_sweep';

export type CannonStyleId = 'bronze' | 'twin_gold' | 'emerald_royal' | 'crimson_inferno';

export type LanguageCode = 'ar' | 'en';

export type ModalId =
  | 'none'
  | 'leaderboard'
  | 'records'
  | 'guide'
  | 'freeze'
  | 'wallet'
  | 'settings'
  | 'tomox';

export type IntegrationMode = 'standalone' | 'tomox_bridge_ready';

export interface FishSpeciesConfig {
  id: FishSpeciesId;
  nameAr: string;
  nameEn: string;
  multiplier: number;
  fixedReward: number; // Explicit demo coin reward matching ladder (200 .. 10,000,000)
  baseRadius: number;
  baseSpeed: number;
  difficulty: number; // 0.01..1.0 higher = harder to catch
  hpUnits: number; // hits-equivalent threshold for weakening & struggle gate
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'boss';
  movement: MovementPolicy;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  weight: number; // spawn selection weight
}

export interface CannonTierConfig {
  index: number;
  cost: number;
  style: CannonStyleId;
  label: string;
  projectileCount: number;
  projectileSpeed: number;
  netRadius: number;
  powerBonus: number; // slight skill multiplier factor
  accentColor: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface FishEntity {
  id: number;
  speciesId: FishSpeciesId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  speed: number;
  phase: number;
  swimCycle: number;
  age: number;
  lifeLimit: number;
  movement: MovementPolicy;
  // Bezier control points for bezier_glide / boss_sweep
  p0: Vec2;
  p1: Vec2;
  p2: Vec2;
  p3: Vec2;
  t: number;
  tDuration: number;
  // Dart pause state
  burstTimer: number;
  isBursting: boolean;
  // Visual & combat state
  facingLeft: boolean;
  hitFlash: number;
  puffAmount: number;
  damageTaken: number;
  hitCount: number;
  isDying: boolean;
  deathTimer: number;
  deathSpin: number;
  frozenTint: number;
  schoolId: number;
}

export interface ProjectileEntity {
  id: number;
  ownerSlot: number; // 0=player bottom-right, 1=bottom-left, 2=top-left, 3=top-right
  isPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  cost: number;
  tierIndex: number;
  style: CannonStyleId;
  netRadius: number;
  targetFishId: number | null;
  age: number;
  trailTimer: number;
}

export interface NetBurstEntity {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  duration: number;
  color: string;
  isCatch: boolean;
  style: CannonStyleId;
}

export interface CoinFlightEntity {
  id: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  age: number;
  delay: number;
  duration: number;
  spinPhase: number;
  scale: number;
  isPlayer: boolean;
}

export interface FloatingTextEntity {
  x: number;
  y: number;
  vy: number;
  text: string;
  subText?: string;
  age: number;
  duration: number;
  color: string;
  scale: number;
  isBig: boolean;
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  duration: number;
  color: string;
  alpha: number;
  kind: 'spark' | 'bubble' | 'frost' | 'ember' | 'ring';
}

export interface CannonSlotState {
  slotIndex: number;
  label: string;
  playerId?: string;
  avatarUrl?: string | null;
  isPlayer: boolean;
  active: boolean;
  angle: number;
  recoil: number;
  muzzleFlash: number;
  tierIndex: number;
  fireCooldown: number;
  aiRetargetTimer: number;
  aiTargetFishId: number | null;
  score: number;
  avatarColor: string;
}

export interface CatchRecord {
  id: string;
  timestamp: number;
  speciesId: FishSpeciesId;
  speciesNameAr: string;
  speciesNameEn: string;
  cannonCost: number;
  reward: number;
  multiplier: number;
  isCritical: boolean;
  accuracy: 'center' | 'edge';
}

export interface WalletTransaction {
  id: string;
  timestamp: number;
  type: 'shot' | 'catch' | 'freeze' | 'bonus' | 'reset' | 'session_reward';
  amount: number; // negative for spend, positive for gain
  balanceAfter: number;
  note: string;
}

export interface TickerRewardItem {
  id: string;
  speciesId: FishSpeciesId;
  reward: number;
  ownerLabel: string;
  isPlayer: boolean;
  timestamp: number;
}

export interface DemoWalletState {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  totalShots: number;
  totalHits: number;
  totalCatches: number;
  biggestCatch: number;
  lastDailyBonusAt: number;
  catchHistory: CatchRecord[];
  transactions: WalletTransaction[];
}

export interface UserProfile {
  playerId: string;
  displayName: string;
  avatarIndex: number;
  xp: number;
  level: number;
  createdAt: number;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  rivalsEnabled: boolean;
  highQuality: boolean;
  language: LanguageCode;
  autoLockBoss: boolean;
}

export interface SessionStats {
  shots: number;
  hits: number;
  catches: number;
  earned: number;
  spent: number;
  biggestCatch: number;
  biggestSpeciesId: FishSpeciesId | null;
  durationSec: number;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  displayName: string;
  totalReward: number;
  topFish: FishSpeciesId[];
  isCurrentPlayer: boolean;
  avatarColor: string;
}

export interface TomoxBridgeStatus {
  mode: IntegrationMode;
  bridgeDetected: boolean;
  hostOrigin: string | null;
  lastSyncAt: number | null;
  queuedEvents: number;
  protocolVersion: string;
}

export interface TomoxOutboundEvent {
  eventId: string;
  type: 'SESSION_START' | 'FISH_CAUGHT' | 'BALANCE_UPDATED' | 'SKILL_USED' | 'SESSION_END' | 'HANDSHAKE';
  playerId: string;
  timestamp: number;
  mode: IntegrationMode;
  payload: Record<string, unknown>;
}

export interface HudSnapshot {
  screen: GameScreenState;
  balance: number;
  tierIndex: number;
  tierCost: number;
  autoFire: boolean;
  lockMode: boolean;
  lockedFishSpecies: FishSpeciesId | null;
  freezeRemainingSec: number;
  freezeCharges: number;
  freezeCost: number;
  leviathanCountdownSec: number;
  activeBossStatus: {
    speciesId: FishSpeciesId;
    nameAr: string;
    reward: number;
    hpRatio: number; // 0..1 remaining
  } | null;
  waveBanner: string | null;
  bigCatchBanner: {
    speciesId: FishSpeciesId;
    nameAr: string;
    reward: number;
    timestamp: number;
  } | null;
  ticker: TickerRewardItem[];
  level: number;
  xpProgress: number; // 0..1
  rivalScores: { slot: number; label: string; score: number; active: boolean; tierIndex: number }[];
  session: SessionStats;
}
