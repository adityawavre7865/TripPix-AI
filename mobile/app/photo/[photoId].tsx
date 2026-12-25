import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/StateViews';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { MatchFeedbackType } from '@/types/models';

export default function PhotoDetailScreen() {
  const router = useRouter();
  const { photoId } = useLocalSearchParams<{ photoId: string }>();
  const {
    user,
    photos,
    getTripById,
    toggleFavorite,
    downloadPhotos,
    reportMatchFeedback,
  } = useApp();

  const [showFaces, setShowFaces] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<MatchFeedbackType>('not_me');
  const [note, setNote] = useState('');

  const photo = photos.find((p) => p.id === photoId);
  const trip = photo ? getTripById(photo.tripId) : undefined;

  if (!photo) {
    return (
      <SafeAreaView style={styles.root}>
        <EmptyState
          icon="image-outline"
          title="Photo not found"
          description="This photograph may have been removed."
          actionTitle="Go Back"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  const inMyAlbum = photo.albumUserIds.includes(user.id);

  const handleDownload = () => {
    downloadPhotos([photo.id]);
    Alert.alert('Saving Photograph', `"${photo.filename}" has been added to Downloads.`, [
      { text: 'OK' },
      { text: 'View Downloads', onPress: () => router.push('/downloads') },
    ]);
  };

  const submitFeedback = () => {
    reportMatchFeedback(photo.id, feedbackType, note);
    setReportOpen(false);
    setNote('');
    Alert.alert(
      'Feedback Recorded',
      feedbackType === 'not_me'
        ? 'This photo was removed from your personal album and will not be re-added automatically.'
        : 'Thanks! Your report has been logged for review.'
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.roundBtn}
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.topTitleWrap}>
            <Text numberOfLines={1} style={styles.topTitle}>
              {trip?.title || 'Trip Photo'}
            </Text>
            <Text numberOfLines={1} style={styles.topSub}>
              {photo.dayLabel}
            </Text>
          </View>
          <Pressable
            onPress={() => toggleFavorite(photo.id)}
            style={styles.roundBtn}
            hitSlop={10}
          >
            <Ionicons
              name={photo.isFavorite ? 'heart' : 'heart-outline'}
              size={21}
              color={photo.isFavorite ? '#FF7A6B' : '#FFFFFF'}
            />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Full Photo Canvas + Face Bounding Boxes */}
          <View
            style={[
              styles.canvas,
              { backgroundColor: photo.fallbackColor },
            ]}
          >
            <Image
              source={{ uri: photo.uri }}
              style={styles.photo}
              resizeMode="cover"
            />
            {showFaces &&
              photo.faces.map((face) => {
                const isMe = face.matchedUserId === user.id;
                const borderColor =
                  face.status === 'rejected'
                    ? colors.danger
                    : isMe
                    ? '#43E0B3'
                    : face.status === 'ambiguous'
                    ? '#F4B860'
                    : face.matchedUserId
                    ? '#FFFFFF'
                    : 'rgba(255,255,255,0.55)';
                return (
                  <View
                    key={face.id}
                    style={[
                      styles.faceBox,
                      {
                        left: `${face.x1 * 100}%`,
                        top: `${face.y1 * 100}%`,
                        width: `${(face.x2 - face.x1) * 100}%`,
                        height: `${(face.y2 - face.y1) * 100}%`,
                        borderColor,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.faceTag,
                        { backgroundColor: isMe ? '#128565' : 'rgba(10,24,30,0.8)' },
                      ]}
                    >
                      <Text numberOfLines={1} style={styles.faceTagText}>
                        {face.matchedName
                          ? `${face.matchedName} ${Math.round(face.confidence * 100)}%`
                          : 'Unmatched'}
                      </Text>
                    </View>
                  </View>
                );
              })}
          </View>

          {/* Toggle & Quick Actions */}
          <View style={styles.quickRow}>
            <Pressable
              onPress={() => setShowFaces((p) => !p)}
              style={[styles.togglePill, showFaces && styles.togglePillOn]}
            >
              <Ionicons
                name={showFaces ? 'scan' : 'scan-outline'}
                size={15}
                color={showFaces ? '#0A161B' : '#FFFFFF'}
              />
              <Text style={[styles.toggleText, showFaces && { color: '#0A161B' }]}>
                {showFaces ? 'AI Faces On' : 'AI Faces Off'}
              </Text>
            </Pressable>

            <StatusBadge
              label={`In ${photo.albumUserIds.length} personal album${
                photo.albumUserIds.length === 1 ? '' : 's'
              }`}
              tone="teal"
              icon="albums-outline"
              size="md"
            />
          </View>

          {/* Info Sheet */}
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={styles.filename}>
                  {photo.filename}
                </Text>
                <Text style={styles.subText}>
                  Uploaded by {photo.uploaderName} · {photo.capturedAt}
                </Text>
              </View>
              <StatusBadge
                label={inMyAlbum ? 'In My Album' : 'Shared Only'}
                tone={inMyAlbum ? 'success' : 'neutral'}
              />
            </View>

            <View style={styles.metaGrid}>
              <View style={styles.metaItem}>
                <Text style={styles.metaLbl}>Resolution</Text>
                <Text style={styles.metaVal}>
                  {photo.width} × {photo.height}
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLbl}>File Size</Text>
                <Text style={styles.metaVal}>{photo.fileSizeMB} MB</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLbl}>Camera</Text>
                <Text numberOfLines={1} style={styles.metaVal}>
                  {photo.camera}
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLbl}>Detected Faces</Text>
                <Text style={styles.metaVal}>{photo.faces.length}</Text>
              </View>
            </View>

            {/* Matched Members */}
            {photo.faces.some((f) => f.matchedName) ? (
              <View style={styles.peopleWrap}>
                <Text style={styles.peopleLabel}>Recognized Participants</Text>
                <View style={styles.chipRow}>
                  {photo.faces
                    .filter((f) => f.matchedName)
                    .map((f) => (
                      <StatusBadge
                        key={f.id}
                        label={`${f.matchedName} · ${Math.round(f.confidence * 100)}%`}
                        tone={f.status === 'rejected' ? 'danger' : 'info'}
                        icon="person"
                      />
                    ))}
                </View>
              </View>
            ) : null}

            <View style={styles.btnStack}>
              <Button
                title="Download Original Photograph"
                icon="download-outline"
                onPress={handleDownload}
                size="lg"
              />
              <Button
                title="Report Incorrect Match"
                icon="flag-outline"
                variant="outline"
                onPress={() => setReportOpen(true)}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Report Wrong Match Modal */}
      <Modal
        visible={reportOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setReportOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setReportOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalTitle}>Report Incorrect Match</Text>
            <Text style={styles.modalSub}>
              Selecting “Not Me” immediately removes this photo from your personal album.
            </Text>

            <View style={styles.fbOptions}>
              {[
                { key: 'not_me', label: 'This is not me' },
                { key: 'wrong_person', label: 'Wrong member tagged' },
                { key: 'missed_me', label: 'Missed my face' },
              ].map((opt) => (
                <Pressable
                  key={opt.key}
                  onPress={() => setFeedbackType(opt.key as MatchFeedbackType)}
                  style={[
                    styles.fbChip,
                    feedbackType === opt.key && styles.fbChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.fbChipText,
                      feedbackType === opt.key && styles.fbChipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Add an optional note..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.noteInput}
            />

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setReportOpen(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Submit Report"
                variant="danger"
                onPress={submitFeedback}
                style={{ flex: 1 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A161B' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitleWrap: { flex: 1, alignItems: 'center' },
  topTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  topSub: { fontSize: 12, color: 'rgba(255,255,255,0.72)' },
  scroll: { paddingBottom: spacing.xxxl, gap: spacing.md },
  canvas: {
    width: '100%',
    aspectRatio: 1.05,
    position: 'relative',
    overflow: 'hidden',
  },
  photo: { width: '100%', height: '100%' },
  faceBox: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 10,
  },
  faceTag: {
    position: 'absolute',
    bottom: -20,
    left: -2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    maxWidth: 120,
  },
  faceTagText: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  togglePillOn: { backgroundColor: '#43E0B3' },
  toggleText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  sheet: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  filename: { ...typography.bodyStrong, fontSize: 14 },
  subText: { ...typography.caption, fontSize: 12 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metaItem: {
    width: '47%',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  metaLbl: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  metaVal: { fontSize: 13, fontWeight: '700', color: colors.text },
  peopleWrap: { gap: spacing.sm },
  peopleLabel: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  btnStack: { gap: spacing.sm },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xxl,
    gap: spacing.md,
  },
  modalTitle: { ...typography.title, fontSize: 20 },
  modalSub: { ...typography.caption },
  fbOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fbChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fbChipActive: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  fbChipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  fbChipTextActive: { color: colors.danger },
  noteInput: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    padding: spacing.md,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.background,
  },
  modalActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
});
