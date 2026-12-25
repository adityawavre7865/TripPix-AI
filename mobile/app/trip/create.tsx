import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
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
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { InputField } from '@/components/InputField';
import { ScreenHeader } from '@/components/ScreenHeader';
import { coverPresets } from '@/data/mockData';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export default function CreateTripScreen() {
  const router = useRouter();
  const { createTrip } = useApp();

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('Jan 15, 2027');
  const [endDate, setEndDate] = useState('Jan 20, 2027');
  const [coverId, setCoverId] = useState(coverPresets[0].id);
  const [allowMemberUploads, setAllowMemberUploads] = useState(true);
  const [error, setError] = useState('');

  const selectedCover =
    coverPresets.find((c) => c.id === coverId) || coverPresets[0];

  const handleCreate = () => {
    setError('');
    if (title.trim().length < 3) {
      setError('Give your trip a clear name (at least 3 characters).');
      return;
    }
    if (destination.trim().length < 2) {
      setError('Please enter a destination.');
      return;
    }
    const created = createTrip({
      title,
      destination,
      description,
      startDate,
      endDate,
      coverUri: selectedCover.uri,
      coverFallback: selectedCover.fallback,
      allowMemberUploads,
    });
    router.replace(`/trip/${created.id}`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Create Trip"
        subtitle="New shared photo hub"
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Cover Preset Picker */}
          <View style={styles.section}>
            <Text style={styles.label}>Cover Theme</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.coverRow}
            >
              {coverPresets.map((preset) => {
                const active = preset.id === coverId;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => setCoverId(preset.id)}
                    style={[
                      styles.coverOption,
                      { backgroundColor: preset.fallback },
                      active && styles.coverOptionActive,
                    ]}
                  >
                    <Image source={{ uri: preset.uri }} style={styles.coverImg} />
                    <View style={styles.coverLabelWrap}>
                      <Text style={styles.coverLabel}>{preset.label}</Text>
                      {active ? (
                        <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <Card style={styles.form}>
            <InputField
              label="Trip Name"
              icon="airplane-outline"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Amalfi Summer Crew"
            />
            <InputField
              label="Destination"
              icon="location-outline"
              value={destination}
              onChangeText={setDestination}
              placeholder="e.g., Positano & Capri, Italy"
            />
            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Start Date"
                  icon="calendar-outline"
                  value={startDate}
                  onChangeText={setStartDate}
                />
              </View>
              <View style={{ flex: 1 }}>
                <InputField
                  label="End Date"
                  icon="calendar-outline"
                  value={endDate}
                  onChangeText={setEndDate}
                />
              </View>
            </View>
            <InputField
              label="Notes (Optional)"
              icon="document-text-outline"
              value={description}
              onChangeText={setDescription}
              placeholder="Highlight spots, vibe, or photo reminders..."
              multiline
              style={{ minHeight: 72, textAlignVertical: 'top' }}
            />

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleTitle}>Allow All Members to Upload</Text>
                <Text style={styles.toggleSub}>
                  Turn off to restrict uploads to admins & photographers
                </Text>
              </View>
              <Switch
                value={allowMemberUploads}
                onValueChange={setAllowMemberUploads}
                trackColor={{ true: colors.primary, false: colors.borderStrong }}
              />
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </Card>

          <Button
            title="Create Trip & Generate QR Invite"
            icon="qr-code-outline"
            onPress={handleCreate}
            size="lg"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  section: { gap: spacing.sm },
  label: { ...typography.bodyStrong, fontSize: 13, marginLeft: 2 },
  coverRow: { gap: spacing.md },
  coverOption: {
    width: 138,
    height: 92,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 2.5,
    borderColor: 'transparent',
  },
  coverOptionActive: { borderColor: colors.accent },
  coverImg: { width: '100%', height: '100%' },
  coverLabelWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    backgroundColor: 'rgba(10,26,32,0.58)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coverLabel: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  form: { gap: spacing.lg },
  dateRow: { flexDirection: 'row', gap: spacing.md },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  toggleTitle: { ...typography.bodyStrong, fontSize: 14 },
  toggleSub: { ...typography.caption, fontSize: 12, marginTop: 1 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  errorText: { fontSize: 13, color: colors.danger, flex: 1 },
});
