import { STORAGE_KEYS } from '../game/config';
import { validateTomoxEventPayload } from '../game/rules';
import { IntegrationMode, TomoxBridgeStatus, TomoxOutboundEvent } from '../types/game';

interface TomoxInboundMessage {
  source?: string;
  type?: string;
  payload?: {
    playerId?: string;
    displayName?: string;
    demoBalance?: number;
    authToken?: string;
  };
}

interface TomoxNativeBridge {
  postEvent?: (jsonPayload: string) => void;
  getVersion?: () => string;
}

declare global {
  interface Window {
    TomoxChatBridge?: TomoxNativeBridge;
  }
}

export interface TomoxHostCallbacks {
  onReceiveIdentity?: (playerId: string, displayName?: string) => void;
  onReceiveAuthorizedBalance?: (demoBalance: number, sourceNote: string) => void;
}

/**
 * Clean TOMOX CHAT Integration Adapter.
 * - Operates in 'standalone' demo mode by default without faking external links.
 * - Exposes a clean, documented WebView / postMessage bridge interface
 *   ready to bind to TOMOX CHAT when hosted inside an authorized container.
 */
export class TomoxIntegrationAPI {
  private mode: IntegrationMode = 'standalone';
  private queuedEvents: TomoxOutboundEvent[] = [];
  private lastSyncAt: number | null = null;
  private hostOrigin: string | null = null;
  private protocolVersion = '1.0.0';
  private callbacks: TomoxHostCallbacks = {};
  private messageListener: ((ev: MessageEvent) => void) | null = null;
  private listeners = new Set<(status: TomoxBridgeStatus) => void>();

  constructor() {
    this.load();
  }

  private load(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.tomox);
      if (raw) {
        const parsed = JSON.parse(raw) as { mode?: IntegrationMode };
        if (parsed.mode === 'standalone' || parsed.mode === 'tomox_bridge_ready') {
          this.mode = parsed.mode;
        }
      }
    } catch {
      // ignore
    }
  }

  private save(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.tomox, JSON.stringify({ mode: this.mode }));
    } catch {
      // ignore
    }
    this.notify();
  }

  private notify(): void {
    const status = this.getStatus();
    this.listeners.forEach((fn) => fn(status));
  }

  subscribe(fn: (status: TomoxBridgeStatus) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  detectNativeBridge(): boolean {
    if (typeof window === 'undefined') return false;
    return typeof window.TomoxChatBridge?.postEvent === 'function';
  }

  getStatus(): TomoxBridgeStatus {
    return {
      mode: this.mode,
      bridgeDetected: this.detectNativeBridge(),
      hostOrigin: this.hostOrigin,
      lastSyncAt: this.lastSyncAt,
      queuedEvents: this.queuedEvents.length,
      protocolVersion: this.protocolVersion,
    };
  }

  getRecentEvents(): TomoxOutboundEvent[] {
    return [...this.queuedEvents].slice(0, 12);
  }

  setMode(mode: IntegrationMode): void {
    this.mode = mode;
    this.save();
  }

  mount(callbacks: TomoxHostCallbacks): () => void {
    this.callbacks = callbacks;
    if (typeof window === 'undefined') return () => {};

    this.messageListener = (ev: MessageEvent) => {
      if (this.mode !== 'tomox_bridge_ready') return;
      const data = ev.data as TomoxInboundMessage | null;
      if (!data || data.source !== 'TOMOX_CHAT_HOST') return;
      if (!data.payload || typeof data.payload !== 'object') return;

      // Require explicit host handshake / payload structure before syncing
      this.hostOrigin = ev.origin || null;
      this.lastSyncAt = Date.now();

      if (data.type === 'INIT_PLAYER' && typeof data.payload.playerId === 'string') {
        this.callbacks.onReceiveIdentity?.(data.payload.playerId, data.payload.displayName);
      }

      if (
        data.type === 'SYNC_DEMO_BALANCE' &&
        typeof data.payload.demoBalance === 'number' &&
        Number.isFinite(data.payload.demoBalance) &&
        typeof data.payload.authToken === 'string' &&
        data.payload.authToken.length >= 8
      ) {
        this.callbacks.onReceiveAuthorizedBalance?.(
          data.payload.demoBalance,
          'مزامنة رصيد تجريبي من TOMOX CHAT'
        );
      }

      this.notify();
    };

    window.addEventListener('message', this.messageListener);

    return () => {
      if (this.messageListener) {
        window.removeEventListener('message', this.messageListener);
        this.messageListener = null;
      }
    };
  }

  emitEvent(
    type: TomoxOutboundEvent['type'],
    playerId: string,
    payload: Record<string, unknown>
  ): TomoxOutboundEvent {
    const event: TomoxOutboundEvent = {
      eventId: `tmx-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      type,
      playerId,
      timestamp: Date.now(),
      mode: this.mode,
      payload,
    };

    if (!validateTomoxEventPayload(event)) {
      return event;
    }

    // Store capped local outbound buffer for inspection and replay
    this.queuedEvents = [event, ...this.queuedEvents.slice(0, 49)];

    if (this.mode === 'tomox_bridge_ready' && typeof window !== 'undefined') {
      if (this.detectNativeBridge()) {
        try {
          window.TomoxChatBridge?.postEvent?.(JSON.stringify(event));
          this.lastSyncAt = Date.now();
        } catch {
          // keep queued
        }
      } else if (window.parent && window.parent !== window) {
        try {
          window.parent.postMessage({ source: 'FISHING_GAME_APP', event }, '*');
          this.lastSyncAt = Date.now();
        } catch {
          // keep queued
        }
      }
    }

    this.notify();
    return event;
  }

  getApiContractPreview(playerId: string): string {
    return JSON.stringify(
      {
        protocol: 'TOMOX_CHAT_WEBVIEW_BRIDGE',
        version: this.protocolVersion,
        gameId: 'fishing_ar_demo',
        playerId,
        mode: this.mode,
        inboundMessages: [
          {
            source: 'TOMOX_CHAT_HOST',
            type: 'INIT_PLAYER',
            payload: { playerId: 'TX-USER-ID', displayName: 'اسم اللاعب' },
          },
          {
            source: 'TOMOX_CHAT_HOST',
            type: 'SYNC_DEMO_BALANCE',
            payload: { demoBalance: 50000, authToken: 'HOST_SESSION_TOKEN' },
          },
        ],
        outboundEvents: ['HANDSHAKE', 'SESSION_START', 'FISH_CAUGHT', 'SKILL_USED', 'BALANCE_UPDATED', 'SESSION_END'],
      },
      null,
      2
    );
  }
}
