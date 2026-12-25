import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { PhotoTile } from '@/components/PhotoTile';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/StateViews';
import { useApp } from '@/store/AppContext';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

export default function PersonalAlbumsScreen() {
  const router = useRouter();
  const { user, trips, getMyAlbumPhotos, downloadPhotos } = useApp();
  const [tab, setTab] = useState<'trips' | 'favorites' | 'recent'>('trips');

  const allMine = getMyAlbumPhotos();
  const favorites = useMemo(() => allMine.filter((p) => p.isFavorite), [allMine]);

  const tripAlbumSummaries = useMemo(
    () =>
      trips.map((trip) => ({
        trip,
        photos: allMine.filter((p) => p.tripId === trip.id),
      })),
    [allMine, trips]
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>PERSONALIZED BY AI</Text>
            <Text style={styles.title}>My Albums</Text>
          </View>
          {allMine.length > 0 ? (
            <Pressable
              onPress={() => {
                downloadPhotos(allMine.slice(0, 4).map((p) => p.id));
                router.push('/downloads');
              }}
              style={styles.downloadBtn}
            >
              <Ionicons name="download-outline" size={18} color={colors.primary} />
              <Text style={styles.downloadText}>Save</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Tabs */}
        <View style={styles.segment}>
          {[
            { key: 'trips', label: `By Trip (${trips.length})` },
            { key: 'favorites', label: `Favorites (${favorites.length})` },
            { key: 'recent', label: `All (${allMine.length})` },
          ].map((item) => (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key as typeof tab)}
              style={[
                styles.segItem,
                tab === item.key && styles.segItemActive,
              ]}
            >
              <Text
                style={[
                  styles.segText,
                  tab === item.key && styles.segTextActive,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {!user.faceEnrolled ? (
          <Card style={styles.enrollCard}>
            <EmptyState
              icon="scan-outline"
              title="Face enrollment is off"
              description="Enroll voluntarily with 1–3 selfies so TripPix AI can automatically build your personal album in every trip."
              actionTitle="Enroll My Face"
              onAction={() => router.push('/enrollment')}
            />
          </Card>
        ) : tab === 'trips' ? (
          <View style={styles.albumList}>
            {tripAlbumSummaries.map(({ trip, photos: myPhotos }) => (
              <Pressable
                key={trip.id}
                onPress={() =>
                  router.push(`/trip/${trip.id}/gallery?scope=mine`)
                }
                style={({ pressed }) => [
                  styles.albumCard,
                  shadows.card,
                  pressed && { opacity: 0.92 },
                ]}
              >
                <View style={styles.collage}>
                  {myPhotos.length > 0 ? (
                    <>
                      <Image
                        source={{ uri: myPhotos[0].uri }}
                        style={styles.collageMain}
                      />
                      <View style={styles.collageSide}>
                        <Image
                          source={{ uri: (myPhotos[1] || myPhotos[0]).uri }}
                          style={styles.collageSmall}
                        />
                        <Image
                          source={{ uri: (myPhotos[2] || myPhotos[0]).uri }}
                          style={styles.collageSmall}
                        />
                      </View>
                    </>
                  ) : (
                    <View
                      style={[
                        styles.collageEmpty,
                        { backgroundColor: trip.coverFallback },
                      ]}
                    >
                      <Ionicons name="images-outline" size={28} color="#FFFFFF" />
                    </View>
                  )}
                </View>

                <View style={styles.albumMeta}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.albumTitle}>{trip.title}</Text>
                    <Text style={styles.albumSub}>
                      {trip.startDate} – {trip.endDate}
                    </Text>
                  </View>
                  <StatusBadge
                    label={`${myPhotos.length} photos`}
                    tone="teal"
                    icon="person"
                    size="md"
                  />
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          (() => {
            const list = tab === 'favorites' ? favorites : allMine;
            if (list.length === 0) {
              return (
                <Card>
                  <EmptyState
                    icon={tab === 'favorites' ? 'heart-outline' : 'images-outline'}
                    title={
                      tab === 'favorites' ? 'No favorites yet' : 'No matched photos yet'
                    }
                    description={
                      tab === 'favorites'
                        ? 'Tap the heart on any photo in the viewer to pin it here.'
                        : 'Once trip photos finish AI processing, every photo you appear in will show up here automatically.'
                    }
                    actionTitle={tab === 'favorites' ? undefined : 'Upload Photos'}
                    onAction={
                      tab === 'favorites'
                        ? undefined
                        : () => router.push('/(tabs)/upload')
                    }
                  />
                </Card>
              );
            }
            return (
              <View style={styles.grid}>
                {list.map((photo) => (
                  <PhotoTile
                    key={photo.id}
                    uri={photo.uri}
                    fallbackColor={photo.fallbackColor}
                    isFavorite={photo.isFavorite}
                    albumCount={photo.albumUserIds.length}
                    status={photo.processingStatus}
                    onPress={() => router.push(`/photo/${photo.id}`)}
                    style={styles.gridItem}
                  />
                ))}
              </View>
            );
          })()
        )}

        {user.faceEnrolled ? (
          <Card padding="md" style={styles.infoNote}>
            <Ionicons name="layers-outline" size={20} color={colors.primary} />
            <Text style={styles.infoText}>
              Group photos with multiple members are stored once and appear in every matched member’s personal album automatically.
            </Text>
          </Card>
        ) : null}

        {user.faceEnrolled ? (
          <Button
            title="Manage Face Data & Privacy"
            icon="shield-checkmark-outline"
            variant="outline"
            onPress={() => router.push('/settings/privacy')}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  kicker: { ...typography.micro, color: colors.primary, letterSpacing: 1.2 },
  title: { ...typography.title, fontSize: 26, marginTop: 2 },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  downloadText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: 4,
    gap: 4,
  },
  segItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.md,
  },
  segItemActive: { backgroundColor: colors.surface, ...shadows.card },
  segText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  segTextActive: { color: colors.text, fontWeight: '700' },
  enrollCard: { paddingVertical: spacing.xl },
  albumList: { gap: spacing.lg },
  albumCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  collage: {
    flexDirection: 'row',
    height: 156,
    gap: 3,
    backgroundColor: colors.surfaceAlt,
  },
  collageMain: { flex: 2, height: '100%' },
  collageSide: { flex: 1, gap: 3 },
  collageSmall: { flex: 1, width: '100%' },
  collageEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  albumTitle: { ...typography.subtitle },
  albumSub: { ...typography.caption, fontSize: 12 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  gridItem: {
    width: '31.6%',
  },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderColor: '#CBE5E9',
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: colors.primaryDark,
    fontWeight: '500',
  },
});
