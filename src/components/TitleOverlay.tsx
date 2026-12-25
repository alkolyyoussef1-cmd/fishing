import { useEffect } from 'react';
import { HelpIcon, WalletIcon } from './Icons';

interface TitleOverlayProps {
  onStart: () => void;
  onOpenGuide: () => void;
  onOpenWallet: () => void;
  balance: number;
}

export function TitleOverlay({ onStart, onOpenGuide, onOpenWallet, balance }: TitleOverlayProps) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between p-6 sm:p-10 pointer-events-none">
      {/* Top quiet brand bar */}
      <div className="w-full max-w-5xl flex items-center justify-between pointer-events-auto">
        <div className="flex items-center gap-2 text-sm text-sky-100/90 tabular-nums font-bold">
          <span>رصيد تجريبي: {balance.toLocaleString('en-US')}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenWallet}
            className="aqua-btn px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            aria-label="المحفظة التجريبية"
          >
            <WalletIcon className="w-4 h-4" />
            <span>المحفظة</span>
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="aqua-btn w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
            aria-label="دليل اللعبة"
          >
            <HelpIcon className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Centered Emblem over calm animated ocean */}
      <div className="flex flex-col items-center text-center my-auto pointer-events-auto">
        <div className="w-[310px] sm:w-[460px]">
          <svg viewBox="0 0 460 176" className="w-full h-auto" role="img" aria-label="FISHING فيشينج">
            <defs>
              <linearGradient id="goldTitle" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff7b2" />
                <stop offset="48%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <linearGradient id="crestBlue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#075985" />
              </linearGradient>
            </defs>
            {/* Ornamental ocean crest behind title with generous breathing room */}
            <path
              d="M42 94 C88 26, 372 26, 418 94 C372 162, 88 162, 42 94 Z"
              fill="rgba(4, 34, 82, 0.78)"
              stroke="#7dd3fc"
              strokeWidth="3.5"
            />
            <path
              d="M66 94 C106 38, 354 38, 394 94 C354 148, 106 148, 66 94 Z"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.8"
              strokeDasharray="6 5"
            />
            {/* Crown on crest */}
            <path
              d="M204 42 L198 18 L218 29 L230 10 L242 29 L262 18 L256 42 Z"
              fill="url(#goldTitle)"
              stroke="#78350f"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* English Display Lockup */}
            <text
              x="230"
              y="90"
              textAnchor="middle"
              fontFamily="Changa, Cairo, sans-serif"
              fontWeight="900"
              fontSize="48"
              letterSpacing="4"
              fill="url(#goldTitle)"
              stroke="#451a03"
              strokeWidth="8"
              paintOrder="stroke fill"
            >
              FISHING
            </text>
            {/* Arabic Sub-emblem cleanly centered inside lower crest */}
            <text
              x="230"
              y="128"
              textAnchor="middle"
              fontFamily="Cairo, sans-serif"
              fontWeight="900"
              fontSize="26"
              fill="#e0f2fe"
              stroke="#032552"
              strokeWidth="6"
              paintOrder="stroke fill"
            >
              فيشينج
            </text>
            {/* Trident pearl side flourishes */}
            <circle cx="88" cy="94" r="6" fill="url(#crestBlue)" stroke="#fde047" strokeWidth="2" />
            <circle cx="372" cy="94" r="6" fill="url(#crestBlue)" stroke="#fde047" strokeWidth="2" />
          </svg>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="gold-btn mt-4 px-12 py-4 rounded-full text-xl sm:text-2xl font-display font-black cursor-pointer transition-transform hover:scale-[1.03]"
        >
          ابدأ الصيد
        </button>

        {/* Quiet inline hint anchored in safe middle zone away from cannons */}
        <p className="mt-4 px-4 py-1.5 rounded-full bg-[#031c42]/70 text-xs sm:text-sm text-sky-100/90 font-semibold text-center whitespace-nowrap">
          اضغط للتصويب والإطلاق · نقاط تجريبية فقط
        </p>
      </div>

      {/* Empty bottom spacer to keep title vertically balanced above bottom cannons */}
      <div className="h-14 sm:h-16" aria-hidden="true" />
    </div>
  );
}
