import {
  DAILY_BONUS_AMOUNT,
  DAILY_BONUS_COOLDOWN_MS,
  DEMO_REFILL_AMOUNT,
  FREEZE_PACK_COST,
  INITIAL_DEMO_BALANCE,
  STORAGE_KEYS,
} from '../game/config';
import {
  applyCatchReward,
  applyShotDeduction,
  createInitialWalletState,
} from '../game/rules';
import { DemoWalletState, FishSpeciesId } from '../types/game';

export class DemoWalletService {
  private state: DemoWalletState;
  private listeners = new Set<(state: DemoWalletState) => void>();

  constructor() {
    this.state = this.load();
  }

  private load(): DemoWalletState {
    if (typeof window === 'undefined') return createInitialWalletState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.wallet);
      if (!raw) return createInitialWalletState();
      const parsed = JSON.parse(raw) as Partial<DemoWalletState>;
      if (typeof parsed.balance !== 'number' || !Number.isFinite(parsed.balance)) {
        return createInitialWalletState();
      }
      return {
        ...createInitialWalletState(parsed.balance),
        ...parsed,
        catchHistory: Array.isArray(parsed.catchHistory) ? parsed.catchHistory : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      };
    } catch {
      return createInitialWalletState();
    }
  }

  private save(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.wallet, JSON.stringify(this.state));
    } catch {
      // Storage quota errors ignored silently
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  subscribe(fn: (state: DemoWalletState) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getState(): DemoWalletState {
    return this.state;
  }

  spendShot(cost: number): boolean {
    const res = applyShotDeduction(this.state, cost, Date.now());
    if (!res.ok) return false;
    this.state = res.wallet;
    this.save();
    return true;
  }

  recordCatch(
    speciesId: FishSpeciesId,
    cannonCost: number,
    reward: number,
    isCritical: boolean,
    accuracy: 'center' | 'edge'
  ): void {
    this.state = applyCatchReward(
      this.state,
      speciesId,
      cannonCost,
      reward,
      isCritical,
      accuracy,
      Date.now()
    );
    this.save();
  }

  recordHitOnly(): void {
    this.state = {
      ...this.state,
      totalHits: this.state.totalHits + 1,
    };
    this.save();
  }

  purchaseFreezePack(): boolean {
    if (this.state.balance < FREEZE_PACK_COST) return false;
    const balanceAfter = this.state.balance - FREEZE_PACK_COST;
    this.state = {
      ...this.state,
      balance: balanceAfter,
      totalSpent: this.state.totalSpent + FREEZE_PACK_COST,
      transactions: [
        {
          id: `tx-freeze-${Date.now()}`,
          timestamp: Date.now(),
          type: 'freeze',
          amount: -FREEZE_PACK_COST,
          balanceAfter,
          note: 'شراء تجميد الأسماك (شحنة واحدة)',
        },
        ...this.state.transactions.slice(0, 59),
      ],
    };
    this.save();
    return true;
  }

  canClaimDailyBonus(): boolean {
    return Date.now() - this.state.lastDailyBonusAt >= DAILY_BONUS_COOLDOWN_MS;
  }

  getDailyBonusCooldownMs(): number {
    return Math.max(0, DAILY_BONUS_COOLDOWN_MS - (Date.now() - this.state.lastDailyBonusAt));
  }

  claimDailyBonus(): boolean {
    if (!this.canClaimDailyBonus()) return false;
    const balanceAfter = this.state.balance + DAILY_BONUS_AMOUNT;
    this.state = {
      ...this.state,
      balance: balanceAfter,
      totalEarned: this.state.totalEarned + DAILY_BONUS_AMOUNT,
      lastDailyBonusAt: Date.now(),
      transactions: [
        {
          id: `tx-bonus-${Date.now()}`,
          timestamp: Date.now(),
          type: 'bonus',
          amount: DAILY_BONUS_AMOUNT,
          balanceAfter,
          note: 'مكافأة الصندوق التجريبي',
        },
        ...this.state.transactions.slice(0, 59),
      ],
    };
    this.save();
    return true;
  }

  resetBalance(amount = INITIAL_DEMO_BALANCE): void {
    const clean = Math.max(0, Math.round(amount));
    this.state = {
      ...createInitialWalletState(clean),
      transactions: [
        {
          id: `tx-reset-${Date.now()}`,
          timestamp: Date.now(),
          type: 'reset',
          amount: clean,
          balanceAfter: clean,
          note: `تهيئة الرصيد التجريبي للاختبار (${clean.toLocaleString('en-US')})`,
        },
      ],
    };
    this.save();
  }

  refillForTesting(amount = DEMO_REFILL_AMOUNT): void {
    const clean = Math.max(0, Math.round(amount));
    const balanceAfter = this.state.balance + clean;
    this.state = {
      ...this.state,
      balance: balanceAfter,
      transactions: [
        {
          id: `tx-refill-${Date.now()}`,
          timestamp: Date.now(),
          type: 'bonus',
          amount: clean,
          balanceAfter,
          note: `إضافة رصيد تجريبي للاختبار (+${clean.toLocaleString('en-US')})`,
        },
        ...this.state.transactions.slice(0, 59),
      ],
    };
    this.save();
  }

  /**
   * Used ONLY when a real authorized TOMOX CHAT host sends an explicit demo balance sync.
   * Never invoked automatically or with fake external balances.
   */
  applyAuthorizedExternalBalance(newBalance: number, sourceNote: string): void {
    const clean = Math.max(0, Math.round(newBalance));
    this.state = {
      ...this.state,
      balance: clean,
      transactions: [
        {
          id: `tx-tomox-${Date.now()}`,
          timestamp: Date.now(),
          type: 'bonus',
          amount: clean - this.state.balance,
          balanceAfter: clean,
          note: sourceNote,
        },
        ...this.state.transactions.slice(0, 59),
      ],
    };
    this.save();
  }
}
