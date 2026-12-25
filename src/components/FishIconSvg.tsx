import { useEffect, useState } from 'react';
import { FISH_SPECIES } from '../game/config';
import { sharedSpriteManager } from '../game/spriteManager';
import { FishSpeciesId } from '../types/game';

interface FishIconSvgProps {
  speciesId: FishSpeciesId;
  className?: string;
}

export function FishIconSvg({ speciesId, className = 'w-8 h-6' }: FishIconSvgProps) {
  const [spriteUrl, setSpriteUrl] = useState<string | null>(() =>
    sharedSpriteManager.getFishDataUrl(speciesId)
  );

  useEffect(() => {
    sharedSpriteManager.loadAll();
    const update = () => {
      const next = sharedSpriteManager.getFishDataUrl(speciesId);
      setSpriteUrl((prev) => (prev === next ? prev : next));
    };
    update();
    return sharedSpriteManager.subscribe(update);
  }, [speciesId]);

  const cfg = FISH_SPECIES[speciesId];

  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt={cfg.nameAr}
        draggable={false}
        className={`${className} object-contain select-none`}
      />
    );
  }

  if (speciesId === 'jellyfish') {
    return (
      <svg viewBox="0 0 32 28" className={className} aria-hidden="true">
        <path
          d="M10 14c-1 5 1 8-1 12M16 14c1 5-1 8 0 12M22 14c1 5-1 8 1 12"
          fill="none"
          stroke={cfg.secondaryColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M6 14a10 10 0 0120 0c-3 2-7 1-10 1s-7 1-10-1z"
          fill={cfg.primaryColor}
          stroke="#fff"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (speciesId === 'octopus') {
    return (
      <svg viewBox="0 0 32 28" className={className} aria-hidden="true">
        <path
          d="M8 17c-4 3-5 6-2 8M13 18c-1 4-2 6 0 8M19 18c1 4 2 6 0 8M24 17c4 3 5 6 2 8"
          fill="none"
          stroke={cfg.primaryColor}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <ellipse
          cx="16"
          cy="11"
          rx="9"
          ry="7.5"
          fill={cfg.primaryColor}
          stroke={cfg.accentColor}
          strokeWidth="1.4"
        />
        <circle cx="13" cy="13" r="1.7" fill="#fff" />
        <circle cx="19" cy="13" r="1.7" fill="#fff" />
      </svg>
    );
  }

  if (speciesId === 'starfish') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <polygon
          points="14,2 17.5,10 26,10.8 19.5,16.5 21.5,25 14,20.5 6.5,25 8.5,16.5 2,10.8 10.5,10"
          fill={cfg.secondaryColor}
          stroke="#e0f2fe"
          strokeWidth="1.4"
        />
        <circle cx="14" cy="14" r="2.2" fill="#fde047" />
      </svg>
    );
  }

  if (speciesId === 'turtle') {
    return (
      <svg viewBox="0 0 36 26" className={className} aria-hidden="true">
        <ellipse cx="22" cy="6" rx="4" ry="2.6" transform="rotate(-30 22 6)" fill="#84cc16" />
        <ellipse cx="22" cy="20" rx="4" ry="2.6" transform="rotate(30 22 20)" fill="#84cc16" />
        <ellipse cx="29" cy="13" rx="4.2" ry="3.2" fill="#a3e635" stroke="#14532d" strokeWidth="1" />
        <ellipse cx="16" cy="13" rx="10.5" ry="7.5" fill="#16a34a" stroke="#facc15" strokeWidth="2" />
        <circle cx="30" cy="12" r="1" fill="#0f172a" />
      </svg>
    );
  }

  if (speciesId === 'seahorse') {
    return (
      <svg viewBox="0 0 26 30" className={className} aria-hidden="true">
        <path
          d="M12 20c0 6-6 7-5 2"
          fill="none"
          stroke="#84cc16"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <ellipse cx="12" cy="14" rx="4.5" ry="6.5" fill="#a3e635" stroke="#365314" strokeWidth="1.2" />
        <circle cx="13" cy="7" r="4" fill="#fde047" stroke="#365314" strokeWidth="1.2" />
        <rect x="16" y="6" width="6" height="2.4" rx="1.2" fill="#fde047" />
        <circle cx="14" cy="6.4" r="1" fill="#0f172a" />
      </svg>
    );
  }

  if (speciesId === 'shark' || speciesId === 'reefshark') {
    return (
      <svg viewBox="0 0 40 24" className={className} aria-hidden="true">
        <path
          d="M8 12L1 4l3 8-3 8 7-8z"
          fill={speciesId === 'reefshark' ? '#0369a1' : '#1e40af'}
        />
        <path
          d="M16 7l4-5 3 5z"
          fill={speciesId === 'reefshark' ? '#0284c7' : '#1d4ed8'}
        />
        <path
          d="M37 12c-5-6-16-8-29-1 13 7 24 6 29 1z"
          fill={cfg.primaryColor}
          stroke="#0f172a"
          strokeWidth="1.2"
        />
        <path d="M20 14c5 2 11 1 15-1-3 3-10 4-15 1z" fill="#e0f2fe" />
        <circle cx="30" cy="10.5" r="1.4" fill="#fff" />
        <circle cx="30.4" cy="10.5" r="0.8" fill="#0f172a" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 36 24" className={className} aria-hidden="true">
      <path d="M9 12L2 5v14l7-7z" fill={cfg.primaryColor} stroke={cfg.accentColor} strokeWidth="1.2" />
      <ellipse cx="19" cy="12" rx="11.5" ry="7.6" fill={cfg.primaryColor} stroke={cfg.accentColor} strokeWidth="1.2" />
      {speciesId === 'clownfish' && (
        <>
          <rect x="13" y="5.5" width="3.2" height="13" rx="1.4" fill="#fff8ec" />
          <rect x="21" y="5.2" width="3" height="13.6" rx="1.4" fill="#fff8ec" />
        </>
      )}
      {speciesId === 'goldboss' && (
        <path d="M16 5l2-4 2.5 3L23 1l1 4z" fill="#fde047" stroke="#92400e" strokeWidth="1" />
      )}
      <circle cx="25.5" cy="10.5" r="2.2" fill="#fff" />
      <circle cx="26.1" cy="10.5" r="1.1" fill="#0f172a" />
    </svg>
  );
}
