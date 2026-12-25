import { useEffect, useState } from 'react';
import { sharedSpriteManager, UiAssetId } from '../game/spriteManager';

interface IconProps {
  className?: string;
}

function useUiAsset(id: UiAssetId) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    sharedSpriteManager.loadAll();
    const unsub = sharedSpriteManager.subscribe(() => setTick((t) => t + 1));
    return unsub;
  }, []);
  void tick;
  return sharedSpriteManager.getUiAsset(id);
}

export function CoinStackIcon({ className = 'w-6 h-6' }: IconProps) {
  const asset = useUiAsset('coinStack');
  if (asset?.dataUrl) {
    return (
      <img
        src={asset.dataUrl}
        alt=""
        draggable={false}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]`}
        aria-hidden="true"
      />
    );
  }
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <ellipse cx="14" cy="21" rx="10" ry="4.5" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
      <ellipse cx="14" cy="18.5" rx="10" ry="4.2" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1" />
      <ellipse cx="14" cy="14.5" rx="10" ry="4.2" fill="#fbbf24" stroke="#78350f" strokeWidth="1" />
      <ellipse cx="14" cy="11.5" rx="10" ry="4.2" fill="#fde047" stroke="#fffbeb" strokeWidth="1.1" />
      <path d="M14 8.5l1.1 2.2 2.4.35-1.75 1.7.4 2.4-2.15-1.15-2.15 1.15.4-2.4-1.75-1.7 2.4-.35z" fill="#b45309" />
    </svg>
  );
}

export function CoinXIcon({ className = 'w-5 h-5' }: IconProps) {
  const asset = useUiAsset('coinX');
  if (asset?.dataUrl) {
    return (
      <img
        src={asset.dataUrl}
        alt=""
        draggable={false}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]`}
        aria-hidden="true"
      />
    );
  }
  return <CoinStackIcon className={className} />;
}

export function FramedAvatar({
  initials,
  color,
  frameId,
  size = 44,
  textClass = 'text-xs',
}: {
  initials: string;
  color: string;
  frameId?: 'frameRank1' | 'frameRank2' | 'frameRank3' | 'framePlayerCrown' | 'frameRivalCrown';
  size?: number;
  textClass?: string;
}) {
  const frame = useUiAsset(frameId ?? 'framePlayerCrown');
  const activeFrame = frameId && frame?.dataUrl ? frame : null;

  if (!activeFrame || !activeFrame.hole) {
    return (
      <div
        className={`rounded-full border-2 border-white flex items-center justify-center font-black text-white shadow shrink-0 ${textClass}`}
        style={{ width: size, height: size, backgroundColor: color }}
      >
        {initials}
      </div>
    );
  }

  // Compute exact overlay box so the inner avatar circle aligns dead-center inside the ornate ring aperture
  const { cx, cy, r } = activeFrame.hole;
  const avatarDiam = size * 0.72;
  const innerRadius = avatarDiam / 2;
  const scaleFactor = innerRadius / Math.max(0.18, r);
  const frameW = scaleFactor * 1.1; // slight tuck so avatar sits cleanly behind metallic inner bevel
  const frameH = frameW / Math.max(0.5, activeFrame.aspect);
  const frameLeft = size / 2 - cx * frameW;
  const frameTop = size / 2 - cy * frameH;

  return (
    <div
      className="relative shrink-0 flex items-center justify-center overflow-visible"
      style={{ width: size, height: size }}
    >
      <div
        className={`rounded-full flex items-center justify-center font-black text-white shadow-inner ${textClass}`}
        style={{ width: avatarDiam, height: avatarDiam, backgroundColor: color }}
      >
        {initials}
      </div>
      <img
        src={activeFrame.dataUrl}
        alt=""
        draggable={false}
        aria-hidden="true"
        className="absolute max-w-none pointer-events-none select-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]"
        style={{
          width: `${frameW}px`,
          height: `${frameH}px`,
          left: `${frameLeft}px`,
          top: `${frameTop}px`,
        }}
      />
    </div>
  );
}

export function CrownIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3 18L2 7l5.5 4L12 4l4.5 7L22 7l-1 11H3z"
        fill="#fde047"
        stroke="#78350f"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="4" y="18" width="16" height="3" rx="1.2" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
      <circle cx="12" cy="13" r="1.6" fill="#ef4444" />
    </svg>
  );
}

export function TrophyIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7 4h10v6a5 5 0 01-10 0V4z"
        fill="#fbbf24"
        stroke="#78350f"
        strokeWidth="1.5"
      />
      <path d="M7 6H4a2 2 0 002 5h1.5M17 6h3a2 2 0 01-2 5h-1.5" fill="none" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 15v4M8 20h8" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function SnowflakeIcon({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round">
        <line x1="12" y1="2.5" x2="12" y2="21.5" />
        <line x1="3.8" y1="7.2" x2="20.2" y2="16.8" />
        <line x1="20.2" y1="7.2" x2="3.8" y2="16.8" />
        <path d="M9.5 5l2.5 2 2.5-2M9.5 19l2.5-2 2.5 2" fill="none" />
      </g>
      <circle cx="12" cy="12" r="2.6" fill="#7dd3fc" stroke="#ffffff" strokeWidth="1.2" />
    </svg>
  );
}

export function TreasureChestIcon({ className = 'w-10 h-10' }: IconProps) {
  return (
    <svg viewBox="0 0 40 36" className={className} aria-hidden="true">
      <rect x="4" y="14" width="32" height="18" rx="4" fill="#92400e" stroke="#451a03" strokeWidth="2" />
      <path d="M4 15c0-6 6-10 16-10s16 4 16 10H4z" fill="#b45309" stroke="#451a03" strokeWidth="2" />
      <rect x="4" y="13" width="32" height="4" fill="#fde047" stroke="#78350f" strokeWidth="1.2" />
      <rect x="10" y="6" width="4" height="25" fill="#f59e0b" />
      <rect x="26" y="6" width="4" height="25" fill="#f59e0b" />
      <rect x="16" y="14" width="8" height="9" rx="2" fill="#fef08a" stroke="#78350f" strokeWidth="1.5" />
      <circle cx="20" cy="18.5" r="1.6" fill="#78350f" />
    </svg>
  );
}

export function TargetReticleIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function AutoFireIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M13 2L4.5 13h6l-1.5 9L19.5 10h-6L13 2z"
        fill="currentColor"
        stroke="rgba(60,20,0,0.65)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HelpIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M9.5 9a2.8 2.8 0 015.4.8c0 1.9-2.9 2.3-2.9 4.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="18.2" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function SoundIcon({ muted = false, className = 'w-5 h-5' }: { muted?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4V9z" fill="currentColor" />
      {muted ? (
        <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function GearIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M12 2.5v2.4M12 19.1v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PauseIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="6" y="4.5" width="4.5" height="15" rx="1.5" fill="currentColor" />
      <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.5" fill="currentColor" />
    </svg>
  );
}

export function WalletIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M15 11h6v4h-6a2 2 0 010-4z" fill="currentColor" />
    </svg>
  );
}

export function BridgeIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M9.5 14.5l5-5M8 10L6 12a3.5 3.5 0 005 5l2-2M16 14l2-2a3.5 3.5 0 00-5-5l-2 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
