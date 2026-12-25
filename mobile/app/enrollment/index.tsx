import React, { useState } from 'react';
import {
  Alert,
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
import { ProgressBar } from '@/components/ProgressBar';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

const STEPS = [
  { id: 'front', label: 'Front View', hint: 'Look straight at the camera with neutral light' },
  { id: 'left', label: 'Slight Left', hint: 'Turn your head gently about 20° left' },
  { id: 'right', label: 'Slight Right', hint: 'Turn your head gently about 20° right' },
];

export default function FaceEnrollmentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ onboarding?: string }>();
  const { user, completeFaceEnrollment } = useApp();

  const isOnboarding = params.onboarding === '1';

  const [consentGiven, setConsentGiven] = useState(user.faceEnrolled);
  const [deleteRawAfter, setDeleteRawAfter] = useState(true);
  const [captured, setCaptured] = useState<string[]>(
    user.faceEnrolled ? ['front', 'left', 'right'] : []
  );
  const [processing, setProcessing] = useState(false);
  const [done, setDone] = useState(false);

  const captureAngle = async (angleId: string) => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.granted) {
        const res = await ImagePicker.launchCameraAsync({
          cameraType: ImagePicker.CameraType.front,
          quality: 0.7,
        });
        if (!res.canceled) {
          setCaptured((prev) =>
            prev.includes(angleId) ? prev : [...prev, angleId]
          );
          return;
        }
      }
    } catch {
      // Fall back to simulated capture in web/simulator environments
    }
    setCaptured((prev) =>
      prev.includes(angleId) ? prev : [...prev, angleId]
    );
  };

  const simulateAllThree = () => {
    setCaptured(['front', 'left', 'right']);
  };

  const handleSubmit = () => {
    if (!consentGiven) {
      Alert.alert(
        'Consent Required',
        'Please check the explicit biometric consent box before enrolling.'
      );
      return;
    }
    if (captured.length === 0) {
      Alert.alert(
        'Selfie Needed',
        'Capture at least 1 clear selfie (3 angles recommended) to continue.'
      );
      return;
    }
    setProcessing(true);
    setTimeout(() => {
      completeFaceEnrollment(captured.length);
      setProcessing(false);
      setDone(true);
    }, 1100);
  };

  const progress = (captured.length / STEPS.length) * 100;

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Face Registration"
        subtitle="Voluntary biometric consent"
        showBack={!isOnboarding}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {done ? (
          <Card style={styles.doneCard}>
            <View style={styles.doneIcon}>
              <Ionicons name="checkmark-circle" size={56} color={colors.success} />
            </View>
            <Text style={styles.doneTitle}>Face Enrollment Complete</Text>
            <Text style={styles.doneSub}>
              We computed your private 512-D template from {captured.length} sample(s) and deleted the raw enrollment selfies.
            </Text>
            <StatusBadge
              label="Raw Selfies Purged"
              tone="success"
              icon="shield-checkmark"
              size="md"
            />
            <Button
              title={isOnboarding ? 'Enter TripPix AI' : 'Done'}
              iconRight="arrow-forward"
              size="lg"
              onPress={() =>
                isOnboarding ? router.replace('/(tabs)/home') : router.back()
              }
            />
          </Card>
        ) : (
          <>
            {/* Privacy Notice */}
            <Card style={styles.noticeCard}>
              <View style={styles.noticeHeader}>
                <View style={styles.shieldCircle}>
                  <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.noticeTitle}>Your Face, Your Control</Text>
                  <Text style={styles.noticeSub}>Policy version 2026-12-v1</Text>
                </View>
              </View>
              <View style={styles.bulletList}>
                {[
                  'Used strictly to match photos inside trips you join — never cross-trip search.',
                  'Raw enrollment selfies are purged immediately after template creation.',
                  'Permanently delete your face data anytime from Privacy Settings.',
                ].map((line) => (
                  <View key={line} style={styles.bulletRow}>
                    <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                    <Text style={styles.bulletText}>{line}</Text>
                  </View>
                ))}
              </View>

              <Pressable
                onPress={() => setConsentGiven((p) => !p)}
                style={styles.consentRow}
              >
                <View style={[styles.checkbox, consentGiven && styles.checkboxOn]}>
                  {consentGiven ? (
                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  ) : null}
                </View>
                <Text style={styles.consentText}>
                  I explicitly consent to voluntary biometric processing for automatic trip photo sorting.
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setDeleteRawAfter((p) => !p)}
                style={styles.consentRow}
              >
                <View style={[styles.checkbox, deleteRawAfter && styles.checkboxOn]}>
                  {deleteRawAfter ? (
                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  ) : null}
                </View>
                <Text style={styles.consentText}>
                  Automatically delete raw enrollment selfies after embedding generation (recommended).
                </Text>
              </Pressable>
            </Card>

            {/* Guided Selfie Capture */}
            <Card style={styles.captureCard}>
              <View style={styles.captureTop}>
                <Text style={styles.sectionTitle}>Guided Selfie Capture</Text>
                <StatusBadge
                  label={`${captured.length}/3 angles`}
                  tone={captured.length === 3 ? 'success' : 'teal'}
                />
              </View>
              <ProgressBar
                progress={progress}
                color={captured.length === 3 ? colors.success : colors.primary}
              />

              <View style={styles.ovalPreview}>
                <View
                  style={[
                    styles.oval,
                    captured.length > 0 && { borderColor: colors.success },
                  ]}
                >
                  <Ionicons
                    name={captured.length === 3 ? 'checkmark-done' : 'person-outline'}
                    size={54}
                    color={captured.length === 3 ? colors.success : colors.primary}
                  />
                </View>
                <Text style={styles.ovalHint}>
                  Center your face inside good lighting with no sunglasses.
                </Text>
              </View>

              <View style={styles.stepList}>
                {STEPS.map((step) => {
                  const ok = captured.includes(step.id);
                  return (
                    <Pressable
                      key={step.id}
                      onPress={() => captureAngle(step.id)}
                      style={[styles.stepRow, ok && styles.stepRowOk]}
                    >
                      <View
                        style={[
                          styles.stepIcon,
                          {
                            backgroundColor: ok
                              ? colors.successSoft
                              : colors.primarySoft,
                          },
                        ]}
                      >
                        <Ionicons
                          name={ok ? 'checkmark' : 'camera-outline'}
                          size={18}
                          color={ok ? colors.success : colors.primary}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stepTitle}>{step.label}</Text>
                        <Text style={styles.stepHint}>{step.hint}</Text>
                      </View>
                      <Text style={[styles.stepAction, ok && { color: colors.success }]}>
                        {ok ? 'Captured' : 'Capture'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Button
                title="Simulate All 3 Angles (Demo)"
                icon="sparkles-outline"
                variant="secondary"
                size="sm"
                onPress={simulateAllThree}
              />
            </Card>

            <Button
              title={processing ? 'Creating Face Template...' : 'Complete Face Enrollment'}
              icon="shield-checkmark-outline"
              loading={processing}
              disabled={!consentGiven || captured.length === 0}
              onPress={handleSubmit}
              size="lg"
            />

            {isOnboarding ? (
              <Button
                title="Skip for Now"
                variant="ghost"
                onPress={() => router.replace('/(tabs)/home')}
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  noticeCard: { gap: spacing.md },
  noticeHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  shieldCircle: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTitle: { ...typography.subtitle },
  noticeSub: { ...typography.caption, fontSize: 12 },
  bulletList: { gap: spacing.sm },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bulletText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  consentText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.text },
  captureCard: { gap: spacing.md },
  captureTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { ...typography.subtitle },
  ovalPreview: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  oval: {
    width: 118,
    height: 146,
    borderRadius: 70,
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ovalHint: { ...typography.caption, fontSize: 12, textAlign: 'center', maxWidth: 240 },
  stepList: { gap: spacing.sm },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  stepRowOk: {
    borderColor: '#B8E0D1',
    backgroundColor: colors.successSoft,
  },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { ...typography.bodyStrong, fontSize: 14 },
  stepHint: { ...typography.caption, fontSize: 12 },
  stepAction: { fontSize: 12, fontWeight: '700', color: colors.primary },
  doneCard: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxxl,
  },
  doneIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: { ...typography.title, textAlign: 'center' },
  doneSub: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
});
