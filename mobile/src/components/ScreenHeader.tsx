import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightPress?: () => void;
  rightElement?: React.ReactNode;
  light?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = true,
  onBack,
  rightIcon,
  onRightPress,
  rightElement,
  light = false,
}: ScreenHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/home');
    }
  };

  return (
    <View style={styles.container}>
      {showBack ? (
        <Pressable
          onPress={handleBack}
          hitSlop={10}
          style={({ pressed }) => [
            styles.iconBtn,
            light && styles.iconBtnLight,
            pressed && { opacity: 0.72 },
          ]}
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color={light ? colors.textInverse : colors.text}
          />
        </Pressable>
      ) : (
        <View style={styles.placeholder} />
      )}

      <View style={styles.titleWrap}>
        <Text
          numberOfLines={1}
          style={[styles.title, light && { color: colors.textInverse }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={[
              styles.subtitle,
              light && { color: 'rgba(255,255,255,0.82)' },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {rightElement ? (
        rightElement
      ) : rightIcon && onRightPress ? (
        <Pressable
          onPress={onRightPress}
          hitSlop={10}
          style={({ pressed }) => [
            styles.iconBtn,
            light && styles.iconBtnLight,
            pressed && { opacity: 0.72 },
          ]}
        >
          <Ionicons
            name={rightIcon}
            size={20}
            color={light ? colors.textInverse : colors.text}
          />
        </Pressable>
      ) : (
        <View style={styles.placeholder} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnLight: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.28)',
  },
  placeholder: {
    width: 40,
    height: 40,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    ...typography.subtitle,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.caption,
    fontSize: 12,
    marginTop: 1,
  },
});
