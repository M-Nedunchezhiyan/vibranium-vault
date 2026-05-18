import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import { settingsRepository } from '@/services/database';
import { createBackup } from './index';
import { uploadToGoogleDrive, isGoogleDriveConnected } from './googleDrive';
import type { BackupFrequency } from '@/types';

const AUTO_BACKUP_TASK = 'AUTO_BACKUP_TASK';

// Define the background task
TaskManager.defineTask(AUTO_BACKUP_TASK, async () => {
  try {
    const settings = await settingsRepository.getAll();

    if (!settings.autoBackupEnabled) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    // Check if it's time for a backup
    const shouldBackup = await checkBackupSchedule(
      settings.autoBackupFrequency as BackupFrequency,
      settings.lastBackupDate
    );

    if (!shouldBackup) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    // Create backup
    const result = await createBackup();

    if (!result) {
      console.error('Auto-backup failed to create backup');
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }

    // Upload to Google Drive if connected
    const driveConnected = await isGoogleDriveConnected();
    if (driveConnected) {
      await uploadToGoogleDrive(result.filePath, result.fileName);
    }

    // Update last backup date
    await settingsRepository.set('lastBackupDate', new Date().toISOString());

    console.log('Auto-backup completed successfully');
    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch (error) {
    console.error('Auto-backup task failed:', error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

/**
 * Check if it's time for a scheduled backup
 */
async function checkBackupSchedule(
  frequency: BackupFrequency,
  lastBackupDate: string | null
): Promise<boolean> {
  if (!lastBackupDate) {
    return true; // Never backed up
  }

  const lastBackup = new Date(lastBackupDate);
  const now = new Date();
  const diffMs = now.getTime() - lastBackup.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  switch (frequency) {
    case 'daily':
      return diffDays >= 1;
    case 'weekly':
      return diffDays >= 7;
    case 'monthly':
      return diffDays >= 30;
    default:
      return false;
  }
}

/**
 * Register the auto-backup background task
 */
export async function registerAutoBackup(): Promise<boolean> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(AUTO_BACKUP_TASK);

    if (isRegistered) {
      return true;
    }

    await BackgroundFetch.registerTaskAsync(AUTO_BACKUP_TASK, {
      minimumInterval: 60 * 60 * 12, // 12 hours minimum
      stopOnTerminate: false,
      startOnBoot: true,
    });

    console.log('Auto-backup task registered');
    return true;
  } catch (error) {
    console.error('Failed to register auto-backup task:', error);
    return false;
  }
}

/**
 * Unregister the auto-backup background task
 */
export async function unregisterAutoBackup(): Promise<boolean> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(AUTO_BACKUP_TASK);

    if (!isRegistered) {
      return true;
    }

    await BackgroundFetch.unregisterTaskAsync(AUTO_BACKUP_TASK);
    console.log('Auto-backup task unregistered');
    return true;
  } catch (error) {
    console.error('Failed to unregister auto-backup task:', error);
    return false;
  }
}

/**
 * Get the status of auto-backup
 */
export async function getAutoBackupStatus(): Promise<{
  isEnabled: boolean;
  isRegistered: boolean;
  frequency: BackupFrequency;
  lastBackupDate: string | null;
  nextBackupDate: string | null;
}> {
  const settings = await settingsRepository.getAll();
  const isRegistered = await TaskManager.isTaskRegisteredAsync(AUTO_BACKUP_TASK);

  let nextBackupDate: string | null = null;
  if (settings.autoBackupEnabled && settings.lastBackupDate) {
    const lastBackup = new Date(settings.lastBackupDate);
    let daysToAdd = 7; // Default to weekly

    switch (settings.autoBackupFrequency) {
      case 'daily':
        daysToAdd = 1;
        break;
      case 'weekly':
        daysToAdd = 7;
        break;
      case 'monthly':
        daysToAdd = 30;
        break;
    }

    const next = new Date(lastBackup);
    next.setDate(next.getDate() + daysToAdd);
    nextBackupDate = next.toISOString();
  }

  return {
    isEnabled: settings.autoBackupEnabled,
    isRegistered,
    frequency: settings.autoBackupFrequency as BackupFrequency,
    lastBackupDate: settings.lastBackupDate,
    nextBackupDate,
  };
}

/**
 * Enable auto-backup
 */
export async function enableAutoBackup(frequency: BackupFrequency): Promise<boolean> {
  try {
    await settingsRepository.set('autoBackupEnabled', true);
    await settingsRepository.set('autoBackupFrequency', frequency);
    return await registerAutoBackup();
  } catch (error) {
    console.error('Failed to enable auto-backup:', error);
    return false;
  }
}

/**
 * Disable auto-backup
 */
export async function disableAutoBackup(): Promise<boolean> {
  try {
    await settingsRepository.set('autoBackupEnabled', false);
    return await unregisterAutoBackup();
  } catch (error) {
    console.error('Failed to disable auto-backup:', error);
    return false;
  }
}

/**
 * Update auto-backup frequency
 */
export async function updateAutoBackupFrequency(frequency: BackupFrequency): Promise<boolean> {
  try {
    await settingsRepository.set('autoBackupFrequency', frequency);
    return true;
  } catch (error) {
    console.error('Failed to update auto-backup frequency:', error);
    return false;
  }
}

/**
 * Manually trigger a backup check
 */
export async function triggerAutoBackupCheck(): Promise<boolean> {
  try {
    const settings = await settingsRepository.getAll();

    if (!settings.autoBackupEnabled) {
      return false;
    }

    const shouldBackup = await checkBackupSchedule(
      settings.autoBackupFrequency as BackupFrequency,
      settings.lastBackupDate
    );

    if (shouldBackup) {
      const result = await createBackup();

      if (result) {
        const driveConnected = await isGoogleDriveConnected();
        if (driveConnected) {
          await uploadToGoogleDrive(result.filePath, result.fileName);
        }
        await settingsRepository.set('lastBackupDate', new Date().toISOString());
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error('Manual backup check failed:', error);
    return false;
  }
}

/**
 * Run a manual backup immediately
 */
export async function runManualBackup(): Promise<boolean> {
  try {
    const result = await createBackup();

    if (result) {
      const driveConnected = await isGoogleDriveConnected();
      if (driveConnected) {
        await uploadToGoogleDrive(result.filePath, result.fileName);
      }
      await settingsRepository.set('lastBackupDate', new Date().toISOString());
      return true;
    }

    return false;
  } catch (error) {
    console.error('Manual backup failed:', error);
    return false;
  }
}
