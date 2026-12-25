import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { ConfirmModal } from '@/components/ConfirmModal';
import { StatusBadge } from '@/components/StatusBadge';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

interface RowItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
}

function SettingRow({
  icon,
  iconBg,
  iconColor,
  title,
  subtitle,
  onPress,
  right,
}: RowItemProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && onPress && { opacity: 0.72 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={19} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      {right ?? (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      )}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    trips,
    photos,
    downloads,
    getMyAlbumPhotos,
    wifiOnlyUploads,
    setWifiOnlyUploads,
    notificationsEnabled,
    setNotificationsEnabled,
    logout,
  } = useApp();

  const [logoutModal, setLogoutModal] = useState(false);

  const myPhotos = getMyAlbumPhotos().length;
  const myUploads = photos.filter((p) => p.uploaderId === user.id).length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.kicker}>ACCOUNT</Text>
        <Text style={styles.title}>Profile & Settings</Text>

        {/* User Card */}
        <Card style={styles.profileCard}>
          <Avatar
            initials={user.initials}
            color={user.avatarColor}
            size={64}
            enrolled={user.faceEnrolled}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            <StatusBadge
              label={
                user.faceEnrolled
                  ? `Face Enrolled · ${Math.round((user.enrollmentQuality || 0.94) * 100)}% quality`
                  : 'Face Not Enrolled'
              }
              tone={user.faceEnrolled ? 'success' : 'warning'}
              icon={user.faceEnrolled ? 'shield-checkmark' : 'scan-outline'}
            />
          </View>
        </Card>

        {/* Quick Stats */}
        <View style={styles.statRow}>
          <Card padding="md" style={styles.statCard}>
            <Text style={styles.statNum}>{trips.length}</Text>
            <Text style={styles.statLbl}>Trips</Text>
          </Card>
          <Card padding="md" style={styles.statCard}>
            <Text style={styles.statNum}>{myPhotos}</Text>
            <Text style={styles.statLbl}>My Photos</Text>
          </Card>
          <Card padding="md" style={styles.statCard}>
            <Text style={styles.statNum}>{myUploads}</Text>
            <Text style={styles.statLbl}>Uploaded</Text>
          </Card>
        </View>

        {/* Biometrics & Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI & Privacy</Text>
          <Card padding="none" style={styles.groupCard}>
            <SettingRow
              icon="scan-outline"
              iconBg={colors.primarySoft}
              iconColor={colors.primary}
              title="Face Registration & Consent"
              subtitle={
                user.faceEnrolled
                  ? 'Active · Raw selfies deleted'
                  : 'Set up voluntary selfie enrollment'
              }
              onPress={() => router.push('/enrollment')}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="shield-checkmark-outline"
              iconBg={colors.successSoft}
              iconColor={colors.success}
              title="Privacy & Data Deletion"
              subtitle="Manage consents, export, or delete face data"
              onPress={() => router.push('/settings/privacy')}
            />
          </Card>
        </View>

        {/* Media & Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Media & Preferences</Text>
          <Card padding="none" style={styles.groupCard}>
            <SettingRow
              icon="download-outline"
              iconBg={colors.infoSoft}
              iconColor={colors.info}
              title="Downloaded Photographs"
              subtitle={`${downloads.length} saved item(s)`}
              onPress={() => router.push('/downloads')}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="wifi-outline"
              iconBg={colors.accentSoft}
              iconColor={colors.accentDark}
              title="Upload on Wi-Fi Only"
              subtitle="Save mobile data on high-res originals"
              right={
                <Switch
                  value={wifiOnlyUploads}
                  onValueChange={setWifiOnlyUploads}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              }
            />
            <View style={styles.divider} />
            <SettingRow
              icon="notifications-outline"
              iconBg={colors.warningSoft}
              iconColor={colors.warning}
              title="Match Notifications"
              subtitle="Alerts when new photos appear in your album"
              right={
                <Switch
                  value={notificationsEnabled}
                  onValueChange={setNotificationsEnabled}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              }
            />
          </Card>
        </View>

        {/* Session */}
        <View style={styles.section}>
          <Card padding="none" style={styles.groupCard}>
            <SettingRow
              icon="log-out-outline"
              iconBg={colors.dangerSoft}
              iconColor={colors.danger}
              title="Sign Out"
              subtitle="You can sign back in anytime"
              onPress={() => setLogoutModal(true)}
            />
          </Card>
        </View>

        <Text style={styles.footer}>TripPix AI v1.0.0 · Phase 2 Mock UI</Text>
      </ScrollView>

      <ConfirmModal
        visible={logoutModal}
        icon="log-out-outline"
        tone="warning"
        title="Sign out of TripPix AI?"
        description="Your trips and albums remain saved in this demo preview until you sign back in."
        confirmLabel="Sign Out"
        onCancel={() => setLogoutModal(false)}
        onConfirm={() => {
          setLogoutModal(false);
          logout();
          router.replace('/(auth)/login');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  kicker: { ...typography.micro, color: colors.primary, letterSpacing: 1.2 },
  title: { ...typography.title, fontSize: 26, marginTop: -12 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  userName: { ...typography.subtitle, fontSize: 19 },
  userEmail: { ...typography.caption },
  statRow: { flexDirection: 'row', gap: spacing.md },
  statCard: { flex: 1, alignItems: 'center', gap: 2 },
  statNum: { fontSize: 21, fontWeight: '800', color: colors.primaryDark },
  statLbl: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  section: { gap: spacing.sm },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  groupCard: { overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { ...typography.bodyStrong, fontSize: 14 },
  rowSub: { ...typography.caption, fontSize: 12, marginTop: 1 },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 66,
  },
  footer: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});
