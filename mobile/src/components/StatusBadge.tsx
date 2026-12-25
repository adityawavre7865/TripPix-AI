import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/tokens';

export type BadgeTone = 'teal' | 'coral' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
  size?: 'sm' | 'md';
}

const TONE_MAP: Record<BadgeTone, { bg: string; fg: string }> = {
  teal: { bg: colors.primarySoft, fg: colors.primaryDark },
  coral: { bg: colors.accentSoft, fg: colors.accentDark },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  info: { bg: colors.infoSoft, fg: colors.info },
  neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
};

export function StatusBadge({
  label,
  tone = 'teal',
  icon,
  size = 'sm',
}: StatusBadgeProps) {
  const palette = TONE_MAP[tone];
  return (
    <View
      style={[
        styles.badge,
        size === 'md' && styles.badgeMd,
        { backgroundColor: palette.bg },
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={size === 'md' ? 14 : 12}
          color={palette.fg}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          size === 'md' && styles.labelMd,
          { color: palette.fg },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeMd: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  labelMd: {
    fontSize: 12,
  },
});
