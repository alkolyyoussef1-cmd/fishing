import {
  BOSS_IDLE_TRIGGER_SEC,
  BOSS_LOSS_STREAK_TRIGGER,
  BOSS_NET_LOSS_TRIGGER,
  CANNON_TIERS,
  FISH_SPECIES,
  INITIAL_DEMO_BALANCE,
} from './config';
import {
  CannonTierConfig,
  CatchRecord,
  DemoWalletState,
  FishSpeciesConfig,
  FishSpeciesId,
  TomoxOutboundEvent,
} from '../types/game';

export interface PacingContext {
  balance: number;
  sessionStartBalance: number;
  consecutiveMisses: number;
  sessionEarned: number;
  sessionSpent: number;
}

export interface CatchProbabilityInput {
  species: FishSpeciesConfig;
  tier: CannonTierConfig;
  accuracyRatio: number; // 0 = center bullseye, 1 = outer grazing edge
  previousHitsOnFish: number;
  isFrozen: boolean;
  pacing?: PacingContext;
}

export interface CatchRollResult {
  caught: boolean;
  probability: number;
  reward: number;
  isCritical: boolean;
  xpGain: number;
  accuracy: 'center' | 'edge';
}

/**
 * Balanced catch probability formula supporting the fixed demo reward ladder (200 .. 10M).
 * - Strong Cannon vs Small Fish: if cannon cost >= fish value, catches sweep easily (88%–98%).
 * - Balanced Win/Loss Pacing (anti-wipeout guard): tracks cold streaks & low session balance
 *   to keep gameplay alternating fairly (win/loss/win/loss) without wiping out the user abruptly.
 * - Mega Bosses (1M Dragon, 5M Shark, 10M Leviathan) enforce a real struggle gate:
 *   early lucky taps have extremely low odds until sustained fire weakens their armored HP.
 */
export function calculateCatchProbability(input: CatchProbabilityInput): number {
  const { species, tier, accuracyRatio, previousHitsOnFish, isFrozen, pacing } = input;
  const clampedAcc = Math.max(0, Math.min(1, accuracyRatio));
  const reward = species.fixedReward;
  const weakenProgress = Math.max(0, previousHitsOnFish) / Math.max(1, species.hpUnits);

  const accuracyFactor = 1.24 - clampedAcc * 0.42;
  const freezeFactor = isFrozen ? 1.12 : 1.0;

  // Compute balanced pacing multiplier (only affects regular/mid fish heavily, bosses stay rare!)
  let pacingMult = 1.0;
  if (pacing) {
    // 1. Cold-streak relief: after 4+ consecutive misses, gently lift odds so wins return naturally
    if (pacing.consecutiveMisses >= 4) {
      pacingMult *= 1 + Math.min(0.85, (pacing.consecutiveMisses - 3) * 0.16);
    }
    // 2. Anti-wipeout cushion when demo balance dips low compared to session starting bankroll
    const baseRef = Math.max(tier.cost * 30, pacing.sessionStartBalance);
    const ratio = pacing.balance / Math.max(1, baseRef);
    if (ratio < 0.35 || pacing.balance < tier.cost * 22) {
      pacingMult *= 1.38;
    } else if (pacing.sessionSpent > 5000 && pacing.sessionEarned > pacing.sessionSpent * 1.45) {
      // 3. Soft cooldown on big hot streaks so the game maintains exciting win-loss rhythm
      pacingMult *= 0.88;
    }
  }

  // Special struggle gate for the ultra-rare 10M Leviathan and 5M Emperor Shark!
  if (species.id === 'goldboss') {
    if (weakenProgress < 0.45) {
      // Nearly impossible during the opening struggle — requires sustained battle
      return 0.0002 * tier.powerBonus;
    }
    const struggleScale = Math.min(1.6, (weakenProgress - 0.35) * 1.4);
    const p = 0.0065 * struggleScale * accuracyFactor * freezeFactor * tier.powerBonus * Math.min(1.2, pacingMult);
    return Math.max(0.0005, Math.min(0.046, p));
  }

  if (species.id === 'shark') {
    if (weakenProgress < 0.3) {
      return 0.0006 * tier.powerBonus;
    }
    const struggleScale = Math.min(1.5, (weakenProgress - 0.2) * 1.35);
    const p = 0.011 * struggleScale * accuracyFactor * freezeFactor * tier.powerBonus * Math.min(1.25, pacingMult);
    return Math.max(0.001, Math.min(0.072, p));
  }

  if (species.id === 'dragoncroc') {
    if (weakenProgress < 0.18) {
      return 0.002 * tier.powerBonus;
    }
    const struggleScale = Math.min(1.5, weakenProgress * 1.15);
    const p = 0.02 * struggleScale * accuracyFactor * freezeFactor * tier.powerBonus * Math.min(1.3, pacingMult);
    return Math.max(0.002, Math.min(0.12, p));
  }

  // Big Cannon vs Small Fish Rule: when cannon cost >= fish value, fish is swept effortlessly!
  if (reward <= 50000 && tier.cost >= reward) {
    const overpower = Math.min(1, (tier.cost - reward) / Math.max(100, reward));
    const easyProb = 0.86 + overpower * 0.12;
    return Math.max(0.84, Math.min(0.98, easyProb * (0.94 + (1 - clampedAcc) * 0.06)));
  }

  // Standard tiered demo fish (200 .. 500,000)
  // Higher cannon tier meaningfully increases catch probability against higher-value fish
  const baseChance = Math.min(0.56, Math.max(0.01, (tier.cost * 1.02) / Math.max(200, reward)));
  const weakenFactor = 0.82 + Math.min(1.8, weakenProgress) * 0.56;
  const rawProb =
    baseChance *
    accuracyFactor *
    weakenFactor *
    freezeFactor *
    pacingMult *
    (0.95 + (1 - species.difficulty) * 0.25);

  const maxAllowed =
    reward >= 500000 ? 0.16 : reward >= 100000 ? 0.28 : reward >= 25000 ? 0.42 : 0.78;
  const minAllowed = reward >= 500000 ? 0.005 : reward >= 100000 ? 0.01 : 0.025;
  return Math.max(minAllowed, Math.min(maxAllowed, rawProb));
}

export function resolveCatchAttempt(
  input: CatchProbabilityInput,
  randomRoll: number,
  critRoll = 0.5
): CatchRollResult {
  const probability = calculateCatchProbability(input);
  const caught = randomRoll < probability;
  const accuracy: 'center' | 'edge' = input.accuracyRatio <= 0.48 ? 'center' : 'edge';

  if (!caught) {
    return {
      caught: false,
      probability,
      reward: 0,
      isCritical: false,
      xpGain: 1,
      accuracy,
    };
  }

  const isCritical = input.species.rarity !== 'boss' && accuracy === 'center' && critRoll < 0.14;
  // Exact headline demo reward values (10M stays crisp 10,000,000, 5M stays 5,000,000, etc.)
  const reward = Math.round(input.species.fixedReward * (isCritical ? 1.25 : 1));
  const xpGain =
    input.species.id === 'goldboss'
      ? 600
      : input.species.id === 'shark'
      ? 350
      : Math.max(4, Math.round(Math.log10(Math.max(100, reward)) * 12));

  return {
    caught: true,
    probability,
    reward,
    isCritical,
    xpGain,
    accuracy,
  };
}

export function getXpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 120 + (safeLevel - 1) * 90 + (safeLevel - 1) * (safeLevel - 1) * 18;
}

export function applyXpGain(
  currentLevel: number,
  currentXp: number,
  xpGain: number
): { level: number; xp: number; leveledUp: boolean } {
  let level = Math.max(1, Math.floor(currentLevel));
  let xp = Math.max(0, currentXp) + Math.max(0, xpGain);
  let leveledUp = false;

  while (xp >= getXpRequiredForLevel(level)) {
    xp -= getXpRequiredForLevel(level);
    level += 1;
    leveledUp = true;
  }

  return { level, xp, leveledUp };
}

export function getTierConfig(tierIndex: number): CannonTierConfig {
  const clamped = Math.max(0, Math.min(CANNON_TIERS.length - 1, Math.floor(tierIndex)));
  return CANNON_TIERS[clamped];
}

export function calculateCircleHitAccuracy(
  px: number,
  py: number,
  fx: number,
  fy: number,
  fishRadius: number,
  bulletRadius: number
): { hit: boolean; distance: number; accuracyRatio: number } {
  const dx = px - fx;
  const dy = py - fy;
  const dist = Math.hypot(dx, dy);
  const maxDist = fishRadius + bulletRadius;
  if (dist > maxDist) {
    return { hit: false, distance: dist, accuracyRatio: 1 };
  }
  const accuracyRatio = maxDist > 0 ? Math.min(1, dist / maxDist) : 0;
  return { hit: true, distance: dist, accuracyRatio };
}

export function createInitialWalletState(balance = INITIAL_DEMO_BALANCE): DemoWalletState {
  return {
    balance: Math.max(0, Math.round(balance)),
    totalEarned: 0,
    totalSpent: 0,
    totalShots: 0,
    totalHits: 0,
    totalCatches: 0,
    biggestCatch: 0,
    lastDailyBonusAt: 0,
    catchHistory: [],
    transactions: [],
  };
}

export function applyShotDeduction(
  wallet: DemoWalletState,
  cost: number,
  timestamp: number
): { ok: boolean; wallet: DemoWalletState } {
  const spend = Math.max(0, Math.round(cost));
  if (spend <= 0 || wallet.balance < spend) {
    return { ok: false, wallet };
  }
  const balanceAfter = wallet.balance - spend;
  return {
    ok: true,
    wallet: {
      ...wallet,
      balance: balanceAfter,
      totalSpent: wallet.totalSpent + spend,
      totalShots: wallet.totalShots + 1,
      transactions: [
        {
          id: `tx-shot-${timestamp}-${wallet.totalShots}`,
          timestamp,
          type: 'shot',
          amount: -spend,
          balanceAfter,
          note: `طلقة مدفع (${spend})`,
        },
        ...wallet.transactions.slice(0, 59),
      ],
    },
  };
}

export function applyCatchReward(
  wallet: DemoWalletState,
  speciesId: FishSpeciesId,
  cannonCost: number,
  reward: number,
  isCritical: boolean,
  accuracy: 'center' | 'edge',
  timestamp: number
): DemoWalletState {
  const species = FISH_SPECIES[speciesId];
  const gain = Math.max(0, Math.round(reward));
  const balanceAfter = wallet.balance + gain;
  const record: CatchRecord = {
    id: `catch-${timestamp}-${wallet.totalCatches + 1}`,
    timestamp,
    speciesId,
    speciesNameAr: species.nameAr,
    speciesNameEn: species.nameEn,
    cannonCost,
    reward: gain,
    multiplier: species.multiplier,
    isCritical,
    accuracy,
  };

  return {
    ...wallet,
    balance: balanceAfter,
    totalEarned: wallet.totalEarned + gain,
    totalHits: wallet.totalHits + 1,
    totalCatches: wallet.totalCatches + 1,
    biggestCatch: Math.max(wallet.biggestCatch, gain),
    catchHistory: [record, ...wallet.catchHistory.slice(0, 79)],
    transactions: [
      {
        id: `tx-catch-${timestamp}-${wallet.totalCatches + 1}`,
        timestamp,
        type: 'catch',
        amount: gain,
        balanceAfter,
        note: `صيد ${species.nameAr}`,
      },
      ...wallet.transactions.slice(0, 59),
    ],
  };
}

export function formatCompactNumber(value: number): string {
  const num = Math.round(value);
  const abs = Math.abs(num);
  if (abs >= 1_000_000) {
    const val = num / 1_000_000;
    return `${val >= 10 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 10_000) {
    const val = num / 1_000;
    return `${val >= 100 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')}K`;
  }
  if (abs >= 1_000 && num % 1000 === 0) {
    return `${num / 1000}K`;
  }
  return num.toLocaleString('en-US');
}

export function formatExactNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatTimerMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function validateTomoxEventPayload(event: TomoxOutboundEvent): boolean {
  if (!event || typeof event !== 'object') return false;
  if (!event.eventId || !event.playerId || !event.type) return false;
  if (typeof event.timestamp !== 'number' || !Number.isFinite(event.timestamp)) return false;
  if (event.mode !== 'standalone' && event.mode !== 'tomox_bridge_ready') return false;
  return typeof event.payload === 'object' && event.payload !== null;
}

export type DynamicBossReason = 'loss' | 'low_activity' | 'timer' | null;

export interface DynamicBossContext {
  hasActiveBoss: boolean;
  timerRemainingSec: number;
  cooldownRemainingSec: number;
  consecutiveMisses: number;
  netLossSinceLastBoss: number;
  idleSec: number;
  activePlayers: number;
  recentShotsPerMin: number;
  elapsedSinceLastBossSec: number;
  lossStreakThreshold?: number;
  netLossThreshold?: number;
  idleThresholdSec?: number;
}

/**
 * Decides whether a big boss fish (10M Leviathan or 5M Emperor Shark) should enter immediately.
 * Triggers on:
 * - periodic fallback timer expiration
 * - player loss streaks / net losses (comeback excitement)
 * - quiet table / low player activity (draws action back into the room)
 * Protected by a short anti-spam cooldown so bosses never flood the screen continuously.
 */
export function shouldTriggerDynamicBoss(ctx: DynamicBossContext): DynamicBossReason {
  if (ctx.hasActiveBoss) return null;
  if (ctx.timerRemainingSec <= 0) return 'timer';
  if (ctx.cooldownRemainingSec > 0) return null;

  const lossStreakReq = ctx.lossStreakThreshold ?? BOSS_LOSS_STREAK_TRIGGER;
  const netLossReq = ctx.netLossThreshold ?? BOSS_NET_LOSS_TRIGGER;
  const idleReq = ctx.idleThresholdSec ?? BOSS_IDLE_TRIGGER_SEC;

  if (ctx.consecutiveMisses >= lossStreakReq || ctx.netLossSinceLastBoss >= netLossReq) {
    return 'loss';
  }

  if (
    ctx.idleSec >= idleReq ||
    (ctx.activePlayers <= 1 && ctx.recentShotsPerMin < 6 && ctx.elapsedSinceLastBossSec >= 28)
  ) {
    return 'low_activity';
  }

  return null;
}

export function clampCannonAngle(rawAngle: number, isTopSlot: boolean): number {
  if (isTopSlot) {
    let a = rawAngle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    if (a < 0) return a < -Math.PI / 2 ? Math.PI - 0.16 : 0.16;
    return Math.max(0.16, Math.min(Math.PI - 0.16, a));
  }
  let a = rawAngle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  if (a > 0) return a > Math.PI / 2 ? -Math.PI + 0.16 : -0.16;
  return Math.max(-Math.PI + 0.16, Math.min(-0.16, a));
}
