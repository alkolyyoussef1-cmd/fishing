import { FISH_SPECIES } from './config';
import { getTierConfig, PacingContext, resolveCatchAttempt } from './rules';
import {
  CoinFlightEntity,
  FishEntity,
  FloatingTextEntity,
  NetBurstEntity,
  ProjectileEntity,
  TickerRewardItem,
  Vec2,
} from '../types/game';

export interface ResolvedHitEffects {
  caught: boolean;
  reward: number;
  isCritical: boolean;
  xpGain: number;
  accuracy: 'center' | 'edge';
  netBurst: NetBurstEntity;
  coins: CoinFlightEntity[];
  floatingText: FloatingTextEntity | null;
  tickerItem: TickerRewardItem | null;
}

export class CatchRewardsSystem {
  private nextCoinId = 1;
  private nextTickerId = 1;

  resolveHit(
    projectile: ProjectileEntity,
    fish: FishEntity,
    accuracyRatio: number,
    isFrozen: boolean,
    ownerWalletPos: Vec2,
    ownerLabel: string,
    pacing?: PacingContext
  ): ResolvedHitEffects {
    const species = FISH_SPECIES[fish.speciesId];
    const tier = getTierConfig(projectile.tierIndex);
    const result = resolveCatchAttempt(
      {
        species,
        tier,
        accuracyRatio,
        previousHitsOnFish: fish.hitCount,
        isFrozen,
        pacing,
      },
      Math.random(),
      Math.random()
    );

    fish.hitCount += 1;
    fish.damageTaken += tier.cost;
    fish.hitFlash = result.caught ? 0.24 : 0.08;
    if (fish.speciesId === 'purplepuffer' || fish.speciesId === 'goldpuffer' || fish.speciesId === 'spikefish') {
      fish.puffAmount = 1.0;
    }

    const netBurst: NetBurstEntity = {
      x: projectile.x,
      y: projectile.y,
      radius: 10,
      maxRadius: projectile.netRadius * (result.caught ? 1.2 : 0.9),
      age: 0,
      duration: result.caught ? 0.34 : 0.24,
      color: tier.accentColor,
      isCatch: result.caught,
      style: projectile.style,
    };

    if (!result.caught) {
      return {
        caught: false,
        reward: 0,
        isCritical: false,
        xpGain: result.xpGain,
        accuracy: result.accuracy,
        netBurst,
        coins: [],
        floatingText: null,
        tickerItem: null,
      };
    }

    // Mark fish dying so it plays its smooth KO spin/dissolve transition
    fish.isDying = true;
    fish.deathTimer = 0;

    // Spawn spinning golden coins curving straight to the owner's wallet/cannon counter
    const coinCount =
      species.fixedReward >= 1000000
        ? 28
        : species.fixedReward >= 500000
        ? 18
        : species.fixedReward >= 50000
        ? 12
        : species.fixedReward >= 6000
        ? 8
        : 5;

    const coins: CoinFlightEntity[] = [];
    for (let i = 0; i < coinCount; i++) {
      const spreadAngle = (Math.PI * 2 * i) / coinCount + (Math.random() - 0.5) * 0.4;
      const spreadDist = 42 + Math.random() * (species.fixedReward >= 1000000 ? 110 : 68);
      const midX = (fish.x + ownerWalletPos.x) * 0.5 + Math.cos(spreadAngle) * spreadDist;
      const midY = (fish.y + ownerWalletPos.y) * 0.5 + Math.sin(spreadAngle) * spreadDist - 40;
      coins.push({
        id: this.nextCoinId++,
        startX: fish.x + (Math.random() - 0.5) * 32,
        startY: fish.y + (Math.random() - 0.5) * 32,
        ctrlX: midX,
        ctrlY: midY,
        targetX: ownerWalletPos.x,
        targetY: ownerWalletPos.y,
        x: fish.x,
        y: fish.y,
        age: 0,
        delay: i * 0.032,
        duration: 0.72 + Math.random() * 0.25,
        spinPhase: Math.random() * Math.PI * 2,
        scale: species.fixedReward >= 1000000 ? 1.28 : 0.96,
        isPlayer: projectile.isPlayer,
      });
    }

    const floatingText: FloatingTextEntity = {
      x: fish.x,
      y: fish.y - fish.radius * 0.45,
      vy: -56,
      text: `+${result.reward.toLocaleString('en-US')}`,
      subText:
        species.id === 'goldboss'
          ? 'انجاز أسطوري! 10 مليون!'
          : result.isCritical
          ? 'ضربة متقنة!'
          : species.fixedReward >= 100000
          ? species.nameAr
          : undefined,
      age: 0,
      duration: species.fixedReward >= 1000000 ? 2.6 : species.rarity === 'epic' ? 1.45 : 1.1,
      color: result.isCritical ? '#fef08a' : projectile.isPlayer ? '#ffd43b' : '#bae6fd',
      scale:
        species.id === 'goldboss'
          ? 1.55
          : species.rarity === 'boss'
          ? 1.38
          : species.rarity === 'epic'
          ? 1.2
          : projectile.isPlayer
          ? 1.06
          : 0.85,
      isBig: species.fixedReward >= 100000,
    };

    const tickerItem: TickerRewardItem = {
      id: `tk-${Date.now()}-${this.nextTickerId++}`,
      speciesId: fish.speciesId,
      reward: result.reward,
      ownerLabel,
      isPlayer: projectile.isPlayer,
      timestamp: Date.now(),
    };

    return {
      caught: true,
      reward: result.reward,
      isCritical: result.isCritical,
      xpGain: result.xpGain,
      accuracy: result.accuracy,
      netBurst,
      coins,
      floatingText,
      tickerItem,
    };
  }
}
