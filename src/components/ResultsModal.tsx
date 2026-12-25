import { DEMO_REFILL_AMOUNT } from '../game/config';
import { formatExactNumber } from '../game/rules';
import { SessionStats } from '../types/game';
import { FishIconSvg } from './FishIconSvg';
import { CoinStackIcon, CrownIcon } from './Icons';

interface ResultsModalProps {
  mode: 'paused' | 'gameover' | 'low_balance';
  session: SessionStats;
  balance: number;
  onResume: () => void;
  onRestartOrRefill: () => void;
  onTitle: () => void;
  onEndSession: () => void;
}

export function ResultsModal({
  mode,
  session,
  balance,
  onResume,
  onRestartOrRefill,
  onTitle,
  onEndSession,
}: ResultsModalProps) {
  const net = session.earned - session.spent;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#010b1f]/75"
      role="dialog"
      aria-modal="true"
    >
      <div className="ocean-panel rounded-3xl p-5 w-full max-w-md space-y-4">
        <div className="flex justify-center">
          <div className="px-6 py-1.5 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-2 border-amber-100 text-[#3d1d00] font-display font-black text-lg flex items-center gap-2">
            <CrownIcon className="w-5 h-5" />
            <span>
              {mode === 'paused'
                ? 'إيقاف مؤقت'
                : mode === 'low_balance'
                ? 'نفاد الرصيد التجريبي'
                : 'نتائج الجلسة والمكافآت'}
            </span>
          </div>
        </div>

        <div className="ocean-panel-inner rounded-2xl p-4 text-[#042347] space-y-3">
          {mode === 'low_balance' ? (
            <div className="text-center space-y-2">
              <CoinStackIcon className="w-14 h-14 mx-auto" />
              <p className="text-sm font-extrabold">
                رصيدك التجريبي الحالي غير كافٍ لإطلاق هذه الفئة من المدفع.
              </p>
              <p className="text-xs font-bold text-[#0b4b93]">
                يمكنك إضافة رصيد تجريبي مجاني للاستمرار في اللعب والاختبار.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white/85 rounded-xl p-2">
                  <div className="text-[10px] font-bold text-sky-900">الأسماك المصيدة</div>
                  <div className="text-lg font-black tabular-nums">{session.catches}</div>
                </div>
                <div className="bg-white/85 rounded-xl p-2">
                  <div className="text-[10px] font-bold text-sky-900">المكافآت</div>
                  <div className="text-lg font-black text-emerald-800 tabular-nums">
                    +{formatExactNumber(session.earned)}
                  </div>
                </div>
                <div className="bg-white/85 rounded-xl p-2">
                  <div className="text-[10px] font-bold text-sky-900">الصافي</div>
                  <div
                    className={`text-lg font-black tabular-nums ${
                      net >= 0 ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    {net >= 0 ? `+${formatExactNumber(net)}` : formatExactNumber(net)}
                  </div>
                </div>
              </div>

              {session.biggestSpeciesId && (
                <div className="bg-[#062a63] text-white rounded-xl p-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FishIconSvg speciesId={session.biggestSpeciesId} className="w-10 h-7" />
                    <span className="text-xs font-bold">أكبر صيد في الجلسة</span>
                  </div>
                  <span className="text-sm font-black text-amber-300 tabular-nums">
                    +{formatExactNumber(session.biggestCatch)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs font-extrabold px-1 tabular-nums">
                <span>الرصيد التجريبي الحالي:</span>
                <span className="text-[#05356e]">{formatExactNumber(balance)}</span>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {mode === 'paused' && (
            <>
              <button
                type="button"
                onClick={onResume}
                className="gold-btn w-full py-3 rounded-2xl text-base font-black cursor-pointer"
              >
                متابعة الصيد
              </button>
              <button
                type="button"
                onClick={onEndSession}
                className="aqua-btn w-full py-2.5 rounded-2xl text-sm font-black cursor-pointer"
              >
                عرض ملخص النتائج
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="w-full py-2 rounded-2xl bg-[#073a78] text-sky-100 text-xs font-extrabold cursor-pointer"
              >
                العودة للشاشة الرئيسية
              </button>
            </>
          )}

          {mode === 'low_balance' && (
            <>
              <button
                type="button"
                onClick={onRestartOrRefill}
                className="gold-btn w-full py-3 rounded-2xl text-base font-black cursor-pointer"
              >
                إضافة رصيد تجريبي (+{formatExactNumber(DEMO_REFILL_AMOUNT)})
              </button>
              <button
                type="button"
                onClick={onResume}
                className="aqua-btn w-full py-2.5 rounded-2xl text-sm font-black cursor-pointer"
              >
                إغلاق وخفض قوة المدفع
              </button>
            </>
          )}

          {mode === 'gameover' && (
            <>
              <button
                type="button"
                data-start="true"
                onClick={onResume}
                className="gold-btn w-full py-3 rounded-2xl text-base font-black cursor-pointer"
              >
                جولة صيد جديدة
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="aqua-btn w-full py-2.5 rounded-2xl text-sm font-black cursor-pointer"
              >
                العودة للرئيسية
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
