import React from 'react';

export const TaskPoster: React.FC<{ posterId: number }> = ({ posterId }) => {
  if (!posterId) return null;
  if (posterId === 1) {
    return (
      <svg viewBox="0 0 300 110" className="w-full h-24 rounded-xl mb-2.5 object-cover">
        <rect width="300" height="110" fill="#3134da" />
        <text x="16" y="70" fill="white" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="42" letterSpacing="-2">
          Forma
        </text>
        <circle cx="250" cy="55" r="32" fill="none" stroke="#daff55" strokeWidth="4" />
        <circle cx="250" cy="55" r="18" fill="none" stroke="#daff55" strokeWidth="3" />
      </svg>
    );
  }
  if (posterId === 2) {
    return (
      <svg viewBox="0 0 300 110" className="w-full h-24 rounded-xl mb-2.5 object-cover">
        <rect width="300" height="110" fill="#173f32" />
        <circle cx="245" cy="55" r="24" fill="#ffda53" />
        <text x="16" y="68" fill="#fff7c7" fontFamily="Georgia, serif" fontStyle="italic" fontSize="34">
          Botánica
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 300 110" className="w-full h-24 rounded-xl mb-2.5 object-cover">
      <rect width="300" height="110" fill="#ffd9b5" />
      <circle cx="230" cy="48" r="30" fill="#ff5826" />
      <path fill="#602753" d="M0 78 Q100 110 194 75 T320 65 V120 H0 Z" />
      <text x="16" y="38" fill="#2c1632" fontSize="16" letterSpacing="3" fontWeight="800">
        HORIZONTE
      </text>
    </svg>
  );
};
