import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { Card, Text, IconButton, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { extractDomain, formatRelativeTime } from '@/utils/formatting';
import { calculatePasswordStrength } from '@/utils/passwordStrength';
import type { DecryptedPassword, Category } from '@/types';

const STRENGTH_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#22c55e'];

interface PasswordCardProps {
  password: DecryptedPassword;
  category?: Category;
  onPress: () => void;
  onCopyPassword: () => void;
  onToggleFavorite: () => void;
}

export function PasswordCard({
  password,
  category,
  onPress,
  onCopyPassword,
  onToggleFavorite,
}: PasswordCardProps) {
  const theme = useTheme();

  const subtitle = password.username || password.email || (password.url ? extractDomain(password.url) : '');

  // Calculate password strength
  const strength = useMemo(() => calculatePasswordStrength(password.password), [password.password]);
  const strengthColor = STRENGTH_COLORS[strength.score] || STRENGTH_COLORS[0];

  return (
    <Card style={styles.card} onPress={onPress} mode="elevated">
      <Card.Content style={styles.content}>
        <View style={styles.leftSection}>
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: category?.color || theme.colors.primary },
            ]}
          >
            <MaterialCommunityIcons
              name={(category?.icon || 'key') as any}
              size={24}
              color="#fff"
            />
          </View>
        </View>

        <View style={styles.middleSection}>
          <View style={styles.titleRow}>
            <Text variant="titleMedium" numberOfLines={1} style={styles.title}>
              {password.title}
            </Text>
            {/* Strength indicator dots */}
            <View style={styles.strengthDots}>
              {[0, 1, 2, 3, 4].map(i => (
                <View
                  key={i}
                  style={[
                    styles.strengthDot,
                    {
                      backgroundColor: i <= strength.score
                        ? strengthColor
                        : theme.colors.surfaceVariant,
                    },
                  ]}
                />
              ))}
            </View>
          </View>
          {subtitle && (
            <Text
              variant="bodySmall"
              numberOfLines={1}
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              {subtitle}
            </Text>
          )}
          <Text
            variant="labelSmall"
            style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}
          >
            {formatRelativeTime(password.updatedAt)}
          </Text>
        </View>

        <View style={styles.rightSection}>
          <IconButton
            icon={password.isFavorite ? 'star' : 'star-outline'}
            iconColor={password.isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
            size={20}
            onPress={onToggleFavorite}
          />
          <IconButton
            icon="content-copy"
            iconColor={theme.colors.primary}
            size={20}
            onPress={onCopyPassword}
          />
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginVertical: 4,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  leftSection: {
    marginRight: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  middleSection: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontWeight: '600',
    flex: 1,
  },
  strengthDots: {
    flexDirection: 'row',
    gap: 2,
    marginLeft: 8,
  },
  strengthDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
