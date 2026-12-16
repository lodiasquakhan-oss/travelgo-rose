import React, { useState } from 'react';
import { Bus, Building2, Plane, TrainFront } from 'lucide-react';
import type { TravelCategory } from '../types/travel.ts';

interface ResilientImageProps {
  src: string;
  alt: string;
  category?: TravelCategory;
  className?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  category = 'flight',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const Icon =
      category === 'train'
        ? TrainFront
        : category === 'bus'
          ? Bus
          : category === 'hotel'
            ? Building2
            : Plane;
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FCE7F1] via-[#FBCFE8] to-[#F9A8D4] text-[#3D0824] p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="w-10 h-10 text-[#BE185D] mb-2" />
        <span className="text-xs font-medium text-center text-[#7A3B5B] max-w-[18ch]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
