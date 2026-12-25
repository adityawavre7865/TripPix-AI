import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { StatusBadge } from '@/components/StatusBadge';
import { sampleCameraRoll } from '@/data/mockData';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

interface PickedItem {
  id: string;
  filename: string;
  uri: string;
  fallbackColor: string;
  fileSizeMB: number;
  label: string;
}

export default function UploadScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { trips, startUploadBatch, uploadQueue } = useApp();

  const activeTrips = useMemo(
    () => trips.filter((t) => t.status === 'active'),
    [trips]
  );

  const [selectedTripId, setSelectedTripId] = useState(
    params.tripId || activeTrips[0]?.id || trips[0]?.id || ''
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(['sr-1', 'sr-3']);
  const [deviceItems, setDeviceItems] = useState<PickedItem[]>([]);

  const allChoices = useMemo<PickedItem[]>(
    () => [...deviceItems, ...sampleCameraRoll],
    [deviceItems]
  );

  const selectedItems = useMemo(
    () => allChoices.filter((item) => selectedIds.includes(item.id)),
    [allChoices, selectedIds]
  );

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePickFromDevice = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission needed',
          'Allow photo library access to pick real photos from your device, or use the sample travel roll below.'
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.9,
      });
      if (!result.canceled && result.assets.length > 0) {
        const added: PickedItem[] = result.assets.map((asset, idx) => ({
          id: `dev-${Date.now()}-${idx}`,
          filename: asset.fileName || `DEVICE_${Date.now()}_${idx}.jpg`,
          uri: asset.uri,
          fallbackColor: '#0E6B78',
          fileSizeMB: asset.fileSize
            ? Number((asset.fileSize / (1024 * 1024)).toFixed(1))
            : 3.4,
          label: 'Device Photo',
        }));
        setDeviceItems((prev) => [...added, ...prev]);
        setSelectedIds((prev) => [...added.map((a) => a.id), ...prev]);
      }
    } catch {
      Alert.alert(
        'Gallery unavailable',
        'You can select from the sample travel photos below to test the upload pipeline.'
      );
    }
  };

  const handleStartUpload = () => {
    if (!selectedTripId) {
      Alert.alert('Select a trip', 'Choose a destination trip before uploading.');
      return;
    }
    if (selectedItems.length === 0) {
      Alert.alert('No photos selected', 'Select at least one photograph to upload.');
      return;
    }
    startUploadBatch(
      selectedTripId,
      selectedItems.map((item) => ({
        filename: item.filename,
        uri: item.uri,
        fallbackColor: item.fallbackColor,
        fileSizeMB: item.fileSizeMB,
      }))
    );
    router.push(`/upload/progress?tripId=${selectedTripId}`);
  };

  const totalSize = selectedItems
    .reduce((sum, i) => sum + i.fileSizeMB, 0)
    .toFixed(1);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>DIRECT S3 PIPELINE</Text>
            <Text style={styles.title}>Upload Photos</Text>
          </View>
          {uploadQueue.length > 0 ? (
            <Pressable
              onPress={() => router.push('/upload/progress')}
              style={styles.queueBtn}
            >
              <Ionicons name="pulse" size={16} color={colors.primary} />
              <Text style={styles.queueText}>Queue ({uploadQueue.length})</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Trip Picker */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>1. Select Trip</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tripRow}
          >
            {activeTrips.map((trip) => {
              const active = trip.id === selectedTripId;
              return (
                <Pressable
                  key={trip.id}
                  onPress={() => setSelectedTripId(trip.id)}
                  style={[styles.tripChip, active && styles.tripChipActive]}
                >
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'location-outline'}
                    size={16}
                    color={active ? '#FFFFFF' : colors.primary}
                  />
                  <Text
                    style={[
                      styles.tripChipText,
                      active && styles.tripChipTextActive,
                    ]}
                  >
                    {trip.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Device Picker Button */}
        <Button
          title="Pick from Device Library"
          icon="phone-portrait-outline"
          variant="outline"
          onPress={handlePickFromDevice}
        />

        {/* Mock / Combined Camera Roll */}
        <View style={styles.section}>
          <View style={styles.rollHeader}>
            <Text style={styles.sectionLabel}>
              2. Select Photos ({selectedIds.length} chosen)
            </Text>
            <Pressable
              onPress={() =>
                setSelectedIds(
                  selectedIds.length === allChoices.length
                    ? []
                    : allChoices.map((c) => c.id)
                )
              }
            >
              <Text style={styles.selectAll}>
                {selectedIds.length === allChoices.length
                  ? 'Clear All'
                  : 'Select All'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.grid}>
            {allChoices.map((item) => {
              const selected = selectedIds.includes(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleItem(item.id)}
                  style={[
                    styles.rollTile,
                    { backgroundColor: item.fallbackColor },
                    selected && styles.rollTileSelected,
                  ]}
                >
                  <Image source={{ uri: item.uri }} style={styles.rollImg} />
                  <View
                    style={[
                      styles.checkBadge,
                      selected && styles.checkBadgeActive,
                    ]}
                  >
                    {selected ? (
                      <Ionicons name="checkmark" size={14} color="#fff" />
                    ) : null}
                  </View>
                  <View style={styles.rollCaption}>
                    <Text numberOfLines={1} style={styles.rollLabel}>
                      {item.label}
                    </Text>
                    <Text style={styles.rollSize}>{item.fileSizeMB} MB</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Pipeline Note */}
        <Card padding="md" style={styles.tipCard}>
          <StatusBadge label="Auto AI" tone="coral" icon="sparkles" />
          <Text style={styles.tipText}>
            Duplicate files are automatically skipped via SHA-256 hash. After upload, RetinaFace + ArcFace sort each photo into matched members’ personal albums.
          </Text>
        </Card>

        <View style={styles.ctaBox}>
          <View style={styles.ctaMeta}>
            <Text style={styles.ctaCount}>
              {selectedItems.length} photo{selectedItems.length === 1 ? '' : 's'}
            </Text>
            <Text style={styles.ctaSize}>{totalSize} MB total</Text>
          </View>
          <Button
            title={`Upload to Trip`}
            icon="cloud-upload-outline"
            disabled={selectedItems.length === 0}
            onPress={handleStartUpload}
            size="lg"
          />
        </View>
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
  queueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  queueText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  section: { gap: spacing.sm },
  sectionLabel: { ...typography.bodyStrong, fontSize: 14 },
  tripRow: { gap: spacing.sm, paddingVertical: 2 },
  tripChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  tripChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tripChipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  tripChipTextActive: { color: '#FFFFFF' },
  rollHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectAll: { fontSize: 13, fontWeight: '700', color: colors.primary },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  rollTile: {
    width: '48.6%',
    aspectRatio: 1.05,
    borderRadius: radius.lg,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  rollTileSelected: {
    borderColor: colors.accent,
  },
  rollImg: { width: '100%', height: '100%' },
  checkBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadgeActive: { backgroundColor: colors.accent },
  rollCaption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.sm,
    backgroundColor: 'rgba(10,28,34,0.62)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rollLabel: { fontSize: 12, fontWeight: '600', color: '#FFFFFF', flex: 1 },
  rollSize: { fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.84)' },
  tipCard: { gap: spacing.sm, backgroundColor: colors.surfaceAlt },
  tipText: { fontSize: 12, lineHeight: 18, color: colors.textSecondary },
  ctaBox: { gap: spacing.sm },
  ctaMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  ctaCount: { fontSize: 13, fontWeight: '700', color: colors.text },
  ctaSize: { fontSize: 13, color: colors.textSecondary },
});
