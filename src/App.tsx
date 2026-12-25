import { useEffect, useMemo, useRef, useState } from 'react';
import { FishingGameEngine } from './game/engine';
import { DemoWalletService } from './services/demoWallet';
import { UserProfileService } from './services/userProfile';
import { GameSettingsService } from './services/gameSettings';
import { TomoxIntegrationAPI } from './services/tomoxApi';
import {
  DemoWalletState,
  GameSettings,
  HudSnapshot,
  ModalId,
  TomoxBridgeStatus,
  UserProfile,
} from './types/game';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/Modals';
import { ResultsModal } from './components/ResultsModal';
import { DEMO_REFILL_AMOUNT, FREEZE_PACK_COST, INITIAL_DEMO_BALANCE } from './game/config';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FishingGameEngine | null>(null);

  const services = useMemo(() => {
    const wallet = new DemoWalletService();
    const profile = new UserProfileService();
    const settings = new GameSettingsService();
    const tomox = new TomoxIntegrationAPI();
    return { wallet, profile, settings, tomox };
  }, []);

  const [hud, setHud] = useState<HudSnapshot>({
    screen: 'title',
    balance: services.wallet.getState().balance,
    tierIndex: 2,
    tierCost: 200,
    autoFire: false,
    lockMode: false,
    lockedFishSpecies: null,
    freezeRemainingSec: 0,
    freezeCharges: 2,
    freezeCost: FREEZE_PACK_COST,
    leviathanCountdownSec: 360,
    activeBossStatus: null,
    waveBanner: null,
    bigCatchBanner: null,
    ticker: [],
    level: services.profile.getProfile().level,
    xpProgress: services.profile.getXpProgress(),
    rivalScores: [],
    session: {
      shots: 0,
      hits: 0,
      catches: 0,
      earned: 0,
      spent: 0,
      biggestCatch: 0,
      biggestSpeciesId: null,
      durationSec: 0,
    },
  });

  const [walletState, setWalletState] = useState<DemoWalletState>(() => services.wallet.getState());
  const [profileState, setProfileState] = useState<UserProfile>(() => services.profile.getProfile());
  const [settingsState, setSettingsState] = useState<GameSettings>(() => services.settings.getSettings());
  const [tomoxStatus, setTomoxStatus] = useState<TomoxBridgeStatus>(() => services.tomox.getStatus());
  const [activeModal, setActiveModal] = useState<ModalId>('none');
  const activeModalRef = useRef<ModalId>('none');
  const [lowBalanceOpen, setLowBalanceOpen] = useState(false);

  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);

  useEffect(() => {
    const unsubWallet = services.wallet.subscribe(setWalletState);
    const unsubProfile = services.profile.subscribe(setProfileState);
    const unsubSettings = services.settings.subscribe(setSettingsState);
    const unsubTomox = services.tomox.subscribe(setTomoxStatus);

    // Mount TOMOX host listener cleanly (does nothing unless switched to tomox_bridge_ready & real host sends message)
    const unmountBridge = services.tomox.mount({
      onReceiveIdentity: (playerId, displayName) => {
        services.profile.applyExternalIdentity(playerId, displayName);
      },
      onReceiveAuthorizedBalance: (demoBalance, sourceNote) => {
        services.wallet.applyAuthorizedExternalBalance(demoBalance, sourceNote);
      },
    });

    return () => {
      unsubWallet();
      unsubProfile();
      unsubSettings();
      unsubTomox();
      unmountBridge();
    };
  }, [services]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new FishingGameEngine(canvasRef.current, services, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLowBalance: () => setLowBalanceOpen(true),
    });
    engineRef.current = engine;

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (activeModalRef.current !== 'none') {
          setActiveModal('none');
        } else if (engineRef.current) {
          if (document.body.dataset.state === 'playing') engineRef.current.pauseGame();
          else if (document.body.dataset.state === 'paused') engineRef.current.resumeGame();
        }
      } else if (ev.key === 'm' || ev.key === 'M') {
        const cur = services.settings.getSettings();
        services.settings.update({ sfxEnabled: !cur.sfxEnabled, musicEnabled: !cur.musicEnabled });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      engine.dispose();
      engineRef.current = null;
    };
  }, [services]);

  const handleToggleMute = () => {
    const anyOn = settingsState.sfxEnabled || settingsState.musicEnabled;
    services.settings.update({ sfxEnabled: !anyOn, musicEnabled: !anyOn });
  };

  const handleFreezeButton = () => {
    if (hud.freezeCharges > 0 && hud.freezeRemainingSec <= 0) {
      engineRef.current?.activateFreeze();
    } else {
      setActiveModal('freeze');
    }
  };

  const muted = !settingsState.sfxEnabled && !settingsState.musicEnabled;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#021633]" dir="rtl">
      {/* Isolated Full-Viewport Ocean Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="fishing-canvas"
        className="block w-full h-full cursor-crosshair touch-none"
      />

      {/* Title Screen */}
      {hud.screen === 'title' && (
        <TitleOverlay
          balance={hud.balance}
          onStart={() => engineRef.current?.startGame()}
          onOpenGuide={() => setActiveModal('guide')}
          onOpenWallet={() => setActiveModal('wallet')}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.screen === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onOpenModal={(m) => setActiveModal(m)}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pauseGame()}
          onAdjustTier={(delta) => engineRef.current?.adjustCannonTier(delta)}
          onToggleAuto={() => engineRef.current?.setAutoFire(!hud.autoFire)}
          onToggleLock={() => engineRef.current?.setLockMode(!hud.lockMode)}
          onTriggerFreeze={handleFreezeButton}
        />
      )}

      {/* Interactive Modals */}
      <GameModals
        activeModal={activeModal}
        onClose={() => setActiveModal('none')}
        wallet={walletState}
        profile={profileState}
        xpProgress={services.profile.getXpProgress()}
        settings={settingsState}
        tomoxStatus={tomoxStatus}
        tomoxEvents={services.tomox.getRecentEvents()}
        tomoxContract={services.tomox.getApiContractPreview(profileState.playerId)}
        freezeCharges={hud.freezeCharges}
        canClaimBonus={services.wallet.canClaimDailyBonus()}
        onClaimBonus={() => {
          services.wallet.claimDailyBonus();
          services.tomox.emitEvent('BALANCE_UPDATED', profileState.playerId, {
            reason: 'daily_bonus',
            balance: services.wallet.getState().balance,
          });
        }}
        onResetBalance={() => {
          engineRef.current?.triggerTestReset();
          services.tomox.emitEvent('BALANCE_UPDATED', profileState.playerId, {
            reason: 'test_reset',
            balance: INITIAL_DEMO_BALANCE,
          });
        }}
        onRefillBalance={() => {
          services.wallet.refillForTesting(DEMO_REFILL_AMOUNT);
          services.tomox.emitEvent('BALANCE_UPDATED', profileState.playerId, {
            reason: 'test_refill',
            balance: services.wallet.getState().balance,
          });
        }}
        onBuyFreezePack={() => engineRef.current?.buyFreezePack() ?? false}
        onUpdateSettings={(patch) => services.settings.update(patch)}
        onUpdateProfileName={(name) => services.profile.updateDisplayName(name)}
        onUpdateAvatar={(idx) => services.profile.updateAvatar(idx)}
        onSwitchTomoxMode={(mode) => services.tomox.setMode(mode)}
        onSendTomoxHandshake={() => {
          services.tomox.emitEvent('HANDSHAKE', profileState.playerId, {
            displayName: profileState.displayName,
            level: profileState.level,
            demoBalance: walletState.balance,
          });
        }}
        onOpenModal={(m) => setActiveModal(m)}
        onEndSession={() => {
          setActiveModal('none');
          engineRef.current?.endSession();
        }}
      />

      {/* Pause / Results / Low Balance Modal */}
      {(hud.screen === 'paused' || hud.screen === 'gameover' || lowBalanceOpen) && (
        <ResultsModal
          mode={lowBalanceOpen ? 'low_balance' : hud.screen === 'paused' ? 'paused' : 'gameover'}
          session={hud.session}
          balance={hud.balance}
          onResume={() => {
            if (lowBalanceOpen) {
              setLowBalanceOpen(false);
            } else if (hud.screen === 'paused') {
              engineRef.current?.resumeGame();
            } else {
              engineRef.current?.startGame();
            }
          }}
          onRestartOrRefill={() => {
            services.wallet.refillForTesting(DEMO_REFILL_AMOUNT);
            setLowBalanceOpen(false);
          }}
          onEndSession={() => engineRef.current?.endSession()}
          onTitle={() => {
            setLowBalanceOpen(false);
            engineRef.current?.returnToTitle();
          }}
        />
      )}
    </div>
  );
}
