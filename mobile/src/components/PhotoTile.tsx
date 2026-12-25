import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/tokens';

interface PhotoTileProps {
  uri: string;
  fallbackColor: string;
  onPress: () => void;
  faceCount?: number;
  albumCount?: number;
  selected?: boolean;
  selectable?: boolean;
  isFavorite?: boolean;
  status?: 'completed' | 'processing_ai' | 'processing_io' | 'uploaded' | 'pending_upload' | 'failed';
  style?: ViewStyle;
}

export function PhotoTile({
  uri,
  fallbackColor,
  onPress,
  faceCount = 0,
  albumCount = 0,
  selected = false,
  selectable = false,
  isFavorite = false,
  status = 'completed',
  style,
}: PhotoTileProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: fallbackColor },
        selected && styles.tileSelected,
        pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      <Image source={{ uri }} style={styles.image} resizeMode="cover" />

      {status === 'processing_ai' || status === 'processing_io' ? (
        <View style={styles.topLeftPill}>
          <Ionicons name="sparkles" size={11} color="#fff" />
        </View>
      ) : status === 'failed' ? (
        <View style={[styles.topLeftPill, { backgroundColor: colors.danger }]}>
          <Ionicons name="alert" size={12} color="#fff" />
        </View>
      ) : isFavorite ? (
        <View style={[styles.topLeftPill, { backgroundColor: 'rgba(20,34,40,0.58)' }]}>
          <Ionicons name="heart" size={11} color="#FF7A6B" />
        </View>
      ) : null}

      {selectable ? (
        <View
          style={[
            styles.checkCircle,
            selected && styles.checkCircleSelected,
          ]}
        >
          {selected ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
        </View>
      ) : null}

      {(faceCount > 0 || albumCount > 1) && !selectable ? (
        <View style={styles.bottomBar}>
          <View style={styles.chip}>
            <Ionicons name="people" size={10} color="#fff" />
            <Text style={styles.chipText}>{albumCount || faceCount}</Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    position: 'relative',
  },
  tileSelected: {
    borderWidth: 2.5,
    borderColor: colors.accent,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  topLeftPill: {
    position: 'absolute',
    top: spacing.xs + 2,
    left: spacing.xs + 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(14,107,120,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    position: 'absolute',
    top: spacing.xs + 2,
    right: spacing.xs + 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSelected: {
    backgroundColor: colors.accent,
    borderColor: '#FFFFFF',
  },
  bottomBar: {
    position: 'absolute',
    bottom: spacing.xs + 2,
    right: spacing.xs + 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(15,32,39,0.68)',
  },
  chipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
