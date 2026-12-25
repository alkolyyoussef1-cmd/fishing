import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCatchReward,
  applyShotDeduction,
  applyXpGain,
  calculateCatchProbability,
  calculateCircleHitAccuracy,
  clampCannonAngle,
  createInitialWalletState,
  formatCompactNumber,
  formatTimerMMSS,
  getTierConfig,
  resolveCatchAttempt,
  shouldTriggerDynamicBoss,
  validateTomoxEventPayload,
} from './rules';
import { FISH_SPECIES } from './config';

test('10M Leviathan enforces real struggle gate before opening catch odds', () => {
  const tierMax = getTierConfig(9);
  const earlyProb = calculateCatchProbability({
    species: FISH_SPECIES.goldboss,
    tier: tierMax,
    accuracyRatio: 0,
    previousHitsOnFish: 5,
    isFrozen: true,
  });
  const struggledProb = calculateCatchProbability({
    species: FISH_SPECIES.goldboss,
    tier: tierMax,
    accuracyRatio: 0,
    previousHitsOnFish: 80,
    isFrozen: true,
  });
  assert.ok(earlyProb < 0.001, `early 10M prob should be tiny, got ${earlyProb}`);
  assert.ok(struggledProb > earlyProb * 10, `struggledProb=${struggledProb} vs early=${earlyProb}`);
  assert.ok(struggledProb <= 0.042);
});

test('fixed reward ladder pays exact headline demo values (10M, 5M, 1M, 500K, 100K, 50K, 25K, 6K, 3K)', () => {
  assert.equal(FISH_SPECIES.goldboss.fixedReward, 10_000_000);
  assert.equal(FISH_SPECIES.shark.fixedReward, 5_000_000);
  assert.equal(FISH_SPECIES.dragoncroc.fixedReward, 1_000_000);
  assert.equal(FISH_SPECIES.octopus.fixedReward, 500_000);
  assert.equal(FISH_SPECIES.turtle.fixedReward, 100_000);
  assert.equal(FISH_SPECIES.reefshark.fixedReward, 50_000);
  assert.equal(FISH_SPECIES.spikefish.fixedReward, 25_000);
  assert.equal(FISH_SPECIES.seahorse.fixedReward, 6_000);
  assert.equal(FISH_SPECIES.goldpuffer.fixedReward, 3_000);

  const win10m = resolveCatchAttempt(
    {
      species: FISH_SPECIES.goldboss,
      tier: getTierConfig(9),
      accuracyRatio: 0.1,
      previousHitsOnFish: 90,
      isFrozen: true,
    },
    0.0001,
    0.01
  );
  assert.equal(win10m.caught, true);
  assert.equal(win10m.reward, 10_000_000);
});

test('aim accuracy and cannon power improve probability on standard fish', () => {
  const edge = calculateCatchProbability({
    species: FISH_SPECIES.turtle,
    tier: getTierConfig(2),
    accuracyRatio: 0.95,
    previousHitsOnFish: 0,
    isFrozen: false,
  });
  const centerHigh = calculateCatchProbability({
    species: FISH_SPECIES.turtle,
    tier: getTierConfig(6),
    accuracyRatio: 0.05,
    previousHitsOnFish: 12,
    isFrozen: true,
  });
  assert.ok(centerHigh > edge);
});

test('demo wallet shot deduction and catch reward accounting stay exact', () => {
  let wallet = createInitialWalletState(1000);
  const shot1 = applyShotDeduction(wallet, 200, 100);
  assert.equal(shot1.ok, true);
  assert.equal(shot1.wallet.balance, 800);

  wallet = applyCatchReward(shot1.wallet, 'seahorse', 200, 6000, false, 'center', 200);
  assert.equal(wallet.balance, 6800);
  assert.equal(wallet.totalEarned, 6000);
  assert.equal(wallet.totalCatches, 1);
});

test('level XP progression and collision accuracy behave properly', () => {
  const xpRes = applyXpGain(1, 0, 350);
  assert.ok(xpRes.level >= 2);
  assert.equal(xpRes.leveledUp, true);

  const center = calculateCircleHitAccuracy(100, 100, 104, 100, 30, 10);
  const miss = calculateCircleHitAccuracy(100, 100, 145, 100, 30, 10);
  assert.equal(center.hit, true);
  assert.equal(miss.hit, false);
});

test('formatters and TOMOX event schema validation', () => {
  assert.equal(formatCompactNumber(10_000_000), '10M');
  assert.equal(formatCompactNumber(5_000_000), '5M');
  assert.equal(formatCompactNumber(500_000), '500K');
  assert.equal(formatCompactNumber(6_000), '6K');
  assert.equal(formatCompactNumber(3_000), '3K');
  assert.equal(formatTimerMMSS(365), '06:05');

  assert.equal(
    validateTomoxEventPayload({
      eventId: 'evt-1',
      type: 'FISH_CAUGHT',
      playerId: 'TX-DEMO-1234',
      timestamp: Date.now(),
      mode: 'standalone',
      payload: { reward: 500000 },
    }),
    true
  );
  assert.ok(clampCannonAngle(1.0, false) < 0);
  assert.ok(clampCannonAngle(-1.0, true) > 0);
});

test('strong cannon sweeps smaller fish effortlessly', () => {
  const bigOnSmall = calculateCatchProbability({
    species: FISH_SPECIES.clownfish, // 200 reward
    tier: getTierConfig(6), // 5000 cannon
    accuracyRatio: 0.25,
    previousHitsOnFish: 0,
    isFrozen: false,
  });
  assert.ok(bigOnSmall >= 0.85, `Expected big cannon to easily catch small fish, got ${bigOnSmall}`);
});

test('anti-wipeout pacing lifts odds after cold streak or low balance without breaking bosses', () => {
  const normal = calculateCatchProbability({
    species: FISH_SPECIES.seahorse,
    tier: getTierConfig(2),
    accuracyRatio: 0.2,
    previousHitsOnFish: 0,
    isFrozen: false,
    pacing: {
      balance: 16_000_000,
      sessionStartBalance: 16_000_000,
      consecutiveMisses: 0,
      sessionEarned: 0,
      sessionSpent: 1000,
    },
  });
  const supported = calculateCatchProbability({
    species: FISH_SPECIES.seahorse,
    tier: getTierConfig(2),
    accuracyRatio: 0.2,
    previousHitsOnFish: 0,
    isFrozen: false,
    pacing: {
      balance: 3_000_000,
      sessionStartBalance: 16_000_000,
      consecutiveMisses: 7,
      sessionEarned: 2000,
      sessionSpent: 13_000_000,
    },
  });
  assert.ok(supported > normal, `expected pacing relief ${supported} > ${normal}`);
});

test('dynamic boss triggers on loss streak or quiet room while respecting anti-spam cooldown', () => {
  // Active boss blocks duplicate spawn
  assert.equal(
    shouldTriggerDynamicBoss({
      hasActiveBoss: true,
      timerRemainingSec: 0,
      cooldownRemainingSec: 0,
      consecutiveMisses: 12,
      netLossSinceLastBoss: 500_000,
      idleSec: 40,
      activePlayers: 1,
      recentShotsPerMin: 0,
      elapsedSinceLastBossSec: 60,
    }),
    null
  );

  // Cooldown blocks dynamic triggers
  assert.equal(
    shouldTriggerDynamicBoss({
      hasActiveBoss: false,
      timerRemainingSec: 120,
      cooldownRemainingSec: 15,
      consecutiveMisses: 10,
      netLossSinceLastBoss: 300_000,
      idleSec: 30,
      activePlayers: 1,
      recentShotsPerMin: 2,
      elapsedSinceLastBossSec: 25,
    }),
    null
  );

  // Loss streak triggers big boss immediately
  assert.equal(
    shouldTriggerDynamicBoss({
      hasActiveBoss: false,
      timerRemainingSec: 150,
      cooldownRemainingSec: 0,
      consecutiveMisses: 9,
      netLossSinceLastBoss: 10_000,
      idleSec: 2,
      activePlayers: 2,
      recentShotsPerMin: 25,
      elapsedSinceLastBossSec: 50,
    }),
    'loss'
  );

  // Low activity / quiet table triggers big boss immediately
  assert.equal(
    shouldTriggerDynamicBoss({
      hasActiveBoss: false,
      timerRemainingSec: 150,
      cooldownRemainingSec: 0,
      consecutiveMisses: 0,
      netLossSinceLastBoss: 0,
      idleSec: 22,
      activePlayers: 1,
      recentShotsPerMin: 2,
      elapsedSinceLastBossSec: 42,
    }),
    'low_activity'
  );

  // Timer expiration triggers fallback spawn even if cooldown hasn't cleared
  assert.equal(
    shouldTriggerDynamicBoss({
      hasActiveBoss: false,
      timerRemainingSec: 0,
      cooldownRemainingSec: 10,
      consecutiveMisses: 0,
      netLossSinceLastBoss: 0,
      idleSec: 0,
      activePlayers: 3,
      recentShotsPerMin: 40,
      elapsedSinceLastBossSec: 200,
    }),
    'timer'
  );
});

