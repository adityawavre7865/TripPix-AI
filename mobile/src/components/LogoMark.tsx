import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface LogoMarkProps {
  size?: number;
  light?: boolean;
}

export function LogoMark({ size = 56, light = false }: LogoMarkProps) {
  const bg = light ? 'rgba(255,255,255,0.18)' : '#0E6B78';
  const stroke = '#FFFFFF';
  const accent = '#E86F51';

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect x="2" y="2" width="60" height="60" rx="18" fill={bg} />
      <Path
        d="M16 42L26 27L35 38L41 31L48 42H16Z"
        fill="none"
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="42" cy="21" r="5" fill={accent} />
      <Path
        d="M14 20V16C14 14.9 14.9 14 16 14H20"
        stroke={stroke}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <Path
        d="M50 20V16C50 14.9 49.1 14 48 14H44"
        stroke={stroke}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </Svg>
  );
}
