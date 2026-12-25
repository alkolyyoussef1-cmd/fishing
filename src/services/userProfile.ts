import { STORAGE_KEYS } from '../game/config';
import { applyXpGain, getXpRequiredForLevel } from '../game/rules';
import { UserProfile } from '../types/game';

function generateDemoPlayerId(): string {
  const rand = Math.floor(100000 + Math.random() * 899999);
  return `TX-DEMO-${rand}`;
}

export class UserProfileService {
  private profile: UserProfile;
  private listeners = new Set<(profile: UserProfile) => void>();

  constructor() {
    this.profile = this.load();
  }

  private load(): UserProfile {
    const fallback: UserProfile = {
      playerId: generateDemoPlayerId(),
      displayName: 'صياد فيشينج',
      avatarIndex: 0,
      xp: 0,
      level: 1,
      createdAt: Date.now(),
    };
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.profile);
      if (!raw) {
        window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(fallback));
        return fallback;
      }
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      return {
        playerId: typeof parsed.playerId === 'string' && parsed.playerId.trim() ? parsed.playerId : fallback.playerId,
        displayName:
          typeof parsed.displayName === 'string' && parsed.displayName.trim()
            ? parsed.displayName
            : fallback.displayName,
        avatarIndex: typeof parsed.avatarIndex === 'number' ? parsed.avatarIndex : 0,
        xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? parsed.xp : 0,
        level: typeof parsed.level === 'number' && parsed.level >= 1 ? parsed.level : 1,
        createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : fallback.createdAt,
      };
    } catch {
      return fallback;
    }
  }

  private save(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(this.profile));
    } catch {
      // ignore storage errors
    }
    this.listeners.forEach((fn) => fn(this.profile));
  }

  subscribe(fn: (profile: UserProfile) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getProfile(): UserProfile {
    return this.profile;
  }

  getXpProgress(): number {
    const req = getXpRequiredForLevel(this.profile.level);
    return Math.min(1, this.profile.xp / Math.max(1, req));
  }

  addXp(gain: number): { leveledUp: boolean; level: number } {
    const next = applyXpGain(this.profile.level, this.profile.xp, gain);
    this.profile = {
      ...this.profile,
      level: next.level,
      xp: next.xp,
    };
    this.save();
    return { leveledUp: next.leveledUp, level: next.level };
  }

  updateDisplayName(name: string): void {
    const cleaned = name.trim().slice(0, 24);
    if (!cleaned) return;
    this.profile = { ...this.profile, displayName: cleaned };
    this.save();
  }

  updateAvatar(index: number): void {
    this.profile = { ...this.profile, avatarIndex: Math.max(0, Math.min(5, index)) };
    this.save();
  }

  applyExternalIdentity(playerId: string, displayName?: string): void {
    const safeId = playerId.trim().slice(0, 48);
    if (!safeId) return;
    this.profile = {
      ...this.profile,
      playerId: safeId,
      displayName: displayName?.trim() ? displayName.trim().slice(0, 24) : this.profile.displayName,
    };
    this.save();
  }
}
