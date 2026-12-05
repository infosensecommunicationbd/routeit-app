import React, { useState } from 'react';

const AVATAR_COLORS = [
  'bg-blue-600', 'bg-violet-600', 'bg-rose-600', 'bg-amber-600',
  'bg-emerald-600', 'bg-cyan-600', 'bg-fuchsia-600', 'bg-sky-600',
];

const getColorFromName = (name: string): string => {
  const idx = name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
};

const getInitials = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  // Single-word names ("Roman") fall back to the first two letters so the
  // avatar bubble reads "Ro" instead of just "R" — matches the rest of
  // the app's two-letter convention.
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

interface ProfileAvatarProps {
  name: string;
  avatar?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  ring?: boolean;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-[13px]',
  lg: 'w-12 h-12 text-[15px]',
  xl: 'w-16 h-16 text-[18px]',
};

const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  name,
  avatar,
  size = 'md',
  className = '',
  ring = false,
}) => {
  const [imgError, setImgError] = useState(false);
  const showImage = avatar && !imgError;
  const sizeClass = SIZE_MAP[size];
  const ringClass = ring ? 'ring-2 ring-white' : '';

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold text-white shrink-0 overflow-hidden ${
        showImage ? '' : getColorFromName(name)
      } ${ringClass} ${className}`}
    >
      {showImage ? (
        <img
          src={avatar}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        getInitials(name)
      )}
    </div>
  );
};

export default ProfileAvatar;
