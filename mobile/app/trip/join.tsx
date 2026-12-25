import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { InputField } from '@/components/InputField';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { joinablePreviews } from '@/data/mockData';
import { useApp } from '@/store/AppContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export default function JoinTripScreen() {
  const router = useRouter();
  const { joinTripByCode } = useApp();

  const [code, setCode] = useState('BALI-48');
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);

  const normalized = code.trim().toUpperCase();
  const preview = joinablePreviews[normalized];

  const handleJoin = () => {
    setError('');
    const trip = joinTripByCode(normalized);
    if (!trip) {
      setError('Invalid or expired invite code. Try "BALI-48" or "LADAKH-7".');
      return;
    }
    router.replace(`/trip/${trip.id}`);
  };

  const simulateQrScan = () => {
    setScanning(true);
    setError('');
    setTimeout(() => {
      setScanning(false);
      setCode('LADAKH-7');
    }, 900);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Join a Trip"
        subtitle="Scan QR or enter invite code"
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Simulated QR Scanner Frame */}
        <LinearGradient
          colors={['#0A3C45', '#0E6B78']}
          style={styles.scannerBox}
        >
          <View style={styles.viewfinder}>
            <Ionicons
              name={scanning ? 'sync' : 'qr-code-outline'}
              size={58}
              color="rgba(255,255,255,0.9)"
            />
          </View>
          <Text style={styles.scanTitle}>
            {scanning ? 'Scanning invite QR...' : 'Point camera at a trip QR code'}
          </Text>
          <Text style={styles.scanSub}>
            Camera scanning runs live on device; tap below to simulate a QR scan.
          </Text>
          <Button
            title={scanning ? 'Scanning...' : 'Simulate QR Scan'}
            icon="scan-outline"
            variant="accent"
            fullWidth={false}
            loading={scanning}
            onPress={simulateQrScan}
          />
        </LinearGradient>

        {/* Manual Code */}
        <Card style={styles.codeCard}>
          <InputField
            label="Invite Code"
            icon="key-outline"
            value={code}
            onChangeText={(val) => {
              setCode(val.toUpperCase());
              setError('');
            }}
            autoCapitalize="characters"
            placeholder="e.g., BALI-48"
            helper="Demo codes available: BALI-48, LADAKH-7"
          />

          <View style={styles.sampleRow}>
            {Object.keys(joinablePreviews).map((sample) => (
              <Pressable
                key={sample}
                onPress={() => {
                  setCode(sample);
                  setError('');
                }}
                style={[
                  styles.sampleChip,
                  normalized === sample && styles.sampleChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.sampleText,
                    normalized === sample && styles.sampleTextActive,
                  ]}
                >
                  {sample}
                </Text>
              </Pressable>
            ))}
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
        </Card>

        {/* Live Trip Preview */}
        {preview ? (
          <Card padding="none" style={styles.previewCard}>
            <View
              style={[
                styles.previewImgWrap,
                { backgroundColor: preview.coverFallback },
              ]}
            >
              <Image source={{ uri: preview.coverUri }} style={styles.previewImg} />
              <LinearGradient
                colors={['transparent', 'rgba(8,28,34,0.75)']}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.previewBadge}>
                <StatusBadge label={preview.expiresIn} tone="coral" icon="time-outline" />
              </View>
              <View style={styles.previewTextWrap}>
                <Text style={styles.previewTitle}>{preview.title}</Text>
                <Text style={styles.previewSub}>
                  {preview.destination} · {preview.dates}
                </Text>
              </View>
            </View>
            <View style={styles.previewBody}>
              <Text style={styles.previewMeta}>
                Hosted by <Text style={{ fontWeight: '700' }}>{preview.hostName}</Text> ·{' '}
                {preview.memberCount} travelers already joined
              </Text>
              <Button
                title={`Join ${preview.title}`}
                iconRight="arrow-forward"
                onPress={handleJoin}
                size="lg"
              />
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg },
  scannerBox: {
    borderRadius: radius.xxl,
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  viewfinder: {
    width: 124,
    height: 124,
    borderRadius: radius.xxl,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.65)',
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanTitle: { fontSize: 17, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  scanSub: {
    fontSize: 12,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.82)',
    textAlign: 'center',
    maxWidth: 260,
  },
  codeCard: { gap: spacing.md },
  sampleRow: { flexDirection: 'row', gap: spacing.sm },
  sampleChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sampleChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  sampleText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  sampleTextActive: { color: colors.primaryDark },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  errorText: { fontSize: 13, color: colors.danger, flex: 1 },
  previewCard: { overflow: 'hidden' },
  previewImgWrap: {
    height: 164,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  previewImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  previewBadge: { alignItems: 'flex-end' },
  previewTextWrap: { gap: 2 },
  previewTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  previewSub: { fontSize: 12, color: 'rgba(255,255,255,0.9)' },
  previewBody: { padding: spacing.lg, gap: spacing.md },
  previewMeta: { ...typography.caption, fontSize: 13 },
});
