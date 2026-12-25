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
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

const PIPELINE_STAGES = [
  { key: 'io', label: 'EXIF & WebP Thumbnails', icon: 'image-outline' as const },
  { key: 'det', label: 'RetinaFace Detection', icon: 'scan-outline' as const },
  { key: 'emb', label: 'ArcFace 512-D Embedding', icon: 'finger-print-outline' as const },
  { key: 'match', label: 'Trip-Scoped Matching', icon: 'people-outline' as const },
  { key: 'album', label: 'Personal Album Assignment', icon: 'albums-outline' as const },
];

export default function AiProcessingStatusScreen() {
  const router = useRouter();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const {
    getTripById,
    getTripPhotos,
    retryPhotoProcessing,
    runAiProcessingForTrip,
  } = useApp();

  const trip = getTripById(tripId || '');
  const tripPhotos = getTripPhotos(tripId || '');

  const summary = useMemo(() => {
    const completed = tripPhotos.filter((p) => p.processingStatus === 'completed').length;
    const active = tripPhotos.filter(
      (p) =>
        p.processingStatus === 'processing_ai' ||
        p.processingStatus === 'processing_io' ||
        p.processingStatus === 'uploaded'
    ).length;
    const failed = tripPhotos.filter((p) => p.processingStatus === 'failed').length;
    const totalFaces = tripPhotos.reduce((s, p) => s + p.faces.length, 0);
    const matchedFaces = tripPhotos.reduce(
      (s, p) => s + p.faces.filter((f) => f.status === 'auto_matched').length,
      0
    );
    const pct =
      tripPhotos.length === 0
        ? 100
        : Math.round((completed / tripPhotos.length) * 100);
    return { completed, active, failed, totalFaces, matchedFaces, pct };
  }, [tripPhotos]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="AI Processing Status"
        subtitle={trip?.title || 'Trip Pipeline'}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.summaryCard}>
          <View style={styles.topRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>PIPELINE HEALTH</Text>
              <Text style={styles.bigPct}>{summary.pct}% Sorted</Text>
            </View>
            <StatusBadge
              label={summary.active > 0 ? `${summary.active} running` : 'Up to date'}
              tone={summary.active > 0 ? 'coral' : 'success'}
              icon={summary.active > 0 ? 'sparkles' : 'checkmark-circle'}
              size="md"
            />
          </View>
          <ProgressBar
            progress={summary.pct}
            height={10}
            color={summary.failed > 0 ? colors.warning : colors.success}
          />
          <View style={styles.metricRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricNum}>{summary.totalFaces}</Text>
              <Text style={styles.metricLbl}>Faces Found</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricNum}>{summary.matchedFaces}</Text>
              <Text style={styles.metricLbl}>Matched</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={[styles.metricNum, summary.failed > 0 && { color: colors.danger }]}>
                {summary.failed}
              </Text>
              <Text style={styles.metricLbl}>Failed</Text>
            </View>
          </View>
        </Card>

        {/* Stages Breakdown */}
        <Card style={styles.stagesCard}>
          <Text style={styles.sectionTitle}>Active Pipeline Stages</Text>
          {PIPELINE_STAGES.map((stage, idx) => {
            const done = summary.active === 0 || idx < 3;
            return (
              <View key={stage.key} style={styles.stageRow}>
                <View
                  style={[
                    styles.stageIcon,
                    { backgroundColor: done ? colors.successSoft : colors.primarySoft },
                  ]}
                >
                  <Ionicons
                    name={done ? 'checkmark' : stage.icon}
                    size={16}
                    color={done ? colors.success : colors.primary}
                  />
                </View>
                <Text style={styles.stageLabel}>{stage.label}</Text>
                <StatusBadge
                  label={done ? 'Done' : 'Running'}
                  tone={done ? 'success' : 'coral'}
                />
              </View>
            );
          })}

          {summary.active > 0 || summary.failed > 0 ? (
            <Button
              title="Complete Pending Jobs (Demo)"
              icon="flash-outline"
              variant="secondary"
              size="sm"
              onPress={() => runAiProcessingForTrip(tripId || '')}
            />
          ) : null}
        </Card>

        {/* Per Photo Log */}
        <Text style={styles.sectionTitle}>Photo Queue ({tripPhotos.length})</Text>
        <View style={styles.logList}>
          {tripPhotos.map((photo) => {
            const tone =
              photo.processingStatus === 'completed'
                ? 'success'
                : photo.processingStatus === 'failed'
                ? 'danger'
                : 'coral';
            return (
              <Card key={photo.id} padding="md" style={styles.logCard}>
                <Pressable
                  onPress={() => router.push(`/photo/${photo.id}`)}
                  style={styles.logTop}
                >
                  <View
                    style={[
                      styles.thumbWrap,
                      { backgroundColor: photo.fallbackColor },
                    ]}
                  >
                    <Image source={{ uri: photo.uri }} style={styles.thumb} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text numberOfLines={1} style={styles.filename}>
                      {photo.filename}
                    </Text>
                    <Text style={styles.meta}>
                      {photo.faces.length} face(s) · {photo.albumUserIds.length} album(s)
                    </Text>
                    <StatusBadge
                      label={photo.processingStatus.replace('_', ' ')}
                      tone={tone}
                    />
                  </View>
                  {photo.processingStatus === 'failed' ? (
                    <Button
                      title="Retry"
                      size="sm"
                      variant="outline"
                      fullWidth={false}
                      onPress={() => retryPhotoProcessing(photo.id)}
                    />
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={colors.textMuted}
                    />
                  )}
                </Pressable>
                {photo.errorMessage ? (
                  <Text style={styles.errorMsg}>{photo.errorMessage}</Text>
                ) : null}
              </Card>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  summaryCard: { gap: spacing.md },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  kicker: { ...typography.micro, color: colors.primary, letterSpacing: 1 },
  bigPct: { fontSize: 28, fontWeight: '800', color: colors.primaryDark, marginTop: 2 },
  metricRow: { flexDirection: 'row', gap: spacing.md },
  metricBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  metricNum: { fontSize: 19, fontWeight: '800', color: colors.text },
  metricLbl: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, marginTop: 2 },
  stagesCard: { gap: spacing.md },
  sectionTitle: { ...typography.subtitle },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stageIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.text },
  logList: { gap: spacing.sm },
  logCard: { gap: spacing.sm },
  logTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumbWrap: { width: 52, height: 52, borderRadius: radius.md, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  filename: { ...typography.bodyStrong, fontSize: 13 },
  meta: { ...typography.caption, fontSize: 12 },
  errorMsg: {
    fontSize: 12,
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
});
