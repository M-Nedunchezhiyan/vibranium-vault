import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert, Linking } from 'react-native';
import { Text, Button, useTheme, IconButton, Divider, List, Snackbar, MD3Theme, Chip, Portal, Dialog } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVaultStore } from '@/stores';
import { useClipboard } from '@/hooks';
import { ConfirmDialog } from '@/components/ui';
import { formatDateTime, extractDomain } from '@/utils/formatting';
import { tagRepository, customFieldRepository, passwordHistoryRepository } from '@/services/database';
import { checkPasswordBreach } from '@/services/breach';
import type { DecryptedPassword, Tag, DecryptedCustomField, DecryptedPasswordHistoryEntry, BreachCheckResult } from '@/types';

export default function PasswordDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { copy, copiedField, timeout } = useClipboard();

  const { getPassword, categories, deletePassword, toggleFavorite, isLoading } = useVaultStore();

  const [password, setPassword] = useState<DecryptedPassword | undefined>();
  const [showPassword, setShowPassword] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Additional features state
  const [tags, setTags] = useState<Tag[]>([]);
  const [customFields, setCustomFields] = useState<DecryptedCustomField[]>([]);
  const [passwordHistory, setPasswordHistory] = useState<DecryptedPasswordHistoryEntry[]>([]);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [breachResult, setBreachResult] = useState<BreachCheckResult | null>(null);
  const [isCheckingBreach, setIsCheckingBreach] = useState(false);

  useEffect(() => {
    if (id) {
      const pwd = getPassword(id);
      setPassword(pwd);
      if (pwd) {
        loadAdditionalData(pwd.id, pwd.password);
      }
    }
  }, [id, getPassword]);

  const loadAdditionalData = async (passwordId: string, passwordValue: string) => {
    // Load tags
    const passwordTags = await tagRepository.findByPasswordId(passwordId);
    setTags(passwordTags);

    // Load custom fields
    const fields = await customFieldRepository.getDecryptedFields(passwordId);
    setCustomFields(fields);

    // Load password history
    const history = await passwordHistoryRepository.getDecryptedHistory(passwordId);
    setPasswordHistory(history);

    // Check for breach
    checkBreach(passwordValue);
  };

  const checkBreach = async (pwd: string) => {
    setIsCheckingBreach(true);
    try {
      const result = await checkPasswordBreach(pwd);
      setBreachResult(result);
    } catch (error) {
      console.error('Breach check failed:', error);
    }
    setIsCheckingBreach(false);
  };

  if (!password) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.notFound}>
          <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Password not found
          </Text>
          <Button onPress={() => router.back()}>Go Back</Button>
        </View>
      </SafeAreaView>
    );
  }

  const category = categories.find((c) => c.id === password.categoryId);

  const handleCopy = async (value: string, field: string) => {
    await copy(value, field);
    setSnackbarMessage(`${field} copied! Clearing in ${timeout}s`);
    setSnackbarVisible(true);
  };

  const handleOpenUrl = () => {
    if (password.url) {
      let url = password.url;
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = `https://${url}`;
      }
      Linking.openURL(url).catch(() => {
        Alert.alert('Error', 'Could not open URL');
      });
    }
  };

  const handleToggleFavorite = async () => {
    await toggleFavorite(password.id);
    setPassword(getPassword(password.id));
  };

  const handleDelete = async () => {
    const success = await deletePassword(password.id);
    if (success) {
      setShowDeleteDialog(false);
      router.back();
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => router.back()} />
        <View style={styles.headerActions}>
          <IconButton
            icon={password.isFavorite ? 'star' : 'star-outline'}
            iconColor={password.isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
            onPress={handleToggleFavorite}
          />
          <IconButton
            icon="pencil"
            onPress={() => router.push(`/(main)/password/edit/${password.id}`)}
          />
          <IconButton
            icon="delete"
            iconColor={theme.colors.error}
            onPress={() => setShowDeleteDialog(true)}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Title Section */}
        <View style={styles.titleSection}>
          <View style={[styles.iconContainer, { backgroundColor: category?.color || theme.colors.primary }]}>
            <MaterialCommunityIcons
              name={(category?.icon || 'key') as any}
              size={32}
              color="#fff"
            />
          </View>
          <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onBackground }]}>
            {password.title}
          </Text>
          {category && (
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              {category.name}
            </Text>
          )}
        </View>

        <Divider style={styles.divider} />

        {/* Fields */}
        <View style={styles.fields}>
          {/* Username */}
          {password.username && (
            <FieldItem
              icon="account"
              label="Username"
              value={password.username}
              onCopy={() => handleCopy(password.username!, 'Username')}
              theme={theme}
            />
          )}

          {/* Email */}
          {password.email && (
            <FieldItem
              icon="email"
              label="Email"
              value={password.email}
              onCopy={() => handleCopy(password.email!, 'Email')}
              theme={theme}
            />
          )}

          {/* Password */}
          <View style={styles.field}>
            <View style={styles.fieldIcon}>
              <MaterialCommunityIcons name="lock" size={24} color={theme.colors.primary} />
            </View>
            <View style={styles.fieldContent}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Password
              </Text>
              <Text
                variant="bodyLarge"
                style={[styles.fieldValue, { color: theme.colors.onSurface, fontFamily: 'monospace' }]}
              >
                {showPassword ? password.password : '••••••••••••'}
              </Text>
            </View>
            <IconButton
              icon={showPassword ? 'eye-off' : 'eye'}
              onPress={() => setShowPassword(!showPassword)}
              size={20}
            />
            <IconButton
              icon="content-copy"
              onPress={() => handleCopy(password.password, 'Password')}
              size={20}
            />
          </View>

          {/* URL */}
          {password.url && (
            <View style={styles.field}>
              <View style={styles.fieldIcon}>
                <MaterialCommunityIcons name="web" size={24} color={theme.colors.primary} />
              </View>
              <View style={styles.fieldContent}>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Website
                </Text>
                <Text
                  variant="bodyLarge"
                  style={[styles.fieldValue, { color: theme.colors.primary }]}
                  onPress={handleOpenUrl}
                >
                  {extractDomain(password.url)}
                </Text>
              </View>
              <IconButton icon="open-in-new" onPress={handleOpenUrl} size={20} />
              <IconButton
                icon="content-copy"
                onPress={() => handleCopy(password.url!, 'URL')}
                size={20}
              />
            </View>
          )}

          {/* Notes */}
          {password.notes && (
            <View style={styles.notesSection}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Notes
              </Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurface, marginTop: 4 }}>
                {password.notes}
              </Text>
            </View>
          )}

          {/* Custom Fields */}
          {customFields.length > 0 && (
            <View style={styles.customFieldsSection}>
              <Divider style={styles.smallDivider} />
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant, marginBottom: 8 }}>
                Custom Fields
              </Text>
              {customFields.map(field => (
                <View key={field.id} style={styles.field}>
                  <View style={styles.fieldIcon}>
                    <MaterialCommunityIcons
                      name={field.isHidden ? 'lock' : 'text-box'}
                      size={20}
                      color={theme.colors.primary}
                    />
                  </View>
                  <View style={styles.fieldContent}>
                    <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {field.fieldName}
                    </Text>
                    <Text variant="bodyMedium" style={{ color: theme.colors.onSurface }}>
                      {field.isHidden ? '••••••••' : field.fieldValue}
                    </Text>
                  </View>
                  <IconButton
                    icon="content-copy"
                    size={20}
                    onPress={() => handleCopy(field.fieldValue, field.fieldName)}
                  />
                </View>
              ))}
            </View>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <View style={styles.tagsSection}>
              <Divider style={styles.smallDivider} />
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant, marginBottom: 8 }}>
                Tags
              </Text>
              <View style={styles.tagsContainer}>
                {tags.map(tag => (
                  <Chip
                    key={tag.id}
                    style={[styles.tagChip, { backgroundColor: tag.color }]}
                    textStyle={{ color: '#fff' }}
                    compact
                  >
                    {tag.name}
                  </Chip>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Breach Check */}
        {breachResult && (
          <View style={[
            styles.breachSection,
            {
              backgroundColor: breachResult.isBreached
                ? theme.colors.errorContainer
                : theme.colors.primaryContainer,
            }
          ]}>
            <MaterialCommunityIcons
              name={breachResult.isBreached ? 'alert-circle' : 'shield-check'}
              size={24}
              color={breachResult.isBreached ? theme.colors.error : theme.colors.primary}
            />
            <View style={styles.breachText}>
              <Text
                variant="labelLarge"
                style={{
                  color: breachResult.isBreached
                    ? theme.colors.error
                    : theme.colors.primary
                }}
              >
                {breachResult.isBreached ? 'Password Compromised!' : 'Password Secure'}
              </Text>
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                {breachResult.isBreached
                  ? `Found in ${breachResult.breachCount.toLocaleString()} data breaches`
                  : 'Not found in known data breaches'}
              </Text>
            </View>
          </View>
        )}

        {/* Password History */}
        {passwordHistory.length > 0 && (
          <View style={styles.historySection}>
            <Button
              mode="outlined"
              icon="history"
              onPress={() => setShowHistoryDialog(true)}
              style={styles.historyButton}
            >
              View Password History ({passwordHistory.length})
            </Button>
          </View>
        )}

        <Divider style={styles.divider} />

        {/* Metadata */}
        <View style={styles.metadata}>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Created: {formatDateTime(password.createdAt)}
          </Text>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Modified: {formatDateTime(password.updatedAt)}
          </Text>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={showDeleteDialog}
        title="Delete Password"
        message={`Are you sure you want to delete "${password.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        confirmColor={theme.colors.error}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteDialog(false)}
        loading={isLoading}
      />

      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
      >
        {snackbarMessage}
      </Snackbar>

      {/* Password History Dialog */}
      <Portal>
        <Dialog visible={showHistoryDialog} onDismiss={() => setShowHistoryDialog(false)}>
          <Dialog.Title>Password History</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView style={{ maxHeight: 300 }}>
              {passwordHistory.map((entry, index) => (
                <View key={entry.id} style={styles.historyItem}>
                  <View style={styles.historyInfo}>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {formatDateTime(entry.changedAt)}
                    </Text>
                    <Text variant="bodyMedium" style={{ fontFamily: 'monospace' }}>
                      {'•'.repeat(Math.min(entry.password.length, 12))}
                    </Text>
                  </View>
                  <IconButton
                    icon="content-copy"
                    size={20}
                    onPress={() => {
                      handleCopy(entry.password, 'Old password');
                    }}
                  />
                </View>
              ))}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setShowHistoryDialog(false)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SafeAreaView>
  );
}

function FieldItem({
  icon,
  label,
  value,
  onCopy,
  theme,
}: {
  icon: string;
  label: string;
  value: string;
  onCopy: () => void;
  theme: MD3Theme;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldIcon}>
        <MaterialCommunityIcons name={icon as any} size={24} color={theme.colors.primary} />
      </View>
      <View style={styles.fieldContent}>
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {label}
        </Text>
        <Text variant="bodyLarge" style={[styles.fieldValue, { color: theme.colors.onSurface }]}>
          {value}
        </Text>
      </View>
      <IconButton icon="content-copy" onPress={onCopy} size={20} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  headerActions: {
    flexDirection: 'row',
  },
  content: {
    padding: 16,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontWeight: 'bold',
    textAlign: 'center',
  },
  divider: {
    marginVertical: 16,
  },
  fields: {
    gap: 8,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  fieldIcon: {
    width: 40,
    alignItems: 'center',
  },
  fieldContent: {
    flex: 1,
  },
  fieldValue: {
    marginTop: 2,
  },
  notesSection: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
    marginTop: 8,
  },
  metadata: {
    gap: 4,
  },
  notFound: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  smallDivider: {
    marginVertical: 12,
  },
  customFieldsSection: {
    marginTop: 8,
  },
  tagsSection: {
    marginTop: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    height: 28,
  },
  breachSection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginTop: 16,
    gap: 12,
  },
  breachText: {
    flex: 1,
  },
  historySection: {
    marginTop: 16,
  },
  historyButton: {
    borderRadius: 12,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  historyInfo: {
    flex: 1,
  },
});
