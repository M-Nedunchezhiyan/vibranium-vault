import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import {
  Text,
  List,
  Switch,
  useTheme,
  RadioButton,
  Divider,
  Button,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  enableAutoBackup,
  disableAutoBackup,
  getAutoBackupStatus,
  runManualBackup,
} from '@/services/backup/autoBackup';
import type { BackupFrequency } from '@/types';

export default function AutoBackupSettingsScreen() {
  const theme = useTheme();
  const [isEnabled, setIsEnabled] = useState(false);
  const [frequency, setFrequency] = useState<BackupFrequency>('daily');
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    const status = await getAutoBackupStatus();
    setIsEnabled(status.isEnabled);
    setFrequency(status.frequency);
    setLastBackup(status.lastBackupDate);
  };

  const handleToggle = async (enabled: boolean) => {
    setIsLoading(true);
    try {
      if (enabled) {
        await enableAutoBackup(frequency);
        setIsEnabled(true);
        Alert.alert('Success', 'Auto-backup enabled');
      } else {
        await disableAutoBackup();
        setIsEnabled(false);
        Alert.alert('Success', 'Auto-backup disabled');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update auto-backup settings');
    }
    setIsLoading(false);
  };

  const handleFrequencyChange = async (newFrequency: BackupFrequency) => {
    setFrequency(newFrequency);
    if (isEnabled) {
      setIsLoading(true);
      try {
        await enableAutoBackup(newFrequency);
      } catch (error) {
        Alert.alert('Error', 'Failed to update frequency');
      }
      setIsLoading(false);
    }
  };

  const handleRunNow = async () => {
    setIsRunning(true);
    try {
      const success = await runManualBackup();
      if (success) {
        Alert.alert('Success', 'Backup completed successfully');
        loadStatus();
      } else {
        Alert.alert('Error', 'Backup failed');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to run backup');
    }
    setIsRunning(false);
  };

  const formatLastBackup = (timestamp: string | null) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={theme.colors.onBackground}
            onPress={() => router.back()}
          />
        </View>
        <Text variant="titleLarge" style={[styles.title, { color: theme.colors.onBackground }]}>
          Auto-Backup
        </Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.infoCard, { backgroundColor: theme.colors.surfaceVariant }]}>
          <MaterialCommunityIcons
            name="information"
            size={24}
            color={theme.colors.primary}
          />
          <Text variant="bodyMedium" style={[styles.infoText, { color: theme.colors.onSurfaceVariant }]}>
            Auto-backup creates encrypted backups of your vault in the background.
            Backups are stored locally and can be synced with Google Drive.
          </Text>
        </View>

        <List.Section>
          <List.Item
            title="Enable Auto-Backup"
            description="Automatically backup your vault"
            left={(props) => <List.Icon {...props} icon="backup-restore" />}
            right={() => (
              <Switch
                value={isEnabled}
                onValueChange={handleToggle}
                disabled={isLoading}
              />
            )}
          />
        </List.Section>

        <Divider />

        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>
            Backup Frequency
          </List.Subheader>

          <RadioButton.Group
            value={frequency}
            onValueChange={(value) => handleFrequencyChange(value as BackupFrequency)}
          >
            <RadioButton.Item
              label="Daily"
              value="daily"
              disabled={!isEnabled || isLoading}
            />
            <RadioButton.Item
              label="Weekly"
              value="weekly"
              disabled={!isEnabled || isLoading}
            />
            <RadioButton.Item
              label="Monthly"
              value="monthly"
              disabled={!isEnabled || isLoading}
            />
          </RadioButton.Group>
        </List.Section>

        <Divider />

        <List.Section>
          <List.Subheader style={{ color: theme.colors.primary }}>
            Status
          </List.Subheader>

          <List.Item
            title="Last Backup"
            description={formatLastBackup(lastBackup)}
            left={(props) => <List.Icon {...props} icon="clock-outline" />}
          />
        </List.Section>

        <View style={styles.buttonContainer}>
          <Button
            mode="contained"
            onPress={handleRunNow}
            loading={isRunning}
            disabled={isRunning}
            icon="backup-restore"
            style={styles.button}
          >
            Run Backup Now
          </Button>
        </View>

        <Text variant="bodySmall" style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
          Note: Auto-backup requires the app to be running in the background.
          Background execution may be limited by your device's power saving settings.
        </Text>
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
    padding: 16,
  },
  infoCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    gap: 12,
  },
  infoText: {
    flex: 1,
    lineHeight: 20,
  },
  buttonContainer: {
    marginTop: 16,
    marginBottom: 16,
  },
  button: {
    borderRadius: 12,
  },
  note: {
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: 18,
  },
});
