import { useState } from 'react';
import {
  AVATAR_COLORS,
  DAILY_BONUS_AMOUNT,
  FISH_SPECIES_LIST,
  FREEZE_DURATION_SEC,
  FREEZE_PACK_CHARGES,
  FREEZE_PACK_COST,
  RIVAL_PROFILES,
} from '../game/config';
import { formatCompactNumber, formatExactNumber } from '../game/rules';
import {
  DemoWalletState,
  GameSettings,
  LeaderboardEntry,
  ModalId,
  TomoxBridgeStatus,
  TomoxOutboundEvent,
  UserProfile,
} from '../types/game';
import { FishIconSvg } from './FishIconSvg';
import { BridgeIcon, CoinStackIcon, CoinXIcon, CrownIcon, FramedAvatar, SnowflakeIcon, TrophyIcon } from './Icons';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

function ModalShell({ title, onClose, children, maxWidth = 'max-w-lg' }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#010b1f]/70"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`relative w-full ${maxWidth} ocean-panel rounded-3xl p-4 sm:p-5 max-h-[88vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Golden Ribbon Header */}
        <div className="relative flex items-center justify-center mb-3">
          <div className="px-6 py-1.5 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-2 border-amber-100 text-[#3d1d00] font-display font-black text-base sm:text-lg shadow-md flex items-center gap-2">
            <CrownIcon className="w-5 h-5" />
            <span>{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute left-0 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full aqua-btn flex items-center justify-center text-lg font-black cursor-pointer"
            aria-label="إغلاق"
          >
            ×
          </button>
        </div>

        <div className="overflow-y-auto modal-scroll flex-1 space-y-3">{children}</div>
      </div>
    </div>
  );
}

interface GameModalsProps {
  activeModal: ModalId;
  onClose: () => void;
  wallet: DemoWalletState;
  profile: UserProfile;
  xpProgress: number;
  settings: GameSettings;
  tomoxStatus: TomoxBridgeStatus;
  tomoxEvents: TomoxOutboundEvent[];
  tomoxContract: string;
  freezeCharges: number;
  canClaimBonus: boolean;
  onClaimBonus: () => void;
  onResetBalance: () => void;
  onRefillBalance: () => void;
  onBuyFreezePack: () => boolean;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUpdateProfileName: (name: string) => void;
  onUpdateAvatar: (idx: number) => void;
  onSwitchTomoxMode: (mode: 'standalone' | 'tomox_bridge_ready') => void;
  onSendTomoxHandshake: () => void;
  onOpenModal: (modal: ModalId) => void;
  onEndSession: () => void;
}

export function GameModals(props: GameModalsProps) {
  const { activeModal, onClose } = props;
  const [nameDraft, setNameDraft] = useState(props.profile.displayName);
  const [copiedContract, setCopiedContract] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  if (activeModal === 'none') return null;

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(null), 2400);
  };

  if (activeModal === 'leaderboard') {
    const entries: LeaderboardEntry[] = [
      ...RIVAL_PROFILES.map((rv) => ({
        rank: 0,
        playerId: rv.playerId,
        displayName: rv.displayName,
        totalReward: rv.totalReward,
        topFish: rv.topFish,
        isCurrentPlayer: false,
        avatarColor: rv.avatarColor,
      })),
      {
        rank: 0,
        playerId: props.profile.playerId,
        displayName: props.profile.displayName,
        totalReward: props.wallet.totalEarned,
        topFish: props.wallet.catchHistory.slice(0, 3).map((c) => c.speciesId),
        isCurrentPlayer: true,
        avatarColor: AVATAR_COLORS[props.profile.avatarIndex % AVATAR_COLORS.length],
      },
    ]
      .sort((a, b) => b.totalReward - a.totalReward)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    const top3 = entries.slice(0, 3);
    const rest = entries.slice(3);

    return (
      <ModalShell title="الترتيب" onClose={onClose}>
        <div className="ocean-panel-inner rounded-2xl p-3 space-y-3 text-[#042347]">
          <div className="grid grid-cols-3 gap-2 items-end pt-3 pb-1">
            {[top3[1], top3[0], top3[2]].map((entry, idx) => {
              if (!entry) return null;
              const isFirst = idx === 1;
              const rankFrame =
                entry.rank === 1 ? 'frameRank1' : entry.rank === 2 ? 'frameRank2' : 'frameRank3';
              return (
                <div
                  key={entry.playerId}
                  className={`flex flex-col items-center rounded-2xl p-2 pt-3 text-center border-2 overflow-visible ${
                    isFirst
                      ? 'bg-gradient-to-b from-amber-200 to-amber-400 border-amber-100 -translate-y-2 shadow-lg'
                      : idx === 0
                      ? 'bg-gradient-to-b from-sky-100 to-sky-300 border-white'
                      : 'bg-gradient-to-b from-orange-100 to-orange-300 border-amber-200'
                  }`}
                >
                  <div className={`${isFirst ? 'mt-1 mb-6' : 'mt-1 mb-5'} flex items-center justify-center`}>
                    <FramedAvatar
                      initials={entry.displayName.slice(0, 2)}
                      color={entry.avatarColor}
                      frameId={rankFrame}
                      size={isFirst ? 66 : 56}
                      textClass={isFirst ? 'text-base' : 'text-xs'}
                    />
                  </div>
                  <span className="text-[11px] font-extrabold truncate max-w-full relative z-10">{entry.displayName}</span>
                  <span className="text-xs font-black text-[#78350f] tabular-nums flex items-center justify-center gap-0.5 relative z-10">
                    <CoinXIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{formatCompactNumber(entry.totalReward)}</span>
                  </span>
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            {rest.map((row) => (
              <div
                key={row.playerId}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                  row.isCurrentPlayer
                    ? 'bg-amber-100/95 border-amber-400'
                    : 'bg-[#0b4b93]/85 border-sky-200/40 text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-black text-sm w-5 tabular-nums">{row.rank}</span>
                  <FramedAvatar
                    initials={row.displayName.slice(0, 2)}
                    color={row.avatarColor}
                    frameId={row.isCurrentPlayer ? 'framePlayerCrown' : undefined}
                    size={row.isCurrentPlayer ? 42 : 34}
                    textClass="text-xs"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{row.displayName}</div>
                    <div className="text-[11px] opacity-85 tabular-nums flex items-center gap-1">
                      <CoinXIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatExactNumber(row.totalReward)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {row.topFish.slice(0, 3).map((fid, idx) => (
                    <FishIconSvg key={`${fid}-${idx}`} speciesId={fid} className="w-6 h-5" />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-[#05356e] font-bold text-center">
            الترتيب تجريبي محلياً — جاهز للمزامنة مستقبلاً مع TOMOX CHAT
          </p>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'records') {
    const history = props.wallet.catchHistory;
    return (
      <ModalShell title="سجلات الصيد" onClose={onClose}>
        <div className="ocean-panel-inner rounded-2xl p-3 text-[#042347] min-h-[260px] flex flex-col">
          <div className="grid grid-cols-3 gap-2 mb-3 text-center">
            <div className="bg-white/75 rounded-xl py-2 px-1">
              <div className="text-[10px] font-bold text-sky-900">إجمالي الصيد</div>
              <div className="text-sm font-black tabular-nums">{formatExactNumber(props.wallet.totalCatches)}</div>
            </div>
            <div className="bg-white/75 rounded-xl py-2 px-1">
              <div className="text-[10px] font-bold text-sky-900">أكبر مكافأة</div>
              <div className="text-sm font-black text-amber-700 tabular-nums">
                {formatExactNumber(props.wallet.biggestCatch)}
              </div>
            </div>
            <div className="bg-white/75 rounded-xl py-2 px-1">
              <div className="text-[10px] font-bold text-sky-900">إجمالي المكافآت</div>
              <div className="text-sm font-black text-emerald-800 tabular-nums">
                {formatCompactNumber(props.wallet.totalEarned)}
              </div>
            </div>
          </div>

          {history.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center gap-2">
              <TrophyIcon className="w-10 h-10 opacity-75" />
              <p className="font-extrabold text-sm text-[#063670]">لا توجد سجلات صيد بعد</p>
              <p className="text-xs text-[#0a4b96]">صوّب المدفع واصطد الأسماك لتظهر نتائجك هنا فوراً.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {history.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2 bg-[#0b4b93]/90 text-white px-3 py-2 rounded-xl border border-sky-200/30"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FishIconSvg speciesId={rec.speciesId} className="w-9 h-6 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">
                        {rec.speciesNameAr}
                        {rec.isCritical ? ' · ضربة متقنة' : ''}
                      </div>
                      <div className="text-[10px] text-sky-100/80 tabular-nums">
                        مدفع {rec.cannonCost} · ×{rec.multiplier} · {new Date(rec.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-black text-amber-300 tabular-nums shrink-0">
                    +{formatExactNumber(rec.reward)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'freeze') {
    const canAfford = props.wallet.balance >= FREEZE_PACK_COST;
    return (
      <ModalShell title="تجميد الأسماك" onClose={onClose} maxWidth="max-w-md">
        <div className="ocean-panel-inner rounded-2xl p-4 text-[#042347] space-y-4">
          <div className="flex items-center gap-3 bg-white/80 rounded-2xl p-3 border border-white">
            <div className="w-14 h-14 rounded-2xl bg-sky-500 flex items-center justify-center shadow-inner shrink-0">
              <SnowflakeIcon className="w-9 h-9" />
            </div>
            <div className="flex-1">
              <div className="font-black text-base text-[#05356e]">
                {formatExactNumber(FREEZE_PACK_COST)} · تجميد واحد ({FREEZE_PACK_CHARGES} شحنة)
              </div>
              <p className="text-xs font-bold text-[#0b4b93] mt-0.5 leading-relaxed">
                يبطئ حركة جميع الأسماك المستهدفة لمدة {FREEZE_DURATION_SEC} ثوانٍ ويزيد من دقة التصويب عليها.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm font-extrabold px-1">
            <span>الشحنات المتوفرة لديك:</span>
            <span className="text-[#05356e] tabular-nums">{props.freezeCharges} شحنة</span>
          </div>

          {feedbackMsg && (
            <div className="text-center text-xs font-extrabold py-1.5 px-3 rounded-xl bg-emerald-100 text-emerald-900">
              {feedbackMsg}
            </div>
          )}

          <button
            type="button"
            disabled={!canAfford}
            onClick={() => {
              const ok = props.onBuyFreezePack();
              showToast(ok ? 'تمت إضافة شحنة تجميد واحدة!' : 'الرصيد التجريبي غير كافٍ');
            }}
            className="gold-btn w-full py-3 rounded-2xl text-base font-black cursor-pointer disabled:opacity-50"
          >
            شراء تجميد واحد ({formatExactNumber(FREEZE_PACK_COST)})
          </button>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'guide') {
    const sortedSpecies = [...FISH_SPECIES_LIST].sort((a, b) => b.fixedReward - a.fixedReward);
    const heroBoss = sortedSpecies.find((s) => s.id === 'goldboss');
    const regularSpecies = sortedSpecies.filter((s) => s.id !== 'goldboss');

    return (
      <ModalShell title="بداية اللعبة" onClose={onClose} maxWidth="max-w-2xl">
        <div className="ocean-panel-inner rounded-2xl p-4 text-[#042347] space-y-4 text-sm leading-relaxed font-bold">
          <div className="space-y-1.5">
            <h3 className="font-black text-base text-[#032552]">طريقة اللعب والنظام العادل</h3>
            <p className="text-xs sm:text-sm">
              كل طلقة من المدفع تستهلك قيمته المختارة (من 50 إلى 50,000)، وتعتمد احتمالية الصيد على نوع السمكة ودقة
              التصويب نحو مركزها وإضعافها بالتكرار. جميع الأرصدة والمكافآت تجريبية داخل اللعبة فقط بدون أموال حقيقية.
            </p>
          </div>

          <div>
            <h3 className="font-black text-base text-[#032552] mb-2.5">أشكال الأسماك والكائنات البحرية وقيمها</h3>

            {/* Hero 10M Boss Showcase */}
            {heroBoss && (
              <div className="mb-3 rounded-2xl p-3 bg-gradient-to-l from-[#04214e] via-[#09397c] to-[#041f49] border-2 border-amber-400 shadow-md flex flex-col sm:flex-row items-center gap-3 text-white">
                <div className="w-full sm:w-44 h-24 rounded-xl bg-[#02122e]/65 flex items-center justify-center p-1.5 border border-amber-300/40 shrink-0">
                  <FishIconSvg speciesId={heroBoss.id} className="w-full h-full" />
                </div>
                <div className="flex-1 text-center sm:text-right space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="font-display font-black text-base sm:text-lg text-amber-300">
                      {heroBoss.nameAr}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#3d1d00] text-xs font-black tabular-nums">
                      {formatCompactNumber(heroBoss.fixedReward)}
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-100 leading-relaxed">
                    يظهر تلقائياً عند الخسارة المتتالية أو هدوء الغرفة وقلة اللعب، أو بشكل دوري! يتطلب معاناة وضربات متواصلة لإضعافه قبل إمكانية اصطياده.
                  </p>
                </div>
              </div>
            )}

            {/* Full Visual Species Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {regularSpecies.map((sp) => {
                const isBoss = sp.rarity === 'boss';
                const isEpic = sp.rarity === 'epic';
                return (
                  <div
                    key={sp.id}
                    className={`rounded-2xl p-2 flex flex-col items-center text-center gap-1.5 border-2 ${
                      isBoss
                        ? 'bg-gradient-to-b from-sky-900 to-[#052352] border-sky-300 text-white'
                        : isEpic
                        ? 'bg-gradient-to-b from-[#0b3e7e] to-[#052654] border-emerald-300/80 text-white'
                        : 'bg-white/90 border-sky-200/90 text-[#042347]'
                    }`}
                  >
                    <div
                      className={`w-full h-16 rounded-xl flex items-center justify-center p-1 ${
                        isBoss || isEpic ? 'bg-[#02122e]/65' : 'bg-[#083873]'
                      }`}
                    >
                      <FishIconSvg speciesId={sp.id} className="w-full h-full" />
                    </div>
                    <div className="text-[11px] font-black leading-tight line-clamp-1 w-full">{sp.nameAr}</div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                        sp.fixedReward >= 1000000
                          ? 'bg-amber-400 text-[#3d1d00]'
                          : sp.fixedReward >= 100000
                          ? 'bg-emerald-400 text-[#042f2e]'
                          : sp.fixedReward >= 10000
                          ? 'bg-sky-300 text-[#082f49]'
                          : 'bg-amber-200 text-[#78350f]'
                      }`}
                    >
                      {formatCompactNumber(sp.fixedReward)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1 text-xs text-[#05356e] bg-white/60 rounded-xl p-2.5">
            <p>• القرش الإمبراطوري (5M): يظهر سريعاً عند تراجع الحظ أو هدوء اللعب، أو بشكل دوري.</p>
            <p>• زر التجميد: يبطئ حركة الأسماك لمدة 10 ثوانٍ لتسهيل التركيز على الأهداف النادرة.</p>
            <p>• زر القفل: يثبّت استهداف المدفع على سمكة محددة حتى اصطيادها أو مغادرتها.</p>
          </div>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'wallet') {
    return (
      <ModalShell title="المحفظة التجريبية" onClose={onClose}>
        <div className="ocean-panel-inner rounded-2xl p-4 text-[#042347] space-y-3">
          {/* Balance Hero */}
          <div className="bg-[#062a63] text-white rounded-2xl p-4 flex items-center justify-between gap-3 border border-amber-300/60">
            <div className="flex items-center gap-3 min-w-0">
              <FramedAvatar
                initials={props.profile.displayName.slice(0, 2)}
                color={AVATAR_COLORS[props.profile.avatarIndex % AVATAR_COLORS.length]}
                frameId="framePlayerCrown"
                size={58}
                textClass="text-sm"
              />
              <div className="min-w-0">
                <div className="text-xs text-sky-200 font-bold">رصيد اللاعب التجريبي (Demo Balance)</div>
                <div className="text-2xl sm:text-3xl font-display font-black text-amber-300 tabular-nums mt-0.5">
                  {formatExactNumber(props.wallet.balance)}
                </div>
                <div className="text-[11px] text-sky-200/90 mt-0.5 tabular-nums truncate">
                  معرّف اللاعب: {props.profile.playerId}
                </div>
              </div>
            </div>
            <CoinStackIcon className="w-14 h-14 shrink-0" />
          </div>

          {/* Profile & Level */}
          <div className="bg-white/80 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>المستوى {props.profile.level}</span>
              <span className="tabular-nums">{Math.round(props.xpProgress * 100)}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-sky-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-amber-400 to-emerald-500 transition-all"
                style={{ width: `${Math.round(props.xpProgress * 100)}%` }}
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={nameDraft}
                maxLength={24}
                onChange={(e) => setNameDraft(e.target.value)}
                aria-label="اسم اللاعب"
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-sky-300 text-sm font-bold text-[#042347] outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => {
                  props.onUpdateProfileName(nameDraft);
                  showToast('تم تحديث اسم اللاعب');
                }}
                className="aqua-btn px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer"
              >
                حفظ
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {AVATAR_COLORS.map((c, idx) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => props.onUpdateAvatar(idx)}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                    props.profile.avatarIndex === idx ? 'border-amber-500 scale-110' : 'border-white'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`اختيار لون الصورة ${idx + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Stats strip */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white/80 rounded-xl p-2">
              <div className="text-[10px] font-bold text-sky-900">النقاط المكتسبة</div>
              <div className="text-sm font-black text-emerald-800 tabular-nums">
                {formatCompactNumber(props.wallet.totalEarned)}
              </div>
            </div>
            <div className="bg-white/80 rounded-xl p-2">
              <div className="text-[10px] font-bold text-sky-900">المستهلك</div>
              <div className="text-sm font-black text-rose-700 tabular-nums">
                {formatCompactNumber(props.wallet.totalSpent)}
              </div>
            </div>
            <div className="bg-white/80 rounded-xl p-2">
              <div className="text-[10px] font-bold text-sky-900">معدل الإصابة</div>
              <div className="text-sm font-black text-sky-900 tabular-nums">
                {props.wallet.totalShots > 0
                  ? `${Math.round((props.wallet.totalHits / props.wallet.totalShots) * 100)}%`
                  : '0%'}
              </div>
            </div>
          </div>

          {feedbackMsg && (
            <div className="text-center text-xs font-extrabold py-1.5 px-3 rounded-xl bg-emerald-100 text-emerald-900">
              {feedbackMsg}
            </div>
          )}

          {/* Wallet actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!props.canClaimBonus}
              onClick={() => {
                props.onClaimBonus();
                showToast(`تمت إضافة ${formatExactNumber(DAILY_BONUS_AMOUNT)} من الصندوق!`);
              }}
              className="gold-btn py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer disabled:opacity-50"
            >
              {props.canClaimBonus ? `استلام الصندوق (+${formatCompactNumber(DAILY_BONUS_AMOUNT)})` : 'تم استلام الصندوق'}
            </button>
            <button
              type="button"
              onClick={() => {
                props.onRefillBalance();
                showToast('تمت إضافة رصيد تجريبي للاختبار');
              }}
              className="aqua-btn py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer"
            >
              شحن تجريبي (+16M)
            </button>
            <button
              type="button"
              onClick={() => {
                props.onResetBalance();
                showToast('تمت تهيئة الرصيد التجريبي إلى 16 مليون');
              }}
              className="coral-btn py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer"
            >
              تهيئة الرصيد (16M)
            </button>
            <button
              type="button"
              onClick={() => props.onOpenModal('tomox')}
              className="aqua-btn py-2.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer flex items-center justify-center gap-1.5"
            >
              <BridgeIcon className="w-4 h-4" />
              <span>ربط TOMOX CHAT</span>
            </button>
          </div>

          <button
            type="button"
            onClick={props.onEndSession}
            className="w-full py-2 rounded-xl bg-[#073a78] text-sky-100 text-xs font-extrabold cursor-pointer hover:bg-[#094794]"
          >
            عرض ملخص الجلسة والمكافآت
          </button>

          {/* Recent Transactions */}
          {props.wallet.transactions.length > 0 && (
            <div className="bg-white/75 rounded-xl p-2.5">
              <div className="text-xs font-black text-[#05356e] mb-1.5">آخر حركات المحفظة</div>
              <div className="max-h-32 overflow-y-auto modal-scroll space-y-1">
                {props.wallet.transactions.slice(0, 10).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between text-[11px] border-b border-sky-200/70 pb-1">
                    <span className="font-bold text-[#05356e] truncate">{tx.note}</span>
                    <span className={`font-black tabular-nums ${tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {tx.amount >= 0 ? `+${formatExactNumber(tx.amount)}` : formatExactNumber(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'tomox') {
    const st = props.tomoxStatus;
    return (
      <ModalShell title="ربط TOMOX CHAT" onClose={onClose}>
        <div className="ocean-panel-inner rounded-2xl p-4 text-[#042347] space-y-3">
          <div className="bg-white/85 rounded-2xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-sm font-black">
              <span>الحالة الحالية:</span>
              <span className={st.mode === 'standalone' ? 'text-sky-800' : 'text-emerald-800'}>
                {st.mode === 'standalone' ? 'الوضع المستقل للتجربة' : 'جاهز للربط (WebView Bridge)'}
              </span>
            </div>
            <div className="text-xs font-bold text-[#0b4b93] tabular-nums">
              معرّف اللاعب (Player ID): {props.profile.playerId}
            </div>
            <div className="text-xs font-bold text-[#0b4b93]">
              جسر التطبيق الأصلي: {st.bridgeDetected ? 'متصل عبر TomoxChatBridge' : 'غير مكتشف (لا يوجد اتصال خارجي مصرح)'}
            </div>
            <div className="text-xs font-bold text-[#0b4b93] tabular-nums">
              أحداث في قائمة الإرسال: {st.queuedEvents} · إصدار البروتوكول: {st.protocolVersion}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => props.onSwitchTomoxMode('standalone')}
              className={`py-2.5 px-2 rounded-xl text-xs font-black cursor-pointer ${
                st.mode === 'standalone' ? 'gold-btn' : 'aqua-btn opacity-80'
              }`}
            >
              وضع مستقل للتجربة
            </button>
            <button
              type="button"
              onClick={() => props.onSwitchTomoxMode('tomox_bridge_ready')}
              className={`py-2.5 px-2 rounded-xl text-xs font-black cursor-pointer ${
                st.mode === 'tomox_bridge_ready' ? 'gold-btn' : 'aqua-btn opacity-80'
              }`}
            >
              وضع جاهز للربط
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              props.onSendTomoxHandshake();
              showToast('تم إنشاء حدث HANDSHAKE جاهز للتكامل');
            }}
            className="aqua-btn w-full py-2.5 rounded-xl text-xs font-black cursor-pointer"
          >
            اختبار حدث المصافحة (HANDSHAKE)
          </button>

          {feedbackMsg && (
            <div className="text-center text-xs font-extrabold py-1.5 px-3 rounded-xl bg-emerald-100 text-emerald-900">
              {feedbackMsg}
            </div>
          )}

          <div className="bg-[#062452] text-sky-100 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-amber-300">عقد الربط البرمجي (API Contract)</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(props.tomoxContract).catch(() => {});
                  setCopiedContract(true);
                  window.setTimeout(() => setCopiedContract(false), 1800);
                }}
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-600 cursor-pointer"
              >
                {copiedContract ? 'تم النسخ' : 'نسخ'}
              </button>
            </div>
            <pre dir="ltr" className="text-[10px] leading-relaxed overflow-x-auto text-left font-mono max-h-40">
              {props.tomoxContract}
            </pre>
          </div>

          {props.tomoxEvents.length > 0 && (
            <div className="bg-white/80 rounded-xl p-2.5">
              <div className="text-xs font-black text-[#05356e] mb-1">آخر الأحداث المجهّزة للإرسال</div>
              <div dir="ltr" className="space-y-1 max-h-24 overflow-y-auto modal-scroll text-[10px] font-mono text-left">
                {props.tomoxEvents.slice(0, 6).map((ev) => (
                  <div key={ev.eventId} className="truncate border-b border-sky-200 pb-0.5">
                    {ev.type} · {JSON.stringify(ev.payload)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'settings') {
    const s = props.settings;
    const toggleRow = (label: string, value: boolean, onToggle: () => void) => (
      <div className="flex items-center justify-between bg-white/85 rounded-xl px-3.5 py-2.5">
        <span className="text-sm font-extrabold text-[#042347]">{label}</span>
        <button
          type="button"
          onClick={onToggle}
          className={`px-4 py-1.5 rounded-full text-xs font-black cursor-pointer min-w-[72px] ${
            value ? 'gold-btn' : 'bg-slate-600 text-white'
          }`}
        >
          {value ? 'مفعّل' : 'مغلق'}
        </button>
      </div>
    );

    return (
      <ModalShell title="الإعدادات" onClose={onClose} maxWidth="max-w-md">
        <div className="ocean-panel-inner rounded-2xl p-4 space-y-2.5">
          {toggleRow('المؤثرات الصوتية', s.sfxEnabled, () => props.onUpdateSettings({ sfxEnabled: !s.sfxEnabled }))}
          {toggleRow('الموسيقى البحرية', s.musicEnabled, () => props.onUpdateSettings({ musicEnabled: !s.musicEnabled }))}
          {toggleRow('المدافع المنافسة (تجريبي)', s.rivalsEnabled, () =>
            props.onUpdateSettings({ rivalsEnabled: !s.rivalsEnabled })
          )}
          {toggleRow('أولوية الزعماء في التلقائي', s.autoLockBoss, () =>
            props.onUpdateSettings({ autoLockBoss: !s.autoLockBoss })
          )}
          {toggleRow('الجودة الرسومية العالية', s.highQuality, () =>
            props.onUpdateSettings({ highQuality: !s.highQuality })
          )}

          <button
            type="button"
            onClick={() => props.onOpenModal('tomox')}
            className="aqua-btn w-full py-2.5 rounded-xl text-sm font-black cursor-pointer flex items-center justify-center gap-2 mt-2"
          >
            <BridgeIcon className="w-4 h-4" />
            <span>إعدادات الربط مع TOMOX CHAT</span>
          </button>
        </div>
      </ModalShell>
    );
  }

  return null;
}
