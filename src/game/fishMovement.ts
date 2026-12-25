import { FISH_SPECIES, FISH_SPECIES_LIST } from './config';
import { FishEntity, FishSpeciesId, Vec2 } from '../types/game';

function cubicBezier(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function cubicBezierTangent(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  return {
    x:
      3 * u * u * (p1.x - p0.x) +
      6 * u * t * (p2.x - p1.x) +
      3 * t * t * (p3.x - p2.x),
    y:
      3 * u * u * (p1.y - p0.y) +
      6 * u * t * (p2.y - p1.y) +
      3 * t * t * (p3.y - p2.y),
  };
}

export class FishMovementSystem {
  private nextFishId = 1;
  private nextSchoolId = 1;

  pickWeightedSpecies(allowBoss: boolean): FishSpeciesId {
    const pool = FISH_SPECIES_LIST.filter(
      (s) => s.weight > 0 && (allowBoss || s.rarity !== 'boss')
    );
    const totalWeight = pool.reduce((sum, s) => sum + s.weight, 0);
    let r = Math.random() * totalWeight;
    for (const item of pool) {
      r -= item.weight;
      if (r <= 0) return item.id;
    }
    return 'clownfish';
  }

  createFish(
    speciesId: FishSpeciesId,
    width: number,
    height: number,
    options?: {
      fromSide?: 'left' | 'right' | 'bottom';
      yOffset?: number;
      xOffset?: number;
      phaseOffset?: number;
      schoolId?: number;
      insideArena?: boolean;
    }
  ): FishEntity {
    const cfg = FISH_SPECIES[speciesId];
    const id = this.nextFishId++;
    const pad = cfg.baseRadius * 2 + 24;
    const minY = Math.max(95, height * 0.14);
    const maxY = Math.max(minY + 120, height * 0.8);

    const side =
      options?.fromSide ??
      (cfg.movement === 'jelly_pulse' && Math.random() < 0.35
        ? 'bottom'
        : Math.random() < 0.5
        ? 'left'
        : 'right');

    const startY =
      options?.yOffset !== undefined
        ? Math.max(minY, Math.min(maxY, options.yOffset))
        : minY + Math.random() * (maxY - minY);

    let p0: Vec2;
    let p1: Vec2;
    let p2: Vec2;
    let p3: Vec2;
    let facingLeft = side === 'right';

    if (side === 'bottom') {
      const startX = width * (0.16 + Math.random() * 0.68);
      p0 = { x: startX, y: height + pad };
      p1 = { x: startX + (Math.random() - 0.5) * width * 0.3, y: height * 0.65 };
      p2 = { x: startX + (Math.random() - 0.5) * width * 0.35, y: height * 0.32 };
      p3 = { x: startX + (Math.random() - 0.5) * width * 0.28, y: -pad };
      facingLeft = false;
    } else if (side === 'left') {
      const endY = minY + Math.random() * (maxY - minY);
      p0 = { x: -pad, y: startY };
      p1 = { x: width * 0.33, y: Math.max(minY, Math.min(maxY, startY + (Math.random() - 0.5) * 260)) };
      p2 = { x: width * 0.66, y: Math.max(minY, Math.min(maxY, endY + (Math.random() - 0.5) * 260)) };
      p3 = { x: width + pad, y: endY };
      facingLeft = false;
    } else {
      const endY = minY + Math.random() * (maxY - minY);
      p0 = { x: width + pad, y: startY };
      p1 = { x: width * 0.66, y: Math.max(minY, Math.min(maxY, startY + (Math.random() - 0.5) * 260)) };
      p2 = { x: width * 0.33, y: Math.max(minY, Math.min(maxY, endY + (Math.random() - 0.5) * 260)) };
      p3 = { x: -pad, y: endY };
      facingLeft = true;
    }

    const speedVar = 0.88 + Math.random() * 0.26;
    const speed = cfg.baseSpeed * speedVar;
    const approxLen = Math.hypot(p3.x - p0.x, p3.y - p0.y) * 1.15;
    const tDuration = Math.max(5.5, approxLen / Math.max(30, speed));
    const initialT = options?.insideArena ? 0.12 + Math.random() * 0.7 : 0;

    const startPos =
      options?.insideArena
        ? cubicBezier(p0, p1, p2, p3, initialT)
        : { x: p0.x + (options?.xOffset ?? 0), y: p0.y };

    const initTan = cubicBezierTangent(p0, p1, p2, p3, initialT);
    const angle = Math.atan2(initTan.y, initTan.x);

    return {
      id,
      speciesId,
      x: startPos.x,
      y: startPos.y,
      vx: side === 'left' ? speed : side === 'right' ? -speed : 0,
      vy: side === 'bottom' ? -speed : 0,
      angle,
      radius: cfg.baseRadius * (0.94 + Math.random() * 0.14),
      speed,
      phase: options?.phaseOffset ?? Math.random() * Math.PI * 2,
      swimCycle: Math.random() * Math.PI * 2,
      age: 0,
      lifeLimit: tDuration + 10,
      movement: cfg.movement,
      p0,
      p1,
      p2,
      p3,
      t: initialT,
      tDuration,
      burstTimer: 0.8 + Math.random() * 1.6,
      isBursting: true,
      facingLeft,
      hitFlash: 0,
      puffAmount: 0,
      damageTaken: 0,
      hitCount: 0,
      isDying: false,
      deathTimer: 0,
      deathSpin: (Math.random() < 0.5 ? -1 : 1) * 5.2,
      frozenTint: 0,
      schoolId: options?.schoolId ?? 0,
    };
  }

  spawnSchool(speciesId: FishSpeciesId, width: number, height: number, count = 4): FishEntity[] {
    const side = Math.random() < 0.5 ? 'left' : 'right';
    const baseY = height * (0.2 + Math.random() * 0.55);
    const schoolId = this.nextSchoolId++;
    const result: FishEntity[] = [];
    for (let i = 0; i < count; i++) {
      const offsetX = side === 'left' ? -i * 46 : i * 46;
      const offsetY = Math.sin(i * 1.1) * 32 + (Math.random() - 0.5) * 18;
      result.push(
        this.createFish(speciesId, width, height, {
          fromSide: side,
          xOffset: offsetX,
          yOffset: baseY + offsetY,
          phaseOffset: i * 0.65,
          schoolId,
        })
      );
    }
    return result;
  }

  spawnWaveFormation(width: number, height: number): { fishes: FishEntity[]; banner: string } {
    const roll = Math.random();
    const fishes: FishEntity[] = [];
    if (roll < 0.36) {
      fishes.push(...this.spawnSchool('clownfish', width, height, 5));
      fishes.push(...this.spawnSchool('bluetang', width, height, 5));
      return { fishes, banner: 'موجة أسراب المرجان الحقيقية' };
    } else if (roll < 0.72) {
      for (let i = 0; i < 2; i++) {
        fishes.push(
          this.createFish('turtle', width, height, {
            fromSide: i % 2 === 0 ? 'left' : 'right',
            yOffset: height * (0.28 + i * 0.3),
          })
        );
      }
      fishes.push(this.createFish('reefshark', width, height, { fromSide: Math.random() < 0.5 ? 'left' : 'right' }));
      for (let i = 0; i < 3; i++) {
        fishes.push(this.createFish('jellyfish', width, height, { fromSide: 'bottom' }));
      }
      fishes.push(...this.spawnSchool('butterfly', width, height, 4));
      return { fishes, banner: 'موكب السلاحف الملكية والقروش' };
    } else {
      fishes.push(
        this.createFish('dragoncroc', width, height, {
          fromSide: Math.random() < 0.5 ? 'left' : 'right',
          yOffset: height * 0.45,
        })
      );
      fishes.push(this.createFish('octopus', width, height, { fromSide: 'bottom' }));
      fishes.push(...this.spawnSchool('butterfly', width, height, 3));
      return { fishes, banner: 'ظهر التنين البحري الملكي (1M)!' };
    }
  }

  update(
    fishes: FishEntity[],
    simDt: number,
    realDt: number,
    width: number,
    height: number,
    isFrozen: boolean
  ): FishEntity[] {
    const alive: FishEntity[] = [];
    const speedScale = isFrozen ? 0.08 : 1;

    for (const f of fishes) {
      // Real-time visual timers
      if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - realDt);
      if (f.puffAmount > 0) f.puffAmount = Math.max(0, f.puffAmount - realDt * 2.2);
      const targetFreezeTint = isFrozen ? 1 : 0;
      f.frozenTint += (targetFreezeTint - f.frozenTint) * Math.min(1, realDt * 6);

      if (f.isDying) {
        f.deathTimer += realDt;
        f.angle += f.deathSpin * realDt;
        f.y -= 18 * realDt;
        if (f.deathTimer < 0.38) {
          alive.push(f);
        }
        continue;
      }

      const dt = simDt * speedScale;
      f.age += simDt;
      f.swimCycle += dt * (f.movement === 'jelly_pulse' ? 3.2 : 6.2 + f.speed * 0.03);

      let prevX = f.x;
      let prevY = f.y;

      switch (f.movement) {
        case 'school_sine': {
          const stepT = dt / f.tDuration;
          f.t += stepT;
          const base = cubicBezier(f.p0, f.p1, f.p2, f.p3, Math.min(1.05, f.t));
          const wave = Math.sin(f.age * 2.4 + f.phase) * 26;
          f.x = base.x;
          f.y = base.y + wave;
          break;
        }
        case 'jelly_pulse': {
          const pulse = 0.55 + Math.pow(Math.max(0, Math.sin(f.swimCycle)), 2) * 0.95;
          f.t += (dt * pulse) / f.tDuration;
          const base = cubicBezier(f.p0, f.p1, f.p2, f.p3, Math.min(1.05, f.t));
          const drift = Math.sin(f.age * 1.1 + f.phase) * 18;
          f.x = base.x + drift;
          f.y = base.y;
          break;
        }
        case 'seahorse_bob': {
          f.t += dt / f.tDuration;
          const base = cubicBezier(f.p0, f.p1, f.p2, f.p3, Math.min(1.05, f.t));
          f.x = base.x + Math.sin(f.age * 1.5 + f.phase) * 10;
          f.y = base.y + Math.sin(f.age * 3.1 + f.phase) * 16;
          break;
        }
        case 'dart_pause': {
          f.burstTimer -= dt;
          if (f.burstTimer <= 0) {
            f.isBursting = !f.isBursting;
            f.burstTimer = f.isBursting ? 1.1 + Math.random() * 1.2 : 0.45 + Math.random() * 0.45;
          }
          const mult = f.isBursting ? 1.35 : 0.25;
          f.t += (dt * mult) / f.tDuration;
          const base = cubicBezier(f.p0, f.p1, f.p2, f.p3, Math.min(1.05, f.t));
          f.x = base.x;
          f.y = base.y + Math.sin(f.age * 1.9 + f.phase) * 10;
          break;
        }
        case 'bezier_glide':
        case 'boss_sweep':
        default: {
          f.t += dt / f.tDuration;
          const base = cubicBezier(f.p0, f.p1, f.p2, f.p3, Math.min(1.05, f.t));
          f.x = base.x;
          f.y = base.y + Math.sin(f.age * 1.4 + f.phase) * (f.movement === 'boss_sweep' ? 14 : 8);
          break;
        }
      }

      if (dt > 0.0001) {
        const dx = f.x - prevX;
        const dy = f.y - prevY;
        const moveDist = Math.hypot(dx, dy);
        if (moveDist > 0.15) {
          f.vx = dx / dt;
          f.vy = dy / dt;
          const targetAngle = Math.atan2(dy, dx);
          if (f.movement === 'seahorse_bob' || f.movement === 'jelly_pulse') {
            f.facingLeft = f.vx < 0;
            f.angle = Math.max(-0.28, Math.min(0.28, f.vx * 0.0025));
          } else {
            // Smooth heading interpolation
            let diff = targetAngle - f.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            f.angle += diff * Math.min(1, realDt * 8);
            f.facingLeft = Math.abs(f.angle) > Math.PI / 2;
          }
        }
      }

      const margin = f.radius * 3.5 + 80;
      const outOfBounds =
        f.t >= 1.03 ||
        f.age > f.lifeLimit ||
        f.x < -margin ||
        f.x > width + margin ||
        f.y < -margin ||
        f.y > height + margin;

      if (!outOfBounds) {
        alive.push(f);
      }
    }

    return alive;
  }
}
