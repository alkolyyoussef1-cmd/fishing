import { STORAGE_KEYS } from '../game/config';
import { GameSettings } from '../types/game';

const DEFAULT_SETTINGS: GameSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  rivalsEnabled: true,
  highQuality: true,
  language: 'ar',
  autoLockBoss: false,
};

export class GameSettingsService {
  private settings: GameSettings;
  private listeners = new Set<(settings: GameSettings) => void>();

  constructor() {
    this.settings = this.load();
  }

  private load(): GameSettings {
    if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.settings);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private save(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    this.listeners.forEach((fn) => fn(this.settings));
  }

  subscribe(fn: (settings: GameSettings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getSettings(): GameSettings {
    return this.settings;
  }

  update(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.save();
  }
}
