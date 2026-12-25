import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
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

export default function DownloadsScreen() {
  const router = useRouter();
  const {
    downloads,
    downloadResolution,
    setDownloadResolution,
    getMyAlbumPhotos,
    downloadPhotos,
    clearDownloadHistory,
  } = useApp();

  const totalMB = downloads
    .reduce((sum, item) => sum + item.fileSizeMB, 0)
    .toFixed(1);

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Downloads"
        subtitle={`${downloads.length} saved · ${totalMB} MB`}
        rightIcon={downloads.length > 0 ? 'trash-outline' : undefined}
        onRightPress={downloads.length > 0 ? clearDownloadHistory : undefined}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Resolution Selector */}
        <Card padding="md" style={styles.prefCard}>
          <Text style={styles.prefTitle}>Default Download Quality</Text>
          <View style={styles.seg}>
            {[
              { key: 'original', label: 'Original (Full Res)' },
              { key: 'preview', label: 'Preview (Fast / 1280px)' },
            ].map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() =>
                  setDownloadResolution(opt.key as 'original' | 'preview')
                }
                style={[
                  styles.segItem,
                  downloadResolution === opt.key && styles.segActive,
                ]}
              >
                <Text
                  style={[
                    styles.segText,
                    downloadResolution === opt.key && styles.segTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        {downloads.length === 0 ? (
          <Card>
            <EmptyState
              icon="download-outline"
              title="No downloaded photos yet"
              description="Save any photo from a trip gallery or download your entire personal album offline."
              actionTitle="Save My Top 3 Photos"
              onAction={() =>
                downloadPhotos(
                  getMyAlbumPhotos()
                    .slice(0, 3)
                    .map((p) => p.id)
                )
              }
            />
          </Card>
        ) : (
          <View style={styles.list}>
            {downloads.map((item) => (
              <Card key={item.id} padding="md" style={styles.dlCard}>
                <Pressable
                  onPress={() => router.push(`/photo/${item.photoId}`)}
                  style={styles.dlRow}
                >
                  <View
                    style={[
                      styles.thumbWrap,
                      { backgroundColor: item.fallbackColor },
                    ]}
                  >
                    <Image source={{ uri: item.uri }} style={styles.thumb} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text numberOfLines={1} style={styles.filename}>
                      {item.filename}
                    </Text>
                    <Text style={styles.meta}>
                      {item.tripTitle} · {item.fileSizeMB} MB · {item.resolution}
                    </Text>
                    <View style={styles.statusLine}>
                      <StatusBadge
                        label={item.status === 'completed' ? 'Saved' : 'Saving'}
                        tone={item.status === 'completed' ? 'success' : 'teal'}
                        icon={
                          item.status === 'completed'
                            ? 'checkmark-circle'
                            : 'cloud-download-outline'
                        }
                      />
                      <Text style={styles.savedAt}>{item.savedAt}</Text>
                    </View>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.textMuted}
                  />
                </Pressable>
                {item.status !== 'completed' ? (
                  <ProgressBar progress={item.progress} height={5} />
                ) : null}
              </Card>
            ))}
          </View>
        )}

        <Button
          title="Download Latest from My Albums"
          icon="cloud-download-outline"
          variant="secondary"
          onPress={() =>
            downloadPhotos(
              getMyAlbumPhotos()
                .slice(0, 2)
                .map((p) => p.id)
            )
          }
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  prefCard: { gap: spacing.sm },
  prefTitle: { ...typography.bodyStrong, fontSize: 13 },
  seg: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 3,
    gap: 3,
  },
  segItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  segActive: { backgroundColor: colors.surface },
  segText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  segTextActive: { color: colors.primaryDark, fontWeight: '700' },
  list: { gap: spacing.md },
  dlCard: { gap: spacing.sm },
  dlRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumbWrap: { width: 56, height: 56, borderRadius: radius.md, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  filename: { ...typography.bodyStrong, fontSize: 13 },
  meta: { ...typography.caption, fontSize: 12 },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
  savedAt: { fontSize: 11, color: colors.textMuted },
});
