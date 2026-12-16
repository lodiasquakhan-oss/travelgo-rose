import React from 'react';
import type { AvatarConfig } from '../types/travel.ts';

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinTone: '#F2C6A0',
  hairStyle: 'waves',
  hairColor: '#5B3224',
  outfitStyle: 'trench',
  outfitColor: '#DB2777',
  accessory: 'none',
  backdrop: 'blush',
  mood: 'Ready to explore',
};

export const SKIN_TONES = [
  { id: 'porcelain', label: 'Fair', hex: '#FDE0C8' },
  { id: 'peach', label: 'Warm Peach', hex: '#F2C6A0' },
  { id: 'olive', label: 'Golden Olive', hex: '#DBA478' },
  { id: 'caramel', label: 'Caramel', hex: '#B97B50' },
  { id: 'chestnut', label: 'Chestnut', hex: '#8A5236' },
  { id: 'espresso', label: 'Espresso', hex: '#573322' },
];

export const HAIR_STYLES: { id: AvatarConfig['hairStyle']; label: string }[] = [
  { id: 'waves', label: 'Long Waves' },
  { id: 'bob', label: 'Chic Bob' },
  { id: 'curly', label: 'Curly Crown' },
  { id: 'bun', label: 'Top Bun' },
  { id: 'short', label: 'Short Crop' },
  { id: 'parted', label: 'Side Part' },
  { id: 'puffs', label: 'Twin Puffs' },
];

export const HAIR_COLORS = [
  { id: 'noir', label: 'Jet Black', hex: '#1F141A' },
  { id: 'cocoa', label: 'Cocoa', hex: '#5B3224' },
  { id: 'honey', label: 'Honey', hex: '#C68B45' },
  { id: 'rose', label: 'Rose Pink', hex: '#DB2777' },
  { id: 'auburn', label: 'Auburn', hex: '#9A3412' },
  { id: 'silver', label: 'Silver', hex: '#CBD5E1' },
];

export const OUTFIT_STYLES: { id: AvatarConfig['outfitStyle']; label: string }[] = [
  { id: 'trench', label: 'Rose Trench' },
  { id: 'hoodie', label: 'Cozy Hoodie' },
  { id: 'jacket', label: 'Travel Jacket' },
  { id: 'linen', label: 'Linen Collar' },
  { id: 'blazer', label: 'Smart Blazer' },
];

export const OUTFIT_COLORS = [
  { id: 'magenta', label: 'Hot Rose', hex: '#DB2777' },
  { id: 'berry', label: 'Deep Berry', hex: '#9D174D' },
  { id: 'petal', label: 'Soft Petal', hex: '#F472B6' },
  { id: 'plum', label: 'Plum Ink', hex: '#500724' },
  { id: 'cream', label: 'Blush Cream', hex: '#FBCFE8' },
];

export const ACCESSORIES: { id: AvatarConfig['accessory']; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'sunglasses', label: 'Rose Shades' },
  { id: 'glasses', label: 'Round Glasses' },
  { id: 'beret', label: 'Pink Beret' },
  { id: 'camera', label: 'Travel Camera' },
];

export const BACKDROPS: {
  id: AvatarConfig['backdrop'];
  label: string;
  bgStart: string;
  bgEnd: string;
}[] = [
  { id: 'blush', label: 'Soft Blush', bgStart: '#FCE7F1', bgEnd: '#FBCFE8' },
  { id: 'rose', label: 'Rose Mist', bgStart: '#FBCFE8', bgEnd: '#F9A8D4' },
  { id: 'sunset', label: 'Coral Sunset', bgStart: '#FFE4E6', bgEnd: '#FDA4AF' },
  { id: 'plum', label: 'Evening Plum', bgStart: '#831843', bgEnd: '#500724' },
  { id: 'sakura', label: 'Sakura Sky', bgStart: '#FFF1F2', bgEnd: '#FBCFE8' },
];

export const AVATAR_MOODS = [
  'Ready to explore',
  'Low-budget backpacker',
  'Coffee & city walks',
  'Bus & train hopping',
  'Sunrise photo hunt',
  'Looking for food buddies',
];

export function randomizeAvatarConfig(): AvatarConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    skinTone: pick(SKIN_TONES).hex,
    hairStyle: pick(HAIR_STYLES).id,
    hairColor: pick(HAIR_COLORS).hex,
    outfitStyle: pick(OUTFIT_STYLES).id,
    outfitColor: pick(OUTFIT_COLORS).hex,
    accessory: pick(ACCESSORIES).id,
    backdrop: pick(BACKDROPS).id,
    mood: pick(AVATAR_MOODS),
  };
}

interface TravelerAvatarProps {
  config: AvatarConfig;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TravelerAvatarProps['size']>, string> = {
  xs: 'w-8 h-8',
  sm: 'w-11 h-11',
  md: 'w-16 h-16',
  lg: 'w-24 h-24',
  xl: 'w-36 h-36',
};

export const TravelerAvatar: React.FC<TravelerAvatarProps> = ({
  config,
  size = 'md',
  className = '',
}) => {
  const backdrop = BACKDROPS.find((b) => b.id === config.backdrop) || BACKDROPS[0];
  const gradId = React.useId().replace(/:/g, '');

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-2xl overflow-hidden border border-[#F5C6DB] shrink-0 ${className}`}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={backdrop.bgStart} />
            <stop offset="100%" stopColor={backdrop.bgEnd} />
          </linearGradient>
        </defs>

        {/* Backdrop */}
        <rect width="120" height="120" fill={`url(#${gradId})`} />
        <circle cx="96" cy="24" r="14" fill="#FFFFFF" opacity="0.22" />

        {/* Back Hair Layers */}
        {config.hairStyle === 'waves' && (
          <path
            d="M28 52 C26 24, 94 24, 92 52 L96 92 C86 96, 78 90, 78 82 L42 82 C42 90, 34 96, 24 92 Z"
            fill={config.hairColor}
          />
        )}
        {config.hairStyle === 'bob' && (
          <path
            d="M30 50 C30 24, 90 24, 90 50 L92 78 C84 82, 76 78, 76 72 L44 72 C44 78, 36 82, 28 78 Z"
            fill={config.hairColor}
          />
        )}
        {config.hairStyle === 'curly' && (
          <g fill={config.hairColor}>
            <circle cx="36" cy="42" r="13" />
            <circle cx="84" cy="42" r="13" />
            <circle cx="32" cy="58" r="11" />
            <circle cx="88" cy="58" r="11" />
            <circle cx="48" cy="28" r="13" />
            <circle cx="72" cy="28" r="13" />
            <circle cx="60" cy="25" r="14" />
          </g>
        )}
        {config.hairStyle === 'bun' && (
          <>
            <circle cx="60" cy="20" r="13" fill={config.hairColor} />
            <circle cx="60" cy="44" r="28" fill={config.hairColor} />
          </>
        )}
        {config.hairStyle === 'puffs' && (
          <>
            <circle cx="30" cy="30" r="13" fill={config.hairColor} />
            <circle cx="90" cy="30" r="13" fill={config.hairColor} />
            <circle cx="60" cy="44" r="27" fill={config.hairColor} />
          </>
        )}

        {/* Outfit / Shoulders */}
        <path
          d="M20 120 C22 92, 40 84, 60 84 C80 84, 98 92, 100 120 Z"
          fill={config.outfitColor}
        />
        {config.outfitStyle === 'trench' && (
          <>
            <path d="M44 86 L60 112 L76 86 Z" fill="#FFF7FA" />
            <path d="M40 87 L52 108 L46 84 Z" fill="#831843" opacity="0.25" />
            <path d="M80 87 L68 108 L74 84 Z" fill="#831843" opacity="0.25" />
          </>
        )}
        {config.outfitStyle === 'hoodie' && (
          <>
            <path
              d="M38 92 C42 82, 78 82, 82 92 C78 100, 42 100, 38 92 Z"
              fill="#FFFFFF"
              opacity="0.3"
            />
            <line x1="52" y1="96" x2="52" y2="112" stroke="#FFF7FA" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="68" y1="96" x2="68" y2="112" stroke="#FFF7FA" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
        {config.outfitStyle === 'jacket' && (
          <>
            <line x1="60" y1="86" x2="60" y2="120" stroke="#FFF7FA" strokeWidth="2.5" />
            <path d="M43 87 L56 98 L48 104 Z" fill="#FCE7F1" opacity="0.65" />
            <path d="M77 87 L64 98 L72 104 Z" fill="#FCE7F1" opacity="0.65" />
          </>
        )}
        {config.outfitStyle === 'linen' && (
          <path d="M48 84 L60 98 L72 84 Z" fill="#FFF7FA" />
        )}
        {config.outfitStyle === 'blazer' && (
          <>
            <path d="M47 85 L60 118 L73 85 Z" fill="#FFFFFF" />
            <path d="M56 88 L60 108 L64 88 Z" fill="#BE185D" opacity="0.65" />
          </>
        )}

        {/* Neck */}
        <rect x="52" y="72" width="16" height="16" rx="7" fill={config.skinTone} />

        {/* Ears */}
        <circle cx="36" cy="57" r="5" fill={config.skinTone} />
        <circle cx="84" cy="57" r="5" fill={config.skinTone} />

        {/* Face */}
        <rect x="37" y="33" width="46" height="47" rx="22" fill={config.skinTone} />

        {/* Rosy Cheeks */}
        <circle cx="46" cy="61" r="4.2" fill="#F472B6" opacity="0.45" />
        <circle cx="74" cy="61" r="4.2" fill="#F472B6" opacity="0.45" />

        {/* Eyes & Smile */}
        <circle cx="50" cy="54" r="2.7" fill="#3D0824" />
        <circle cx="70" cy="54" r="2.7" fill="#3D0824" />
        <circle cx="51" cy="53" r="0.9" fill="#FFFFFF" />
        <circle cx="71" cy="53" r="0.9" fill="#FFFFFF" />
        <path
          d="M52 65 Q60 71 68 65"
          fill="none"
          stroke="#831843"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Front Hair Bangs / Crown */}
        {config.hairStyle === 'short' && (
          <path
            d="M36 48 C36 26, 84 26, 84 48 C74 38, 46 38, 36 48 Z"
            fill={config.hairColor}
          />
        )}
        {config.hairStyle === 'parted' && (
          <path
            d="M35 50 C35 25, 85 25, 85 50 C72 34, 52 44, 35 50 Z"
            fill={config.hairColor}
          />
        )}
        {(config.hairStyle === 'waves' ||
          config.hairStyle === 'bob' ||
          config.hairStyle === 'bun' ||
          config.hairStyle === 'puffs') && (
          <path
            d="M36 47 C38 27, 82 27, 84 47 C72 37, 48 37, 36 47 Z"
            fill={config.hairColor}
          />
        )}
        {config.hairStyle === 'curly' && (
          <g fill={config.hairColor}>
            <circle cx="44" cy="36" r="8" />
            <circle cx="60" cy="34" r="9" />
            <circle cx="76" cy="36" r="8" />
          </g>
        )}

        {/* Accessories */}
        {config.accessory === 'sunglasses' && (
          <g>
            <rect x="40" y="48" width="16" height="11" rx="4" fill="#3D0824" stroke="#F472B6" strokeWidth="1.6" />
            <rect x="64" y="48" width="16" height="11" rx="4" fill="#3D0824" stroke="#F472B6" strokeWidth="1.6" />
            <line x1="56" y1="53" x2="64" y2="53" stroke="#F472B6" strokeWidth="1.8" />
          </g>
        )}
        {config.accessory === 'glasses' && (
          <g fill="none" stroke="#9D174D" strokeWidth="1.8">
            <circle cx="49" cy="54" r="7" />
            <circle cx="71" cy="54" r="7" />
            <line x1="56" y1="54" x2="64" y2="54" />
          </g>
        )}
        {config.accessory === 'beret' && (
          <g>
            <path d="M34 34 C38 18, 86 16, 86 33 C72 28, 44 29, 34 34 Z" fill="#DB2777" />
            <rect x="58" y="16" width="4" height="5" rx="2" fill="#831843" />
          </g>
        )}
        {config.accessory === 'camera' && (
          <g>
            <line x1="44" y1="86" x2="54" y2="104" stroke="#3D0824" strokeWidth="2.5" />
            <line x1="76" y1="86" x2="66" y2="104" stroke="#3D0824" strokeWidth="2.5" />
            <rect x="49" y="99" width="22" height="15" rx="3" fill="#3D0824" />
            <circle cx="60" cy="106.5" r="4.5" fill="#FBCFE8" />
            <circle cx="60" cy="106.5" r="2.2" fill="#DB2777" />
          </g>
        )}
      </svg>
    </div>
  );
};
