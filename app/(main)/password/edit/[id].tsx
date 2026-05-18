import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, Button, useTheme, IconButton, TextInput, HelperText, Divider, Menu, Chip } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVaultStore } from '@/stores';
import { SecureInput, PasswordStrengthIndicator } from '@/components/ui';
import { usePasswordGenerator } from '@/hooks';
import { calculatePasswordStrength } from '@/utils/passwordStrength';
import { tagRepository, customFieldRepository, passwordHistoryRepository } from '@/services/database';
import { passwordRepository } from '@/services/database';
import { getEncryptionKey } from '@/services/auth';
import type { DecryptedPassword, Tag, DecryptedCustomField, CreateCustomFieldDTO, CustomFieldType } from '@/types';

export default function EditPasswordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { getPassword, updatePassword, categories, isLoading, refreshVault } = useVaultStore();
  const { generate: generatePassword } = usePasswordGenerator();

  // Form state
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [originalPassword, setOriginalPassword] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);

  // Tags state
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [showTagMenu, setShowTagMenu] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  // Custom fields state
  const [customFields, setCustomFields] = useState<DecryptedCustomField[]>([]);
  const [showAddField, setShowAddField] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldValue, setNewFieldValue] = useState('');
  const [newFieldType, setNewFieldType] = useState<CustomFieldType>('text');

  // UI state
  const [categoryMenuVisible, setCategoryMenuVisible] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const strength = calculatePasswordStrength(password);

  // Load password data
  useEffect(() => {
    if (id) {
      const pwd = getPassword(id);
      if (pwd) {
        setTitle(pwd.title);
        setUsername(pwd.username || '');
        setEmail(pwd.email || '');
        setPassword(pwd.password);
        setOriginalPassword(pwd.password);
        setUrl(pwd.url || '');
        setNotes(pwd.notes || '');
        setCategoryId(pwd.categoryId);
        setIsFavorite(pwd.isFavorite);

        // Load tags and custom fields
        loadTagsAndCustomFields(pwd.id);
      }
    }
    loadAllTags();
  }, [id]);

  const loadAllTags = async () => {
    const tags = await tagRepository.findAll();
    setAllTags(tags);
  };

  const loadTagsAndCustomFields = async (passwordId: string) => {
    const tags = await tagRepository.findByPasswordId(passwordId);
    setSelectedTagIds(tags.map(t => t.id));

    const fields = await customFieldRepository.getDecryptedFields(passwordId);
    setCustomFields(fields);
  };

  const handleSave = async () => {
    setLocalError(null);

    if (!title.trim()) {
      setLocalError('Title is required');
      return;
    }

    if (!password) {
      setLocalError('Password is required');
      return;
    }

    setIsSaving(true);

    try {
      // Save password history if password changed
      if (password !== originalPassword && id) {
        const key = await getEncryptionKey();
        if (key) {
          const existingPassword = await passwordRepository.findById(id);
          if (existingPassword) {
            await passwordHistoryRepository.addToHistory(id, existingPassword.passwordEncrypted);
          }
        }
      }

      // Update password
      const success = await updatePassword(id!, {
        title: title.trim(),
        username: username.trim() || undefined,
        email: email.trim() || undefined,
        password,
        url: url.trim() || undefined,
        notes: notes.trim() || undefined,
        categoryId,
        isFavorite,
      });

      if (success) {
        // Update tags
        await tagRepository.setPasswordTags(id!, selectedTagIds);

        // Refresh vault and go back
        await refreshVault();
        router.back();
      } else {
        setLocalError('Failed to save changes');
      }
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  };

  const handleGeneratePassword = async () => {
    const newPassword = await generatePassword();
    setPassword(newPassword);
  };

  const handleAddTag = async () => {
    if (!newTagName.trim()) return;

    let tag: Tag | null | undefined = allTags.find(t => t.name.toLowerCase() === newTagName.toLowerCase());

    if (!tag) {
      const tagId = await tagRepository.create(newTagName.trim());
      tag = await tagRepository.findById(tagId);
      if (tag) {
        setAllTags([...allTags, tag]);
      }
    }

    if (tag && !selectedTagIds.includes(tag.id)) {
      setSelectedTagIds([...selectedTagIds, tag.id]);
    }

    setNewTagName('');
    setShowTagMenu(false);
  };

  const handleRemoveTag = (tagId: string) => {
    setSelectedTagIds(selectedTagIds.filter(id => id !== tagId));
  };

  const handleAddCustomField = async () => {
    if (!newFieldName.trim() || !id) return;

    try {
      await customFieldRepository.create({
        passwordId: id,
        fieldName: newFieldName.trim(),
        fieldValue: newFieldValue,
        fieldType: newFieldType,
        isHidden: newFieldType === 'password',
      });

      const fields = await customFieldRepository.getDecryptedFields(id);
      setCustomFields(fields);

      setNewFieldName('');
      setNewFieldValue('');
      setNewFieldType('text');
      setShowAddField(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to add custom field');
    }
  };

  const handleDeleteCustomField = async (fieldId: string) => {
    try {
      await customFieldRepository.delete(fieldId);
      setCustomFields(customFields.filter(f => f.id !== fieldId));
    } catch (error) {
      Alert.alert('Error', 'Failed to delete field');
    }
  };

  const selectedCategory = categories.find(c => c.id === categoryId);
  const selectedTags = allTags.filter(t => selectedTagIds.includes(t.id));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Text variant="titleLarge" style={[styles.title, { color: theme.colors.onBackground }]}>
          Edit Password
        </Text>
        <IconButton
          icon="check"
          onPress={handleSave}
          disabled={isSaving}
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Basic Fields */}
          <TextInput
            mode="outlined"
            label="Title *"
            value={title}
            onChangeText={setTitle}
            style={styles.input}
          />

          <TextInput
            mode="outlined"
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            style={styles.input}
          />

          <TextInput
            mode="outlined"
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
          />

          <View style={styles.passwordRow}>
            <View style={styles.passwordInput}>
              <SecureInput
                value={password}
                onChangeText={setPassword}
                label="Password *"
              />
            </View>
            <IconButton
              icon="refresh"
              mode="contained"
              onPress={handleGeneratePassword}
              style={styles.generateButton}
            />
          </View>

          {password.length > 0 && (
            <PasswordStrengthIndicator strength={strength} />
          )}

          <TextInput
            mode="outlined"
            label="Website URL"
            value={url}
            onChangeText={setUrl}
            keyboardType="url"
            autoCapitalize="none"
            style={styles.input}
          />

          <TextInput
            mode="outlined"
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            style={styles.input}
          />

          {/* Category */}
          <Menu
            visible={categoryMenuVisible}
            onDismiss={() => setCategoryMenuVisible(false)}
            anchor={
              <Button
                mode="outlined"
                onPress={() => setCategoryMenuVisible(true)}
                style={styles.input}
                icon={selectedCategory?.icon || 'folder'}
              >
                {selectedCategory?.name || 'Select Category'}
              </Button>
            }
          >
            <Menu.Item
              onPress={() => {
                setCategoryId(null);
                setCategoryMenuVisible(false);
              }}
              title="No Category"
            />
            <Divider />
            {categories.map(category => (
              <Menu.Item
                key={category.id}
                onPress={() => {
                  setCategoryId(category.id);
                  setCategoryMenuVisible(false);
                }}
                title={category.name}
                leadingIcon={category.icon}
              />
            ))}
          </Menu>

          {/* Tags */}
          <Divider style={styles.divider} />
          <Text variant="labelLarge" style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>
            Tags
          </Text>
          <View style={styles.tagsContainer}>
            {selectedTags.map(tag => (
              <Chip
                key={tag.id}
                onClose={() => handleRemoveTag(tag.id)}
                style={[styles.tag, { backgroundColor: tag.color }]}
                textStyle={{ color: '#fff' }}
              >
                {tag.name}
              </Chip>
            ))}
            <Chip
              icon="plus"
              onPress={() => setShowTagMenu(true)}
              style={styles.addTagChip}
            >
              Add Tag
            </Chip>
          </View>

          {showTagMenu && (
            <View style={styles.addTagRow}>
              <TextInput
                mode="outlined"
                label="Tag name"
                value={newTagName}
                onChangeText={setNewTagName}
                style={styles.tagInput}
                dense
              />
              <Button mode="contained" onPress={handleAddTag} compact>
                Add
              </Button>
              <IconButton icon="close" onPress={() => setShowTagMenu(false)} />
            </View>
          )}

          {/* Custom Fields */}
          <Divider style={styles.divider} />
          <View style={styles.sectionHeader}>
            <Text variant="labelLarge" style={{ color: theme.colors.onSurface }}>
              Custom Fields
            </Text>
            <IconButton
              icon="plus"
              size={20}
              onPress={() => setShowAddField(true)}
            />
          </View>

          {customFields.map(field => (
            <View key={field.id} style={styles.customFieldRow}>
              <View style={styles.customFieldContent}>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {field.fieldName}
                </Text>
                {field.isHidden ? (
                  <SecureInput
                    value={field.fieldValue}
                    onChangeText={() => {}}
                    editable={false}
                  />
                ) : (
                  <Text variant="bodyMedium" style={{ color: theme.colors.onSurface }}>
                    {field.fieldValue}
                  </Text>
                )}
              </View>
              <IconButton
                icon="delete"
                size={20}
                onPress={() => handleDeleteCustomField(field.id)}
              />
            </View>
          ))}

          {showAddField && (
            <View style={styles.addFieldForm}>
              <TextInput
                mode="outlined"
                label="Field Name"
                value={newFieldName}
                onChangeText={setNewFieldName}
                style={styles.input}
                dense
              />
              <TextInput
                mode="outlined"
                label="Field Value"
                value={newFieldValue}
                onChangeText={setNewFieldValue}
                secureTextEntry={newFieldType === 'password'}
                style={styles.input}
                dense
              />
              <View style={styles.fieldTypeRow}>
                {(['text', 'password', 'url', 'email'] as CustomFieldType[]).map(type => (
                  <Chip
                    key={type}
                    selected={newFieldType === type}
                    onPress={() => setNewFieldType(type)}
                    style={styles.typeChip}
                    compact
                  >
                    {type}
                  </Chip>
                ))}
              </View>
              <View style={styles.addFieldActions}>
                <Button onPress={() => setShowAddField(false)}>Cancel</Button>
                <Button mode="contained" onPress={handleAddCustomField}>
                  Add Field
                </Button>
              </View>
            </View>
          )}

          {/* Favorite */}
          <Divider style={styles.divider} />
          <Button
            mode={isFavorite ? 'contained' : 'outlined'}
            icon={isFavorite ? 'star' : 'star-outline'}
            onPress={() => setIsFavorite(!isFavorite)}
            style={styles.input}
          >
            {isFavorite ? 'Favorite' : 'Add to Favorites'}
          </Button>

          {localError && (
            <HelperText type="error" visible style={styles.error}>
              {localError}
            </HelperText>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <Button
          mode="outlined"
          onPress={() => router.back()}
          style={styles.footerButton}
          disabled={isSaving}
        >
          Cancel
        </Button>
        <Button
          mode="contained"
          onPress={handleSave}
          style={[styles.footerButton, styles.saveButton]}
          loading={isSaving}
          disabled={isSaving}
        >
          Save Changes
        </Button>
      </View>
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
    paddingHorizontal: 4,
  },
  title: {
    fontWeight: '600',
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  input: {
    marginBottom: 12,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  passwordInput: {
    flex: 1,
    marginRight: 8,
  },
  generateButton: {
    marginTop: 6,
  },
  divider: {
    marginVertical: 16,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    marginRight: 4,
  },
  addTagChip: {
    borderStyle: 'dashed',
  },
  addTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  tagInput: {
    flex: 1,
  },
  customFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  customFieldContent: {
    flex: 1,
  },
  addFieldForm: {
    padding: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 8,
    marginTop: 8,
  },
  fieldTypeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  typeChip: {
    height: 28,
  },
  addFieldActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  error: {
    marginTop: 8,
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  footerButton: {
    flex: 1,
    borderRadius: 12,
  },
  saveButton: {
    flex: 2,
  },
});
