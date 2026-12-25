import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export default function InviteMembersScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { getTripById, createInvitation, revokeInvitation } = useApp();

  const [role, setRole] = useState<'member' | 'photographer'>('member');
  const [expiryDays, setExpiryDays] = useState(7);
  const [copied, setCopied] = useState(false);

  const trip = getTripById(tripId || '');
  if (!trip) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Invite Members" />
      </SafeAreaView>
    );
  }

  const activeInvite = trip.invitations.find((i) => !i.isRevoked);

  const handleCopy = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      Alert.alert('Invite Link', text);
    }
  };

  const handleShare = async () => {
    if (!activeInvite) return;
    try {
      await Share.share({
        message: `Join our trip "${trip.title}" on TripPix AI! Use code ${activeInvite.code} or open ${activeInvite.url}`,
      });
    } catch {
      // dismissed
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Invite with QR"
        subtitle={trip.title}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.qrCard}>
          <StatusBadge
            label={activeInvite ? 'Active Invite' : 'No Active Link'}
            tone={activeInvite ? 'success' : 'warning'}
            icon={activeInvite ? 'link-outline' : 'alert-circle-outline'}
          />

          <View style={styles.qrFrame}>
            {activeInvite ? (
              <QRCode
                value={activeInvite.url}
                size={190}
                color={colors.primaryDark}
                backgroundColor="#FFFFFF"
              />
            ) : (
              <View style={styles.qrEmpty}>
                <Ionicons name="qr-code-outline" size={56} color={colors.textMuted} />
                <Text style={styles.qrEmptyText}>Generate a link below</Text>
              </View>
            )}
          </View>

          {activeInvite ? (
            <>
              <Text style={styles.codeLabel}>INVITE CODE</Text>
              <Text style={styles.codeValue}>{activeInvite.code}</Text>
              <Text style={styles.linkText} numberOfLines={1}>
                {activeInvite.url}
              </Text>
              <Text style={styles.metaText}>
                Role: {activeInvite.defaultRole} · Expires {activeInvite.expiresAt} · Used {activeInvite.usedCount}
                {activeInvite.maxUses ? `/${activeInvite.maxUses}` : ''}
              </Text>

              <View style={styles.btnRow}>
                <Button
                  title={copied ? 'Copied!' : 'Copy Link'}
                  icon={copied ? 'checkmark' : 'copy-outline'}
                  variant="secondary"
                  onPress={() => handleCopy(activeInvite.url)}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Share"
                  icon="share-outline"
                  onPress={handleShare}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : null}
        </Card>

        {/* Generate New Link */}
        <Card style={styles.configCard}>
          <Text style={styles.sectionTitle}>Create New Invite Link</Text>

          <Text style={styles.smallLabel}>Default Role</Text>
          <View style={styles.chipRow}>
            {(['member', 'photographer'] as const).map((r) => (
              <Pressable
                key={r}
                onPress={() => setRole(r)}
                style={[styles.chip, role === r && styles.chipActive]}
              >
                <Text style={[styles.chipText, role === r && styles.chipTextActive]}>
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.smallLabel}>Expires In</Text>
          <View style={styles.chipRow}>
            {[3, 7, 14, 30].map((days) => (
              <Pressable
                key={days}
                onPress={() => setExpiryDays(days)}
                style={[styles.chip, expiryDays === days && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    expiryDays === days && styles.chipTextActive,
                  ]}
                >
                  {days}d
                </Text>
              </Pressable>
            ))}
          </View>

          <Button
            title="Generate New QR Code"
            icon="refresh"
            variant="outline"
            onPress={() => createInvitation(trip.id, role, 15, expiryDays)}
          />
        </Card>

        {/* Existing Links */}
        {trip.invitations.length > 0 ? (
          <View style={styles.historyWrap}>
            <Text style={styles.sectionTitle}>Invite Links History</Text>
            <Card padding="none" style={{ overflow: 'hidden' }}>
              {trip.invitations.map((inv, idx) => (
                <View key={inv.id}>
                  {idx > 0 ? <View style={styles.divider} /> : null}
                  <View style={styles.invRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.invCode}>{inv.code}</Text>
                      <Text style={styles.invMeta}>
                        {inv.defaultRole} · Expires {inv.expiresAt}
                      </Text>
                    </View>
                    {inv.isRevoked ? (
                      <StatusBadge label="Revoked" tone="danger" />
                    ) : (
                      <Pressable
                        onPress={() => revokeInvitation(trip.id, inv.id)}
                        style={styles.revokeBtn}
                      >
                        <Text style={styles.revokeText}>Revoke</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ))}
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  qrCard: { alignItems: 'center', gap: spacing.sm },
  qrFrame: {
    padding: spacing.xl,
    borderRadius: radius.xxl,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.border,
    marginVertical: spacing.sm,
  },
  qrEmpty: {
    width: 190,
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  qrEmptyText: { ...typography.caption },
  codeLabel: { ...typography.micro, color: colors.textMuted, letterSpacing: 1.2 },
  codeValue: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 2,
    color: colors.primaryDark,
  },
  linkText: { fontSize: 13, color: colors.primary, fontWeight: '500' },
  metaText: { ...typography.caption, fontSize: 12, textAlign: 'center', marginBottom: spacing.sm },
  btnRow: { flexDirection: 'row', gap: spacing.md, width: '100%' },
  configCard: { gap: spacing.md },
  sectionTitle: { ...typography.subtitle },
  smallLabel: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  historyWrap: { gap: spacing.sm },
  divider: { height: 1, backgroundColor: colors.border },
  invRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  invCode: { fontSize: 14, fontWeight: '800', color: colors.text },
  invMeta: { fontSize: 12, color: colors.textSecondary },
  revokeBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerSoft,
  },
  revokeText: { fontSize: 12, fontWeight: '700', color: colors.danger },
});
