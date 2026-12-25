import React, { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ProgressBar } from '@/components/ProgressBar';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/StateViews';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export default function UploadProgressScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tripId?: string }>();
  const {
    trips,
    uploadQueue,
    retryUploadItem,
    clearCompletedUploads,
  } = useApp();

  const targetTripId = params.tripId || uploadQueue[0]?.tripId || trips[0]?.id || 'trip-goa';

  const stats = useMemo(() => {
    const total = uploadQueue.length;
    const completed = uploadQueue.filter((q) => q.status === 'completed').length;
    const duplicates = uploadQueue.filter((q) => q.status === 'duplicate').length;
    const failed = uploadQueue.filter((q) => q.status === 'failed').length;
    const avg =
      total === 0
        ? 0
        : Math.round(uploadQueue.reduce((s, q) => s + q.progress, 0) / total);
    return { total, completed, duplicates, failed, avg };
  }, [uploadQueue]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Upload Progress"
        subtitle={
          stats.total > 0
            ? `${stats.completed + stats.duplicates}/${stats.total} finished`
            : 'Queue'
        }
        rightIcon="trash-outline"
        onRightPress={clearCompletedUploads}
      />

      {uploadQueue.length === 0 ? (
        <EmptyState
          icon="cloud-done-outline"
          title="Upload queue is empty"
          description="Select travel photos on the Upload tab to send them to your trip."
          actionTitle="Select Photos"
          onAction={() => router.replace('/(tabs)/upload')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryLabel}>Overall Batch Progress</Text>
                <Text style={styles.summaryPct}>{stats.avg}%</Text>
              </View>
              <StatusBadge
                label={stats.avg === 100 ? 'Complete' : 'Uploading'}
                tone={stats.avg === 100 ? 'success' : 'teal'}
                icon={stats.avg === 100 ? 'checkmark-circle' : 'cloud-upload'}
                size="md"
              />
            </View>
            <ProgressBar
              progress={stats.avg}
              height={10}
              color={stats.avg === 100 ? colors.success : colors.primary}
            />
            <View style={styles.statsRow}>
              <Text style={styles.miniStat}>✅ {stats.completed} uploaded</Text>
              <Text style={styles.miniStat}>♻️ {stats.duplicates} skipped dupes</Text>
              <Text style={styles.miniStat}>⚠️ {stats.failed} failed</Text>
            </View>
          </Card>

          <View style={styles.list}>
            {uploadQueue.map((item) => {
              const badgeTone =
                item.status === 'completed'
                  ? 'success'
                  : item.status === 'duplicate'
                  ? 'warning'
                  : item.status === 'failed'
                  ? 'danger'
                  : 'teal';
              return (
                <Card key={item.id} padding="md" style={styles.itemCard}>
                  <View style={styles.itemTop}>
                    <View
                      style={[
                        styles.thumbWrap,
                        { backgroundColor: item.fallbackColor },
                      ]}
                    >
                      <Image source={{ uri: item.uri }} style={styles.thumb} />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text numberOfLines={1} style={styles.filename}>
                        {item.filename}
                      </Text>
                      <Text style={styles.filesize}>{item.fileSizeMB} MB</Text>
                      <StatusBadge
                        label={
                          item.status === 'duplicate'
                            ? 'Duplicate skipped'
                            : item.status === 'uploading'
                            ? `Uploading ${item.progress}%`
                            : item.status
                        }
                        tone={badgeTone}
                      />
                    </View>
                    {item.status === 'failed' ? (
                      <Pressable
                        onPress={() => retryUploadItem(item.id)}
                        style={styles.retryBtn}
                      >
                        <Ionicons name="refresh" size={16} color={colors.danger} />
                      </Pressable>
                    ) : item.status === 'completed' ? (
                      <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                    ) : null}
                  </View>
                  <ProgressBar
                    progress={item.progress}
                    height={6}
                    color={
                      item.status === 'completed'
                        ? colors.success
                        : item.status === 'duplicate'
                        ? colors.warning
                        : item.status === 'failed'
                        ? colors.danger
                        : colors.primary
                    }
                  />
                </Card>
              );
            })}
          </View>

          <Button
            title="View AI Processing Status"
            icon="sparkles-outline"
            onPress={() => router.push(`/trip/${targetTripId}/processing`)}
            size="lg"
          />
          <Button
            title="Upload More Photos"
            variant="outline"
            onPress={() => router.replace(`/(tabs)/upload?tripId=${targetTripId}`)}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  summaryCard: { gap: spacing.md },
  summaryTop: { flexDirection: 'row', alignItems: 'center' },
  summaryLabel: { ...typography.caption },
  summaryPct: { fontSize: 32, fontWeight: '800', color: colors.primaryDark, marginTop: 2 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  miniStat: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  list: { gap: spacing.md },
  itemCard: { gap: spacing.md },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumbWrap: { width: 54, height: 54, borderRadius: radius.md, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  filename: { ...typography.bodyStrong, fontSize: 13 },
  filesize: { ...typography.caption, fontSize: 12 },
  retryBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
