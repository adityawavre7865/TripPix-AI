import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { PhotoTile } from '@/components/PhotoTile';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/StateViews';
import { useApp } from '@/store/AppContext';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

export default function CompleteTripGalleryScreen() {
  const router = useRouter();
  const { tripId, scope: initialScope } = useLocalSearchParams<{
    tripId: string;
    scope?: string;
  }>();
  const { user, getTripById, getTripPhotos, downloadPhotos } = useApp();

  const [scope, setScope] = useState<'all' | 'mine' | 'uploads' | 'scenery'>(
    initialScope === 'mine' ? 'mine' : 'all'
  );
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const trip = getTripById(tripId || '');
  const tripPhotos = getTripPhotos(tripId || '');

  const filtered = useMemo(() => {
    switch (scope) {
      case 'mine':
        return tripPhotos.filter((p) => p.albumUserIds.includes(user.id));
      case 'uploads':
        return tripPhotos.filter((p) => p.uploaderId === user.id);
      case 'scenery':
        return tripPhotos.filter((p) => p.faces.length === 0);
      default:
        return tripPhotos;
    }
  }, [scope, tripPhotos, user.id]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBatchDownload = () => {
    if (selectedIds.length === 0) return;
    downloadPhotos(selectedIds);
    setSelectMode(false);
    setSelectedIds([]);
    router.push('/downloads');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title={scope === 'mine' ? 'My Personal Album' : 'Trip Gallery'}
        subtitle={trip?.title}
        rightIcon={selectMode ? 'close' : 'checkbox-outline'}
        onRightPress={() => {
          setSelectMode((p) => !p);
          setSelectedIds([]);
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {[
            { key: 'all', label: `All Photos (${tripPhotos.length})` },
            {
              key: 'mine',
              label: `My Album (${
                tripPhotos.filter((p) => p.albumUserIds.includes(user.id)).length
              })`,
            },
            {
              key: 'uploads',
              label: `My Uploads (${
                tripPhotos.filter((p) => p.uploaderId === user.id).length
              })`,
            },
            {
              key: 'scenery',
              label: `No Faces (${
                tripPhotos.filter((p) => p.faces.length === 0).length
              })`,
            },
          ].map((item) => (
            <Pressable
              key={item.key}
              onPress={() => setScope(item.key as typeof scope)}
              style={[
                styles.chip,
                scope === item.key && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  scope === item.key && styles.chipTextActive,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {selectMode ? (
          <View style={styles.selectBanner}>
            <Text style={styles.selectText}>
              {selectedIds.length} selected for download
            </Text>
            <Pressable
              onPress={() =>
                setSelectedIds(
                  selectedIds.length === filtered.length
                    ? []
                    : filtered.map((p) => p.id)
                )
              }
            >
              <Text style={styles.selectAction}>
                {selectedIds.length === filtered.length ? 'Clear' : 'Select All'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {filtered.length === 0 ? (
          <View style={{ minHeight: 360 }}>
            <EmptyState
              icon="images-outline"
              title="No photos in this filter"
              description="Try switching gallery tabs or upload more photographs to this trip."
              actionTitle="Upload Photos"
              onAction={() => router.push(`/(tabs)/upload?tripId=${tripId}`)}
            />
          </View>
        ) : (
          <View style={styles.grid}>
            {filtered.map((photo) => (
              <PhotoTile
                key={photo.id}
                uri={photo.uri}
                fallbackColor={photo.fallbackColor}
                faceCount={photo.faces.length}
                albumCount={photo.albumUserIds.length}
                isFavorite={photo.isFavorite}
                status={photo.processingStatus}
                selectable={selectMode}
                selected={selectedIds.includes(photo.id)}
                onPress={() =>
                  selectMode
                    ? toggleSelect(photo.id)
                    : router.push(`/photo/${photo.id}`)
                }
                style={styles.gridItem}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {selectMode && selectedIds.length > 0 ? (
        <View style={[styles.stickyBar, shadows.floating]}>
          <Button
            title={`Download ${selectedIds.length} Photo${selectedIds.length > 1 ? 's' : ''}`}
            icon="download-outline"
            onPress={handleBatchDownload}
            size="lg"
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: 110, gap: spacing.lg },
  filterRow: { gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  selectBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
  },
  selectText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  selectAction: { fontSize: 13, fontWeight: '700', color: colors.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridItem: { width: '31.6%' },
  stickyBar: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.xxl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
