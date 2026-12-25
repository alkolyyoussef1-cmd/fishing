import { formatCompactNumber, formatExactNumber, formatTimerMMSS } from '../game/rules';
import { HudSnapshot, ModalId } from '../types/game';
import { FishIconSvg } from './FishIconSvg';
import {
  AutoFireIcon,
  CoinStackIcon,
  CoinXIcon,
  CrownIcon,
  GearIcon,
  HelpIcon,
  PauseIcon,
  SnowflakeIcon,
  SoundIcon,
  TargetReticleIcon,
  TreasureChestIcon,
  TrophyIcon,
} from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onOpenModal: (modal: ModalId) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onAdjustTier: (delta: number) => void;
  onToggleAuto: () => void;
  onToggleLock: () => void;
  onTriggerFreeze: () => void;
}

export function GameHud({
  hud,
  muted,
  onOpenModal,
  onToggleMute,
  onPause,
  onAdjustTier,
  onToggleAuto,
  onToggleLock,
  onTriggerFreeze,
}: GameHudProps) {
  const canDecrease = hud.tierIndex > 0;
  const canIncrease = hud.tierIndex < 9;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* TOP BAR matching reference video */}
      <div className="w-full px-3 pt-2.5 sm:px-5 sm:pt-3 flex items-center justify-between gap-2 pointer-events-none">
        {/* Right side (RTL start): Leaderboard & Records buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenModal('leaderboard');
            }}
            className="aqua-btn px-3 sm:px-4 h-9 sm:h-10 rounded-full text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            aria-label="الترتيب"
          >
            <CrownIcon className="w-4 h-4 shrink-0" />
            <span>الترتيب</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenModal('records');
            }}
            className="aqua-btn px-3 sm:px-4 h-9 sm:h-10 rounded-full text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            aria-label="سجلات الصيد"
          >
            <TrophyIcon className="w-4 h-4 shrink-0" />
            <span>الفوز</span>
          </button>
        </div>

        {/* Center Boss Countdown or Live 10M / 5M Struggle HP Bar */}
        <div className="hidden sm:flex items-center justify-center pointer-events-none">
          {hud.activeBossStatus ? (
            <div className="px-3.5 py-1 rounded-full bg-[#062452]/92 border-2 border-amber-300 shadow-lg flex items-center gap-2.5">
              <FishIconSvg speciesId={hud.activeBossStatus.speciesId} className="w-7 h-5 shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-[140px]">
                <div className="flex items-center justify-between text-[10px] font-black text-amber-200 leading-none">
                  <span>{hud.activeBossStatus.nameAr}</span>
                  <span className="tabular-nums">{formatCompactNumber(hud.activeBossStatus.reward)}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-amber-200/40">
                  <div
                    className="h-full bg-gradient-to-l from-amber-300 via-amber-500 to-rose-500 transition-all duration-150"
                    style={{ width: `${Math.round(hud.activeBossStatus.hpRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div
              data-testid="leviathan-timer"
              className="px-3.5 py-1 rounded-full bg-[#062452]/85 border border-amber-300/65 text-[11px] font-extrabold text-amber-200 flex items-center gap-1.5 tabular-nums whitespace-nowrap"
            >
              <CrownIcon className="w-3.5 h-3.5 shrink-0" />
              <span>ملك المحيط 10M: {formatTimerMMSS(hud.leviathanCountdownSec)}</span>
            </div>
          )}
        </div>

        {/* Left side (RTL end): Utility circular aqua buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenModal('guide');
            }}
            className="aqua-btn w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            aria-label="المساعدة"
          >
            <HelpIcon className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="aqua-btn w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          >
            <SoundIcon muted={muted} className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenModal('settings');
            }}
            className="aqua-btn w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            aria-label="الإعدادات"
          >
            <GearIcon className="w-4.5 h-4.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="aqua-btn w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            aria-label="إيقاف مؤقت"
          >
            <PauseIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Compact mobile-only boss timer / HP pill */}
      <div className="sm:hidden fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        {hud.activeBossStatus ? (
          <div className="px-3 py-1 rounded-full bg-[#062452]/92 border border-amber-300 text-[10px] font-black text-amber-200 flex items-center gap-1.5 whitespace-nowrap">
            <span>{formatCompactNumber(hud.activeBossStatus.reward)}</span>
            <div className="w-16 h-1.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.activeBossStatus.hpRatio * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="px-2.5 py-0.5 rounded-full bg-[#062452]/80 border border-amber-300/60 text-[10px] font-bold text-amber-200 tabular-nums whitespace-nowrap">
            10M · {formatTimerMMSS(hud.leviathanCountdownSec)}
          </div>
        )}
      </div>

      {/* Wave / Boss Arrival Banner */}
      {hud.waveBanner && (
        <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="px-5 py-1.5 rounded-full bg-amber-500/90 border-2 border-amber-100 text-[#3d1d00] font-extrabold text-sm sm:text-base shadow-lg whitespace-nowrap">
            {hud.waveBanner}
          </div>
        </div>
      )}

      {/* Big Catch Celebration Badge */}
      {hud.bigCatchBanner && (
        <div className="fixed top-28 sm:top-32 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center">
          <div className="ocean-panel px-5 py-2.5 rounded-2xl flex items-center gap-3 shadow-2xl">
            <FishIconSvg speciesId={hud.bigCatchBanner.speciesId} className="w-11 h-8 shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-xs font-bold text-sky-100">{hud.bigCatchBanner.nameAr}</span>
              <span className="text-xl sm:text-2xl font-display font-black text-amber-300 tabular-nums text-stroke-gold flex items-center gap-1.5">
                <CoinXIcon className="w-6 h-6 shrink-0" />
                <span>+{formatExactNumber(hud.bigCatchBanner.reward)}</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* LEFT SIDE FLOATING TICKER ("آخر المكافآت") — exact visual match to reference */}
      <div className="fixed top-14 sm:top-20 left-2 sm:left-4 w-[96px] sm:w-[132px] pointer-events-auto flex flex-col rounded-xl overflow-hidden border-2 border-sky-200/75 bg-[#094a91]/82 shadow-xl">
        <div className="bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-[#3d1d00] text-[10px] sm:text-xs font-black text-center py-1 px-1 whitespace-nowrap">
          آخر المكافآت
        </div>
        <div className="max-h-[144px] sm:max-h-[210px] overflow-y-auto ticker-scroll divide-y divide-sky-200/20 px-1.5 py-1">
          {hud.ticker.length === 0 ? (
            <div className="text-[10px] text-sky-100/75 text-center py-3">ابدأ الصيد!</div>
          ) : (
            hud.ticker.slice(0, 7).map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-1 py-1">
                <FishIconSvg speciesId={item.speciesId} className="w-7 h-5 shrink-0" />
                <span
                  className={`text-[11px] sm:text-xs font-extrabold tabular-nums ${
                    item.isPlayer ? 'text-amber-300' : 'text-sky-100'
                  }`}
                >
                  {formatCompactNumber(item.reward)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Freeze Active Countdown Badge */}
      {hud.freezeRemainingSec > 0 && (
        <div className="fixed top-16 right-3 sm:right-5 pointer-events-none">
          <div className="px-3.5 py-1.5 rounded-full bg-sky-400/90 border-2 border-white text-[#042347] font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-lg tabular-nums">
            <SnowflakeIcon className="w-4 h-4" />
            <span>{hud.freezeRemainingSec.toFixed(1)}ث</span>
          </div>
        </div>
      )}

      {/* BOTTOM DOCK matching video layout */}
      <div className="w-full px-1.5 pb-2 sm:px-5 sm:pb-4 flex items-end justify-between gap-1 sm:gap-2 pointer-events-none">
        {/* Bottom-Right (RTL start): Treasure Chest + Demo Balance + Level */}
        <div className="flex flex-col items-start gap-1 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenModal('wallet');
            }}
            className="flex flex-col items-center cursor-pointer group"
            aria-label="المحفظة والصندوق"
          >
            <TreasureChestIcon className="w-8 h-7 sm:w-12 sm:h-11 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] transition-transform group-hover:scale-105" />
            <span className="text-[9px] sm:text-[11px] font-extrabold text-amber-200 text-stroke-dark -mt-1 whitespace-nowrap">
              مستوى {hud.level}
            </span>
          </button>

          <button
            type="button"
            data-testid="demo-balance-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenModal('wallet');
            }}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[#062452]/92 border-2 border-amber-300/80 shadow-lg cursor-pointer hover:border-amber-200"
            aria-label="رصيد تجريبي"
          >
            <CoinStackIcon className="w-5 h-5 sm:w-7 sm:h-7 shrink-0" />
            <span
              data-testid="demo-balance-value"
              className="text-[11px] sm:text-base font-display font-black text-amber-300 tabular-nums whitespace-nowrap"
            >
              {formatExactNumber(hud.balance)}
            </span>
          </button>
        </div>

        {/* Bottom-Center: Player Cannon Tier Controls (- / Cost / +) centered directly under player turret */}
        <div className="flex items-center gap-1 sm:gap-3 mb-0.5 sm:mb-1 pointer-events-auto shrink-0">
          <button
            type="button"
            disabled={!canDecrease}
            onClick={(e) => {
              e.currentTarget.blur();
              onAdjustTier(-1);
            }}
            className="gold-btn w-7 h-7 sm:w-10 sm:h-10 rounded-full text-base sm:text-xl font-black flex items-center justify-center cursor-pointer disabled:opacity-40"
            aria-label="تقليل قوة المدفع"
          >
            -
          </button>
          <div className="px-1.5 sm:px-3 py-1 rounded-full bg-[#062452]/92 border border-amber-300/80 text-center min-w-[46px] sm:min-w-[68px]">
            <span
              data-testid="cannon-cost-value"
              className="text-[10px] sm:text-sm font-black text-amber-300 tabular-nums"
            >
              {formatExactNumber(hud.tierCost)}
            </span>
          </div>
          <button
            type="button"
            disabled={!canIncrease}
            onClick={(e) => {
              e.currentTarget.blur();
              onAdjustTier(1);
            }}
            className="gold-btn w-7 h-7 sm:w-10 sm:h-10 rounded-full text-base sm:text-xl font-black flex items-center justify-center cursor-pointer disabled:opacity-40"
            aria-label="زيادة قوة المدفع"
          >
            +
          </button>
        </div>

        {/* Bottom-Left (RTL end): Freeze Skill + Target Lock + Auto Fire */}
        <div className="flex items-center gap-1 sm:gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerFreeze();
            }}
            className="relative aqua-btn w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            aria-label="تجميد الأسماك"
          >
            <SnowflakeIcon className="w-4 h-4 sm:w-6 sm:h-6" />
            <span className="text-[8px] sm:text-[10px] font-extrabold leading-none">تجميد</span>
            <span className="absolute -top-1.5 -right-1 min-w-[16px] sm:min-w-[20px] h-4 sm:h-5 px-1 rounded-full bg-amber-400 border border-[#451a03] text-[#3d1d00] text-[8.5px] sm:text-[10px] font-black flex items-center justify-center tabular-nums">
              {hud.freezeCharges}
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleLock();
            }}
            className={`w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              hud.lockMode ? 'gold-btn' : 'aqua-btn'
            }`}
            aria-label="قفل الهدف"
          >
            <TargetReticleIcon className="w-4 h-4 sm:w-6 sm:h-6" />
            <span className="text-[8px] sm:text-[10px] font-extrabold leading-none">قفل</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleAuto();
            }}
            className={`w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              hud.autoFire ? 'coral-btn ring-2 ring-amber-200' : 'gold-btn'
            }`}
            aria-label="إطلاق تلقائي"
          >
            <AutoFireIcon className="w-4 h-4 sm:w-6 sm:h-6" />
            <span className="text-[8px] sm:text-[10px] font-extrabold leading-none">
              {hud.autoFire ? 'إيقاف' : 'تلقائي'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
