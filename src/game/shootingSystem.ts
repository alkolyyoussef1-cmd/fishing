import { clampCannonAngle, getTierConfig } from './rules';
import { CannonSlotState, FishEntity, ProjectileEntity, Vec2 } from '../types/game';
import { FISH_SPECIES } from './config';

export class ShootingSystem {
  private nextProjectileId = 1;

  getCannonPosition(slotIndex: number, width: number, height: number): Vec2 {
    // Facing Multiplayer Room Layout:
    // 0: Player (always alone at Bottom-Center, never crowded by another cannon)
    // 1: Opposite Player (Top-Center facing straight down into the arena)
    // 2/3: Optional future real-room seats strictly along the Top edge
    const isNarrow = width < 640;
    const playerBottomY = height - (isNarrow ? 104 : 96);
    const topCenterY = isNarrow ? 146 : 114;

    switch (slotIndex) {
      case 0:
        return { x: width * 0.5, y: playerBottomY };
      case 1:
        return { x: width * 0.5, y: topCenterY };
      case 2:
        return { x: isNarrow ? width * 0.2 : width * 0.24, y: topCenterY };
      case 3:
      default:
        return { x: isNarrow ? width * 0.8 : width * 0.76, y: topCenterY };
    }
  }

  aimAt(slot: CannonSlotState, origin: Vec2, targetX: number, targetY: number): number {
    const isTop = slot.slotIndex >= 1;
    const raw = Math.atan2(targetY - origin.y, targetX - origin.x);
    const clamped = clampCannonAngle(raw, isTop);
    slot.angle = clamped;
    return clamped;
  }

  fireFromSlot(
    slot: CannonSlotState,
    origin: Vec2,
    targetFishId: number | null
  ): ProjectileEntity[] {
    const tier = getTierConfig(slot.tierIndex);
    const barrelLen = slot.tierIndex >= 6 ? 46 : 40;
    const cos = Math.cos(slot.angle);
    const sin = Math.sin(slot.angle);
    const perpX = -sin;
    const perpY = cos;

    slot.recoil = 1.0;
    slot.muzzleFlash = 0.14;
    slot.fireCooldown = slot.isPlayer ? 0.18 : 0.68 + Math.random() * 0.6;

    const results: ProjectileEntity[] = [];
    const count = tier.projectileCount;
    const spread = count === 1 ? [0] : count === 2 ? [-10, 10] : [-15, 0, 15];
    const angleSpread = count === 1 ? [0] : count === 2 ? [-0.04, 0.04] : [-0.08, 0, 0.08];

    // Note: Keep per-projectile net resolution cost proportional so total shot cost matches tier.cost
    for (let i = 0; i < count; i++) {
      const a = slot.angle + (targetFishId !== null ? 0 : angleSpread[i]);
      const px = origin.x + cos * barrelLen + perpX * spread[i];
      const py = origin.y + sin * barrelLen + perpY * spread[i];
      results.push({
        id: this.nextProjectileId++,
        ownerSlot: slot.slotIndex,
        isPlayer: slot.isPlayer,
        x: px,
        y: py,
        vx: Math.cos(a) * tier.projectileSpeed,
        vy: Math.sin(a) * tier.projectileSpeed,
        angle: a,
        cost: tier.cost,
        tierIndex: tier.index,
        style: tier.style,
        netRadius: tier.netRadius,
        targetFishId,
        age: 0,
        trailTimer: 0,
      });
    }

    // Only emit single combined damage/shot cost for the burst: keep the first bolt primary
    return results.slice(0, 1).map((p) => ({
      ...p,
      // Visual multi-bolt look is handled by the renderer + wing bolts; collision stays crisp & fair
      x: origin.x + cos * barrelLen,
      y: origin.y + sin * barrelLen,
    }));
  }

  pickAutoTarget(fishes: FishEntity[], width: number, height: number, preferBoss: boolean): FishEntity | null {
    const visible = fishes.filter(
      (f) => !f.isDying && f.x > 40 && f.x < width - 40 && f.y > 105 && f.y < height - 115
    );
    if (visible.length === 0) return null;

    if (preferBoss) {
      const bosses = visible.filter((f) => {
        const rarity = FISH_SPECIES[f.speciesId].rarity;
        return rarity === 'boss' || rarity === 'epic';
      });
      if (bosses.length > 0) {
        return bosses[0];
      }
    }

    // Weighted toward closest-to-center medium value fish for satisfying auto-play
    let best = visible[0];
    let bestScore = -Infinity;
    const cx = width * 0.5;
    const cy = height * 0.48;
    for (const f of visible) {
      const dist = Math.hypot(f.x - cx, f.y - cy);
      const val = FISH_SPECIES[f.speciesId].multiplier;
      const score = Math.min(25, val) * 8 - dist * 0.5 + f.hitCount * 35;
      if (score > bestScore) {
        bestScore = score;
        best = f;
      }
    }
    return best;
  }

  updateProjectiles(
    projectiles: ProjectileEntity[],
    fishes: FishEntity[],
    dt: number,
    width: number,
    height: number
  ): ProjectileEntity[] {
    const active: ProjectileEntity[] = [];
    for (const p of projectiles) {
      p.age += dt;
      if (p.targetFishId !== null) {
        const target = fishes.find((f) => f.id === p.targetFishId && !f.isDying);
        if (target) {
          const desiredAngle = Math.atan2(target.y - p.y, target.x - p.x);
          const speed = Math.hypot(p.vx, p.vy);
          p.angle = desiredAngle;
          p.vx = Math.cos(desiredAngle) * speed;
          p.vy = Math.sin(desiredAngle) * speed;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Ricochet off left/right/top/bottom walls once like classic arcade fishing!
      if (p.age < 2.2 && p.targetFishId === null) {
        if (p.x < 10 && p.vx < 0) {
          p.x = 10;
          p.vx = -p.vx;
          p.angle = Math.atan2(p.vy, p.vx);
        } else if (p.x > width - 10 && p.vx > 0) {
          p.x = width - 10;
          p.vx = -p.vx;
          p.angle = Math.atan2(p.vy, p.vx);
        }
        if (p.y < 10 && p.vy < 0) {
          p.y = 10;
          p.vy = -p.vy;
          p.angle = Math.atan2(p.vy, p.vx);
        } else if (p.y > height - 10 && p.vy > 0) {
          p.y = height - 10;
          p.vy = -p.vy;
          p.angle = Math.atan2(p.vy, p.vx);
        }
      }

      const out = p.age > 3.2 || p.x < -40 || p.x > width + 40 || p.y < -40 || p.y > height + 40;
      if (!out) {
        active.push(p);
      }
    }
    return active;
  }
}

// Small helper declaration inside module for clean slot logic
declare module '../types/game' {
  interface CannonSlotState {
    styleIsHeavy?: () => boolean;
  }
}
