import { calculateCircleHitAccuracy } from './rules';
import { FishEntity, ProjectileEntity } from '../types/game';

export interface HitCandidate {
  fish: FishEntity;
  accuracyRatio: number;
  distance: number;
}

export class CollisionDetectionSystem {
  detectProjectileHit(projectile: ProjectileEntity, fishes: FishEntity[]): HitCandidate | null {
    const bulletRadius = projectile.style === 'crimson_inferno' ? 16 : projectile.style === 'emerald_royal' ? 14 : 11;

    // If locked onto a target fish, prioritize hitting that target when close
    let best: HitCandidate | null = null;
    for (const fish of fishes) {
      if (fish.isDying) continue;

      // For locked shots, ignore non-target fish unless directly overlapping tightly
      if (projectile.targetFishId !== null && fish.id !== projectile.targetFishId) {
        continue;
      }

      const res = calculateCircleHitAccuracy(
        projectile.x,
        projectile.y,
        fish.x,
        fish.y,
        fish.radius * 1.05,
        bulletRadius
      );
      if (res.hit) {
        if (!best || res.distance < best.distance) {
          best = {
            fish,
            accuracyRatio: res.accuracyRatio,
            distance: res.distance,
          };
        }
      }
    }

    return best;
  }

  findFishAtPoint(x: number, y: number, fishes: FishEntity[], pad = 16): FishEntity | null {
    let best: FishEntity | null = null;
    let bestDist = Infinity;
    for (const fish of fishes) {
      if (fish.isDying) continue;
      const d = Math.hypot(x - fish.x, y - fish.y);
      if (d <= fish.radius + pad && d < bestDist) {
        best = fish;
        bestDist = d;
      }
    }
    return best;
  }
}
