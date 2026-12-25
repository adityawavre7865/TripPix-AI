import { Platform, ViewStyle } from 'react-native';

export const colors = {
  // Brand — Deep Ocean Teal & Sunset Coral
  primary: '#0E6B78',
  primaryDark: '#084852',
  primaryLight: '#198796',
  primarySoft: '#E5F3F5',

  accent: '#E86F51',
  accentDark: '#C95437',
  accentSoft: '#FCEEE9',

  // Neutrals — Warm Ivory Sand & Coastal Slate
  background: '#F8F6F1',
  surface: '#FFFFFF',
  surfaceAlt: '#F2EFE8',
  border: '#E7E3DA',
  borderStrong: '#D5CFC3',

  text: '#142228',
  textSecondary: '#586A72',
  textMuted: '#8B9BA2',
  textInverse: '#FFFFFF',

  // Semantic
  success: '#1C8565',
  successSoft: '#E4F5EE',
  warning: '#C57F16',
  warningSoft: '#FDF2DE',
  danger: '#C83B3B',
  dangerSoft: '#FCEBEB',
  info: '#2563A8',
  infoSoft: '#E8F1FB',

  overlay: 'rgba(10, 26, 32, 0.56)',
  heroOverlay: 'rgba(8, 34, 41, 0.42)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 28,
  pill: 999,
} as const;

export const typography = {
  hero: {
    fontSize: 30,
    fontWeight: '800' as const,
    letterSpacing: -0.7,
    lineHeight: 36,
    color: colors.text,
  },
  title: {
    fontSize: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    lineHeight: 28,
    color: colors.text,
  },
  subtitle: {
    fontSize: 17,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
    lineHeight: 22,
    color: colors.text,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 22,
    color: colors.text,
  },
  bodyStrong: {
    fontSize: 15,
    fontWeight: '600' as const,
    lineHeight: 21,
    color: colors.text,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  micro: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 0.4,
    lineHeight: 14,
    color: colors.textMuted,
  },
};

export const shadows: Record<'card' | 'floating' | 'button', ViewStyle> = {
  card: Platform.select({
    ios: {
      shadowColor: '#0C2B33',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 14,
    },
    android: {
      elevation: 2,
    },
    default: {
      shadowColor: '#0C2B33',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
  }) as ViewStyle,
  floating: Platform.select({
    ios: {
      shadowColor: '#092329',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.14,
      shadowRadius: 22,
    },
    android: {
      elevation: 6,
    },
    default: {
      shadowColor: '#092329',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 20,
    },
  }) as ViewStyle,
  button: Platform.select({
    ios: {
      shadowColor: '#0E6B78',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.22,
      shadowRadius: 12,
    },
    android: {
      elevation: 3,
    },
    default: {
      shadowColor: '#0E6B78',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
    },
  }) as ViewStyle,
};
