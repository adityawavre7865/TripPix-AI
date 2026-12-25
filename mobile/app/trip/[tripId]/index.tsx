import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmModal } from '@/components/ConfirmModal';
import { PhotoTile } from '@/components/PhotoTile';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/StateViews';
import { useApp } from '@/store/AppContext';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

export default function TripDetailsScreen() {
  const router = useRouter();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const {
    user,
    getTripById,
    getTripPhotos,
    getMyAlbumPhotos,
    toggleTripArchive,
    leaveTrip,
  } = useApp();

  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [leaveModal, setLeaveModal] = useState(false);

  const trip = getTripById(tripId || '');
  const tripPhotos = getTripPhotos(tripId || '');
  const myPhotos = getMyAlbumPhotos(tripId || '');

  const processingCount = useMemo(
    () => tripPhotos.filter((p) => p.processingStatus !== 'completed').length,
    [tripPhotos]
  );

  if (!trip) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Trip" />
        <EmptyState
          icon="map-outline"
          title="Trip not found"
          description="This trip may have been deleted or you no longer have access."
          actionTitle="Back Home"
          onAction={() => router.replace('/(tabs)/home')}
        />
      </SafeAreaView>
    );
  }

  const displayed = scope === 'mine' ? myPhotos : tripPhotos;
  const isOwner = trip.ownerId === user.id;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxxl }}>
        {/* Hero Image */}
        <View style={[styles.heroWrap, { backgroundColor: trip.coverFallback }]}>
          <Image source={{ uri: trip.coverUri }} style={styles.heroImg} resizeMode="cover" />
          <LinearGradient
            colors={['rgba(7,26,32,0.5)', 'rgba(7,26,32,0.18)', 'rgba(7,26,32,0.82)']}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView edges={['top']}>
            <ScreenHeader
              title=""
              light
              rightIcon={isOwner ? 'archive-outline' : 'exit-outline'}
              onRightPress={() =>
                isOwner ? toggleTripArchive(trip.id) : setLeaveModal(true)
              }
            />
          </SafeAreaView>
          <View style={styles.heroBottom}>
            <StatusBadge
              label={trip.status === 'active' ? 'Active Trip' : 'Archived'}
              tone={trip.status === 'active' ? 'success' : 'neutral'}
            />
            <Text style={styles.heroTitle}>{trip.title}</Text>
            <View style={styles.metaLine}>
              <Ionicons name="location-outline" size={14} color="#FFFFFF" />
              <Text style={styles.metaText}>{trip.destination}</Text>
              <Text style={styles.metaDot}>·</Text>
              <Text style={styles.metaText}>{trip.startDate}</Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {trip.description ? (
            <Text style={styles.desc}>{trip.description}</Text>
          ) : null}

          {/* Stats Card */}
          <Card padding="md" style={styles.statsCard}>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{myPhotos.length}</Text>
              <Text style={styles.statLbl}>My Album</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{tripPhotos.length}</Text>
              <Text style={styles.statLbl}>All Photos</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{trip.members.length}</Text>
              <Text style={styles.statLbl}>Members</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statCol}>
              <Text style={[styles.statNum, processingCount > 0 && { color: colors.accentDark }]}>
                {processingCount}
              </Text>
              <Text style={styles.statLbl}>AI Queue</Text>
            </View>
          </Card>

          {/* Action Grid */}
          <View style={styles.actionGrid}>
            {[
              {
                label: 'Upload',
                icon: 'cloud-upload-outline' as const,
                bg: colors.primarySoft,
                fg: colors.primary,
                onPress: () => router.push(`/(tabs)/upload?tripId=${trip.id}`),
              },
              {
                label: 'Invite QR',
                icon: 'qr-code-outline' as const,
                bg: colors.accentSoft,
                fg: colors.accentDark,
                onPress: () => router.push(`/trip/${trip.id}/invite`),
              },
              {
                label: 'Members',
                icon: 'people-outline' as const,
                bg: colors.successSoft,
                fg: colors.success,
                onPress: () => router.push(`/trip/${trip.id}/members`),
              },
              {
                label: 'AI Status',
                icon: 'sparkles-outline' as const,
                bg: colors.infoSoft,
                fg: colors.info,
                onPress: () => router.push(`/trip/${trip.id}/processing`),
              },
            ].map((item) => (
              <Pressable
                key={item.label}
                onPress={item.onPress}
                style={({ pressed }) => [
                  styles.actionBtn,
                  shadows.card,
                  pressed && { opacity: 0.86 },
                ]}
              >
                <View style={[styles.actionIcon, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon} size={20} color={item.fg} />
                </View>
                <Text style={styles.actionLabel}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          {/* Segment & Gallery Preview */}
          <View style={styles.galleryHeader}>
            <View style={styles.segment}>
              <Pressable
                onPress={() => setScope('mine')}
                style={[styles.segBtn, scope === 'mine' && styles.segBtnActive]}
              >
                <Text style={[styles.segText, scope === 'mine' && styles.segTextActive]}>
                  My Album ({myPhotos.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setScope('all')}
                style={[styles.segBtn, scope === 'all' && styles.segBtnActive]}
              >
                <Text style={[styles.segText, scope === 'all' && styles.segTextActive]}>
                  All Photos ({tripPhotos.length})
                </Text>
              </Pressable>
            </View>
          </View>

          {displayed.length === 0 ? (
            <Card>
              <EmptyState
                icon="images-outline"
                title={scope === 'mine' ? 'No matched photos yet' : 'No photos uploaded'}
                description={
                  scope === 'mine'
                    ? 'Make sure your face is enrolled and check AI processing status.'
                    : 'Start uploading photographs from your trip to kick off AI sorting.'
                }
                actionTitle="Upload Photos"
                onAction={() => router.push(`/(tabs)/upload?tripId=${trip.id}`)}
              />
            </Card>
          ) : (
            <>
              <View style={styles.grid}>
                {displayed.slice(0, 6).map((photo) => (
                  <PhotoTile
                    key={photo.id}
                    uri={photo.uri}
                    fallbackColor={photo.fallbackColor}
                    albumCount={photo.albumUserIds.length}
                    isFavorite={photo.isFavorite}
                    status={photo.processingStatus}
                    onPress={() => router.push(`/photo/${photo.id}`)}
                    style={styles.gridItem}
                  />
                ))}
              </View>
              <Button
                title={`Open Complete Gallery (${tripPhotos.length})`}
                iconRight="arrow-forward"
                variant="secondary"
                onPress={() => router.push(`/trip/${trip.id}/gallery?scope=${scope}`)}
              />
            </>
          )}
        </View>
      </ScrollView>

      <ConfirmModal
        visible={leaveModal}
        icon="exit-outline"
        tone="warning"
        title="Leave this trip?"
        description="You will lose access to shared trip photos and your personal album for this trip."
        confirmLabel="Leave Trip"
        onCancel={() => setLeaveModal(false)}
        onConfirm={() => {
          setLeaveModal(false);
          leaveTrip(trip.id);
          router.replace('/(tabs)/home');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  heroWrap: { height: 270, justifyContent: 'space-between' },
  heroImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroBottom: { padding: spacing.xl, gap: 6 },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 13, color: 'rgba(255,255,255,0.9)', fontWeight: '500' },
  metaDot: { color: 'rgba(255,255,255,0.6)' },
  body: { padding: spacing.xl, gap: spacing.lg },
  desc: { ...typography.body, color: colors.textSecondary },
  statsCard: { flexDirection: 'row', alignItems: 'center' },
  statCol: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 19, fontWeight: '800', color: colors.primaryDark },
  statLbl: { fontSize: 11, color: colors.textSecondary, fontWeight: '600', marginTop: 2 },
  divider: { width: 1, height: 28, backgroundColor: colors.border },
  actionGrid: { flexDirection: 'row', gap: spacing.sm },
  actionBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontSize: 12, fontWeight: '700', color: colors.text },
  galleryHeader: { marginTop: spacing.xs },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.md,
  },
  segBtnActive: { backgroundColor: colors.surface, ...shadows.card },
  segText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  segTextActive: { color: colors.text, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridItem: { width: '31.6%' },
});
