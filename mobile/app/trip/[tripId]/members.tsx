import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { MemberRole, TripMember } from '@/types/models';

export default function TripMembersScreen() {
  const router = useRouter();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const {
    user,
    getTripById,
    getTripPhotos,
    updateMemberRole,
    removeMember,
  } = useApp();

  const [query, setQuery] = useState('');
  const [targetRemove, setTargetRemove] = useState<TripMember | null>(null);

  const trip = getTripById(tripId || '');
  const tripPhotos = getTripPhotos(tripId || '');

  const filtered = useMemo(() => {
    if (!trip) return [];
    const q = query.trim().toLowerCase();
    if (!q) return trip.members;
    return trip.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
    );
  }, [query, trip]);

  if (!trip) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Members" />
      </SafeAreaView>
    );
  }

  const enrolledCount = trip.members.filter((m) => m.faceEnrolled).length;
  const isOwner = trip.ownerId === user.id;

  const cycleRole = (member: TripMember) => {
    if (!isOwner || member.userId === user.id) return;
    const order: MemberRole[] = ['member', 'photographer', 'admin'];
    const next = order[(order.indexOf(member.role) + 1) % order.length];
    updateMemberRole(trip.id, member.id, next);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Trip Members"
        subtitle={`${trip.members.length} travelers · ${enrolledCount} enrolled`}
        rightIcon="qr-code-outline"
        onRightPress={() => router.push(`/trip/${trip.id}/invite`)}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search travelers by name or email..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
        </View>

        <Card padding="none" style={styles.listCard}>
          {filtered.map((member, idx) => {
            const albumCount = tripPhotos.filter((p) =>
              p.albumUserIds.includes(member.userId)
            ).length;
            const roleTone =
              member.role === 'owner'
                ? 'coral'
                : member.role === 'admin'
                ? 'teal'
                : member.role === 'photographer'
                ? 'info'
                : 'neutral';

            return (
              <View key={member.id}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.memberRow}>
                  <Avatar
                    initials={member.initials}
                    color={member.avatarColor}
                    size={46}
                    enrolled={member.faceEnrolled}
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.nameLine}>
                      <Text style={styles.memberName} numberOfLines={1}>
                        {member.name}
                        {member.userId === user.id ? ' (You)' : ''}
                      </Text>
                      <StatusBadge label={member.role} tone={roleTone} />
                    </View>
                    <Text style={styles.memberEmail} numberOfLines={1}>
                      {member.email}
                    </Text>
                    <View style={styles.metaRow}>
                      <StatusBadge
                        label={
                          member.faceEnrolled
                            ? `Face enrolled · ${albumCount} photos`
                            : 'Not enrolled yet'
                        }
                        tone={member.faceEnrolled ? 'success' : 'warning'}
                        icon={
                          member.faceEnrolled ? 'checkmark-circle' : 'time-outline'
                        }
                      />
                    </View>
                  </View>

                  {isOwner && member.userId !== user.id ? (
                    <View style={styles.actions}>
                      <Pressable
                        onPress={() => cycleRole(member)}
                        style={styles.miniBtn}
                        accessibilityLabel="Change role"
                      >
                        <Ionicons
                          name="swap-horizontal"
                          size={16}
                          color={colors.primary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => setTargetRemove(member)}
                        style={[styles.miniBtn, { backgroundColor: colors.dangerSoft }]}
                        accessibilityLabel="Remove member"
                      >
                        <Ionicons
                          name="trash-outline"
                          size={15}
                          color={colors.danger}
                        />
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}
        </Card>

        <Card padding="md" style={styles.privacyNote}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.primary} />
          <Text style={styles.privacyText}>
            Face matching runs strictly within this trip’s active, consented members. Non-enrolled members still have full access to All Photos.
          </Text>
        </Card>

        <Button
          title="Invite Friends with QR Code"
          icon="qr-code-outline"
          onPress={() => router.push(`/trip/${trip.id}/invite`)}
          size="lg"
        />
      </ScrollView>

      <ConfirmModal
        visible={Boolean(targetRemove)}
        title={`Remove ${targetRemove?.name}?`}
        description="They will lose access to this trip’s shared gallery and personal album."
        confirmLabel="Remove"
        onCancel={() => setTargetRemove(null)}
        onConfirm={() => {
          if (targetRemove) removeMember(trip.id, targetRemove.id);
          setTargetRemove(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.lg,
    height: 48,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.text },
  listCard: { overflow: 'hidden' },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 74 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  memberName: { ...typography.bodyStrong, fontSize: 14 },
  memberEmail: { ...typography.caption, fontSize: 12 },
  metaRow: { flexDirection: 'row', marginTop: 2 },
  actions: { gap: spacing.xs },
  miniBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderColor: '#CBE5E9',
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: colors.primaryDark,
  },
});
