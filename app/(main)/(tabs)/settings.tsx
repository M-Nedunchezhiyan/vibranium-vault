import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { Text, List, Switch, Divider, useTheme, Button } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore, useSettingsStore } from '@/stores';
import { getBiometricTypeName, getBiometricStatus } from '@/services/auth';
import { useState, useEffect } from 'react';

export default function SettingsScreen() {
  const theme = useTheme();
  const {
    lock,
    enableBiometric,
    disableBiometric,
    isBiometricEnabled,
    isBiometricAvailable,
  } = useAuthStore();

  const {
    autoLockTimeout,
    clipboardTimeout,
    isScreenshotPreventionEnabled,
    setAutoLockTimeout,
    setClipboardTimeout,
    setScreenshotPrevention,
    theme: themeSetting,
    setTheme,
  } = useSettingsStore();

  const [biometricName, setBiometricName] = useState('Biometric');

  useEffect(() => {
    async function loadBiometricName() {
      const status = await getBiometricStatus();
      setBiometricName(getBiometricTypeName(status.biometricTypes));
    }
    loadBiometricName();
  }, []);

  const handleBiometricToggle = async (enabled: boolean) => {
    if (enabled) {
      const result = await enableBiometric();
      if (!result.success) {
        Alert.alert('Error', result.error || 'Failed to enable biometric unlock');
      }
    } else {
      const result = await disableBiometric();
      if (!result.success) {
        Alert.alert('Error', result.error || 'Failed to disable biometric unlock');
      }
    }
  };

  const handleLock = async () => {
    await lock();
    router.replace('/(auth)/unlock');
  };

  const autoLockOptions = [
    { label: 'Disabled', value: 0 },
    { label: '1 minute', value: 1 },
    { label: '5 minutes', value: 5 },
    { label: '15 minutes', value: 15 },
    { label: '30 minutes', value: 30 },
  ];

  const clipboardOptions = [
    { label: '15 seconds', value: 15 },
    { label: '30 seconds', value: 30 },
    { label: '1 minute', value: 60 },
    { label: '2 minutes', value: 120 },
  ];

  const themeOptions = [
    { label: 'System', value: 'system' },
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onBackground }]}>
            Settings
          </Text>
        </View>

        {/* Security Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>Security</List.Subheader>

          {isBiometricAvailable && (
            <List.Item
              title={`${biometricName} Unlock`}
              description="Use biometrics to unlock your vault"
              left={(props) => <List.Icon {...props} icon="fingerprint" />}
              right={() => (
                <Switch
                  value={isBiometricEnabled}
                  onValueChange={handleBiometricToggle}
                />
              )}
            />
          )}

          <List.Item
            title="Auto-lock"
            description={autoLockOptions.find((o) => o.value === autoLockTimeout)?.label}
            left={(props) => <List.Icon {...props} icon="lock-clock" />}
            onPress={() => {
              Alert.alert(
                'Auto-lock Timeout',
                'Lock vault after inactivity',
                autoLockOptions.map((opt) => ({
                  text: opt.label,
                  onPress: () => setAutoLockTimeout(opt.value as any),
                }))
              );
            }}
          />

          <List.Item
            title="Clipboard Timeout"
            description={clipboardOptions.find((o) => o.value === clipboardTimeout)?.label}
            left={(props) => <List.Icon {...props} icon="clipboard-clock" />}
            onPress={() => {
              Alert.alert(
                'Clipboard Timeout',
                'Clear clipboard after copying',
                clipboardOptions.map((opt) => ({
                  text: opt.label,
                  onPress: () => setClipboardTimeout(opt.value as any),
                }))
              );
            }}
          />

          <List.Item
            title="Screenshot Prevention"
            description="Prevent screenshots in the app"
            left={(props) => <List.Icon {...props} icon="cellphone-screenshot" />}
            right={() => (
              <Switch
                value={isScreenshotPreventionEnabled}
                onValueChange={setScreenshotPrevention}
              />
            )}
          />

          <List.Item
            title="Security Audit"
            description="Check for weak, reused, or breached passwords"
            left={(props) => <List.Icon {...props} icon="shield-search" />}
            onPress={() => router.push('/(main)/security-audit')}
          />
        </List.Section>

        <Divider />

        {/* Vault Items Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>Vault Items</List.Subheader>

          <List.Item
            title="Secure Notes"
            description="Encrypted notes and documents"
            left={(props) => <List.Icon {...props} icon="note-text" />}
            onPress={() => router.push('/(main)/notes')}
          />

          <List.Item
            title="Credit Cards"
            description="Store payment methods securely"
            left={(props) => <List.Icon {...props} icon="credit-card" />}
            onPress={() => router.push('/(main)/cards')}
          />

          <List.Item
            title="Identity Documents"
            description="IDs, passports, and licenses"
            left={(props) => <List.Icon {...props} icon="card-account-details" />}
            onPress={() => router.push('/(main)/identities')}
          />
        </List.Section>

        <Divider />

        {/* Appearance Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>Appearance</List.Subheader>

          <List.Item
            title="Theme"
            description={themeOptions.find((o) => o.value === themeSetting)?.label}
            left={(props) => <List.Icon {...props} icon="theme-light-dark" />}
            onPress={() => {
              Alert.alert(
                'Theme',
                'Choose app theme',
                themeOptions.map((opt) => ({
                  text: opt.label,
                  onPress: () => setTheme(opt.value as any),
                }))
              );
            }}
          />
        </List.Section>

        <Divider />

        {/* Data Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>Data Management</List.Subheader>

          <List.Item
            title="Google Drive Backup"
            description="Backup and restore from Google Drive"
            left={(props) => <List.Icon {...props} icon="google-drive" />}
            onPress={() => router.push('/(main)/backup')}
          />

          <List.Item
            title="Export & Import"
            description="Export to CSV/JSON or import from other apps"
            left={(props) => <List.Icon {...props} icon="swap-horizontal" />}
            onPress={() => router.push('/(main)/settings/export-import')}
          />

          <List.Item
            title="Auto-Backup"
            description="Configure automatic backups"
            left={(props) => <List.Icon {...props} icon="backup-restore" />}
            onPress={() => router.push('/(main)/settings/auto-backup')}
          />
        </List.Section>

        <Divider />

        {/* Accessibility Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>Accessibility</List.Subheader>

          <List.Item
            title="Accessibility Settings"
            description="Font size, contrast, and more"
            left={(props) => <List.Icon {...props} icon="human" />}
            onPress={() => router.push('/(main)/settings/accessibility')}
          />
        </List.Section>

        <Divider />

        {/* About Section */}
        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>About</List.Subheader>

          <List.Item
            title="Version"
            description="1.0.0"
            left={(props) => <List.Icon {...props} icon="information" />}
          />
        </List.Section>

        <View style={styles.lockButtonContainer}>
          <Button
            mode="outlined"
            onPress={handleLock}
            icon="lock"
            style={styles.lockButton}
            textColor={theme.colors.error}
          >
            Lock Vault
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
  content: {
    paddingBottom: 24,
  },
  header: {
    padding: 16,
    paddingBottom: 8,
  },
  title: {
    fontWeight: 'bold',
  },
  lockButtonContainer: {
    padding: 16,
    marginTop: 16,
  },
  lockButton: {
    borderRadius: 12,
    borderColor: '#ef4444',
  },
});
