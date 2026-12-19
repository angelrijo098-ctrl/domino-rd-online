import React, { useState } from 'react';
import { User } from 'lucide-react';
import { AVATAR_ASSETS, AvatarId } from '../shared/dominoTypes.ts';

interface AvatarBadgeProps {
  avatarId: AvatarId;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  active?: boolean;
  className?: string;
}

const AVATAR_SIZES = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatarId,
  name,
  size = 'md',
  active = false,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const asset = AVATAR_ASSETS[avatarId] ?? AVATAR_ASSETS.tigre;

  return (
    <div
      className={`${AVATAR_SIZES[size]} rounded-full overflow-hidden shrink-0 bg-[#0b3d28] border ${
        active
          ? 'border-[#e6c26e] ring-2 ring-[#d4a948]/55'
          : 'border-[#d4a948]/35'
      } flex items-center justify-center ${className}`}
    >
      {!failed ? (
        <img
          src={asset.src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <User className="w-1/2 h-1/2 text-[#d4a948]" />
      )}
    </div>
  );
};
