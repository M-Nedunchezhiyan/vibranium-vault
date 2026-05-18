import { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert, RefreshControl } from 'react-native';
import { Text, Button, Card, useTheme, Divider, ActivityIndicator, Portal, Dialog, RadioButton, Checkbox } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVaultStore } from '@/stores';
import {
  createBackup,
  shareBackup,
  listLocalBackups,
  deleteLocalBackup,
  pickBackupFile,
  previewBackup,
  restoreFromBackup,
  authenticateWithGoogle,
  isGoogleDriveConnected,
  disconnectGoogleDrive,
  uploadToGoogleDrive,
  listGoogleDriveBackups,
  downloadFromGoogleDrive,
  deleteFromGoogleDrive,
} from '@/services/backup';
import { formatDateTime, formatFileSize } from '@/utils/formatting';
import type { GoogleDriveFile, BackupFileMetadata, RestoreOptions } from '@/types';

interface LocalBackup {
  fileName: string;
  filePath: string;
  modifiedTime: number;
}

export default function BackupScreen() {
  const theme = useTheme();
  const { refreshVault } = useVaultStore();

  // State
  const [isCreating, setIsCreating] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [localBackups, setLocalBackups] = useState<LocalBackup[]>([]);
  const [driveBackups, setDriveBackups] = useState<GoogleDriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDriveConnected, setIsDriveConnected] = useState(false);
  const [isDriveLoading, setIsDriveLoading] = useState(false);

  // Restore dialog state
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [restoreFilePath, setRestoreFilePath] = useState<string | null>(null);
  const [restorePreview, setRestorePreview] = useState<BackupFileMetadata | null>(null);
  const [restoreOptions, setRestoreOptions] = useState<RestoreOptions>({
    mode: 'replace',
    includePasswords: true,
    includeCategories: true,
    includeSettings: false,
  });

  // Load data on mount
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    await Promise.all([loadLocalBackups(), checkDriveConnection()]);
    setIsLoading(false);
  };

  const loadLocalBackups = async () => {
    const backups = await listLocalBackups();
    setLocalBackups(backups);
  };

  const checkDriveConnection = async () => {
    const connected = await isGoogleDriveConnected();
    setIsDriveConnected(connected);
    if (connected) {
      await loadDriveBackups();
    }
  };

  const loadDriveBackups = async () => {
    setIsDriveLoading(true);
    const backups = await listGoogleDriveBackups();
    setDriveBackups(backups);
    setIsDriveLoading(false);
  };

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadAllData();
    setIsRefreshing(false);
  }, []);

  // Create backup
  const handleCreateBackup = async () => {
    setIsCreating(true);

    try {
      const result = await createBackup();

      if (result) {
        Alert.alert(
          'Backup Created',
          'Would you like to save the backup to another location?',
          [
            { text: 'Keep Local', style: 'cancel' },
            {
              text: 'Save/Share',
              onPress: () => shareBackup(result.filePath),
            },
            ...(isDriveConnected
              ? [
                  {
                    text: 'Upload to Drive',
                    onPress: async () => {
                      const uploadResult = await uploadToGoogleDrive(result.filePath, result.fileName);
                      if (uploadResult.success) {
                        Alert.alert('Success', 'Backup uploaded to Google Drive');
                        await loadDriveBackups();
                      } else {
                        Alert.alert('Error', uploadResult.error || 'Upload failed');
                      }
                    },
                  },
                ]
              : []),
          ]
        );
        await loadLocalBackups();
      } else {
        Alert.alert('Error', 'Failed to create backup');
      }
    } finally {
      setIsCreating(false);
    }
  };

  // Google Drive connection
  const handleConnectDrive = async () => {
    setIsDriveLoading(true);
    const result = await authenticateWithGoogle();

    if (result.success) {
      setIsDriveConnected(true);
      await loadDriveBackups();
      Alert.alert('Success', 'Connected to Google Drive');
    } else {
      Alert.alert('Error', result.error || 'Failed to connect');
    }
    setIsDriveLoading(false);
  };

  const handleDisconnectDrive = () => {
    Alert.alert(
      'Disconnect Google Drive',
      'Are you sure you want to disconnect? Your backups will remain in Drive.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            await disconnectGoogleDrive();
            setIsDriveConnected(false);
            setDriveBackups([]);
          },
        },
      ]
    );
  };

  // Restore from file
  const handleRestoreFromFile = async () => {
    const result = await pickBackupFile();

    if (!result.success || !result.filePath) {
      if (result.error && result.error !== 'No file selected') {
        Alert.alert('Error', result.error);
      }
      return;
    }

    // Preview the backup
    const preview = await previewBackup(result.filePath);

    if (!preview.success || !preview.metadata) {
      Alert.alert('Error', preview.error || 'Invalid backup file');
      return;
    }

    setRestoreFilePath(result.filePath);
    setRestorePreview(preview.metadata);
    setShowRestoreDialog(true);
  };

  // Restore from local backup
  const handleRestoreLocalBackup = async (backup: LocalBackup) => {
    const preview = await previewBackup(backup.filePath);

    if (!preview.success || !preview.metadata) {
      Alert.alert('Error', preview.error || 'Invalid backup file');
      return;
    }

    setRestoreFilePath(backup.filePath);
    setRestorePreview(preview.metadata);
    setShowRestoreDialog(true);
  };

  // Restore from Google Drive
  const handleRestoreDriveBackup = async (backup: GoogleDriveFile) => {
    setIsDriveLoading(true);

    const downloadResult = await downloadFromGoogleDrive(backup.id, backup.name);

    if (!downloadResult.success || !downloadResult.filePath) {
      Alert.alert('Error', downloadResult.error || 'Download failed');
      setIsDriveLoading(false);
      return;
    }

    const preview = await previewBackup(downloadResult.filePath);
    setIsDriveLoading(false);

    if (!preview.success || !preview.metadata) {
      Alert.alert('Error', preview.error || 'Invalid backup file');
      return;
    }

    setRestoreFilePath(downloadResult.filePath);
    setRestorePreview(preview.metadata);
    setShowRestoreDialog(true);
  };

  // Execute restore
  const executeRestore = async () => {
    if (!restoreFilePath) return;

    setIsRestoring(true);
    setShowRestoreDialog(false);

    const result = await restoreFromBackup(restoreFilePath, restoreOptions);

    setIsRestoring(false);
    setRestoreFilePath(null);
    setRestorePreview(null);

    if (result.success) {
      Alert.alert(
        'Restore Complete',
        `Successfully restored ${result.stats?.passwords || 0} passwords and ${result.stats?.categories || 0} categories.`,
        [
          {
            text: 'OK',
            onPress: () => {
              refreshVault();
            },
          },
        ]
      );
    } else {
      Alert.alert('Restore Failed', result.error || 'Unknown error');
    }
  };

  // Delete handlers
  const handleDeleteLocalBackup = (backup: LocalBackup) => {
    Alert.alert(
      'Delete Backup',
      `Are you sure you want to delete "${backup.fileName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteLocalBackup(backup.filePath);
            await loadLocalBackups();
          },
        },
      ]
    );
  };

  const handleDeleteDriveBackup = (backup: GoogleDriveFile) => {
    Alert.alert(
      'Delete from Google Drive',
      `Are you sure you want to delete "${backup.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteFromGoogleDrive(backup.id);
            await loadDriveBackups();
          },
        },
      ]
    );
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
          Backup & Restore
        </Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        {/* Create Backup Card */}
        <Card style={styles.card} mode="elevated">
          <Card.Content>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="cloud-upload" size={32} color={theme.colors.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>
                  Create Backup
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Encrypted backup of all your passwords
                </Text>
              </View>
            </View>
            <Button
              mode="contained"
              onPress={handleCreateBackup}
              loading={isCreating}
              disabled={isCreating || isRestoring}
              style={styles.button}
              icon="backup-restore"
            >
              Create Backup Now
            </Button>
          </Card.Content>
        </Card>

        {/* Google Drive Section */}
        <Card style={styles.card} mode="outlined">
          <Card.Content>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="google-drive" size={32} color="#4285F4" />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>
                  Google Drive
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {isDriveConnected ? 'Connected' : 'Automatic cloud backup'}
                </Text>
              </View>
              {isDriveConnected && (
                <MaterialCommunityIcons
                  name="check-circle"
                  size={24}
                  color={theme.colors.primary}
                />
              )}
            </View>
            <Button
              mode={isDriveConnected ? 'outlined' : 'contained'}
              onPress={isDriveConnected ? handleDisconnectDrive : handleConnectDrive}
              loading={isDriveLoading}
              disabled={isDriveLoading}
              style={styles.button}
              icon={isDriveConnected ? 'link-off' : 'link'}
              buttonColor={isDriveConnected ? undefined : '#4285F4'}
            >
              {isDriveConnected ? 'Disconnect' : 'Connect Google Drive'}
            </Button>

            {/* Drive backups list */}
            {isDriveConnected && driveBackups.length > 0 && (
              <View style={styles.driveBackups}>
                <Divider style={{ marginVertical: 12 }} />
                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant, marginBottom: 8 }}>
                  Cloud Backups
                </Text>
                {driveBackups.slice(0, 3).map((backup) => (
                  <View key={backup.id} style={styles.driveBackupItem}>
                    <View style={styles.backupInfo}>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurface }} numberOfLines={1}>
                        {backup.name}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {formatDateTime(backup.modifiedTime)}
                      </Text>
                    </View>
                    <View style={styles.backupActions}>
                      <MaterialCommunityIcons
                        name="download"
                        size={20}
                        color={theme.colors.primary}
                        onPress={() => handleRestoreDriveBackup(backup)}
                        style={styles.actionIcon}
                      />
                      <MaterialCommunityIcons
                        name="delete"
                        size={20}
                        color={theme.colors.error}
                        onPress={() => handleDeleteDriveBackup(backup)}
                        style={styles.actionIcon}
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card.Content>
        </Card>

        <Divider style={styles.divider} />

        {/* Local Backups */}
        <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.onBackground }]}>
          Local Backups
        </Text>

        {isLoading ? (
          <ActivityIndicator style={styles.loading} />
        ) : localBackups.length === 0 ? (
          <Text variant="bodyMedium" style={[styles.emptyText, { color: theme.colors.onSurfaceVariant }]}>
            No local backups yet. Create your first backup above.
          </Text>
        ) : (
          <View style={styles.backupList}>
            {localBackups.map((backup) => (
              <Card key={backup.filePath} style={styles.backupCard} mode="outlined">
                <Card.Content style={styles.backupContent}>
                  <View style={styles.backupInfo}>
                    <Text variant="bodyMedium" style={{ color: theme.colors.onSurface }} numberOfLines={1}>
                      {backup.fileName}
                    </Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {formatDateTime(new Date(backup.modifiedTime * 1000).toISOString())}
                    </Text>
                  </View>
                  <View style={styles.backupActions}>
                    <MaterialCommunityIcons
                      name="restore"
                      size={24}
                      color={theme.colors.primary}
                      onPress={() => handleRestoreLocalBackup(backup)}
                      style={styles.actionIcon}
                    />
                    <MaterialCommunityIcons
                      name="share-variant"
                      size={24}
                      color={theme.colors.primary}
                      onPress={() => shareBackup(backup.filePath)}
                      style={styles.actionIcon}
                    />
                    <MaterialCommunityIcons
                      name="delete"
                      size={24}
                      color={theme.colors.error}
                      onPress={() => handleDeleteLocalBackup(backup)}
                      style={styles.actionIcon}
                    />
                  </View>
                </Card.Content>
              </Card>
            ))}
          </View>
        )}

        {/* Restore Section */}
        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.onBackground }]}>
          Restore
        </Text>

        <Button
          mode="outlined"
          onPress={handleRestoreFromFile}
          style={styles.restoreButton}
          icon="folder-open"
          disabled={isRestoring}
          loading={isRestoring}
        >
          Restore from File
        </Button>

        <Text variant="bodySmall" style={[styles.warning, { color: theme.colors.onSurfaceVariant }]}>
          Warning: Restoring will replace or merge with your current data. Create a backup first to be safe.
        </Text>
      </ScrollView>

      {/* Restore Options Dialog */}
      <Portal>
        <Dialog visible={showRestoreDialog} onDismiss={() => setShowRestoreDialog(false)}>
          <Dialog.Title>Restore Backup</Dialog.Title>
          <Dialog.Content>
            {restorePreview && (
              <View style={styles.previewInfo}>
                <Text variant="bodyMedium">
                  Created: {formatDateTime(restorePreview.createdAt)}
                </Text>
                <Text variant="bodyMedium">
                  Passwords: {restorePreview.stats.passwordCount}
                </Text>
                <Text variant="bodyMedium">
                  Categories: {restorePreview.stats.categoryCount}
                </Text>
                <Divider style={{ marginVertical: 12 }} />
              </View>
            )}

            <Text variant="labelLarge" style={{ marginBottom: 8 }}>
              Restore Mode
            </Text>
            <RadioButton.Group
              value={restoreOptions.mode}
              onValueChange={(value) =>
                setRestoreOptions({ ...restoreOptions, mode: value as 'replace' | 'merge' })
              }
            >
              <RadioButton.Item label="Replace (delete existing data)" value="replace" />
              <RadioButton.Item label="Merge (keep existing, add new)" value="merge" />
            </RadioButton.Group>

            <Divider style={{ marginVertical: 12 }} />

            <Text variant="labelLarge" style={{ marginBottom: 8 }}>
              Include
            </Text>
            <Checkbox.Item
              label="Passwords"
              status={restoreOptions.includePasswords ? 'checked' : 'unchecked'}
              onPress={() =>
                setRestoreOptions({
                  ...restoreOptions,
                  includePasswords: !restoreOptions.includePasswords,
                })
              }
            />
            <Checkbox.Item
              label="Categories"
              status={restoreOptions.includeCategories ? 'checked' : 'unchecked'}
              onPress={() =>
                setRestoreOptions({
                  ...restoreOptions,
                  includeCategories: !restoreOptions.includeCategories,
                })
              }
            />
            <Checkbox.Item
              label="Settings"
              status={restoreOptions.includeSettings ? 'checked' : 'unchecked'}
              onPress={() =>
                setRestoreOptions({
                  ...restoreOptions,
                  includeSettings: !restoreOptions.includeSettings,
                })
              }
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowRestoreDialog(false)}>Cancel</Button>
            <Button
              onPress={executeRestore}
              disabled={!restoreOptions.includePasswords && !restoreOptions.includeCategories}
            >
              Restore
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  card: {
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardHeaderText: {
    marginLeft: 16,
    flex: 1,
  },
  button: {
    borderRadius: 12,
  },
  driveBackups: {
    marginTop: 8,
  },
  driveBackupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  divider: {
    marginVertical: 24,
  },
  sectionTitle: {
    fontWeight: '600',
    marginBottom: 16,
  },
  loading: {
    marginVertical: 24,
  },
  emptyText: {
    textAlign: 'center',
    marginVertical: 24,
  },
  backupList: {
    gap: 8,
  },
  backupCard: {
    marginBottom: 8,
  },
  backupContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backupInfo: {
    flex: 1,
  },
  backupActions: {
    flexDirection: 'row',
  },
  actionIcon: {
    padding: 8,
  },
  restoreButton: {
    borderRadius: 12,
    marginBottom: 16,
  },
  warning: {
    textAlign: 'center',
    fontStyle: 'italic',
  },
  previewInfo: {
    marginBottom: 8,
  },
});
