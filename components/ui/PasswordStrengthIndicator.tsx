import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { getStrengthColor, getStrengthLabel } from '@/utils/passwordStrength';
import type { PasswordStrengthResult } from '@/types/password';

interface PasswordStrengthIndicatorProps {
  strength: PasswordStrengthResult;
  showFeedback?: boolean;
}

export function PasswordStrengthIndicator({
  strength,
  showFeedback = true,
}: PasswordStrengthIndicatorProps) {
  const theme = useTheme();
  const color = getStrengthColor(strength.level);
  const label = getStrengthLabel(strength.level);

  return (
    <View style={styles.container}>
      <View style={styles.barContainer}>
        {[0, 1, 2, 3, 4].map((index) => (
          <View
            key={index}
            style={[
              styles.bar,
              {
                backgroundColor:
                  index <= strength.score
                    ? color
                    : theme.colors.surfaceVariant,
              },
            ]}
          />
        ))}
      </View>
      <View style={styles.labelContainer}>
        <Text style={[styles.label, { color }]}>{label}</Text>
      </View>
      {showFeedback && strength.feedback.length > 0 && (
        <View style={styles.feedbackContainer}>
          {strength.feedback.slice(0, 2).map((feedback, index) => (
            <Text
              key={index}
              style={[styles.feedback, { color: theme.colors.onSurfaceVariant }]}
            >
              {feedback}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: 8,
  },
  barContainer: {
    flexDirection: 'row',
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  labelContainer: {
    marginTop: 4,
    alignItems: 'flex-end',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  feedbackContainer: {
    marginTop: 4,
  },
  feedback: {
    fontSize: 12,
  },
});
