import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, AccessibilityInfo } from 'react-native';
import {
  Text,
  List,
  Switch,
  useTheme,
  Divider,
  Button,
} from 'react-native-paper';
import RNSlider from '@react-native-community/slider';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { accessibilityRepository } from '@/services/database';
import type { AccessibilitySettings } from '@/types';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  fontScale: 1.0,
  highContrast: false,
  reduceMotion: false,
  screenReaderOptimized: false,
  hapticFeedback: true,
};

export default function AccessibilitySettingsScreen() {
  const theme = useTheme();
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isScreenReaderEnabled, setIsScreenReaderEnabled] = useState(false);

  useEffect(() => {
    loadSettings();
    checkScreenReader();
  }, []);

  const loadSettings = async () => {
    try {
      const loaded = await accessibilityRepository.getSettings();
      setSettings(loaded);
    } catch (error) {
      console.error('Failed to load accessibility settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkScreenReader = async () => {
    const enabled = await AccessibilityInfo.isScreenReaderEnabled();
    setIsScreenReaderEnabled(enabled);
  };

  const updateSetting = async <K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K]
  ) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);

    // Haptic feedback when toggling
    if (settings.hapticFeedback && typeof value === 'boolean') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    try {
      await accessibilityRepository.updateSettings({ [key]: value });
    } catch (error) {
      console.error('Failed to update setting:', error);
    }
  };

  const handleReset = async () => {
    setIsSaving(true);
    try {
      await accessibilityRepository.resetToDefaults();
      setSettings(DEFAULT_SETTINGS);
    } catch (error) {
      console.error('Failed to reset settings:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const fontSizeLabels = ['Small', 'Default', 'Large', 'Extra Large'];
  const getFontSizeLabel = (scale: number) => {
    if (scale <= 0.85) return 'Small';
    if (scale <= 1.0) return 'Default';
    if (scale <= 1.25) return 'Large';
    return 'Extra Large';
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      edges={['top']}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={theme.colors.onBackground}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          />
        </View>
        <Text
          variant="titleLarge"
          style={[styles.title, { color: theme.colors.onBackground }]}
        >
          Accessibility
        </Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {isScreenReaderEnabled && (
          <View
            style={[styles.infoCard, { backgroundColor: theme.colors.primaryContainer }]}
          >
            <MaterialCommunityIcons
              name="information"
              size={24}
              color={theme.colors.primary}
            />
            <Text
              variant="bodyMedium"
              style={[styles.infoText, { color: theme.colors.onPrimaryContainer }]}
            >
              Screen reader detected. Some settings have been optimized for your
              experience.
            </Text>
          </View>
        )}

        {/* Display Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>
            Display
          </List.Subheader>

          <View style={styles.sliderContainer}>
            <View style={styles.sliderHeader}>
              <Text variant="bodyLarge" style={{ color: theme.colors.onSurface }}>
                Font Size
              </Text>
              <Text
                variant="labelMedium"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                {getFontSizeLabel(settings.fontScale)}
              </Text>
            </View>
            <RNSlider
              value={settings.fontScale}
              onValueChange={(value: number) => updateSetting('fontScale', value)}
              minimumValue={0.75}
              maximumValue={1.5}
              step={0.25}
              style={styles.slider}
              minimumTrackTintColor={theme.colors.primary}
              maximumTrackTintColor={theme.colors.surfaceVariant}
              thumbTintColor={theme.colors.primary}
            />
            <View style={styles.sliderLabels}>
              <Text
                variant="labelSmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                A
              </Text>
              <Text
                variant="labelSmall"
                style={{
                  color: theme.colors.onSurfaceVariant,
                  fontSize: 18,
                }}
              >
                A
              </Text>
            </View>
          </View>

          <Divider style={styles.inlineDivider} />

          <List.Item
            title="High Contrast"
            description="Increase contrast for better visibility"
            left={(props) => <List.Icon {...props} icon="contrast-circle" />}
            right={() => (
              <Switch
                value={settings.highContrast}
                onValueChange={(value) => updateSetting('highContrast', value)}
                accessibilityLabel="Toggle high contrast mode"
              />
            )}
          />
        </List.Section>

        <Divider />

        {/* Motion Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>
            Motion
          </List.Subheader>

          <List.Item
            title="Reduce Motion"
            description="Minimize animations and transitions"
            left={(props) => <List.Icon {...props} icon="motion" />}
            right={() => (
              <Switch
                value={settings.reduceMotion}
                onValueChange={(value) => updateSetting('reduceMotion', value)}
                accessibilityLabel="Toggle reduce motion"
              />
            )}
          />

          <List.Item
            title="Haptic Feedback"
            description="Vibration feedback for actions"
            left={(props) => <List.Icon {...props} icon="vibrate" />}
            right={() => (
              <Switch
                value={settings.hapticFeedback}
                onValueChange={(value) => updateSetting('hapticFeedback', value)}
                accessibilityLabel="Toggle haptic feedback"
              />
            )}
          />
        </List.Section>

        <Divider />

        {/* Screen Reader Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>
            Screen Reader
          </List.Subheader>

          <List.Item
            title="Optimize for Screen Reader"
            description="Enhance compatibility with VoiceOver/TalkBack"
            left={(props) => <List.Icon {...props} icon="text-to-speech" />}
            right={() => (
              <Switch
                value={settings.screenReaderOptimized}
                onValueChange={(value) =>
                  updateSetting('screenReaderOptimized', value)
                }
                accessibilityLabel="Toggle screen reader optimization"
              />
            )}
          />

          <View style={styles.tipContainer}>
            <MaterialCommunityIcons
              name="lightbulb-outline"
              size={20}
              color={theme.colors.onSurfaceVariant}
            />
            <Text
              variant="bodySmall"
              style={[styles.tipText, { color: theme.colors.onSurfaceVariant }]}
            >
              When enabled, the app will use simpler layouts and provide more
              detailed accessibility labels for screen readers.
            </Text>
          </View>
        </List.Section>

        <Divider />

        {/* Preview Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>
            Preview
          </List.Subheader>

          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: theme.colors.surfaceVariant,
                borderColor: settings.highContrast
                  ? theme.colors.outline
                  : 'transparent',
                borderWidth: settings.highContrast ? 2 : 0,
              },
            ]}
          >
            <Text
              variant="titleMedium"
              style={{
                color: theme.colors.onSurface,
                fontSize: 16 * settings.fontScale,
              }}
            >
              Sample Password Entry
            </Text>
            <Text
              variant="bodyMedium"
              style={{
                color: theme.colors.onSurfaceVariant,
                fontSize: 14 * settings.fontScale,
                marginTop: 4,
              }}
            >
              user@example.com
            </Text>
            <Text
              variant="labelSmall"
              style={{
                color: theme.colors.onSurfaceVariant,
                fontSize: 12 * settings.fontScale,
                marginTop: 8,
              }}
            >
              Updated 2 hours ago
            </Text>
          </View>
        </List.Section>

        <View style={styles.resetContainer}>
          <Button
            mode="outlined"
            onPress={handleReset}
            loading={isSaving}
            disabled={isSaving}
            icon="refresh"
          >
            Reset to Defaults
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  headerLeft: {
    width: 40,
  },
  headerRight: {
    width: 40,
  },
  title: {
    fontWeight: '600',
  },
  content: {
    paddingBottom: 32,
  },
  infoCard: {
    flexDirection: 'row',
    padding: 16,
    marginHorizontal: 16,
    borderRadius: 12,
    marginBottom: 16,
    gap: 12,
  },
  infoText: {
    flex: 1,
    lineHeight: 20,
  },
  sliderContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  slider: {
    width: '100%',
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  inlineDivider: {
    marginVertical: 8,
    marginHorizontal: 16,
  },
  tipContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  tipText: {
    flex: 1,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  previewCard: {
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
  },
  resetContainer: {
    padding: 16,
    marginTop: 8,
    alignItems: 'center',
  },
});
