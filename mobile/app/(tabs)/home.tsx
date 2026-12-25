import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState, LoadingView } from '@/components/StateViews';
import { useApp } from '@/store/AppContext';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

export default function HomeDashboardScreen() {
  const router = useRouter();
  const { user, trips, photos, getMyAlbumPhotos, uploadQueue } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'archived'>('all');

  const firstName = user.name.split(' ')[0] || 'Traveler';
  const myTotalPhotos = getMyAlbumPhotos().length;
  const processingCount = useMemo(
    () =>
      photos.filter(
        (p) =>
          p.processingStatus === 'processing_ai' ||
          p.processingStatus === 'processing_io' ||
          p.processingStatus === 'uploaded'
      ).length,
    [photos]
  );
  const failedCount = useMemo(
    () => photos.filter((p) => p.processingStatus === 'failed').length,
    [photos]
  );
  const activeUploads = uploadQueue.filter(
    (u) => u.status === 'queued' || u.status === 'uploading'
  ).length;

  const filteredTrips = useMemo(() => {
    if (filter === 'all') return trips;
    return trips.filter((t) => t.status === filter);
  }, [filter, trips]);

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 650);
  };

  if (refreshing && trips.length === 0) {
    return <LoadingView />;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Top Greeting */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>TRIPPIX AI</Text>
            <Text style={styles.greeting}>Hello, {firstName}</Text>
          </View>
          <Pressable
            onPress={() => router.push('/downloads')}
            style={styles.iconAction}
            accessibilityLabel="Downloads"
          >
            <Ionicons name="download-outline" size={21} color={colors.text} />
          </Pressable>
          <Pressable onPress={() => router.push('/(tabs)/profile')}>
            <Avatar
              initials={user.initials}
              color={user.avatarColor}
              size={44}
              enrolled={user.faceEnrolled}
            />
          </Pressable>
        </View>

        {/* Hero Summary Banner */}
        <LinearGradient
          colors={['#094954', '#0E6B78', '#158291']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, shadows.floating]}
        >
          <View style={styles.heroTop}>
            <View style={{ flex: 1, gap: 4 }}>
              <StatusBadge
                label={user.faceEnrolled ? 'Face ID Active' : 'Enrollment Pending'}
                tone={user.faceEnrolled ? 'success' : 'warning'}
                icon={user.faceEnrolled ? 'shield-checkmark' : 'scan-outline'}
              />
              <Text style={styles.heroValue}>{myTotalPhotos} photos of you</Text>
              <Text style={styles.heroSub}>
                Automatically organized across {trips.length} group trips
              </Text>
            </View>
          </View>

          <View style={styles.statsStrip}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{trips.length}</Text>
              <Text style={styles.statLabel}>Trips</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{photos.length}</Text>
              <Text style={styles.statLabel}>Total Shots</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{processingCount}</Text>
              <Text style={styles.statLabel}>AI Queued</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Quick Actions */}
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => router.push('/trip/create')}
            style={({ pressed }) => [styles.quickTile, shadows.card, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.quickIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="add" size={22} color={colors.primary} />
            </View>
            <Text style={styles.quickLabel}>New Trip</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/trip/join')}
            style={({ pressed }) => [styles.quickTile, shadows.card, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.quickIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="qr-code-outline" size={20} color={colors.accentDark} />
            </View>
            <Text style={styles.quickLabel}>Join Trip</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/enrollment')}
            style={({ pressed }) => [styles.quickTile, shadows.card, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.quickIcon, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="scan-outline" size={20} color={colors.success} />
            </View>
            <Text style={styles.quickLabel}>Face Setup</Text>
          </Pressable>
        </View>

        {/* Active Upload or AI Notice */}
        {(activeUploads > 0 || processingCount > 0 || failedCount > 0) && (
          <Pressable
            onPress={() =>
              activeUploads > 0
                ? router.push('/upload/progress')
                : router.push(`/trip/${trips[0]?.id || 'trip-goa'}/processing`)
            }
          >
            <Card padding="md" style={styles.alertCard}>
              <View
                style={[
                  styles.alertIcon,
                  {
                    backgroundColor:
                      failedCount > 0 ? colors.warningSoft : colors.primarySoft,
                  },
                ]}
              >
                <Ionicons
                  name={activeUploads > 0 ? 'cloud-upload' : 'sparkles'}
                  size={18}
                  color={failedCount > 0 ? colors.warning : colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.alertTitle}>
                  {activeUploads > 0
                    ? `${activeUploads} upload(s) in progress`
                    : `${processingCount} processing · ${failedCount} need retry`}
                </Text>
                <Text style={styles.alertSub}>
                  Tap to view live pipeline progress and details
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Card>
          </Pressable>
        )}

        {/* Face Enrollment Prompt if not enrolled */}
        {!user.faceEnrolled && (
          <Pressable onPress={() => router.push('/enrollment')}>
            <Card padding="md" style={styles.enrollPrompt}>
              <View style={styles.enrollIcon}>
                <Ionicons name="happy-outline" size={22} color={colors.accentDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.alertTitle}>Enable automatic personal albums</Text>
                <Text style={styles.alertSub}>
                  Complete a quick voluntary selfie enrollment in 30 seconds.
                </Text>
              </View>
              <Ionicons name="arrow-forward-circle" size={26} color={colors.accent} />
            </Card>
          </Pressable>
        )}

        {/* Trips Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your Trips</Text>
          <View style={styles.filterPills}>
            {(['all', 'active', 'archived'] as const).map((key) => (
              <Pressable
                key={key}
                onPress={() => setFilter(key)}
                style={[
                  styles.filterChip,
                  filter === key && styles.filterChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    filter === key && styles.filterTextActive,
                  ]}
                >
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {filteredTrips.length === 0 ? (
          <Card>
            <EmptyState
              icon="map-outline"
              title="No trips found"
              description="Create a new group trip or join an existing one with an invite QR code."
              actionTitle="Create Trip"
              onAction={() => router.push('/trip/create')}
            />
          </Card>
        ) : (
          <View style={styles.tripList}>
            {filteredTrips.map((trip) => {
              const tripPhotos = photos.filter((p) => p.tripId === trip.id);
              const myCount = tripPhotos.filter((p) =>
                p.albumUserIds.includes(user.id)
              ).length;
              const pending = tripPhotos.filter(
                (p) => p.processingStatus !== 'completed'
              ).length;

              return (
                <Pressable
                  key={trip.id}
                  onPress={() => router.push(`/trip/${trip.id}`)}
                  style={({ pressed }) => [
                    styles.tripCard,
                    shadows.card,
                    pressed && { transform: [{ scale: 0.99 }], opacity: 0.94 },
                  ]}
                >
                  <View
                    style={[
                      styles.tripCoverWrap,
                      { backgroundColor: trip.coverFallback },
                    ]}
                  >
                    <Image
                      source={{ uri: trip.coverUri }}
                      style={styles.tripCover}
                      resizeMode="cover"
                    />
                    <LinearGradient
                      colors={['transparent', 'rgba(8,28,34,0.72)']}
                      style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.coverTopRow}>
                      <StatusBadge
                        label={trip.status === 'active' ? 'Active' : 'Archived'}
                        tone={trip.status === 'active' ? 'success' : 'neutral'}
                      />
                      {pending > 0 ? (
                        <StatusBadge
                          label={`${pending} pending`}
                          tone="coral"
                          icon="sparkles"
                        />
                      ) : null}
                    </View>
                    <View style={styles.coverBottom}>
                      <Text style={styles.tripTitle}>{trip.title}</Text>
                      <View style={styles.locRow}>
                        <Ionicons
                          name="location-outline"
                          size={13}
                          color="rgba(255,255,255,0.9)"
                        />
                        <Text style={styles.tripDest}>{trip.destination}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.tripMeta}>
                    <View style={styles.avatarStack}>
                      {trip.members.slice(0, 4).map((m, i) => (
                        <View
                          key={m.id}
                          style={{ marginLeft: i === 0 ? 0 : -10, zIndex: 10 - i }}
                        >
                          <Avatar
                            initials={m.initials}
                            color={m.avatarColor}
                            size={28}
                            borderColor="#FFFFFF"
                          />
                        </View>
                      ))}
                      {trip.members.length > 4 ? (
                        <View style={styles.moreMembers}>
                          <Text style={styles.moreText}>+{trip.members.length - 4}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.tripStats}>
                      <View style={styles.tripStatPill}>
                        <Ionicons name="person" size={11} color={colors.primary} />
                        <Text style={styles.tripStatText}>{myCount} mine</Text>
                      </View>
                      <View style={[styles.tripStatPill, { backgroundColor: colors.surfaceAlt }]}>
                        <Ionicons name="images-outline" size={11} color={colors.textSecondary} />
                        <Text style={[styles.tripStatText, { color: colors.textSecondary }]}>
                          {tripPhotos.length}
                        </Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  kicker: {
    ...typography.micro,
    color: colors.primary,
    letterSpacing: 1.2,
  },
  greeting: {
    ...typography.title,
    fontSize: 26,
    marginTop: 2,
  },
  iconAction: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    borderRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center' },
  heroValue: {
    fontSize: 27,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
    marginTop: spacing.xs,
  },
  heroSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.82)',
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.78)', marginTop: 1 },
  statDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.18)' },
  quickRow: { flexDirection: 'row', gap: spacing.md },
  quickTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { ...typography.bodyStrong, fontSize: 14 },
  alertSub: { ...typography.caption, fontSize: 12, marginTop: 1 },
  enrollPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentSoft,
    borderColor: '#F3CFC3',
  },
  enrollIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  sectionTitle: { ...typography.subtitle, fontSize: 19 },
  filterPills: { flexDirection: 'row', gap: 6 },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  filterTextActive: { color: '#FFFFFF' },
  tripList: { gap: spacing.lg },
  tripCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  tripCoverWrap: {
    height: 170,
    position: 'relative',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  tripCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  coverTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coverBottom: { gap: 2 },
  tripTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tripDest: { fontSize: 13, color: 'rgba(255,255,255,0.9)', fontWeight: '500' },
  tripMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md + 2,
  },
  avatarStack: { flexDirection: 'row', alignItems: 'center' },
  moreMembers: {
    marginLeft: -10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  tripStats: { flexDirection: 'row', gap: spacing.sm },
  tripStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  tripStatText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
});
