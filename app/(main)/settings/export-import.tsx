import { useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import {
  Text,
  Button,
  Card,
  useTheme,
  Divider,
  RadioButton,
  Checkbox,
  Portal,
  Dialog,
  SegmentedButtons,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  exportPasswords,
  shareExportFile,
  pickImportFile,
  importPasswords,
} from '@/services/export';
import { useVaultStore } from '@/stores';
import type { ExportFormat, ExportOptions, ImportSource, ImportOptions } from '@/types';

const IMPORT_SOURCES: { label: string; value: ImportSource; icon: string }[] = [
  { label: 'SecureVault JSON', value: 'json', icon: 'code-json' },
  { label: 'CSV File', value: 'csv', icon: 'file-delimited' },
  { label: '1Password', value: '1password', icon: 'key-variant' },
  { label: 'LastPass', value: 'lastpass', icon: 'lastpass' },
  { label: 'Bitwarden', value: 'bitwarden', icon: 'shield-key' },
  { label: 'Chrome', value: 'chrome', icon: 'google-chrome' },
  { label: 'Firefox', value: 'firefox', icon: 'firefox' },
];

export default function ExportImportScreen() {
  const theme = useTheme();
  const { refreshVault } = useVaultStore();

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('json');
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: 'json',
    includePasswords: true,
    includeCategories: true,
    includeCustomFields: true,
    includeTags: true,
  });

  // Import state
  const [isImporting, setIsImporting] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importSource, setImportSource] = useState<ImportSource>('json');
  const [importOptions, setImportOptions] = useState<ImportOptions>({
    source: 'json',
    createCategories: true,
    createTags: true,
    duplicateHandling: 'skip',
  });

  const handleExport = async () => {
    Alert.alert(
      'Export Warning',
      'This will create an UNENCRYPTED file containing all your passwords. Only share this file securely and delete it after use.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          onPress: async () => {
            setIsExporting(true);

            const result = await exportPasswords({
              ...exportOptions,
              format: exportFormat,
            });

            setIsExporting(false);

            if (result.success && result.filePath) {
              Alert.alert(
                'Export Complete',
                'Your passwords have been exported. Would you like to share the file?',
                [
                  { text: 'Keep Local', style: 'cancel' },
                  {
                    text: 'Share',
                    onPress: () => shareExportFile(result.filePath!),
                  },
                ]
              );
            } else {
              Alert.alert('Export Failed', result.error || 'Unknown error');
            }
          },
        },
      ]
    );
  };

  const handleImport = async () => {
    setShowImportDialog(false);
    setIsImporting(true);

    const fileResult = await pickImportFile();

    if (!fileResult.success || !fileResult.filePath) {
      setIsImporting(false);
      if (fileResult.error && fileResult.error !== 'No file selected') {
        Alert.alert('Error', fileResult.error);
      }
      return;
    }

    const result = await importPasswords(fileResult.filePath, {
      ...importOptions,
      source: importSource,
    });

    setIsImporting(false);

    if (result.success) {
      Alert.alert(
        'Import Complete',
        `Imported: ${result.imported}\nSkipped: ${result.skipped}${result.errors.length > 0 ? `\nErrors: ${result.errors.length}` : ''}`,
        [
          {
            text: 'OK',
            onPress: () => refreshVault(),
          },
        ]
      );
    } else {
      Alert.alert(
        'Import Failed',
        result.errors.join('\n') || 'Unknown error'
      );
    }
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
          Export & Import
        </Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Export Section */}
        <Card style={styles.card} mode="elevated">
          <Card.Content>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="export" size={32} color={theme.colors.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>
                  Export Passwords
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Export your passwords for backup or migration
                </Text>
              </View>
            </View>

            <Text variant="labelMedium" style={[styles.sectionLabel, { color: theme.colors.onSurfaceVariant }]}>
              Export Format
            </Text>
            <SegmentedButtons
              value={exportFormat}
              onValueChange={(value) => setExportFormat(value as ExportFormat)}
              buttons={[
                { value: 'json', label: 'JSON' },
                { value: 'csv', label: 'CSV' },
              ]}
              style={styles.segmented}
            />

            <Text variant="labelMedium" style={[styles.sectionLabel, { color: theme.colors.onSurfaceVariant }]}>
              Include
            </Text>
            <Checkbox.Item
              label="Categories"
              status={exportOptions.includeCategories ? 'checked' : 'unchecked'}
              onPress={() => setExportOptions({ ...exportOptions, includeCategories: !exportOptions.includeCategories })}
            />
            <Checkbox.Item
              label="Tags"
              status={exportOptions.includeTags ? 'checked' : 'unchecked'}
              onPress={() => setExportOptions({ ...exportOptions, includeTags: !exportOptions.includeTags })}
            />
            <Checkbox.Item
              label="Custom Fields"
              status={exportOptions.includeCustomFields ? 'checked' : 'unchecked'}
              onPress={() => setExportOptions({ ...exportOptions, includeCustomFields: !exportOptions.includeCustomFields })}
            />

            <Button
              mode="contained"
              onPress={handleExport}
              loading={isExporting}
              disabled={isExporting}
              style={styles.button}
              icon="export"
            >
              Export Passwords
            </Button>

            <Text variant="bodySmall" style={[styles.warning, { color: theme.colors.error }]}>
              Warning: Exported files are NOT encrypted. Handle with care.
            </Text>
          </Card.Content>
        </Card>

        <Divider style={styles.divider} />

        {/* Import Section */}
        <Card style={styles.card} mode="elevated">
          <Card.Content>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="import" size={32} color={theme.colors.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>
                  Import Passwords
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Import from other password managers
                </Text>
              </View>
            </View>

            <Text variant="labelMedium" style={[styles.sectionLabel, { color: theme.colors.onSurfaceVariant }]}>
              Import From
            </Text>
            <View style={styles.sourceGrid}>
              {IMPORT_SOURCES.map(source => (
                <Button
                  key={source.value}
                  mode={importSource === source.value ? 'contained' : 'outlined'}
                  onPress={() => setImportSource(source.value)}
                  style={styles.sourceButton}
                  icon={source.icon}
                  compact
                >
                  {source.label}
                </Button>
              ))}
            </View>

            <Button
              mode="contained"
              onPress={() => setShowImportDialog(true)}
              loading={isImporting}
              disabled={isImporting}
              style={styles.button}
              icon="import"
            >
              Import Passwords
            </Button>
          </Card.Content>
        </Card>

        <Text variant="bodySmall" style={[styles.helpText, { color: theme.colors.onSurfaceVariant }]}>
          To export from other password managers:{'\n'}
          • 1Password: File → Export → CSV{'\n'}
          • LastPass: Account Options → Advanced → Export{'\n'}
          • Bitwarden: Tools → Export Vault → JSON{'\n'}
          • Chrome: Settings → Passwords → Export{'\n'}
          • Firefox: about:logins → Menu → Export
        </Text>
      </ScrollView>

      {/* Import Options Dialog */}
      <Portal>
        <Dialog visible={showImportDialog} onDismiss={() => setShowImportDialog(false)}>
          <Dialog.Title>Import Options</Dialog.Title>
          <Dialog.Content>
            <Text variant="labelMedium" style={{ marginBottom: 8 }}>
              When duplicates are found:
            </Text>
            <RadioButton.Group
              value={importOptions.duplicateHandling}
              onValueChange={(value) =>
                setImportOptions({
                  ...importOptions,
                  duplicateHandling: value as 'skip' | 'replace' | 'rename',
                })
              }
            >
              <RadioButton.Item label="Skip duplicates" value="skip" />
              <RadioButton.Item label="Replace existing" value="replace" />
              <RadioButton.Item label="Import as new" value="rename" />
            </RadioButton.Group>

            <Divider style={{ marginVertical: 12 }} />

            <Checkbox.Item
              label="Create categories from import"
              status={importOptions.createCategories ? 'checked' : 'unchecked'}
              onPress={() =>
                setImportOptions({
                  ...importOptions,
                  createCategories: !importOptions.createCategories,
                })
              }
            />
            <Checkbox.Item
              label="Create tags from import"
              status={importOptions.createTags ? 'checked' : 'unchecked'}
              onPress={() =>
                setImportOptions({
                  ...importOptions,
                  createTags: !importOptions.createTags,
                })
              }
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowImportDialog(false)}>Cancel</Button>
            <Button onPress={handleImport}>Select File</Button>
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
  sectionLabel: {
    marginTop: 12,
    marginBottom: 8,
  },
  segmented: {
    marginBottom: 8,
  },
  button: {
    marginTop: 16,
    borderRadius: 12,
  },
  warning: {
    marginTop: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  divider: {
    marginVertical: 16,
  },
  sourceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  sourceButton: {
    marginBottom: 4,
  },
  helpText: {
    marginTop: 16,
    lineHeight: 20,
  },
});
