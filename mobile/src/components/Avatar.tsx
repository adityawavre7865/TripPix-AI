import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/tokens';

interface AvatarProps {
  initials: string;
  color: string;
  size?: number;
  enrolled?: boolean;
  borderColor?: string;
}

export function Avatar({
  initials,
  color,
  size = 44,
  enrolled,
  borderColor,
}: AvatarProps) {
  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          borderWidth: borderColor ? 2 : 0,
          borderColor,
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: Math.round(size * 0.36) }]}>
        {initials}
      </Text>
      {typeof enrolled === 'boolean' ? (
        <View
          style={[
            styles.dot,
            {
              width: Math.max(14, Math.round(size * 0.32)),
              height: Math.max(14, Math.round(size * 0.32)),
              borderRadius: 99,
              backgroundColor: enrolled ? colors.success : colors.warning,
            },
          ]}
        >
          <Ionicons
            name={enrolled ? 'checkmark' : 'scan-outline'}
            size={Math.max(8, Math.round(size * 0.19))}
            color="#fff"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: colors.textInverse,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
});
