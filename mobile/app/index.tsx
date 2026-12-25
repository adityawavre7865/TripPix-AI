import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LogoMark } from '@/components/LogoMark';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing } from '@/theme/tokens';

export default function SplashScreen() {
  const router = useRouter();
  const { isAuthenticated } = useApp();
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.88)).current;
  const navigated = useRef(false);

  const goNext = () => {
    if (navigated.current) return;
    navigated.current = true;
    router.replace(isAuthenticated ? '/(tabs)/home' : '/(auth)/login');
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(goNext, 1900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <LinearGradient
      colors={['#073942', '#0E6B78', '#178896']}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={styles.root}
    >
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe}>
        <View style={styles.decorCircleOne} />
        <View style={styles.decorCircleTwo} />

        <Animated.View
          style={[
            styles.center,
            {
              opacity: fade,
              transform: [{ scale }],
            },
          ]}
        >
          <View style={styles.logoRing}>
            <LogoMark size={74} light />
          </View>
          <Text style={styles.brand}>TripPix AI</Text>
          <Text style={styles.tagline}>
            Every traveler gets every moment they appear in — automatically.
          </Text>

          <View style={styles.pillRow}>
            <View style={styles.pill}>
              <Ionicons name="sparkles" size={13} color="#FFD7C7" />
              <Text style={styles.pillText}>AI Face Albums</Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="shield-checkmark" size={13} color="#B8F0DD" />
              <Text style={styles.pillText}>Privacy First</Text>
            </View>
          </View>
        </Animated.View>

        <View style={styles.footer}>
          <Pressable
            onPress={goNext}
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.ctaText}>Continue</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.primaryDark} />
          </Pressable>
          <Text style={styles.version}>Mock Preview · Phase 2</Text>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  decorCircleOne: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255,255,255,0.06)',
    top: -60,
    right: -70,
  },
  decorCircleTwo: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(232,111,81,0.16)',
    bottom: 90,
    left: -80,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  logoRing: {
    padding: spacing.md,
    borderRadius: 34,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    marginBottom: spacing.xs,
  },
  brand: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(255,255,255,0.86)',
    textAlign: 'center',
    maxWidth: 300,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  footer: {
    alignItems: 'center',
    gap: spacing.md,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xxxl,
    width: '100%',
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  version: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.68)',
    fontWeight: '500',
  },
});
