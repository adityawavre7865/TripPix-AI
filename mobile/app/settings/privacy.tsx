import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export default function PrivacySettingsScreen() {
  const router = useRouter();
  const {
    user,
    consents,
    toggleConsent,
    deleteBiometricData,
    deleteAccount,
  } = useApp();

  const [bioDeleteOpen, setBioDeleteOpen] = useState(false);
  const [accountDeleteOpen, setAccountDeleteOpen] = useState(false);

  const handleExport = () => {
    Alert.alert(
      'Data Export Prepared (Demo)',
      'In production, TripPix AI generates a downloadable JSON summary of your account profile, consent history, and trip metadata.'
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Privacy & Data"
        subtitle="Biometrics & consent control"
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Biometric Status Card */}
        <Card style={styles.bioCard}>
          <View style={styles.bioTop}>
            <View
              style={[
                styles.bioIcon,
                {
                  backgroundColor: user.faceEnrolled
                    ? colors.successSoft
                    : colors.surfaceAlt,
                },
              ]}
            >
              <Ionicons
                name={user.faceEnrolled ? 'shield-checkmark' : 'scan-outline'}
                size={24}
                color={user.faceEnrolled ? colors.success : colors.textSecondary}
              />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.bioTitle}>
                {user.faceEnrolled ? 'Biometric Template Active' : 'No Biometric Data Stored'}
              </Text>
              <Text style={styles.bioSub}>
                {user.faceEnrolled
                  ? `Enrolled ${user.enrolledAt} · ${user.enrollmentSamples} samples · Raw selfies deleted`
                  : 'Your face template has been permanently removed or never created.'}
              </Text>
            </View>
          </View>

          <View style={styles.badgeLine}>
            <StatusBadge
              label={user.rawSelfiesDeleted ? 'Raw Selfies Deleted' : 'Selfies Pending Purge'}
              tone="success"
              icon="checkmark-circle"
            />
            <StatusBadge
              label="Trip-Scoped Only"
              tone="teal"
              icon="lock-closed-outline"
            />
          </View>

          {!user.faceEnrolled ? (
            <Button
              title="Set Up Voluntary Face Enrollment"
              icon="scan-outline"
              variant="secondary"
              onPress={() => router.push('/enrollment')}
            />
          ) : null}
        </Card>

        {/* Consent Management */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Consent History</Text>
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {consents.map((consent, idx) => (
              <View key={consent.id}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.consentRow}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.consentTitle}>{consent.title}</Text>
                    <Text style={styles.consentDesc}>{consent.description}</Text>
                    <Text style={styles.consentMeta}>
                      Policy {consent.policyVersion} · Updated {consent.updatedAt}
                    </Text>
                  </View>
                  <Switch
                    value={consent.granted}
                    onValueChange={(val) => {
                      if (consent.type === 'biometric_processing' && !val) {
                        setBioDeleteOpen(true);
                        return;
                      }
                      toggleConsent(consent.type, val);
                    }}
                    trackColor={{ true: colors.primary, false: colors.borderStrong }}
                  />
                </View>
              </View>
            ))}
          </Card>
        </View>

        {/* Data Rights */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Your Data Rights</Text>
          <Card style={{ gap: spacing.md }}>
            <Button
              title="Export My Data Summary"
              icon="document-text-outline"
              variant="outline"
              onPress={handleExport}
            />
            <Button
              title="Permanently Delete My Face Data"
              icon="trash-outline"
              variant="danger"
              disabled={!user.faceEnrolled}
              onPress={() => setBioDeleteOpen(true)}
            />
            <Text style={styles.dangerHint}>
              Hard-deletes your 512-D embedding template, clears auto-AI face links across all trips, and revokes biometric consent immediately.
            </Text>
          </Card>
        </View>

        {/* Account Deletion */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Danger Zone</Text>
          <Card style={styles.dangerZone}>
            <Text style={styles.dangerTitle}>Delete TripPix AI Account</Text>
            <Text style={styles.dangerHint}>
              Permanently deletes your biometric data, profile details, and leaves all trips.
            </Text>
            <Button
              title="Delete Account"
              variant="outline"
              icon="warning-outline"
              onPress={() => setAccountDeleteOpen(true)}
            />
          </Card>
        </View>
      </ScrollView>

      <ConfirmModal
        visible={bioDeleteOpen}
        icon="trash-outline"
        tone="danger"
        title="Delete all biometric data?"
        description="This permanently erases your face template, revokes biometric consent, and removes auto-AI links from personal albums across every trip."
        confirmLabel="Delete Face Data"
        onCancel={() => setBioDeleteOpen(false)}
        onConfirm={() => {
          deleteBiometricData();
          setBioDeleteOpen(false);
          Alert.alert(
            'Biometric Data Deleted',
            'Your face embeddings and auto-AI matches have been purged.'
          );
        }}
      />

      <ConfirmModal
        visible={accountDeleteOpen}
        icon="warning-outline"
        tone="danger"
        title="Delete your account?"
        description="Your demo profile will be reset and signed out immediately."
        confirmLabel="Delete Account"
        onCancel={() => setAccountDeleteOpen(false)}
        onConfirm={() => {
          setAccountDeleteOpen(false);
          deleteAccount();
          router.replace('/(auth)/login');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  bioCard: { gap: spacing.md },
  bioTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bioIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bioTitle: { ...typography.subtitle },
  bioSub: { ...typography.caption, fontSize: 12 },
  badgeLine: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  section: { gap: spacing.sm },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: 4,
  },
  divider: { height: 1, backgroundColor: colors.border },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  consentTitle: { ...typography.bodyStrong, fontSize: 14 },
  consentDesc: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  consentMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  dangerHint: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  dangerZone: {
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderColor: '#F3C7C7',
  },
  dangerTitle: { ...typography.bodyStrong, color: colors.danger },
});
