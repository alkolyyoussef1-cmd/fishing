import { CannonStyleId, FishSpeciesId } from '../types/game';

/**
 * Exact generated asset paths from generate_image batches.
 * Vite copies src/assets into dist/src/assets via copy-unbundled-src-assets plugin.
 */
const RAW_FISH_PATHS = {
  leviathan: '/src/assets/images/fish_leviathan_10m_1798176958333.jpg',
  shark: '/src/assets/images/fish_shark_5m_1798176959480.jpg',
  dragon: '/src/assets/images/fish_dragon_1m_1798176961083.jpg',
  octopus: '/src/assets/images/fish_octopus_500k_1798176959883.jpg',
  turtle: '/src/assets/images/fish_turtle_100k_1798176961205.jpg',
  clownfish: '/src/assets/images/fish_clownfish_real_1798176962303.jpg',
};

export type UiAssetId =
  | 'coinStack'
  | 'coinX'
  | 'frameRank1'
  | 'frameRank2'
  | 'frameRank3'
  | 'framePlayerCrown'
  | 'frameRivalCrown';

const RAW_UI_ASSETS: Record<UiAssetId, { path: string; seedCenter: boolean; maxSize: number; edgeThreshold: number }> = {
  coinStack: {
    path: '/src/assets/images/coin_gold_stack_1798178450279.jpg',
    seedCenter: false,
    maxSize: 220,
    edgeThreshold: 212,
  },
  coinX: {
    path: '/src/assets/images/coin_gold_x_1798178451113.jpg',
    seedCenter: false,
    maxSize: 128,
    edgeThreshold: 212,
  },
  frameRank1: {
    path: '/src/assets/images/frame_rank_1_1798178452392.jpg',
    seedCenter: true,
    maxSize: 280,
    edgeThreshold: 208,
  },
  frameRank2: {
    path: '/src/assets/images/frame_rank_2_1798178452227.jpg',
    seedCenter: true,
    maxSize: 280,
    edgeThreshold: 208,
  },
  frameRank3: {
    path: '/src/assets/images/frame_rank_3_1798178515457.jpg',
    seedCenter: true,
    maxSize: 280,
    edgeThreshold: 208,
  },
  framePlayerCrown: {
    path: '/src/assets/images/frame_player_crown_1798178514715.jpg',
    seedCenter: true,
    maxSize: 280,
    edgeThreshold: 208,
  },
  frameRivalCrown: {
    path: '/src/assets/images/frame_rival_crown_1798178513983.jpg',
    seedCenter: true,
    maxSize: 280,
    edgeThreshold: 208,
  },
};

const RAW_CANNON_PATHS: Record<CannonStyleId, { path: string; trimRightRatio: number; pivotXRatio: number; sizeScale: number }> = {
  bronze: {
    path: '/src/assets/images/cannon_bronze_tier_1798177457445.jpg',
    trimRightRatio: 0.87, // cleanly clips static blue muzzle beam
    pivotXRatio: 0.42,
    sizeScale: 1.0,
  },
  twin_gold: {
    path: '/src/assets/images/cannon_twin_sapphire_1798177457679.jpg',
    trimRightRatio: 1.0,
    pivotXRatio: 0.36,
    sizeScale: 1.08,
  },
  emerald_royal: {
    path: '/src/assets/images/cannon_emerald_royal_1798177458613.jpg',
    trimRightRatio: 0.865, // cleanly clips static green muzzle plumes
    pivotXRatio: 0.36,
    sizeScale: 1.15,
  },
  crimson_inferno: {
    path: '/src/assets/images/cannon_crimson_inferno_1798177458802.jpg',
    trimRightRatio: 1.0,
    pivotXRatio: 0.36,
    sizeScale: 1.2,
  },
};

export interface LoadedFishSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  aspect: number;
}

export interface LoadedCannonSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  aspect: number;
  pivotXRatio: number;
  sizeScale: number;
}

export interface LoadedUiAsset {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  width: number;
  height: number;
  aspect: number;
  hole?: { cx: number; cy: number; r: number };
}

interface ExtractedResult {
  canvas: HTMLCanvasElement;
  hole?: { cx: number; cy: number; r: number };
}

/**
 * Removes ONLY the pure white outer background using zero-allocation BFS border flood-fill,
 * preserving all interior white markings (clownfish stripes, shark teeth, ivory scales, metallic highlights).
 * When seedCenter is true (for circular avatar frames), also floods from the exact center to clear the aperture
 * and computes normalized hole geometry (cx, cy, r) for pixel-perfect avatar alignment.
 */
function extractTransparentCanvasEx(
  img: HTMLImageElement,
  maxWidth: number,
  options?: {
    colorTransform?: (r: number, g: number, b: number) => [number, number, number];
    trimRightRatio?: number;
    edgeThreshold?: number;
    removeInteriorPureWhite?: boolean;
    seedCenter?: boolean;
  }
): ExtractedResult {
  const trimR = options?.trimRightRatio ?? 1.0;
  const srcW = Math.max(1, Math.round(img.naturalWidth * trimR));
  const srcH = Math.max(1, img.naturalHeight);
  const scale = Math.min(1, maxWidth / srcW);
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { canvas: c };

  ctx.drawImage(img, 0, 0, srcW, srcH, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const isHole = options?.seedCenter ? new Uint8Array(total) : null;

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const minFloor = options?.edgeThreshold ?? 210;

  const isNearWhite = (idx: number): boolean => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    return maxC >= 224 && minC >= minFloor && maxC - minC <= 34;
  };

  const pushIfBg = (x: number, y: number, markHole = false) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isNearWhite(idx)) {
      isBg[idx] = 1;
      if (markHole && isHole) isHole[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed flood-fill from all 4 outer edges
  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0, false);
    pushIfBg(x, h - 1, false);
  }
  for (let y = 1; y < h - 1; y++) {
    pushIfBg(0, y, false);
    pushIfBg(w - 1, y, false);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    pushIfBg(x + 1, y, false);
    pushIfBg(x - 1, y, false);
    pushIfBg(x, y + 1, false);
    pushIfBg(x, y - 1, false);
  }

  // Dual-seed flood-fill from center aperture for circular frames
  let holeMinX = w;
  let holeMaxX = 0;
  let holeMinY = h;
  let holeMaxY = 0;
  let holeCount = 0;

  if (options?.seedCenter && isHole) {
    head = 0;
    tail = 0;
    // Sample a small 3x3 patch near center (slightly shifted up to hit winged frames cleanly too)
    const cx0 = w >> 1;
    const cy0 = Math.round(h * 0.46);
    for (let dy = -6; dy <= 6; dy += 3) {
      for (let dx = -6; dx <= 6; dx += 3) {
        pushIfBg(cx0 + dx, cy0 + dy, true);
      }
    }
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      holeCount++;
      if (x < holeMinX) holeMinX = x;
      if (x > holeMaxX) holeMaxX = x;
      if (y < holeMinY) holeMinY = y;
      if (y > holeMaxY) holeMaxY = y;
      pushIfBg(x + 1, y, true);
      pushIfBg(x - 1, y, true);
      pushIfBg(x, y + 1, true);
      pushIfBg(x, y - 1, true);
    }
  }

  const colorTransform = options?.colorTransform;
  const clearInterior = options?.removeInteriorPureWhite === true;

  // Clear background pixels & optionally clear enclosed pure-white pockets (e.g. between octopus tentacles)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (isBg[idx]) {
        data[p + 3] = 0;
        continue;
      }
      if (
        clearInterior &&
        data[p] >= 242 &&
        data[p + 1] >= 242 &&
        data[p + 2] >= 242 &&
        Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]) <= 14
      ) {
        data[p + 3] = 0;
        continue;
      }
      const nearBg =
        (x > 0 && isBg[idx - 1]) ||
        (x < w - 1 && isBg[idx + 1]) ||
        (y > 0 && isBg[idx - w]) ||
        (y < h - 1 && isBg[idx + w]);
      if (nearBg) {
        const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
        if (lum > 186) {
          data[p + 3] = Math.round(data[p + 3] * Math.max(0.12, (255 - lum) / 69));
        }
      }
      if (colorTransform && data[p + 3] > 0) {
        const [nr, ng, nb] = colorTransform(data[p], data[p + 1], data[p + 2]);
        data[p] = nr;
        data[p + 1] = ng;
        data[p + 2] = nb;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Tightly crop transparent padding so animation slices, hitboxes, and turret pivots stay exact
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return { canvas: c };

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  const cctx = cropped.getContext('2d');
  if (cctx) {
    cctx.drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);
  }

  let hole: { cx: number; cy: number; r: number } | undefined;
  if (options?.seedCenter && holeCount > 100 && holeMaxX > holeMinX && holeMaxY > holeMinY) {
    const hcx = ((holeMinX + holeMaxX) / 2 - minX) / cw;
    const hcy = ((holeMinY + holeMaxY) / 2 - minY) / ch;
    const rx = (holeMaxX - holeMinX) / 2 / cw;
    const ry = (holeMaxY - holeMinY) / 2 / ch;
    hole = {
      cx: hcx,
      cy: hcy,
      r: Math.min(rx, (ry * ch) / cw), // radius normalized to cropped width
    };
  }

  return { canvas: cropped, hole };
}

function extractTransparentCanvas(
  img: HTMLImageElement,
  maxWidth: number,
  options?: {
    colorTransform?: (r: number, g: number, b: number) => [number, number, number];
    trimRightRatio?: number;
    edgeThreshold?: number;
    removeInteriorPureWhite?: boolean;
  }
): HTMLCanvasElement {
  return extractTransparentCanvasEx(img, maxWidth, options).canvas;
}

// Fast RGB hue-shift helper for crisp photorealistic reef fish variants
function shiftHueColor(
  r: number,
  g: number,
  b: number,
  deg: number,
  satScale = 1.0,
  valScale = 1.0
): [number, number, number] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const lumR = 0.299;
  const lumG = 0.587;
  const lumB = 0.114;

  let nr =
    (lumR + (1 - lumR) * cos - lumR * sin) * r +
    (lumG - lumG * cos - lumG * sin) * g +
    (lumB - lumB * cos + (1 - lumB) * sin) * b;
  let ng =
    (lumR - lumR * cos + 0.143 * sin) * r +
    (lumG + (1 - lumG) * cos + 0.14 * sin) * g +
    (lumB - lumB * cos - 0.283 * sin) * b;
  let nb =
    (lumR - lumR * cos - (1 - lumR) * sin) * r +
    (lumG - lumG * cos + lumG * sin) * g +
    (lumB + (1 - lumB) * cos + lumB * sin) * b;

  const gray = nr * lumR + ng * lumG + nb * lumB;
  nr = (gray + (nr - gray) * satScale) * valScale;
  ng = (gray + (ng - gray) * satScale) * valScale;
  nb = (gray + (nb - gray) * satScale) * valScale;

  return [
    Math.max(0, Math.min(255, Math.round(nr))),
    Math.max(0, Math.min(255, Math.round(ng))),
    Math.max(0, Math.min(255, Math.round(nb))),
  ];
}

export class FishSpriteManager {
  private sprites = new Map<FishSpeciesId, LoadedFishSprite>();
  private fishDataUrls = new Map<FishSpeciesId, string>();
  private cannons = new Map<CannonStyleId, LoadedCannonSprite>();
  private uiAssets = new Map<UiAssetId, LoadedUiAsset>();
  private listeners = new Set<() => void>();
  private loadingStarted = false;

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  loadAll(): void {
    if (this.loadingStarted || typeof Image === 'undefined') return;
    this.loadingStarted = true;

    const loadImage = (src: string, onReady: (img: HTMLImageElement) => void) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        onReady(img);
        this.notify();
      };
      img.onerror = () => {
        // Fallback procedural renderer stays active automatically if asset fails
      };
      img.src = src;
    };

    const registerFish = (id: FishSpeciesId, canvas: HTMLCanvasElement) => {
      this.sprites.set(id, {
        canvas,
        width: canvas.width,
        height: canvas.height,
        aspect: canvas.width / Math.max(1, canvas.height),
      });
      try {
        // Downscaled crisp transparent thumbnail URL for Help Guide / Records / Leaderboard
        const thumbMax = 148;
        const tScale = Math.min(1, thumbMax / Math.max(canvas.width, canvas.height));
        const tc = document.createElement('canvas');
        tc.width = Math.max(1, Math.round(canvas.width * tScale));
        tc.height = Math.max(1, Math.round(canvas.height * tScale));
        const tctx = tc.getContext('2d');
        if (tctx) {
          tctx.drawImage(canvas, 0, 0, tc.width, tc.height);
          this.fishDataUrls.set(id, tc.toDataURL('image/png'));
        }
      } catch {
        // ignore data url errors in restricted contexts
      }
    };

    // --- Real Fish Assets ---
    loadImage(RAW_FISH_PATHS.leviathan, (img) => {
      registerFish('goldboss', extractTransparentCanvas(img, 540));
    });

    loadImage(RAW_FISH_PATHS.shark, (img) => {
      registerFish('shark', extractTransparentCanvas(img, 460));
      registerFish(
        'reefshark',
        extractTransparentCanvas(img, 300, {
          colorTransform: (r, g, b) => shiftHueColor(r, g, b, -22, 1.15, 1.05),
        })
      );
    });

    loadImage(RAW_FISH_PATHS.dragon, (img) => {
      registerFish('dragoncroc', extractTransparentCanvas(img, 420));
      registerFish(
        'spikefish',
        extractTransparentCanvas(img, 270, {
          colorTransform: (r, g, b) => shiftHueColor(r, g, b, 34, 1.12, 1.02),
        })
      );
    });

    loadImage(RAW_FISH_PATHS.octopus, (img) => {
      registerFish('octopus', extractTransparentCanvas(img, 320, { removeInteriorPureWhite: true }));
    });

    loadImage(RAW_FISH_PATHS.turtle, (img) => {
      registerFish('turtle', extractTransparentCanvas(img, 300));
    });

    loadImage(RAW_FISH_PATHS.clownfish, (img) => {
      registerFish('clownfish', extractTransparentCanvas(img, 220));
      registerFish(
        'bluetang',
        extractTransparentCanvas(img, 220, {
          colorTransform: (r, g, b) => shiftHueColor(r, g, b, 195, 1.25, 1.02),
        })
      );
      registerFish(
        'butterfly',
        extractTransparentCanvas(img, 220, {
          colorTransform: (r, g, b) => shiftHueColor(r, g, b, 36, 1.18, 1.08),
        })
      );
    });

    // --- Upgraded Real 3D Cannon Turret Assets ---
    (Object.keys(RAW_CANNON_PATHS) as CannonStyleId[]).forEach((style) => {
      const cfg = RAW_CANNON_PATHS[style];
      loadImage(cfg.path, (img) => {
        const canvas = extractTransparentCanvas(img, 280, {
          trimRightRatio: cfg.trimRightRatio,
          edgeThreshold: 206,
        });
        this.cannons.set(style, {
          canvas,
          width: canvas.width,
          height: canvas.height,
          aspect: canvas.width / Math.max(1, canvas.height),
          pivotXRatio: cfg.pivotXRatio,
          sizeScale: cfg.sizeScale,
        });
      });
    });

    // --- Custom Coin & Royal/Rank Avatar Frame Assets ---
    (Object.keys(RAW_UI_ASSETS) as UiAssetId[]).forEach((id) => {
      const cfg = RAW_UI_ASSETS[id];
      loadImage(cfg.path, (img) => {
        const extracted = extractTransparentCanvasEx(img, cfg.maxSize, {
          seedCenter: cfg.seedCenter,
          edgeThreshold: cfg.edgeThreshold,
        });
        let dataUrl = '';
        try {
          dataUrl = extracted.canvas.toDataURL('image/png');
        } catch {
          // ignore restricted contexts
        }
        this.uiAssets.set(id, {
          canvas: extracted.canvas,
          dataUrl,
          width: extracted.canvas.width,
          height: extracted.canvas.height,
          aspect: extracted.canvas.width / Math.max(1, extracted.canvas.height),
          hole: extracted.hole,
        });
      });
    });
  }

  getSprite(speciesId: FishSpeciesId): LoadedFishSprite | null {
    return this.sprites.get(speciesId) ?? null;
  }

  getFishDataUrl(speciesId: FishSpeciesId): string | null {
    return this.fishDataUrls.get(speciesId) ?? null;
  }

  getCannonSprite(style: CannonStyleId): LoadedCannonSprite | null {
    return this.cannons.get(style) ?? null;
  }

  getUiAsset(id: UiAssetId): LoadedUiAsset | null {
    return this.uiAssets.get(id) ?? null;
  }
}

export const sharedSpriteManager = new FishSpriteManager();
