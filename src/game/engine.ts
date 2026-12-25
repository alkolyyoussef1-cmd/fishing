import {
  BOSS_DYNAMIC_COOLDOWN_SEC,
  EMPEROR_SHARK_MAX_SEC,
  EMPEROR_SHARK_MIN_SEC,
  FISH_SPECIES,
  FREEZE_DURATION_SEC,
  FREEZE_PACK_CHARGES,
  FREEZE_PACK_COST,
  LEVIATHAN_MAX_INTERVAL_SEC,
  LEVIATHAN_MIN_INTERVAL_SEC,
  RIVAL_PROFILES,
} from './config';
import { getTierConfig, shouldTriggerDynamicBoss } from './rules';
import { FishMovementSystem } from './fishMovement';
import { CollisionDetectionSystem } from './collisionDetection';
import { ShootingSystem } from './shootingSystem';
import { CatchRewardsSystem } from './catchRewards';
import { AudioEffectsService } from './audioEffects';
import { OceanRenderer } from './renderer';
import { DemoWalletService } from '../services/demoWallet';
import { UserProfileService } from '../services/userProfile';
import { GameSettingsService } from '../services/gameSettings';
import { TomoxIntegrationAPI } from '../services/tomoxApi';
import {
  CannonSlotState,
  CoinFlightEntity,
  FishEntity,
  FloatingTextEntity,
  GameScreenState,
  HudSnapshot,
  NetBurstEntity,
  PooledParticle,
  ProjectileEntity,
  SessionStats,
  TickerRewardItem,
  Vec2,
} from '../types/game';

const PARTICLE_POOL_SIZE = 220;

export class FishingGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastFrameTime = 0;
  private totalTime = 0;
  private lastHudEmit = 0;

  // Core Subsystems
  private movement = new FishMovementSystem();
  private collision = new CollisionDetectionSystem();
  private shooting = new ShootingSystem();
  private rewards = new CatchRewardsSystem();
  private renderer = new OceanRenderer();
  public audio = new AudioEffectsService();

  // Services
  public wallet: DemoWalletService;
  public profile: UserProfileService;
  public settings: GameSettingsService;
  public tomox: TomoxIntegrationAPI;

  // Game State
  private screen: GameScreenState = 'title';
  private fishes: FishEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private netBursts: NetBurstEntity[] = [];
  private coins: CoinFlightEntity[] = [];
  private floatingTexts: FloatingTextEntity[] = [];
  private particles: PooledParticle[] = [];
  private particleCursor = 0;
  private cannons: CannonSlotState[] = [];
  private cannonPositions: Vec2[] = [];
  private ticker: TickerRewardItem[] = [];

  private hitstopTimer = 0;
  private trauma = 0;
  private waveTimer = 22;
  private spawnTimer = 0.6;
  private leviathanTimerSec = LEVIATHAN_MIN_INTERVAL_SEC; // 6 minutes (360s)
  private emperorSharkTimerSec = EMPEROR_SHARK_MIN_SEC; // 2.5 minutes (150s)
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private bigCatchBanner: HudSnapshot['bigCatchBanner'] = null;
  private bigCatchTimer = 0;

  // Controls
  private pointerDown = false;
  private pointerPos: Vec2 | null = null;
  private autoFire = false;
  private lockMode = false;
  private lockedFishId: number | null = null;
  private freezeRemainingSec = 0;
  private freezeCharges = 2; // Start with 2 free demo freeze charges so player can try immediately!

  private sessionStartMs = Date.now();
  private sessionStartBalance = 16000000;
  private consecutiveMisses = 0;
  private secondsSinceLastPlayerShot = 0;
  private bossDynamicCooldownSec = 20; // short initial grace period before dynamic triggers engage
  private elapsedSinceLastLeviathanSec = 0;
  private elapsedSinceLastSharkSec = 0;
  private lastBossEarnedSnapshot = 0;
  private lastBossSpentSnapshot = 0;
  private recentShotTimesSec: number[] = [];
  private elapsedPlaySec = 0;
  private session: SessionStats = {
    shots: 0,
    hits: 0,
    catches: 0,
    earned: 0,
    spent: 0,
    biggestCatch: 0,
    biggestSpeciesId: null,
    durationSec: 0,
  };

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onLowBalance: () => void;
  private unsubscribers: (() => void)[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    services: {
      wallet: DemoWalletService;
      profile: UserProfileService;
      settings: GameSettingsService;
      tomox: TomoxIntegrationAPI;
    },
    callbacks: {
      onHudUpdate: (snapshot: HudSnapshot) => void;
      onLowBalance: () => void;
    }
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.wallet = services.wallet;
    this.profile = services.profile;
    this.settings = services.settings;
    this.tomox = services.tomox;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onLowBalance = callbacks.onLowBalance;

    // Pre-allocate zero-GC pooled particles
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        age: 0,
        duration: 0.5,
        color: '#ffffff',
        alpha: 1,
        kind: 'spark',
      });
    }

    const s = this.settings.getSettings();
    this.audio.setPreferences(s.sfxEnabled, s.musicEnabled);

    this.initCannons();
    this.bindEvents();
    this.handleResize();
    this.seedInitialFish();
    this.mirrorBodyState();

    this.sessionStartBalance = Math.max(1, this.wallet.getState().balance);

    this.unsubscribers.push(
      this.settings.subscribe((next) => {
        this.audio.setPreferences(next.sfxEnabled, next.musicEnabled);
        this.syncRivalVisibility(next.rivalsEnabled);
        this.emitHud(true);
      }),
      this.wallet.subscribe(() => this.emitHud(true)),
      this.profile.subscribe((prof) => {
        if (this.cannons[0]) {
          this.cannons[0].label = prof.displayName;
          this.cannons[0].playerId = prof.playerId;
          const colors = ['#f59e0b', '#38bdf8', '#22c55e', '#a855f7', '#fb7185', '#14b8a6'];
          this.cannons[0].avatarColor = colors[prof.avatarIndex % colors.length];
        }
        this.emitHud(true);
      })
    );

    // Support ?autostart=1 for testing/embedded launch (no AudioContext unlock before gesture)
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      this.startGame(false);
    } else {
      this.emitHud(true);
    }

    this.lastFrameTime = performance.now();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  private initCannons(): void {
    const rivalsOn = this.settings.getSettings().rivalsEnabled;
    const prof = this.profile.getProfile();
    const avatarColors = ['#f59e0b', '#38bdf8', '#22c55e', '#a855f7', '#fb7185', '#14b8a6'];
    const oppositeRival = RIVAL_PROFILES[0]; // Dummy opposite seat (ready for real TOMOX player sync)

    this.cannons = [
      {
        slotIndex: 0,
        playerId: prof.playerId,
        label: prof.displayName,
        isPlayer: true,
        active: true,
        angle: -Math.PI / 2,
        recoil: 0,
        muzzleFlash: 0,
        tierIndex: 2, // Start at iconic 200 cannon
        fireCooldown: 0,
        aiRetargetTimer: 0,
        aiTargetFishId: null,
        score: 0,
        avatarColor: avatarColors[prof.avatarIndex % avatarColors.length],
      },
      {
        slotIndex: 1,
        playerId: oppositeRival.playerId,
        label: oppositeRival.displayName,
        isPlayer: false,
        active: rivalsOn,
        angle: Math.PI / 2, // Facing straight down across the sea toward you!
        recoil: 0,
        muzzleFlash: 0,
        tierIndex: 3, // Sleek Twin Sapphire turret opposite you
        fireCooldown: 0.7 + Math.random() * 0.6,
        aiRetargetTimer: 0.9 + Math.random() * 1.1,
        aiTargetFishId: null,
        score: 0,
        avatarColor: oppositeRival.avatarColor,
      },
    ];
  }

  private syncRivalVisibility(enabled: boolean): void {
    for (const c of this.cannons) {
      if (!c.isPlayer) c.active = enabled;
    }
  }

  private seedInitialFish(): void {
    this.fishes = [];
    // Immediate vibrant underwater cast showing REAL animated sprites from the ladder (200 .. 1M)!
    // Note: 5M Emperor Shark arrives every 2.5-3.5m & 10M Leviathan arrives every 6-7.5m.
    const starters: Array<{ id: keyof typeof FISH_SPECIES; count: number }> = [
      { id: 'clownfish', count: 4 },
      { id: 'bluetang', count: 4 },
      { id: 'butterfly', count: 3 },
      { id: 'purplepuffer', count: 2 },
      { id: 'goldpuffer', count: 2 },
      { id: 'seahorse', count: 2 },
      { id: 'jellyfish', count: 2 },
      { id: 'starfish', count: 1 },
      { id: 'spikefish', count: 1 },
      { id: 'reefshark', count: 1 },
      { id: 'turtle', count: 2 },
      { id: 'octopus', count: 1 },
      { id: 'dragoncroc', count: 1 },
    ];
    for (const s of starters) {
      for (let i = 0; i < s.count; i++) {
        this.fishes.push(
          this.movement.createFish(s.id, this.width, this.height, { insideArena: true })
        );
      }
    }
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(400, Math.floor(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.cannonPositions = [0, 1, 2, 3].map((i) =>
      this.shooting.getCannonPosition(i, this.width, this.height)
    );
  };

  private screenToWorld(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  private onPointerDown = (ev: PointerEvent): void => {
    if (this.screen !== 'playing') return;
    this.audio.unlock();
    const pt = this.screenToWorld(ev.clientX, ev.clientY);
    this.pointerPos = pt;
    this.pointerDown = true;

    const clickedFish = this.collision.findFishAtPoint(pt.x, pt.y, this.fishes, 18);
    if (this.lockMode && clickedFish) {
      this.lockedFishId = clickedFish.id;
    } else if (!this.lockMode) {
      this.lockedFishId = clickedFish ? clickedFish.id : null;
    }

    const playerCannon = this.cannons[0];
    const origin = this.cannonPositions[0];
    if (playerCannon && origin) {
      this.shooting.aimAt(playerCannon, origin, pt.x, pt.y);
      this.tryPlayerShoot();
    }
  };

  private onPointerMove = (ev: PointerEvent): void => {
    const pt = this.screenToWorld(ev.clientX, ev.clientY);
    this.pointerPos = pt;
    if (this.screen === 'playing' && this.cannons[0] && this.cannonPositions[0]) {
      this.shooting.aimAt(this.cannons[0], this.cannonPositions[0], pt.x, pt.y);
    }
  };

  private onPointerUp = (): void => {
    this.pointerDown = false;
  };

  private onWindowBlur = (): void => {
    this.pointerDown = false;
  };

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onWindowBlur);

    this.resizeObserver = new ResizeObserver(this.handleResize);
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public dispose(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    this.resizeObserver?.disconnect();
    this.audio.dispose();
    this.unsubscribers.forEach((u) => u());
  }

  private mirrorBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.screen;
    }
  }

  public startGame(fromGesture = true): void {
    if (fromGesture) {
      this.audio.unlock();
      this.audio.playButton();
    }
    this.screen = 'playing';
    this.sessionStartMs = Date.now();
    this.pointerDown = false;
    this.mirrorBodyState();
    this.tomox.emitEvent('SESSION_START', this.profile.getProfile().playerId, {
      balance: this.wallet.getState().balance,
      tierCost: getTierConfig(this.cannons[0].tierIndex).cost,
    });
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.pointerDown = false;
    this.mirrorBodyState();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.pointerDown = false;
    this.mirrorBodyState();
    this.emitHud(true);
  }

  public endSession(): void {
    this.screen = 'gameover';
    this.autoFire = false;
    this.pointerDown = false;
    this.session.durationSec = Math.max(1, Math.round((Date.now() - this.sessionStartMs) / 1000));
    this.mirrorBodyState();
    this.tomox.emitEvent('SESSION_END', this.profile.getProfile().playerId, {
      ...this.session,
      finalBalance: this.wallet.getState().balance,
    });
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.screen = 'title';
    this.autoFire = false;
    this.pointerDown = false;
    this.mirrorBodyState();
    this.emitHud(true);
  }

  public adjustCannonTier(delta: number): void {
    this.audio.unlock();
    this.audio.playButton();
    const player = this.cannons[0];
    if (!player) return;
    player.tierIndex = Math.max(0, Math.min(9, player.tierIndex + delta));
    this.emitHud(true);
  }

  public setAutoFire(enabled: boolean): void {
    this.audio.unlock();
    this.audio.playButton();
    this.autoFire = enabled;
    this.emitHud(true);
  }

  public setLockMode(enabled: boolean): void {
    this.audio.unlock();
    this.audio.playButton();
    this.lockMode = enabled;
    if (!enabled) this.lockedFishId = null;
    this.emitHud(true);
  }

  public activateFreeze(): boolean {
    this.audio.unlock();
    if (this.freezeRemainingSec > 0) return false;
    if (this.freezeCharges <= 0) {
      return false;
    }
    this.freezeCharges -= 1;
    this.freezeRemainingSec = FREEZE_DURATION_SEC;
    this.audio.playFreeze();
    this.spawnBurstParticles(this.width * 0.5, this.height * 0.5, 24, '#bae6fd', 'frost');
    this.tomox.emitEvent('SKILL_USED', this.profile.getProfile().playerId, {
      skill: 'freeze',
      durationSec: FREEZE_DURATION_SEC,
      chargesLeft: this.freezeCharges,
    });
    this.emitHud(true);
    return true;
  }

  public buyFreezePack(): boolean {
    this.audio.unlock();
    const ok = this.wallet.purchaseFreezePack();
    if (!ok) return false;
    this.freezeCharges += FREEZE_PACK_CHARGES;
    this.audio.playCatch(false);
    this.emitHud(true);
    return true;
  }

  public triggerTestReset(): void {
    this.wallet.resetBalance();
    this.session = {
      shots: 0,
      hits: 0,
      catches: 0,
      earned: 0,
      spent: 0,
      biggestCatch: 0,
      biggestSpeciesId: null,
      durationSec: 0,
    };
    this.cannons[0].score = 0;
    this.emitHud(true);
  }

  private tryPlayerShoot(): void {
    const player = this.cannons[0];
    const origin = this.cannonPositions[0];
    if (!player || !origin || player.fireCooldown > 0) return;

    const tier = getTierConfig(player.tierIndex);
    if (!this.wallet.spendShot(tier.cost)) {
      this.autoFire = false;
      this.pointerDown = false;
      this.onLowBalance();
      this.emitHud(true);
      return;
    }

    this.session.shots += 1;
    this.session.spent += tier.cost;
    this.secondsSinceLastPlayerShot = 0;
    this.recentShotTimesSec.push(this.elapsedPlaySec);
    if (this.recentShotTimesSec.length > 120) {
      this.recentShotTimesSec.shift();
    }
    this.audio.playShot(tier.style);

    const targetId =
      this.lockedFishId !== null && this.fishes.some((f) => f.id === this.lockedFishId && !f.isDying)
        ? this.lockedFishId
        : null;

    const bolts = this.shooting.fireFromSlot(player, origin, targetId);
    this.projectiles.push(...bolts);
    this.spawnBurstParticles(
      origin.x + Math.cos(player.angle) * 44,
      origin.y + Math.sin(player.angle) * 44,
      5,
      tier.accentColor,
      tier.style === 'crimson_inferno' ? 'ember' : 'spark'
    );
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: PooledParticle['kind']
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const a = Math.random() * Math.PI * 2;
      const speed = kind === 'bubble' ? 25 + Math.random() * 55 : 70 + Math.random() * 190;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * speed;
      p.vy = Math.sin(a) * speed - (kind === 'bubble' ? 35 : 0);
      p.size = kind === 'bubble' ? 3 + Math.random() * 4 : 2.5 + Math.random() * 4.2;
      p.age = 0;
      p.duration = 0.28 + Math.random() * 0.36;
      p.color = color;
      p.alpha = 0.92;
      p.kind = kind;
    }
  }

  private loop = (now: number): void => {
    const rawDt = Math.max(0, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const realDt = Math.min(0.05, rawDt);

    if (this.screen !== 'paused') {
      this.update(realDt);
    }
    this.draw(realDt);

    if (now - this.lastHudEmit > 110) {
      this.emitHud(false);
      this.lastHudEmit = now;
    }

    this.rafId = window.requestAnimationFrame(this.loop);
  };

  private update(realDt: number): void {
    this.totalTime += realDt;

    // Trauma shake decay
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - realDt * 2.2);
    }

    // Banner timers
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= realDt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }
    if (this.bigCatchTimer > 0) {
      this.bigCatchTimer -= realDt;
      if (this.bigCatchTimer <= 0) this.bigCatchBanner = null;
    }

    // Freeze countdown
    if (this.freezeRemainingSec > 0) {
      this.freezeRemainingSec = Math.max(0, this.freezeRemainingSec - realDt);
    }
    const isFrozen = this.freezeRemainingSec > 0;

    // Sim-level hitstop freeze frame for heavy boss catches
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - realDt);
      this.updateParticles(realDt);
      return;
    }

    const simDt = realDt;

    // Update cannon cooldowns & recoil
    for (const c of this.cannons) {
      if (c.fireCooldown > 0) c.fireCooldown = Math.max(0, c.fireCooldown - realDt);
      if (c.recoil > 0) c.recoil = Math.max(0, c.recoil - realDt * 6.5);
      if (c.muzzleFlash > 0) c.muzzleFlash = Math.max(0, c.muzzleFlash - realDt);
    }

    // Maintain lively fish population
    if (!isFrozen) {
      this.spawnTimer -= simDt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = this.fishes.length < 18 ? 0.55 : 1.05;
        if (this.fishes.length < 28) {
          const bossCount = this.fishes.filter((f) => FISH_SPECIES[f.speciesId].rarity === 'boss').length;
          const speciesId = this.movement.pickWeightedSpecies(bossCount < 2);
          const cfg = FISH_SPECIES[speciesId];
          if (cfg.movement === 'school_sine' && Math.random() < 0.65) {
            this.fishes.push(...this.movement.spawnSchool(speciesId, this.width, this.height, 4));
          } else {
            this.fishes.push(this.movement.createFish(speciesId, this.width, this.height));
          }
        }
      }

      // Dynamic activity & cooldown tracking (used for smart loss / low-activity boss spawns)
      this.elapsedPlaySec += simDt;
      this.secondsSinceLastPlayerShot += simDt;
      this.elapsedSinceLastLeviathanSec += simDt;
      this.elapsedSinceLastSharkSec += simDt;
      if (this.bossDynamicCooldownSec > 0) {
        this.bossDynamicCooldownSec = Math.max(0, this.bossDynamicCooldownSec - simDt);
      }
      const cutoff = this.elapsedPlaySec - 60;
      while (this.recentShotTimesSec.length > 0 && this.recentShotTimesSec[0] < cutoff) {
        this.recentShotTimesSec.shift();
      }
      const recentShotsPerMin = this.recentShotTimesSec.length;
      const netLossSinceLastBoss = Math.max(
        0,
        this.session.spent -
          this.lastBossSpentSnapshot -
          (this.session.earned - this.lastBossEarnedSnapshot)
      );
      const activeHumanPlayers = 1; // standalone mode — becomes live room count when TOMOX syncs

      // Dynamic + periodic 10M Colossal Golden Whale Leviathan
      const hasLeviathan = this.fishes.some((f) => f.speciesId === 'goldboss' && !f.isDying);
      if (!hasLeviathan) {
        this.leviathanTimerSec -= simDt;
        const leviReason = shouldTriggerDynamicBoss({
          hasActiveBoss: hasLeviathan,
          timerRemainingSec: this.leviathanTimerSec,
          cooldownRemainingSec: this.bossDynamicCooldownSec,
          consecutiveMisses: this.consecutiveMisses,
          netLossSinceLastBoss,
          idleSec: this.secondsSinceLastPlayerShot,
          activePlayers: activeHumanPlayers,
          recentShotsPerMin,
          elapsedSinceLastBossSec: this.elapsedSinceLastLeviathanSec,
        });
        if (leviReason) {
          this.leviathanTimerSec =
            LEVIATHAN_MIN_INTERVAL_SEC +
            Math.random() * (LEVIATHAN_MAX_INTERVAL_SEC - LEVIATHAN_MIN_INTERVAL_SEC);
          this.bossDynamicCooldownSec = BOSS_DYNAMIC_COOLDOWN_SEC;
          this.elapsedSinceLastLeviathanSec = 0;
          this.lastBossEarnedSnapshot = this.session.earned;
          this.lastBossSpentSnapshot = this.session.spent;
          const boss = this.movement.createFish('goldboss', this.width, this.height, {
            fromSide: Math.random() < 0.5 ? 'left' : 'right',
            yOffset: this.height * 0.44,
          });
          this.fishes.push(boss);
          this.trauma = Math.min(1, this.trauma + 0.42);
          if (this.screen === 'playing') {
            this.waveBanner =
              leviReason === 'loss'
                ? 'ظهر ملك المحيط (10,000,000) — فرصة لتعويض الخسارة!'
                : leviReason === 'low_activity'
                ? 'هدوء في البحر... ظهر ملك المحيط (10,000,000)!'
                : 'ظهر ملك المحيط الأسطوري (10,000,000)!';
            this.waveBannerTimer = 4.6;
          }
        }
      }

      // Dynamic + periodic 5M Emperor Shark
      const hasEmperor = this.fishes.some((f) => f.speciesId === 'shark' && !f.isDying);
      if (!hasEmperor) {
        this.emperorSharkTimerSec -= simDt;
        const sharkReason = shouldTriggerDynamicBoss({
          hasActiveBoss: hasEmperor,
          timerRemainingSec: this.emperorSharkTimerSec,
          cooldownRemainingSec: this.bossDynamicCooldownSec,
          consecutiveMisses: this.consecutiveMisses,
          netLossSinceLastBoss,
          idleSec: this.secondsSinceLastPlayerShot,
          activePlayers: activeHumanPlayers,
          recentShotsPerMin,
          elapsedSinceLastBossSec: this.elapsedSinceLastSharkSec,
          lossStreakThreshold: 5,
          netLossThreshold: 60000,
          idleThresholdSec: 14,
        });
        if (sharkReason) {
          this.emperorSharkTimerSec =
            EMPEROR_SHARK_MIN_SEC + Math.random() * (EMPEROR_SHARK_MAX_SEC - EMPEROR_SHARK_MIN_SEC);
          this.bossDynamicCooldownSec = Math.max(this.bossDynamicCooldownSec, 28);
          this.elapsedSinceLastSharkSec = 0;
          const emperor = this.movement.createFish('shark', this.width, this.height, {
            fromSide: Math.random() < 0.5 ? 'left' : 'right',
            yOffset: this.height * 0.42,
          });
          this.fishes.push(emperor);
          if (this.screen === 'playing') {
            this.waveBanner =
              sharkReason === 'loss'
                ? 'ظهر القرش الإمبراطوري (5,000,000) لتعويض الخسارة!'
                : sharkReason === 'low_activity'
                ? 'هدوء في الغرفة... ظهر القرش الإمبراطوري (5,000,000)!'
                : 'ظهر القرش الإمبراطوري (5,000,000)!';
            this.waveBannerTimer = 4.0;
          }
        }
      }

      // Dynamic Wave Formation every ~24s
      this.waveTimer -= simDt;
      if (this.waveTimer <= 0) {
        this.waveTimer = 24 + Math.random() * 10;
        const wave = this.movement.spawnWaveFormation(this.width, this.height);
        this.fishes.push(...wave.fishes);
        if (this.screen === 'playing') {
          this.waveBanner = wave.banner;
          this.waveBannerTimer = 3.2;
        }
      }
    }

    // Update Fish Movement
    this.fishes = this.movement.update(
      this.fishes,
      simDt,
      realDt,
      this.width,
      this.height,
      isFrozen
    );

    // Clear invalid target lock
    if (this.lockedFishId !== null && !this.fishes.some((f) => f.id === this.lockedFishId && !f.isDying)) {
      this.lockedFishId = null;
    }

    // Player continuous or auto fire
    if (this.screen === 'playing') {
      if (this.autoFire) {
        let target = this.fishes.find((f) => f.id === this.lockedFishId && !f.isDying) ?? null;
        if (!target) {
          target = this.shooting.pickAutoTarget(
            this.fishes,
            this.width,
            this.height,
            this.settings.getSettings().autoLockBoss
          );
          this.lockedFishId = target ? target.id : null;
        }
        if (target && this.cannonPositions[0]) {
          this.shooting.aimAt(this.cannons[0], this.cannonPositions[0], target.x, target.y);
          this.tryPlayerShoot();
        }
      } else if (this.pointerDown) {
        this.tryPlayerShoot();
      }
    }

    // AI Rival Demo Cannons (active during both Title screen showcase and Playing mode!)
    for (const c of this.cannons) {
      if (c.isPlayer || !c.active) continue;
      const origin = this.cannonPositions[c.slotIndex];
      if (!origin) continue;
      c.aiRetargetTimer -= realDt;
      if (c.aiRetargetTimer <= 0 || !this.fishes.some((f) => f.id === c.aiTargetFishId && !f.isDying)) {
        const picked = this.shooting.pickAutoTarget(this.fishes, this.width, this.height, false);
        c.aiTargetFishId = picked ? picked.id : null;
        c.aiRetargetTimer = 1.4 + Math.random() * 1.6;
      }
      const target = this.fishes.find((f) => f.id === c.aiTargetFishId && !f.isDying);
      if (target) {
        this.shooting.aimAt(c, origin, target.x, target.y);
        if (c.fireCooldown <= 0 && this.projectiles.length < 18) {
          const bolts = this.shooting.fireFromSlot(c, origin, null);
          this.projectiles.push(...bolts);
        }
      }
    }

    // Update Projectiles & Check Collisions
    this.projectiles = this.shooting.updateProjectiles(
      this.projectiles,
      this.fishes,
      simDt,
      this.width,
      this.height
    );

    const remainingProjectiles: ProjectileEntity[] = [];
    for (const p of this.projectiles) {
      const hit = this.collision.detectProjectileHit(p, this.fishes);
      if (!hit) {
        remainingProjectiles.push(p);
        continue;
      }

      const ownerCannon = this.cannons[p.ownerSlot];
      const walletTarget = this.getWalletScreenPos(p.ownerSlot);
      const outcome = this.rewards.resolveHit(
        p,
        hit.fish,
        hit.accuracyRatio,
        isFrozen,
        walletTarget,
        ownerCannon?.label ?? 'لاعب',
        p.isPlayer
          ? {
              balance: this.wallet.getState().balance,
              sessionStartBalance: this.sessionStartBalance,
              consecutiveMisses: this.consecutiveMisses,
              sessionEarned: this.session.earned,
              sessionSpent: this.session.spent,
            }
          : undefined
      );

      this.netBursts.push(outcome.netBurst);
      this.spawnBurstParticles(
        p.x,
        p.y,
        outcome.caught ? 16 : 6,
        outcome.caught ? '#fde047' : '#7dd3fc',
        outcome.caught ? 'spark' : 'bubble'
      );

      if (p.isPlayer && !outcome.caught) {
        this.consecutiveMisses += 1;
        this.audio.playNetHit();
        this.session.hits += 1;
        this.wallet.recordHitOnly();
        this.profile.addXp(outcome.xpGain);
      }

      if (outcome.caught) {
        if (p.isPlayer) {
          this.consecutiveMisses = 0;
        }
        const species = FISH_SPECIES[hit.fish.speciesId];
        const isBig = species.rarity === 'boss' || species.rarity === 'epic';

        this.coins.push(...outcome.coins);
        if (outcome.floatingText) this.floatingTexts.push(outcome.floatingText);
        if (outcome.tickerItem) {
          this.ticker = [outcome.tickerItem, ...this.ticker.slice(0, 14)];
        }
        if (ownerCannon) ownerCannon.score += outcome.reward;

        if (p.isPlayer) {
          this.session.hits += 1;
          this.session.catches += 1;
          this.session.earned += outcome.reward;
          if (outcome.reward > this.session.biggestCatch) {
            this.session.biggestCatch = outcome.reward;
            this.session.biggestSpeciesId = hit.fish.speciesId;
          }

          this.wallet.recordCatch(
            hit.fish.speciesId,
            p.cost,
            outcome.reward,
            outcome.isCritical,
            outcome.accuracy
          );
          this.profile.addXp(outcome.xpGain);
          this.audio.playCatch(isBig);

          this.tomox.emitEvent('FISH_CAUGHT', this.profile.getProfile().playerId, {
            speciesId: hit.fish.speciesId,
            reward: outcome.reward,
            cannonCost: p.cost,
            isCritical: outcome.isCritical,
            newBalance: this.wallet.getState().balance,
          });

          if (isBig) {
            this.hitstopTimer = 0.055;
            this.trauma = Math.min(1, this.trauma + 0.55);
            this.bigCatchBanner = {
              speciesId: hit.fish.speciesId,
              nameAr: species.nameAr,
              reward: outcome.reward,
              timestamp: Date.now(),
            };
            this.bigCatchTimer = 2.6;
          } else {
            this.trauma = Math.min(1, this.trauma + 0.14);
          }
        }
      }
    }
    this.projectiles = remainingProjectiles;

    // Update Net Bursts
    this.netBursts = this.netBursts.filter((n) => {
      n.age += realDt;
      return n.age < n.duration;
    });

    // Update Flying Coins (quadratic Bezier arc toward wallet)
    this.coins = this.coins.filter((c) => {
      c.age += realDt;
      if (c.age < c.delay) return true;
      const t = Math.min(1, (c.age - c.delay) / c.duration);
      const u = 1 - t;
      c.x = u * u * c.startX + 2 * u * t * c.ctrlX + t * t * c.targetX;
      c.y = u * u * c.startY + 2 * u * t * c.ctrlY + t * t * c.targetY;
      return t < 1;
    });

    // Update Floating Reward Texts
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.age += realDt;
      ft.y += ft.vy * realDt;
      ft.vy *= 0.96;
      return ft.age < ft.duration;
    });

    this.updateParticles(realDt);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.duration) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.95;
      p.vy *= 0.95;
    }
  }

  private getWalletScreenPos(slotIndex: number): Vec2 {
    if (slotIndex === 0) {
      // RTL bottom-right wallet coin stack!
      return { x: this.width - Math.max(92, this.width * 0.08), y: this.height - 44 };
    }
    return this.cannonPositions[slotIndex] ?? { x: this.width * 0.5, y: 110 };
  }

  private draw(dt: number): void {
    const shakePow = this.trauma * this.trauma;
    const shakeX = shakePow > 0.001 ? (Math.random() - 0.5) * 14 * shakePow : 0;
    const shakeY = shakePow > 0.001 ? (Math.random() - 0.5) * 14 * shakePow : 0;

    this.renderer.render(
      this.ctx,
      {
        width: this.width,
        height: this.height,
        time: this.totalTime,
        shakeX,
        shakeY,
        fishes: this.fishes,
        projectiles: this.projectiles,
        netBursts: this.netBursts,
        coins: this.coins,
        floatingTexts: this.floatingTexts,
        particles: this.particles,
        cannons: this.cannons,
        cannonPositions: this.cannonPositions,
        lockedFishId: this.screen === 'playing' ? this.lockedFishId : null,
        pointerPos: this.pointerPos,
        showSightline: this.screen === 'playing' && !this.autoFire,
        isFrozen: this.freezeRemainingSec > 0,
        freezeRemainingSec: this.freezeRemainingSec,
        highQuality: this.settings.getSettings().highQuality,
      },
      dt
    );
  }

  private emitHud(force: boolean): void {
    if (!force && !this.onHudUpdate) return;
    const playerCannon = this.cannons[0];
    const lockedFish = this.lockedFishId
      ? this.fishes.find((f) => f.id === this.lockedFishId && !f.isDying)
      : null;

    // Surface active rare Boss struggle HP (priority: 10M Leviathan > 5M Shark > 1M Dragon)
    const activeBoss =
      this.fishes.find((f) => f.speciesId === 'goldboss' && !f.isDying) ??
      this.fishes.find((f) => f.speciesId === 'shark' && !f.isDying) ??
      null;
    const activeBossStatus = activeBoss
      ? {
          speciesId: activeBoss.speciesId,
          nameAr: FISH_SPECIES[activeBoss.speciesId].nameAr,
          reward: FISH_SPECIES[activeBoss.speciesId].fixedReward,
          hpRatio: Math.max(
            0.03,
            1 - Math.min(0.97, activeBoss.hitCount / Math.max(1, FISH_SPECIES[activeBoss.speciesId].hpUnits))
          ),
        }
      : null;

    this.onHudUpdate({
      screen: this.screen,
      balance: this.wallet.getState().balance,
      tierIndex: playerCannon?.tierIndex ?? 2,
      tierCost: getTierConfig(playerCannon?.tierIndex ?? 2).cost,
      autoFire: this.autoFire,
      lockMode: this.lockMode,
      lockedFishSpecies: lockedFish?.speciesId ?? null,
      freezeRemainingSec: this.freezeRemainingSec,
      freezeCharges: this.freezeCharges,
      freezeCost: FREEZE_PACK_COST,
      leviathanCountdownSec: Math.max(0, Math.ceil(this.leviathanTimerSec)),
      activeBossStatus,
      waveBanner: this.waveBanner,
      bigCatchBanner: this.bigCatchBanner,
      ticker: this.ticker,
      level: this.profile.getProfile().level,
      xpProgress: this.profile.getXpProgress(),
      rivalScores: this.cannons
        .filter((c) => !c.isPlayer)
        .map((c) => ({
          slot: c.slotIndex,
          label: c.label,
          score: c.score,
          active: c.active,
          tierIndex: c.tierIndex,
        })),
      session: {
        ...this.session,
        durationSec: Math.max(0, Math.round((Date.now() - this.sessionStartMs) / 1000)),
      },
    });
  }
}
