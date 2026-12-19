import React from 'react';

interface AvatarProps {
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const Avatar: React.FC<AvatarProps> = ({ name, color = '#ffceac', size = 'sm' }) => {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');

  const sizes = {
    sm: 'w-7 h-7 text-[11px]',
    md: 'w-9 h-9 text-xs',
    lg: 'w-11 h-11 text-sm',
  };

  return (
    <span
      title={name}
      style={{ backgroundColor: color }}
      className={`${sizes[size]} inline-flex items-center justify-center rounded-full font-bold text-slate-800 shrink-0 ring-2 ring-white dark:ring-slate-900 select-none`}
    >
      {initials || '?'}
    </span>
  );
};
