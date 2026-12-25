import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, shadows, spacing } from '../theme/tokens';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
}

export function Card({
  children,
  style,
  padding = 'lg',
  elevated = true,
}: CardProps) {
  return (
    <View
      style={[
        styles.card,
        elevated && shadows.card,
        padding === 'none' && { padding: 0 },
        padding === 'sm' && { padding: spacing.md },
        padding === 'md' && { padding: spacing.lg },
        padding === 'lg' && { padding: spacing.xl },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
