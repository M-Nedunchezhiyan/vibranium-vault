import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, Button, Switch, useTheme, IconButton, Divider, Snackbar, MD3Theme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { usePasswordGenerator, useClipboard } from '@/hooks';
import { PasswordStrengthIndicator } from '@/components/ui';

export default function GeneratorScreen() {
  const theme = useTheme();
  const { copy, timeout } = useClipboard();
  const {
    password,
    strength,
    options,
    updateOption,
    setLength,
    generate,
    isGenerating,
  } = usePasswordGenerator();

  const [showPassword, setShowPassword] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);

  const handleCopy = async () => {
    await copy(password, 'password');
    setSnackbarVisible(true);
  };

  const hasAnyCharset = options.uppercase || options.lowercase || options.numbers || options.symbols;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onBackground }]}>
            Password Generator
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Generate strong, secure passwords
          </Text>
        </View>

        {/* Generated Password Display */}
        <View style={[styles.passwordCard, { backgroundColor: theme.colors.surfaceVariant }]}>
          <View style={styles.passwordHeader}>
            <Text
              variant="headlineSmall"
              style={[styles.passwordText, { color: theme.colors.onSurface }]}
              numberOfLines={2}
            >
              {showPassword ? password : password.replace(/./g, '•')}
            </Text>
            <IconButton
              icon={showPassword ? 'eye-off' : 'eye'}
              onPress={() => setShowPassword(!showPassword)}
              iconColor={theme.colors.onSurfaceVariant}
            />
          </View>

          <PasswordStrengthIndicator strength={strength} showFeedback={false} />

          <View style={styles.passwordActions}>
            <Button
              mode="outlined"
              onPress={generate}
              icon="refresh"
              loading={isGenerating}
              disabled={!hasAnyCharset}
              style={styles.actionButton}
            >
              Regenerate
            </Button>
            <Button
              mode="contained"
              onPress={handleCopy}
              icon="content-copy"
              disabled={!password}
              style={styles.actionButton}
            >
              Copy
            </Button>
          </View>
        </View>

        {/* Options */}
        <View style={styles.options}>
          <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.onBackground }]}>
            Options
          </Text>

          {/* Length Slider */}
          <View style={styles.lengthSection}>
            <View style={styles.lengthHeader}>
              <Text variant="bodyLarge" style={{ color: theme.colors.onBackground }}>
                Length
              </Text>
              <Text variant="titleMedium" style={{ color: theme.colors.primary }}>
                {options.length}
              </Text>
            </View>
            <Slider
              value={options.length}
              onValueChange={setLength}
              minimumValue={8}
              maximumValue={64}
              step={1}
              minimumTrackTintColor={theme.colors.primary}
              maximumTrackTintColor={theme.colors.surfaceVariant}
              thumbTintColor={theme.colors.primary}
              style={styles.slider}
            />
            <View style={styles.lengthLabels}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>8</Text>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>64</Text>
            </View>
          </View>

          <Divider style={styles.divider} />

          {/* Character Types */}
          <Text variant="titleSmall" style={[styles.subsectionTitle, { color: theme.colors.onSurfaceVariant }]}>
            Character Types
          </Text>

          <OptionSwitch
            label="Uppercase (A-Z)"
            value={options.uppercase}
            onValueChange={(v) => updateOption('uppercase', v)}
            theme={theme}
          />

          <OptionSwitch
            label="Lowercase (a-z)"
            value={options.lowercase}
            onValueChange={(v) => updateOption('lowercase', v)}
            theme={theme}
          />

          <OptionSwitch
            label="Numbers (0-9)"
            value={options.numbers}
            onValueChange={(v) => updateOption('numbers', v)}
            theme={theme}
          />

          <OptionSwitch
            label="Symbols (!@#$%...)"
            value={options.symbols}
            onValueChange={(v) => updateOption('symbols', v)}
            theme={theme}
          />

          <Divider style={styles.divider} />

          <OptionSwitch
            label="Exclude ambiguous (l, I, 1, O, 0)"
            value={options.excludeAmbiguous}
            onValueChange={(v) => updateOption('excludeAmbiguous', v)}
            theme={theme}
          />

          {!hasAnyCharset && (
            <Text variant="bodySmall" style={[styles.warning, { color: theme.colors.error }]}>
              Select at least one character type
            </Text>
          )}
        </View>
      </ScrollView>

      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
      >
        Password copied! Clearing in {timeout}s
      </Snackbar>
    </SafeAreaView>
  );
}

function OptionSwitch({
  label,
  value,
  onValueChange,
  theme,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  theme: MD3Theme;
}) {
  return (
    <View style={styles.optionRow}>
      <Text variant="bodyLarge" style={{ color: theme.colors.onBackground }}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontWeight: 'bold',
  },
  passwordCard: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
  },
  passwordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  passwordText: {
    flex: 1,
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  passwordActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  actionButton: {
    flex: 1,
    borderRadius: 12,
  },
  options: {
    gap: 8,
  },
  sectionTitle: {
    fontWeight: '600',
    marginBottom: 8,
  },
  subsectionTitle: {
    marginTop: 8,
    marginBottom: 4,
  },
  lengthSection: {
    marginBottom: 8,
  },
  lengthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  lengthLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -8,
  },
  divider: {
    marginVertical: 12,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  warning: {
    marginTop: 8,
    textAlign: 'center',
  },
});
