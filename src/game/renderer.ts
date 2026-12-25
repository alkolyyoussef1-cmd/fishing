import { FISH_SPECIES } from './config';
import { formatCompactNumber, getTierConfig } from './rules';
import { LoadedFishSprite, sharedSpriteManager } from './spriteManager';
import {
  CannonSlotState,
  CannonStyleId,
  CoinFlightEntity,
  FishEntity,
  FloatingTextEntity,
  NetBurstEntity,
  PooledParticle,
  ProjectileEntity,
  Vec2,
} from '../types/game';

interface AmbientBubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  wobblePhase: number;
  wobbleAmp: number;
  alpha: number;
}

export interface RenderFrameState {
  width: number;
  height: number;
  time: number;
  shakeX: number;
  shakeY: number;
  fishes: FishEntity[];
  projectiles: ProjectileEntity[];
  netBursts: NetBurstEntity[];
  coins: CoinFlightEntity[];
  floatingTexts: FloatingTextEntity[];
  particles: PooledParticle[];
  cannons: CannonSlotState[];
  cannonPositions: Vec2[];
  lockedFishId: number | null;
  pointerPos: Vec2 | null;
  showSightline: boolean;
  isFrozen: boolean;
  freezeRemainingSec: number;
  highQuality: boolean;
}

export class OceanRenderer {
  private bubbles: AmbientBubble[] = [];
  private bgCanvas: HTMLCanvasElement | null = null;
  private freezeCanvas: HTMLCanvasElement | null = null;
  private bgWidth = 0;
  private bgHeight = 0;
  private spriteManager = sharedSpriteManager;

  constructor() {
    this.spriteManager.loadAll();
    for (let i = 0; i < 42; i++) {
      this.bubbles.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.5 + Math.random() * 5.2,
        speed: 0.025 + Math.random() * 0.06,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleAmp: 0.004 + Math.random() * 0.01,
        alpha: 0.16 + Math.random() * 0.34,
      });
    }
  }

  private ensureBackgroundCache(width: number, height: number): HTMLCanvasElement {
    if (this.bgCanvas && this.bgWidth === width && this.bgHeight === height) {
      return this.bgCanvas;
    }
    const c = document.createElement('canvas');
    c.width = Math.max(1, width);
    c.height = Math.max(1, height);
    const ctx = c.getContext('2d');
    if (ctx) {
      this.paintStaticBackdrop(ctx, width, height);
    }
    this.bgCanvas = c;
    this.bgWidth = width;
    this.bgHeight = height;
    return c;
  }

  private paintStaticBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Deep luminous royal-blue to abyssal indigo sea gradient matching reference video
    const skySea = ctx.createLinearGradient(0, 0, 0, h);
    skySea.addColorStop(0, '#0a65b8');
    skySea.addColorStop(0.24, '#08509e');
    skySea.addColorStop(0.58, '#053575');
    skySea.addColorStop(0.84, '#03204f');
    skySea.addColorStop(1, '#02122e');
    ctx.fillStyle = skySea;
    ctx.fillRect(0, 0, w, h);

    // Upper surface radiant cyan glow
    const sunGlow = ctx.createRadialGradient(w * 0.62, -h * 0.05, 10, w * 0.62, h * 0.18, Math.max(w, h) * 0.72);
    sunGlow.addColorStop(0, 'rgba(130, 232, 255, 0.42)');
    sunGlow.addColorStop(0.35, 'rgba(42, 165, 240, 0.18)');
    sunGlow.addColorStop(1, 'rgba(6, 52, 120, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    // Distant sandy ridge & rocky trenches
    ctx.fillStyle = 'rgba(2, 24, 62, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.76);
    ctx.quadraticCurveTo(w * 0.25, h * 0.68, w * 0.52, h * 0.78);
    ctx.quadraticCurveTo(w * 0.78, h * 0.86, w, h * 0.72);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Sunken wooden pirate shipwreck silhouette tilted mid-background (exact video signature!)
    ctx.save();
    ctx.translate(w * 0.4, h * 0.52);
    ctx.rotate(-0.34);
    const shipScale = Math.min(w, h) / 760;
    ctx.scale(shipScale, shipScale);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#061a3b';

    // Hull
    ctx.beginPath();
    ctx.moveTo(-220, 20);
    ctx.quadraticCurveTo(-175, 125, -45, 130);
    ctx.lineTo(130, 122);
    ctx.quadraticCurveTo(210, 95, 228, 12);
    ctx.lineTo(155, 18);
    ctx.lineTo(-140, 8);
    ctx.closePath();
    ctx.fill();

    // Masts & broken rigging
    ctx.fillRect(-75, -195, 14, 215);
    ctx.fillRect(42, -235, 16, 255);
    ctx.fillRect(128, -145, 11, 160);

    // Crossbeams (yards)
    ctx.fillRect(-130, -145, 128, 9);
    ctx.fillRect(-115, -90, 96, 8);
    ctx.fillRect(-20, -185, 140, 10);
    ctx.fillRect(-5, -120, 112, 8);

    // Rigging diagonal lines
    ctx.strokeStyle = '#061a3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-68, -190);
    ctx.lineTo(-170, 18);
    ctx.moveTo(-68, -190);
    ctx.lineTo(50, -120);
    ctx.moveTo(50, -230);
    ctx.lineTo(135, -135);
    ctx.moveTo(50, -230);
    ctx.lineTo(205, 16);
    ctx.stroke();

    // Tattered sail shapes
    ctx.fillStyle = 'rgba(14, 58, 118, 0.5)';
    ctx.beginPath();
    ctx.moveTo(-125, -138);
    ctx.quadraticCurveTo(-70, -108, -10, -136);
    ctx.lineTo(-28, -94);
    ctx.quadraticCurveTo(-80, -82, -110, -96);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sandy ocean seabed curve
    const sandGrad = ctx.createLinearGradient(0, h * 0.84, 0, h);
    sandGrad.addColorStop(0, '#0b3c72');
    sandGrad.addColorStop(0.55, '#072754');
    sandGrad.addColorStop(1, '#031533');
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.91);
    ctx.bezierCurveTo(w * 0.25, h * 0.84, w * 0.5, h * 0.96, w * 0.78, h * 0.87);
    ctx.bezierCurveTo(w * 0.9, h * 0.84, w * 0.96, h * 0.88, w, h * 0.9);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Soft caustic highlights along seabed
    const sandGlow = ctx.createRadialGradient(w * 0.5, h * 0.93, 20, w * 0.5, h * 0.93, w * 0.48);
    sandGlow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    sandGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = sandGlow;
    ctx.fillRect(0, h * 0.78, w, h * 0.22);

    // Rich coral reef clusters on bottom-left, bottom-right, and upper corners
    this.drawCoralCluster(ctx, w * 0.08, h * 0.94, 1.05, '#0e7490', '#22d3ee');
    this.drawCoralCluster(ctx, w * 0.2, h * 0.96, 0.78, '#7c3aed', '#c084fc');
    this.drawCoralCluster(ctx, w * 0.82, h * 0.95, 0.9, '#db2777', '#f472b6');
    this.drawCoralCluster(ctx, w * 0.93, h * 0.92, 1.12, '#0284c7', '#38bdf8');
    // Subtle decorative starfish on seabed
    this.drawSeabedStarfish(ctx, w * 0.43, h * 0.95, 16, '#f472b6');
    this.drawSeabedStarfish(ctx, w * 0.61, h * 0.96, 12, '#fb923c');
    // Clam shell near bottom-left reef
    ctx.save();
    ctx.translate(w * 0.29, h * 0.95);
    ctx.fillStyle = '#0d9488';
    ctx.beginPath();
    ctx.arc(0, 0, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, -2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCoralCluster(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    baseColor: string,
    tipColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Textured reef boulder under coral
    ctx.fillStyle = 'rgba(6, 26, 62, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 48, 20, 0, Math.PI, 0);
    ctx.fill();

    // Organic branching staghorn coral
    const grad = ctx.createLinearGradient(0, 10, 0, -88);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, tipColor);
    ctx.strokeStyle = grad;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.82;

    const trunks = [
      { bx: -24, tx: -38, ty: -52, w: 9 },
      { bx: -8, tx: -12, ty: -78, w: 11 },
      { bx: 10, tx: 16, ty: -68, w: 10 },
      { bx: 24, tx: 40, ty: -46, w: 8.5 },
    ];
    for (const tr of trunks) {
      ctx.lineWidth = tr.w;
      ctx.beginPath();
      ctx.moveTo(tr.bx, 4);
      ctx.quadraticCurveTo((tr.bx + tr.tx) * 0.5, tr.ty * 0.45, tr.tx, tr.ty);
      ctx.stroke();

      // Secondary side forks
      ctx.lineWidth = tr.w * 0.58;
      ctx.beginPath();
      ctx.moveTo((tr.bx + tr.tx) * 0.52, tr.ty * 0.52);
      ctx.lineTo(tr.tx + (tr.tx < 0 ? -14 : 14), tr.ty + 14);
      ctx.stroke();

      // Glowing bulbous coral tips
      ctx.fillStyle = '#e0f7ff';
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(tr.tx, tr.ty, tr.w * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.82;
    }

    // Small anemone base accent
    ctx.fillStyle = tipColor;
    ctx.beginPath();
    ctx.arc(0, 2, 10, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }

  private drawSeabedStarfish(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.25);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.42;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  render(ctx: CanvasRenderingContext2D, state: RenderFrameState, dt: number): void {
    const { width, height, time } = state;
    ctx.save();
    ctx.translate(state.shakeX, state.shakeY);

    // 1. Static cached ocean backdrop + shipwreck + coral seabed
    const bg = this.ensureBackgroundCache(width, height);
    ctx.drawImage(bg, 0, 0);

    // 2. Animated volumetric sunbeam caustic rays
    this.drawSunbeams(ctx, width, height, time);

    // 3. Swaying foreground seaweeds
    this.drawSeaweed(ctx, width * 0.04, height * 0.99, 130, time, '#0ea5e9');
    this.drawSeaweed(ctx, width * 0.14, height * 0.99, 95, time + 1.2, '#10b981');
    this.drawSeaweed(ctx, width * 0.87, height * 0.99, 120, time + 2.1, '#06b6d4');
    this.drawSeaweed(ctx, width * 0.96, height * 0.99, 150, time + 0.7, '#22c55e');

    // 4. Rising ambient bubbles
    this.drawAmbientBubbles(ctx, width, height, time, dt, state.isFrozen);

    // 5. Swimming fish sorted by rarity/size so bosses glide with dramatic presence
    const sortedFishes = [...state.fishes].sort((a, b) => a.radius - b.radius);
    for (const fish of sortedFishes) {
      this.drawFish(ctx, fish, time, state.highQuality);
      if (state.lockedFishId === fish.id && !fish.isDying) {
        this.drawLockReticle(ctx, fish, time);
      }
    }

    // 6. Subtle sightline from player cannon toward pointer when hovering arena
    if (state.showSightline && state.pointerPos && state.cannonPositions[0]) {
      this.drawSightline(ctx, state.cannonPositions[0], state.pointerPos, state.cannons[0]);
    }

    // 7. Capture Net Explosions
    for (const net of state.netBursts) {
      this.drawNetBurst(ctx, net);
    }

    // 8. Active Projectiles
    for (const p of state.projectiles) {
      this.drawProjectile(ctx, p, time);
    }

    // 9. Pooled FX Particles (sparks, embers, frost shards, burst bubbles)
    this.drawParticles(ctx, state.particles);

    // 10. Icy Freeze Overlay (when Freeze skill is active)
    if (state.isFrozen) {
      this.drawFreezeOverlay(ctx, width, height, time, state.freezeRemainingSec);
    }

    // 11. Four Ornate Multi-Tier Cannons
    for (let i = 0; i < state.cannons.length; i++) {
      const slot = state.cannons[i];
      const pos = state.cannonPositions[i];
      if (!slot || !pos || !slot.active) continue;
      this.drawCannon(ctx, slot, pos, time);
    }

    // 12. Animated Flying 3D Golden Coins
    for (const coin of state.coins) {
      this.drawCoin(ctx, coin, time);
    }

    // 13. Floating Reward Numeric Popups
    for (const ft of state.floatingTexts) {
      this.drawFloatingText(ctx, ft);
    }

    ctx.restore();
  }

  private drawSunbeams(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
    ctx.save();
    const rays = [
      { x: 0.25, w: 0.14, sway: 0.03, a: 0.085 },
      { x: 0.48, w: 0.19, sway: 0.04, a: 0.11 },
      { x: 0.68, w: 0.16, sway: 0.025, a: 0.095 },
      { x: 0.85, w: 0.12, sway: 0.035, a: 0.075 },
    ];
    for (let i = 0; i < rays.length; i++) {
      const r = rays[i];
      const shift = Math.sin(time * 0.45 + i * 1.4) * r.sway * w;
      const topX = r.x * w + shift;
      const rayW = r.w * w;
      const grad = ctx.createLinearGradient(topX, 0, topX - rayW * 1.2, h * 0.85);
      grad.addColorStop(0, `rgba(140, 232, 255, ${r.a})`);
      grad.addColorStop(0.55, `rgba(74, 185, 250, ${r.a * 0.35})`);
      grad.addColorStop(1, 'rgba(30, 120, 220, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX, 0);
      ctx.lineTo(topX + rayW * 0.65, 0);
      ctx.lineTo(topX - rayW * 0.7, h * 0.9);
      ctx.lineTo(topX - rayW * 1.65, h * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSeaweed(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    height: number,
    time: number,
    color: string
  ): void {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    const sway1 = Math.sin(time * 1.6) * 14;
    const sway2 = Math.sin(time * 1.6 + 1.1) * 22;
    ctx.bezierCurveTo(x + sway1, baseY - height * 0.35, x - sway2 * 0.6, baseY - height * 0.7, x + sway2, baseY - height);
    ctx.stroke();
    ctx.restore();
  }

  private drawAmbientBubbles(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    dt: number,
    isFrozen: boolean
  ): void {
    ctx.save();
    const mult = isFrozen ? 0.12 : 1;
    for (const b of this.bubbles) {
      b.y -= b.speed * dt * mult;
      if (b.y < -0.04) {
        b.y = 1.03;
        b.x = Math.random();
      }
      const bx = (b.x + Math.sin(time * 1.8 + b.wobblePhase) * b.wobbleAmp) * w;
      const by = b.y * h;
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = 'rgba(195, 244, 255, 0.25)';
      ctx.strokeStyle = 'rgba(220, 248, 255, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(bx - b.r * 0.32, by - b.r * 0.32, b.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawFish(ctx: CanvasRenderingContext2D, fish: FishEntity, time: number, highQuality: boolean): void {
    const r = fish.radius;
    const isUpright = fish.movement === 'seahorse_bob' || fish.movement === 'jelly_pulse';
    const scaleFade = fish.isDying ? Math.max(0.15, 1 - fish.deathTimer * 2.2) : 1;
    const alpha = fish.isDying ? Math.max(0, 1 - fish.deathTimer * 2.5) : 1;

    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.globalAlpha = alpha;

    // Soft underwater drop shadow
    if (highQuality && !fish.isDying) {
      ctx.save();
      ctx.translate(0, r * 0.95);
      ctx.fillStyle = 'rgba(1, 14, 38, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.72, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (isUpright) {
      ctx.rotate(fish.angle);
      if (fish.facingLeft) ctx.scale(-1, 1);
    } else {
      ctx.rotate(fish.angle);
      if (fish.facingLeft) ctx.scale(1, -1);
    }

    const puff = 1 + fish.puffAmount * 0.22;
    ctx.scale(scaleFade * puff, scaleFade * puff);

    const wag = Math.sin(fish.swimCycle);
    const wagSlow = Math.sin(fish.swimCycle * 0.65);

    const cfg = FISH_SPECIES[fish.speciesId];
    const sprite = this.spriteManager.getSprite(fish.speciesId);

    // Radiant soft radial aura behind rare bosses (10M, 5M, 1M, 500K) — zero hard ellipse edge!
    if (cfg.rarity === 'boss' || fish.speciesId === 'octopus') {
      const auraR = r * (fish.speciesId === 'goldboss' ? 1.85 : 1.55);
      const rgb =
        fish.speciesId === 'goldboss'
          ? '250, 204, 21'
          : fish.speciesId === 'shark'
          ? '56, 189, 248'
          : fish.speciesId === 'dragoncroc'
          ? '45, 212, 191'
          : '244, 63, 94';
      const coreAlpha = fish.speciesId === 'goldboss' ? 0.34 : 0.24;
      const ag = ctx.createRadialGradient(0, 0, r * 0.18, 0, 0, auraR);
      ag.addColorStop(0, `rgba(${rgb}, ${coreAlpha})`);
      ag.addColorStop(0.55, `rgba(${rgb}, ${coreAlpha * 0.4})`);
      ag.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.save();
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (sprite) {
      this.drawAnimatedSprite(ctx, sprite, fish, r, time);
    } else {
      switch (fish.speciesId) {
        case 'clownfish':
          this.paintClownfish(ctx, r, wag);
          break;
        case 'bluetang':
          this.paintBlueTang(ctx, r, wag);
          break;
        case 'butterfly':
          this.paintButterflyfish(ctx, r, wag);
          break;
        case 'starfish':
          this.paintStarfish(ctx, r, time + fish.phase);
          break;
        case 'purplepuffer':
        case 'goldpuffer':
          this.paintPufferfish(ctx, r, wag, fish.speciesId === 'purplepuffer', fish.puffAmount);
          break;
        case 'turtle':
          this.paintTurtle(ctx, r, wag);
          break;
        case 'seahorse':
          this.paintSeahorse(ctx, r, wag);
          break;
        case 'jellyfish':
          this.paintJellyfish(ctx, r, fish.swimCycle, time + fish.phase);
          break;
        case 'spikefish':
          this.paintSpikefish(ctx, r, wag);
          break;
        case 'octopus':
          this.paintOctopus(ctx, r, fish.swimCycle, time + fish.phase);
          break;
        case 'reefshark':
        case 'shark':
          this.paintShark(ctx, r, wagSlow);
          break;
        case 'dragoncroc':
          this.paintDragonCroc(ctx, r, wagSlow);
          break;
        case 'goldboss':
          this.paintGoldBoss(ctx, r, wagSlow, time);
          break;
      }
    }

    // Lightweight hit-flash feedback
    if (fish.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 240, ${Math.min(0.55, fish.hitFlash * 3.2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.95, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lightweight icy crystal aura when frozen
    if (fish.frozenTint > 0.05) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${fish.frozenTint * 0.72})`;
      ctx.fillStyle = `rgba(125, 211, 252, ${fish.frozenTint * 0.14})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.25, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Crisp compact reward tag on high-value creatures (3K .. 10M) so players immediately know their target!
    if (!fish.isDying && cfg.fixedReward >= 3000) {
      ctx.save();
      const tagY = fish.y - r * 0.78 - (cfg.rarity === 'boss' ? 18 : 8);
      ctx.translate(fish.x, tagY);

      if (cfg.rarity === 'boss' || cfg.rarity === 'epic') {
        const bw = cfg.id === 'goldboss' ? 128 : 92;
        const bh = 6;
        const pct = Math.max(0.05, 1 - Math.min(0.95, fish.hitCount / Math.max(1, cfg.hpUnits)));
        ctx.fillStyle = 'rgba(3, 18, 44, 0.82)';
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -14, bw, bh, 3);
        ctx.fill();
        ctx.fillStyle = cfg.id === 'goldboss' ? '#facc15' : pct > 0.45 ? '#38bdf8' : '#fb7185';
        ctx.beginPath();
        ctx.roundRect(-bw / 2 + 1, -13, (bw - 2) * pct, bh - 2, 2);
        ctx.fill();
      }

      const label = formatCompactNumber(cfg.fixedReward);
      ctx.font = cfg.id === 'goldboss' ? '900 16px Changa, Cairo, sans-serif' : cfg.rarity === 'boss' ? '900 14px Changa, Cairo, sans-serif' : '800 11px Changa, Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(38, 18, 0, 0.92)';
      ctx.strokeText(label, 0, -2);
      ctx.fillStyle = cfg.fixedReward >= 1000000 ? '#fef08a' : cfg.fixedReward >= 100000 ? '#fde68a' : '#e0f2fe';
      ctx.fillText(label, 0, -2);
      ctx.restore();
    }
  }

  /**
   * Renders a real photorealistic fish image using sliced sinusoidal body/tail undulation
   * so the creature genuinely swims, ripples, and breathes in the water!
   */
  private drawAnimatedSprite(
    ctx: CanvasRenderingContext2D,
    sprite: LoadedFishSprite,
    fish: FishEntity,
    r: number,
    time: number
  ): void {
    const isOctopus = fish.speciesId === 'octopus';
    const isTurtle = fish.speciesId === 'turtle';
    const targetW =
      fish.speciesId === 'goldboss'
        ? r * 3.1
        : fish.speciesId === 'shark' || fish.speciesId === 'dragoncroc'
        ? r * 2.95
        : isOctopus
        ? r * 2.35
        : r * 2.55;
    const targetH = targetW / sprite.aspect;

    if (isOctopus) {
      // Gentle mantle pulse + tentacle ripple slices horizontally
      const pulse = 1 + Math.sin(fish.swimCycle) * 0.06;
      const slices = 8;
      const sh = sprite.height / slices;
      const dh = targetH / slices;
      ctx.save();
      ctx.scale(pulse, 1 / pulse);
      for (let i = 0; i < slices; i++) {
        const prog = i / (slices - 1); // 0=top head, 1=tentacle tips
        const sway = prog * prog * Math.sin(time * 5.2 + fish.phase - prog * 4.2) * (r * 0.2);
        ctx.drawImage(
          sprite.canvas,
          0,
          i * sh,
          sprite.width,
          sh + 0.8,
          -targetW / 2 + sway,
          -targetH / 2 + i * dh,
          targetW,
          dh + 0.8
        );
      }
      ctx.restore();
      return;
    }

    // Standard side-profile swimming wave (head stays steady, tail ripples realistically!)
    const slices = fish.speciesId === 'goldboss' || fish.speciesId === 'shark' || fish.speciesId === 'dragoncroc' ? 10 : 7;
    const sw = sprite.width / slices;
    const dw = targetW / slices;
    const waveAmp = isTurtle ? r * 0.09 : fish.speciesId === 'goldboss' ? r * 0.14 : r * 0.16;
    const waveFreq = isTurtle ? 2.6 : 4.1;
    const breatheY = 1 + Math.sin(fish.swimCycle * 0.7) * 0.03;

    ctx.save();
    ctx.scale(1, breatheY);
    for (let i = 0; i < slices; i++) {
      // Right edge (i = slices-1) is the head (stable), left edge (i = 0) is the tail (waves most!)
      const tailFactor = Math.pow(1 - i / (slices - 1), 1.45);
      const dy = Math.sin(fish.swimCycle * 1.15 - (1 - i / slices) * waveFreq) * waveAmp * tailFactor;
      ctx.drawImage(
        sprite.canvas,
        i * sw,
        0,
        sw + 0.9,
        sprite.height,
        -targetW / 2 + i * dw,
        -targetH / 2 + dy,
        dw + 0.9,
        targetH
      );
    }
    ctx.restore();
  }

  private drawEye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, iris = '#1e293b'): void {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(0.8, r * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.arc(x + r * 0.18, y, r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(x + r * 0.2, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - r * 0.14, y - r * 0.28, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  private paintClownfish(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Tail fin
    ctx.fillStyle = '#ff6b1a';
    ctx.strokeStyle = '#231f20';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.quadraticCurveTo(-r * 1.4, -r * 0.55 + wag * 6, -r * 1.45, -r * 0.4 + wag * 7);
    ctx.lineTo(-r * 1.45, r * 0.4 + wag * 7);
    ctx.quadraticCurveTo(-r * 1.4, r * 0.55 + wag * 6, -r * 0.75, 0);
    ctx.fill();
    ctx.stroke();

    // Dorsal fin
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.52);
    ctx.quadraticCurveTo(0, -r * 1.05, r * 0.48, -r * 0.46);
    ctx.fill();
    ctx.stroke();

    // Body
    const bodyGrad = ctx.createLinearGradient(0, -r * 0.65, 0, r * 0.65);
    bodyGrad.addColorStop(0, '#ff8e3c');
    bodyGrad.addColorStop(0.55, '#ff5f10');
    bodyGrad.addColorStop(1, '#c2410c');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // White stripes
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fff9ed';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    for (const sx of [-r * 0.42, r * 0.16]) {
      ctx.beginPath();
      ctx.roundRect(sx - r * 0.13, -r, r * 0.26, r * 2, 6);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#231f20';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Pectoral fin
    ctx.fillStyle = '#ff923c';
    ctx.beginPath();
    ctx.ellipse(-r * 0.05, r * 0.26, r * 0.34, r * 0.18, 0.3 + wag * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    this.drawEye(ctx, r * 0.56, -r * 0.12, r * 0.2, '#0284c7');
  }

  private paintBlueTang(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Yellow wedge tail
    ctx.fillStyle = '#ffe142';
    ctx.strokeStyle = '#0e2954';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, 0);
    ctx.lineTo(-r * 1.45, -r * 0.5 + wag * 7);
    ctx.lineTo(-r * 1.45, r * 0.5 + wag * 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Body
    const g = ctx.createRadialGradient(r * 0.2, -r * 0.2, 2, 0, 0, r * 1.15);
    g.addColorStop(0, '#58b4ff');
    g.addColorStop(0.65, '#1d6ce0');
    g.addColorStop(1, '#0b3a8a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.98, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark iconic palette marking
    ctx.fillStyle = '#091f44';
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -r * 0.15);
    ctx.quadraticCurveTo(0, -r * 0.66, r * 0.62, -r * 0.18);
    ctx.quadraticCurveTo(0, -r * 0.25, -r * 0.55, r * 0.15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffe142';
    ctx.beginPath();
    ctx.ellipse(-r * 0.08, r * 0.22, r * 0.3, r * 0.14, 0.35 + wag * 0.2, 0, Math.PI * 2);
    ctx.fill();

    this.drawEye(ctx, r * 0.54, -r * 0.12, r * 0.2, '#facc15');
  }

  private paintButterflyfish(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Tall graceful fins
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.lineTo(-r * 1.38, -r * 0.45 + wag * 6);
    ctx.lineTo(-r * 1.38, r * 0.45 + wag * 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const g = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.9);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.5, '#fef9c3');
    g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(r * 1.05, 0);
    ctx.quadraticCurveTo(r * 0.2, -r * 1.05, -r * 0.85, -r * 0.35);
    ctx.lineTo(-r * 0.85, r * 0.35);
    ctx.quadraticCurveTo(r * 0.2, r * 1.05, r * 1.05, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stripes
    ctx.fillStyle = '#b45309';
    ctx.globalAlpha = 0.72;
    ctx.fillRect(-r * 0.4, -r * 0.56, r * 0.18, r * 1.12);
    ctx.fillRect(r * 0.08, -r * 0.62, r * 0.14, r * 1.24);
    ctx.globalAlpha = 1;

    this.drawEye(ctx, r * 0.55, -r * 0.12, r * 0.19, '#1e293b');
  }

  private paintStarfish(ctx: CanvasRenderingContext2D, r: number, t: number): void {
    ctx.save();
    ctx.rotate(t * 0.55);
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.2);
    glow.addColorStop(0, 'rgba(186, 230, 253, 0.45)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#a5f3fc');
    g.addColorStop(1, '#0284c7');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute pearl center
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private paintPufferfish(
    ctx: CanvasRenderingContext2D,
    r: number,
    wag: number,
    isPurple: boolean,
    puffAmount: number
  ): void {
    // Spikes around body
    const spikeLen = r * (0.24 + puffAmount * 0.22);
    ctx.fillStyle = isPurple ? '#5b21b6' : '#92400e';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.12);
      ctx.lineTo(r * 0.78 + spikeLen, 0);
      ctx.lineTo(r * 0.72, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Tail
    ctx.fillStyle = isPurple ? '#c084fc' : '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, 0);
    ctx.lineTo(-r * 1.32, -r * 0.34 + wag * 6);
    ctx.lineTo(-r * 1.32, r * 0.34 + wag * 6);
    ctx.closePath();
    ctx.fill();

    // Round body
    const g = ctx.createRadialGradient(r * 0.22, -r * 0.28, r * 0.1, 0, 0, r * 1.05);
    if (isPurple) {
      g.addColorStop(0, '#d8b4fe');
      g.addColorStop(0.55, '#8b5cf6');
      g.addColorStop(1, '#4c1d95');
    } else {
      g.addColorStop(0, '#fef3c7');
      g.addColorStop(0.55, '#d4a359');
      g.addColorStop(1, '#78350f');
    }
    ctx.fillStyle = g;
    ctx.strokeStyle = isPurple ? '#3b0764' : '#451a03';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Belly cream highlight
    ctx.fillStyle = 'rgba(255, 252, 235, 0.52)';
    ctx.beginPath();
    ctx.ellipse(r * 0.1, r * 0.38, r * 0.65, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spots
    ctx.fillStyle = isPurple ? 'rgba(76, 29, 149, 0.45)' : 'rgba(120, 53, 15, 0.45)';
    for (const [sx, sy, sr] of [
      [-r * 0.35, -r * 0.3, r * 0.1],
      [-r * 0.05, -r * 0.46, r * 0.08],
      [-r * 0.45, r * 0.08, r * 0.09],
      [r * 0.25, -r * 0.42, r * 0.07],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lips
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(r * 0.88, r * 0.14, r * 0.14, 0, Math.PI * 2);
    ctx.fill();

    this.drawEye(ctx, r * 0.46, -r * 0.14, r * 0.24, isPurple ? '#38bdf8' : '#16a34a');
  }

  private paintTurtle(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Flippers
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.6;

    // Front paddling flippers
    ctx.save();
    ctx.translate(r * 0.22, -r * 0.48);
    ctx.rotate(-0.6 + wag * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.35, r * 0.24, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(r * 0.22, r * 0.48);
    ctx.rotate(0.6 - wag * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.35, r * 0.24, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Rear flippers
    ctx.beginPath();
    ctx.ellipse(-r * 0.65, -r * 0.42, r * 0.26, r * 0.16, -0.5 + wag * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-r * 0.65, r * 0.42, r * 0.26, r * 0.16, 0.5 - wag * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.ellipse(r * 0.92, 0, r * 0.38, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    this.drawEye(ctx, r * 1.0, -r * 0.1, r * 0.12, '#064e3b');

    // Ornate emerald & gold shell
    const sg = ctx.createRadialGradient(-r * 0.1, -r * 0.15, 2, -r * 0.06, 0, r * 0.95);
    sg.addColorStop(0, '#4ade80');
    sg.addColorStop(0.6, '#15803d');
    sg.addColorStop(1, '#14532d');
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-r * 0.08, 0, r * 0.82, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hex pattern lines
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-r * 0.08, 0, r * 0.4, r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.08 + Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.28);
      ctx.lineTo(-r * 0.08 + Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.58);
      ctx.stroke();
    }
  }

  private paintSeahorse(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Dorsal fluttering fin
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.24, -r * 0.28);
    ctx.quadraticCurveTo(-r * 0.78 + wag * 6, -r * 0.1, -r * 0.24, r * 0.18);
    ctx.closePath();
    ctx.fill();

    // Curled tail
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = r * 0.34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.38);
    ctx.bezierCurveTo(-r * 0.2, r * 0.98, -r * 0.72, r * 1.02, -r * 0.52, r * 0.64);
    ctx.stroke();

    // Body
    const g = ctx.createLinearGradient(-r * 0.3, -r * 0.8, r * 0.4, r * 0.5);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.55, '#84cc16');
    g.addColorStop(1, '#15803d');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.04, r * 0.36, r * 0.56, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head & snout
    ctx.beginPath();
    ctx.arc(r * 0.1, -r * 0.68, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(r * 0.28, -r * 0.72, r * 0.56, r * 0.16, 4);
    ctx.fill();
    ctx.stroke();

    // Little golden crown crest
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, -r * 0.94);
    ctx.lineTo(r * 0.06, -r * 1.18);
    ctx.lineTo(r * 0.2, -r * 0.92);
    ctx.closePath();
    ctx.fill();

    this.drawEye(ctx, r * 0.22, -r * 0.72, r * 0.13, '#1e293b');
  }

  private paintJellyfish(ctx: CanvasRenderingContext2D, r: number, cycle: number, t: number): void {
    const pulse = Math.sin(cycle);
    const bellW = r * (0.94 + pulse * 0.12);
    const bellH = r * (0.76 - pulse * 0.09);

    // Glowing tentacles
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.85)';
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.lineWidth = i === 0 ? 4.2 : 3;
      const sx = i * (bellW * 0.28);
      ctx.beginPath();
      ctx.moveTo(sx, r * 0.12);
      const wave1 = Math.sin(t * 4.5 + i * 0.8) * 10;
      const wave2 = Math.cos(t * 4.2 + i * 0.9) * 14;
      ctx.bezierCurveTo(sx + wave1, r * 0.6, sx - wave2, r * 1.05, sx + wave1 * 1.2, r * 1.55);
      ctx.stroke();
    }

    // Translucent dome bell
    const g = ctx.createRadialGradient(0, -bellH * 0.35, 3, 0, 0, bellW * 1.15);
    g.addColorStop(0, 'rgba(245, 208, 254, 0.96)');
    g.addColorStop(0.52, 'rgba(168, 85, 247, 0.82)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0.55)');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, bellW, Math.PI, 0);
    ctx.quadraticCurveTo(bellW * 0.5, bellH * 0.35, 0, bellH * 0.18);
    ctx.quadraticCurveTo(-bellW * 0.5, bellH * 0.35, -bellW, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright core highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-bellW * 0.24, -bellH * 0.46, bellW * 0.28, bellH * 0.18, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  private paintSpikefish(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Fierce green dorsal & belly spines
    ctx.fillStyle = '#bef264';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.5;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.22 - 5, -r * 0.58);
      ctx.lineTo(i * r * 0.22, -r * 1.06);
      ctx.lineTo(i * r * 0.22 + 5, -r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Tail
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, 0);
    ctx.lineTo(-r * 1.48, -r * 0.52 + wag * 8);
    ctx.lineTo(-r * 1.48, r * 0.52 + wag * 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Body
    const g = ctx.createRadialGradient(r * 0.2, -r * 0.25, 3, 0, 0, r * 1.15);
    g.addColorStop(0, '#86efac');
    g.addColorStop(0.55, '#16a34a');
    g.addColorStop(1, '#14532d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Grumpy teeth mouth
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(r * 0.62, r * 0.16);
    ctx.lineTo(r * 0.96, r * 0.12);
    ctx.lineTo(r * 0.82, r * 0.36);
    ctx.closePath();
    ctx.fill();

    this.drawEye(ctx, r * 0.48, -r * 0.16, r * 0.22, '#facc15');
  }

  private paintOctopus(ctx: CanvasRenderingContext2D, r: number, cycle: number, t: number): void {
    // 8 animated undulating tentacles
    ctx.strokeStyle = '#9f1239';
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const ang = (i / 7 - 0.5) * Math.PI * 0.95;
      const sx = Math.sin(ang) * r * 0.55;
      const wave = Math.sin(t * 4 + i * 0.9) * 18;
      ctx.lineWidth = r * 0.18;
      ctx.strokeStyle = i % 2 === 0 ? '#be123c' : '#a855f7';
      ctx.beginPath();
      ctx.moveTo(sx, r * 0.18);
      ctx.bezierCurveTo(
        sx + Math.sin(ang) * 20 + wave * 0.5,
        r * 0.72,
        sx - wave,
        r * 1.15,
        sx + Math.sin(ang) * 35 + wave * 0.8,
        r * 1.48
      );
      ctx.stroke();
    }

    // Majestic domed mantle
    const pulse = 1 + Math.sin(cycle) * 0.05;
    ctx.save();
    ctx.scale(pulse, 1 / pulse);
    const g = ctx.createRadialGradient(-r * 0.18, -r * 0.35, 5, 0, -r * 0.18, r * 0.98);
    g.addColorStop(0, '#fb7185');
    g.addColorStop(0.55, '#be123c');
    g.addColorStop(1, '#581c87');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.22, r * 0.78, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gold royal crown spots
    ctx.fillStyle = 'rgba(254, 240, 138, 0.7)';
    ctx.beginPath();
    ctx.arc(-r * 0.26, -r * 0.45, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.22, -r * 0.5, r * 0.08, 0, Math.PI * 2);
    ctx.arc(0, -r * 0.62, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.drawEye(ctx, -r * 0.28, r * 0.02, r * 0.18, '#facc15');
    this.drawEye(ctx, r * 0.28, r * 0.02, r * 0.18, '#facc15');
  }

  private paintShark(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Sweeping crescent tail
    ctx.fillStyle = '#1e40af';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, 0);
    ctx.lineTo(-r * 1.65, -r * 0.76 + wag * 14);
    ctx.quadraticCurveTo(-r * 1.28, 0 + wag * 10, -r * 1.56, r * 0.64 + wag * 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // High dorsal fin
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, -r * 0.42);
    ctx.quadraticCurveTo(0, -r * 1.15, r * 0.34, -r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shark streamlined body
    const g = ctx.createLinearGradient(0, -r * 0.65, 0, r * 0.65);
    g.addColorStop(0, '#3b82f6');
    g.addColorStop(0.48, '#2563eb');
    g.addColorStop(0.65, '#dbeafe');
    g.addColorStop(1, '#f8fafc');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(r * 1.22, 0.04 * r);
    ctx.bezierCurveTo(r * 0.65, -r * 0.72, -r * 0.52, -r * 0.58, -r * 1.02, 0);
    ctx.bezierCurveTo(-r * 0.52, r * 0.54, r * 0.65, r * 0.68, r * 1.22, 0.04 * r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pectoral wing fin
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(r * 0.16, r * 0.24);
    ctx.lineTo(-r * 0.48, r * 0.86 + wag * 5);
    ctx.lineTo(-r * 0.14, r * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gill slits
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const gx = r * (0.28 - i * 0.1);
      ctx.beginPath();
      ctx.moveTo(gx, -r * 0.12);
      ctx.quadraticCurveTo(gx - 5, r * 0.08, gx, r * 0.22);
      ctx.stroke();
    }

    // Fierce grinning teeth
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(r * 0.48, r * 0.14);
    ctx.quadraticCurveTo(r * 0.82, r * 0.38, r * 1.06, r * 0.12);
    ctx.quadraticCurveTo(r * 0.78, r * 0.05, r * 0.48, r * 0.14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      const tx = r * (0.56 + i * 0.09);
      ctx.beginPath();
      ctx.moveTo(tx, r * 0.13);
      ctx.lineTo(tx + r * 0.035, r * 0.26);
      ctx.lineTo(tx + r * 0.07, r * 0.13);
      ctx.fill();
    }

    this.drawEye(ctx, r * 0.68, -r * 0.18, r * 0.14, '#0ea5e9');
  }

  private paintDragonCroc(ctx: CanvasRenderingContext2D, r: number, wag: number): void {
    // Segmented tail
    ctx.fillStyle = '#0f766e';
    ctx.strokeStyle = '#042f2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.quadraticCurveTo(-r * 1.35, -r * 0.2 + wag * 12, -r * 1.72, wag * 18);
    ctx.quadraticCurveTo(-r * 1.35, r * 0.35 + wag * 12, -r * 0.75, r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jagged dorsal armor plates
    ctx.fillStyle = '#facc15';
    for (let i = -3; i <= 2; i++) {
      const px = i * r * 0.24;
      ctx.beginPath();
      ctx.moveTo(px - 8, -r * 0.36);
      ctx.lineTo(px, -r * 0.66);
      ctx.lineTo(px + 8, -r * 0.36);
      ctx.closePath();
      ctx.fill();
    }

    // Body + armored jaw
    const g = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.5);
    g.addColorStop(0, '#14b8a6');
    g.addColorStop(0.55, '#0f766e');
    g.addColorStop(1, '#99f6e4');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, 0, r * 0.96, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Snout
    ctx.beginPath();
    ctx.roundRect(r * 0.45, -r * 0.26, r * 0.72, r * 0.42, 8);
    ctx.fill();
    ctx.stroke();

    // Teeth row
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const tx = r * (0.56 + i * 0.14);
      ctx.beginPath();
      ctx.moveTo(tx, r * 0.14);
      ctx.lineTo(tx + 4, r * 0.28);
      ctx.lineTo(tx + 8, r * 0.14);
      ctx.fill();
    }

    this.drawEye(ctx, r * 0.58, -r * 0.26, r * 0.15, '#ef4444');
  }

  private paintGoldBoss(ctx: CanvasRenderingContext2D, r: number, wag: number, time: number): void {
    // Radiant golden aura
    const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.65);
    aura.addColorStop(0, `rgba(254, 240, 138, ${0.42 + Math.sin(time * 4) * 0.1})`);
    aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Tail fan
    const tg = ctx.createLinearGradient(-r * 0.8, 0, -r * 1.6, 0);
    tg.addColorStop(0, '#f59e0b');
    tg.addColorStop(1, '#fef08a');
    ctx.fillStyle = tg;
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0);
    ctx.quadraticCurveTo(-r * 1.55, -r * 0.72 + wag * 12, -r * 1.55, -r * 0.1 + wag * 10);
    ctx.quadraticCurveTo(-r * 1.55, r * 0.72 + wag * 12, -r * 0.8, 0);
    ctx.fill();
    ctx.stroke();

    // Majestic gilded body
    const bg = ctx.createRadialGradient(r * 0.22, -r * 0.24, 6, 0, 0, r * 1.18);
    bg.addColorStop(0, '#fef9c3');
    bg.addColorStop(0.5, '#f59e0b');
    bg.addColorStop(1, '#b45309');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden Crown on head!
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 0.12, -r * 0.56);
    ctx.lineTo(r * 0.08, -r * 1.02);
    ctx.lineTo(r * 0.3, -r * 0.78);
    ctx.lineTo(r * 0.48, -r * 1.08);
    ctx.lineTo(r * 0.62, -r * 0.74);
    ctx.lineTo(r * 0.72, -r * 0.94);
    ctx.lineTo(r * 0.66, -r * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Emerald crown gem
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(r * 0.42, -r * 0.68, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    this.drawEye(ctx, r * 0.56, -r * 0.08, r * 0.18, '#dc2626');
  }

  private drawLockReticle(ctx: CanvasRenderingContext2D, fish: FishEntity, time: number): void {
    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.rotate(time * 2.2);
    const r = fish.radius + 14;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Crosshair ticks
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(r - 8, 0);
      ctx.lineTo(r + 6, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSightline(
    ctx: CanvasRenderingContext2D,
    origin: Vec2,
    pointer: Vec2,
    cannon: CannonSlotState | undefined
  ): void {
    if (!cannon) return;
    const dist = Math.min(340, Math.hypot(pointer.x - origin.x, pointer.y - origin.y));
    const endX = origin.x + Math.cos(cannon.angle) * dist;
    const endY = origin.y + Math.sin(cannon.angle) * dist;
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.36)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 10]);
    ctx.beginPath();
    ctx.moveTo(origin.x + Math.cos(cannon.angle) * 44, origin.y + Math.sin(cannon.angle) * 44);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: ProjectileEntity, time: number): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const pulse = Math.sin(time * 28 + p.id) * 0.14 + 1;

    if (p.style === 'crimson_inferno') {
      // Legendary Phoenix Triple Magma-Flame Spears
      const tailLen = 52 + Math.sin(time * 36 + p.id) * 10;
      for (const offsetY of [-16, 0, 16]) {
        const isCenter = offsetY === 0;
        const s = isCenter ? 1.16 : 0.92;
        ctx.save();
        ctx.translate(isCenter ? 6 : -2, offsetY);
        ctx.scale(s, s);

        // Outer molten halo trail
        const wake = ctx.createLinearGradient(-tailLen, 0, 22, 0);
        wake.addColorStop(0, 'rgba(220, 38, 38, 0)');
        wake.addColorStop(0.32, 'rgba(234, 88, 12, 0.55)');
        wake.addColorStop(0.75, 'rgba(253, 224, 71, 0.92)');
        wake.addColorStop(1, '#ffffff');
        ctx.fillStyle = wake;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(2, -10.5 * pulse);
        ctx.lineTo(-tailLen, 0);
        ctx.lineTo(2, 10.5 * pulse);
        ctx.closePath();
        ctx.fill();

        // Phoenix glowing wing fins
        ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-8, -14);
        ctx.lineTo(-2, -3);
        ctx.lineTo(-8, 14);
        ctx.closePath();
        ctx.fill();

        // Razor-white spearhead core
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.ellipse(7, 0, 14, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trailing ember dots
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(-tailLen * 0.52, Math.sin(time * 40 + offsetY) * 4, 2.3, 0, Math.PI * 2);
        ctx.arc(-tailLen * 0.78, Math.cos(time * 38 + offsetY) * 5, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Blazing chevron energy ring framing the triple volley
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-4, 0, 22 * pulse, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    } else if (p.style === 'emerald_royal') {
      // Royal Emerald Dragon-Energy Triple Bolts
      const tailLen = 44 + Math.sin(time * 32 + p.id) * 7;
      for (const offsetY of [-13, 0, 13]) {
        const isCenter = offsetY === 0;
        ctx.save();
        ctx.translate(isCenter ? 5 : -1, offsetY);

        const grad = ctx.createLinearGradient(-tailLen, 0, 18, 0);
        grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
        grad.addColorStop(0.42, 'rgba(16, 185, 129, 0.65)');
        grad.addColorStop(0.84, '#6ee7b7');
        grad.addColorStop(1, '#ffffff');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.lineTo(0, -8 * pulse);
        ctx.lineTo(-tailLen, 0);
        ctx.lineTo(0, 8 * pulse);
        ctx.closePath();
        ctx.fill();

        // Dragon-jade diamond arrowhead
        ctx.fillStyle = '#d1fae5';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(17, 0);
        ctx.lineTo(4, -5.2);
        ctx.lineTo(-7, 0);
        ctx.lineTo(4, 5.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.72)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(-2, 0, 18 * pulse, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
    } else if (p.style === 'twin_gold') {
      // Twin Sapphire Plasma Lightning Torpedoes
      const tailLen = 38 + Math.sin(time * 34 + p.id) * 6;
      for (const offsetY of [-9.5, 9.5]) {
        ctx.save();
        ctx.translate(0, offsetY);

        const grad = ctx.createLinearGradient(-tailLen, 0, 17, 0);
        grad.addColorStop(0, 'rgba(14, 165, 233, 0)');
        grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.72)');
        grad.addColorStop(0.85, '#bae6fd');
        grad.addColorStop(1, '#ffffff');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(17, 0);
        ctx.lineTo(-2, -7.2 * pulse);
        ctx.lineTo(-tailLen, 0);
        ctx.lineTo(-2, 7.2 * pulse);
        ctx.closePath();
        ctx.fill();

        // Electric gold collar ring
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(2, 0, 3.2, 6.2, 0, 0, Math.PI * 2);
        ctx.stroke();

        // White-hot plasma tip
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(8, 0, 8.5, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Crackling energy arc bridging the twin bolts
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(2, -9.5);
      ctx.lineTo(-3 + Math.sin(time * 48) * 3, 0);
      ctx.lineTo(2, 9.5);
      ctx.stroke();
    } else {
      // Upgraded Golden Solar Comet Energy Orb
      const tailLen = 36 + Math.sin(time * 30 + p.id) * 5;
      const wake = ctx.createLinearGradient(-tailLen, 0, 16, 0);
      wake.addColorStop(0, 'rgba(245, 158, 11, 0)');
      wake.addColorStop(0.45, 'rgba(251, 191, 36, 0.65)');
      wake.addColorStop(0.85, '#fef08a');
      wake.addColorStop(1, '#ffffff');
      ctx.fillStyle = wake;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-2, -9 * pulse);
      ctx.lineTo(-tailLen, 0);
      ctx.lineTo(-2, 9 * pulse);
      ctx.closePath();
      ctx.fill();

      // Swirling golden orb glow
      const g = ctx.createRadialGradient(4, 0, 1, 2, 0, 15);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.48, '#fef08a');
      g.addColorStop(0.8, '#f59e0b');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(2, 0, 15 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Crisp orbital energy ring
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(2, 0, 7.5, 11.5, 0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawNetBurst(ctx: CanvasRenderingContext2D, net: NetBurstEntity): void {
    const progress = Math.min(1, net.age / net.duration);
    const radius = net.maxRadius * (0.25 + Math.pow(progress, 0.55) * 0.88);
    const alpha = (1 - progress) * (net.isCatch ? 0.96 : 0.78);

    ctx.save();
    ctx.translate(net.x, net.y);
    ctx.globalAlpha = alpha;

    // Double shockwave energy rings
    ctx.strokeStyle = net.isCatch ? '#fef08a' : net.color;
    ctx.lineWidth = net.isCatch ? 4.4 : 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    // Inner hexagonal mesh net lines + glowing star nodes
    ctx.strokeStyle = net.isCatch ? 'rgba(255, 255, 255, 0.9)' : 'rgba(186, 230, 253, 0.84)';
    ctx.lineWidth = 1.4;
    const spokes = 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i * Math.PI * 2) / spokes + progress * 0.25;
      const nx = Math.cos(a) * radius;
      const ny = Math.sin(a) * radius;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      // Luminous bead at web perimeter
      ctx.fillStyle = net.isCatch ? '#fde047' : '#e0f2fe';
      ctx.beginPath();
      ctx.arc(nx, ny, net.isCatch ? 3.8 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
    ctx.stroke();

    // Glow fill on catch
    if (net.isCatch) {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
      g.addColorStop(0.6, 'rgba(245, 158, 11, 0.22)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCannon(
    ctx: CanvasRenderingContext2D,
    slot: CannonSlotState,
    pos: Vec2,
    time: number
  ): void {
    const tier = getTierConfig(slot.tierIndex);
    const style = tier.style;
    const recoilOffset = slot.recoil * 11;
    const sprite = this.spriteManager.getCannonSprite(style);

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Radiant rotating pedestal aura under player's cannon
    if (slot.isPlayer) {
      const glowColor =
        style === 'crimson_inferno'
          ? 'rgba(249, 115, 22,'
          : style === 'emerald_royal'
          ? 'rgba(16, 185, 129,'
          : style === 'twin_gold'
          ? 'rgba(56, 189, 248,'
          : 'rgba(250, 204, 21,';
      const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, 68);
      glow.addColorStop(0, `${glowColor} ${0.42 + Math.sin(time * 3.5) * 0.1})`);
      glow.addColorStop(1, `${glowColor} 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dashed golden/tier base ring rotating slowly
      ctx.save();
      ctx.rotate(time * 0.55);
      ctx.strokeStyle = this.getStyleTrim(style);
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Soft underwater contact shadow beneath turret
    ctx.fillStyle = 'rgba(2, 12, 32, 0.42)';
    ctx.beginPath();
    ctx.arc(0, 4, 38, 0, Math.PI * 2);
    ctx.fill();

    // Rotating Turret Assembly
    ctx.save();
    ctx.rotate(slot.angle);
    ctx.translate(-recoilOffset, 0);

    // Muzzle flash bursts aligned to actual cannon barrels!
    if (slot.muzzleFlash > 0) {
      const fAlpha = Math.min(1, slot.muzzleFlash * 9);
      const flashXs =
        style === 'bronze'
          ? [[58, 0, 32]]
          : style === 'twin_gold'
          ? [
              [62, -13, 24],
              [62, 13, 24],
            ]
          : [
              [64, -18, 22],
              [70, 0, 29],
              [64, 18, 22],
            ];
      const coreTint =
        style === 'crimson_inferno'
          ? 'rgba(249, 115, 22,'
          : style === 'emerald_royal'
          ? 'rgba(16, 185, 129,'
          : style === 'twin_gold'
          ? 'rgba(56, 189, 248,'
          : 'rgba(250, 204, 21,';

      for (const [fx, fy, fr] of flashXs) {
        ctx.save();
        ctx.globalAlpha = fAlpha;
        ctx.translate(fx, fy);
        const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, fr);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.4, '#fef08a');
        fg.addColorStop(0.72, `${coreTint} 0.72)`);
        fg.addColorStop(1, `${coreTint} 0)`);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, fr, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 4-point starburst spark
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(fr * 1.1, 0);
        ctx.lineTo(3, -3.5);
        ctx.lineTo(0, -fr * 0.65);
        ctx.lineTo(-3, -3.5);
        ctx.lineTo(-fr * 0.45, 0);
        ctx.lineTo(-3, 3.5);
        ctx.lineTo(0, fr * 0.65);
        ctx.lineTo(3, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if (sprite) {
      // Draw real photorealistic 3D cannon turret image centered at its pivot ring
      const baseDrawH = (slot.isPlayer ? 92 : 76) * sprite.sizeScale;
      const drawW = baseDrawH * sprite.aspect;
      const drawX = -drawW * sprite.pivotXRatio;
      const drawY = -baseDrawH * 0.5;
      ctx.drawImage(sprite.canvas, drawX, drawY, drawW, baseDrawH);

      // Subtle living core energy pulse hovering over the turret crystal
      const corePulse = 0.22 + Math.sin(time * 5.2 + slot.slotIndex) * 0.1;
      ctx.fillStyle =
        style === 'crimson_inferno'
          ? `rgba(254, 240, 138, ${corePulse})`
          : style === 'emerald_royal'
          ? `rgba(110, 231, 183, ${corePulse})`
          : style === 'twin_gold'
          ? `rgba(125, 211, 252, ${corePulse})`
          : `rgba(253, 224, 71, ${corePulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, slot.isPlayer ? 15 : 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Fallback procedural cannon while real sprite decodes
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = this.getStyleTrim(style);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = this.getStyleBody(style);
      ctx.beginPath();
      ctx.roundRect(0, -11, 44, 22, 6);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Circular User Avatar + Royal Crown Frame + Name Pill beside every cannon (ready for real multiplayer avatars!)
    const isTop = !slot.isPlayer;
    const avX = slot.isPlayer ? 78 : 74;
    const avY = isTop ? -8 : -4;
    const avR = slot.isPlayer ? 16 : 14.5;

    // Allow fuller Arabic names without ugly mid-word cutoff
    const shortName = slot.label.length > 14 ? slot.label.slice(0, 14) : slot.label;
    ctx.save();
    ctx.translate(avX, avY);

    // Avatar inner circle
    ctx.fillStyle = slot.avatarColor || '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, avR, 0, Math.PI * 2);
    ctx.fill();

    // Inner silhouette / initials inside avatar circle
    const initials = shortName.trim().slice(0, 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10.5px Cairo, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, 0, 0.5);

    // Overlay custom royal golden crown avatar frame cleanly aligned to aperture
    const crownFrame = this.spriteManager.getUiAsset(
      slot.isPlayer ? 'framePlayerCrown' : 'frameRivalCrown'
    );
    if (crownFrame && crownFrame.hole) {
      const { cx, cy, r } = crownFrame.hole;
      const frameW = (avR / Math.max(0.18, r)) * 1.1;
      const frameH = frameW / Math.max(0.5, crownFrame.aspect);
      ctx.drawImage(crownFrame.canvas, -cx * frameW, -cy * frameH, frameW, frameH);
    } else {
      ctx.strokeStyle = slot.isPlayer ? '#fef08a' : '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, avR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mini name tag drawn AFTER crown frame and cleared below outer metallic bevel
    ctx.font = '800 9.5px Cairo, system-ui, sans-serif';
    const textW = ctx.measureText(shortName).width;
    const pillW = Math.max(avR * 2 + 12, textW + 16);
    const pillY = avR + (slot.isPlayer ? 8 : 7);
    ctx.fillStyle = 'rgba(4, 24, 58, 0.94)';
    ctx.strokeStyle = slot.isPlayer ? 'rgba(250, 204, 21, 0.9)' : 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, pillY, pillW, 16, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = slot.isPlayer ? '#fde68a' : '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortName, 0, pillY + 8.5);

    ctx.restore();

    // Active cost plaque centered directly opposite the barrel on rival cannons
    if (!slot.isPlayer) {
      const plaqueY = -44;
      ctx.fillStyle = 'rgba(4, 24, 58, 0.9)';
      ctx.strokeStyle = 'rgba(148, 210, 255, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-30, plaqueY - 10, 60, 20, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.font = '800 11px Cairo, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tier.label, 0, plaqueY + 0.5);
    }

    ctx.restore();
  }

  private getStyleTrim(style: CannonStyleId): string {
    if (style === 'crimson_inferno') return '#fca5a5';
    if (style === 'emerald_royal') return '#6ee7b7';
    if (style === 'twin_gold') return '#7dd3fc';
    return '#fde047';
  }

  private getStyleBody(style: CannonStyleId): string {
    if (style === 'crimson_inferno') return '#dc2626';
    if (style === 'emerald_royal') return '#10b981';
    if (style === 'twin_gold') return '#2563eb';
    return '#f59e0b';
  }

  private drawCoin(ctx: CanvasRenderingContext2D, coin: CoinFlightEntity, time: number): void {
    if (coin.age < coin.delay) return;
    const spin = Math.cos(time * 14 + coin.spinPhase);
    const scaleX = Math.max(0.18, Math.abs(spin)) * coin.scale;
    const scaleY = coin.scale;
    const coinSprite = this.spriteManager.getUiAsset('coinX');

    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.scale(scaleX, scaleY);

    if (coinSprite) {
      const size = 26;
      ctx.drawImage(coinSprite.canvas, -size / 2, -size / 2, size, size);
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.55, '#facc15');
    g.addColorStop(1, '#b45309');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.font = '800 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 0.5);

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: PooledParticle[]): void {
    ctx.save();
    for (const p of particles) {
      if (!p.active) continue;
      const ratio = 1 - p.age / p.duration;
      if (ratio <= 0) continue;
      ctx.globalAlpha = p.alpha * ratio;
      if (p.kind === 'bubble') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.8 + (1 - ratio) * 0.5), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * ratio, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawFloatingText(ctx: CanvasRenderingContext2D, ft: FloatingTextEntity): void {
    const progress = ft.age / ft.duration;
    const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
    const pop = progress < 0.14 ? 0.6 + (progress / 0.14) * 0.55 : 1.05;

    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale * pop, ft.scale * pop);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = ft.isBig ? '900 28px Changa, Cairo, sans-serif' : '800 21px Changa, Cairo, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(42, 18, 0, 0.92)';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);

    if (ft.subText) {
      ctx.font = '800 13px Cairo, sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(3, 21, 52, 0.95)';
      ctx.strokeText(ft.subText, 0, -24);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(ft.subText, 0, -24);
    }

    ctx.restore();
  }

  private ensureFreezeCache(w: number, h: number): HTMLCanvasElement {
    if (this.freezeCanvas && this.freezeCanvas.width === w && this.freezeCanvas.height === h) {
      return this.freezeCanvas;
    }
    const c = document.createElement('canvas');
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    const fctx = c.getContext('2d');
    if (fctx) {
      const vg = fctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.26,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.7
      );
      vg.addColorStop(0, 'rgba(186, 230, 253, 0.03)');
      vg.addColorStop(1, 'rgba(56, 189, 248, 0.36)');
      fctx.fillStyle = vg;
      fctx.fillRect(0, 0, w, h);
    }
    this.freezeCanvas = c;
    return c;
  }

  private drawFreezeOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    remainingSec: number
  ): void {
    ctx.save();
    const fade = remainingSec < 1.5 ? remainingSec / 1.5 : 1;
    ctx.globalAlpha = fade;
    ctx.drawImage(this.ensureFreezeCache(w, h), 0, 0);

    // Drifting frost sparkles
    ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
    for (let i = 0; i < 16; i++) {
      const fx = (i * 197 + time * 18) % w;
      const fy = (i * 113 + Math.sin(time + i) * 35) % h;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
