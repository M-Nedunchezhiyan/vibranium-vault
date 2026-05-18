import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Text, TextInput, Button, useTheme, IconButton, Divider, TouchableRipple, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { secureNoteRepository } from '@/services/database';
import { formatDateTime } from '@/utils/formatting';
import { ConfirmDialog } from '@/components/ui';
import type { DecryptedSecureNote } from '@/types';

const NOTE_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
];

export default function NoteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();

  const [note, setNote] = useState<DecryptedSecureNote | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Edit form state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const [isPinned, setIsPinned] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    loadNote();
  }, [id]);

  const loadNote = async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const fetchedNote = await secureNoteRepository.findById(id);
      if (fetchedNote) {
        setNote(fetchedNote);
        setTitle(fetchedNote.title);
        setContent(fetchedNote.content);
        setColor(fetchedNote.color);
        setIsPinned(fetchedNote.isPinned);
        setIsFavorite(fetchedNote.isFavorite);
      }
    } catch (error) {
      console.error('Failed to load note:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyContent = async () => {
    if (!note) return;
    await Clipboard.setStringAsync(note.content);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSnackbarMessage('Content copied to clipboard');
    setSnackbarVisible(true);
  };

  const handleSave = async () => {
    if (!note || !title.trim() || !content.trim()) {
      Alert.alert('Error', 'Title and content are required');
      return;
    }

    setIsSaving(true);
    try {
      await secureNoteRepository.update(note.id, {
        title: title.trim(),
        content: content.trim(),
        color: color || undefined,
        isPinned,
        isFavorite,
      });
      await loadNote();
      setIsEditing(false);
      setSnackbarMessage('Note updated successfully');
      setSnackbarVisible(true);
    } catch (error) {
      console.error('Failed to update note:', error);
      Alert.alert('Error', 'Failed to update note');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePin = async () => {
    if (!note) return;
    await secureNoteRepository.togglePin(note.id);
    await loadNote();
  };

  const handleToggleFavorite = async () => {
    if (!note) return;
    await secureNoteRepository.toggleFavorite(note.id);
    await loadNote();
  };

  const handleDelete = async () => {
    if (!note) return;
    try {
      await secureNoteRepository.delete(note.id);
      setShowDeleteDialog(false);
      router.back();
    } catch (error) {
      console.error('Failed to delete note:', error);
      Alert.alert('Error', 'Failed to delete note');
    }
  };

  const handleCancelEdit = () => {
    if (note) {
      setTitle(note.title);
      setContent(note.content);
      setColor(note.color);
      setIsPinned(note.isPinned);
      setIsFavorite(note.isFavorite);
    }
    setIsEditing(false);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.loadingContainer}>
          <Text>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!note) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.notFound}>
          <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Note not found
          </Text>
          <Button onPress={() => router.back()}>Go Back</Button>
        </View>
      </SafeAreaView>
    );
  }

  if (isEditing) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <View style={styles.header}>
            <Text variant="headlineSmall" style={[styles.headerTitle, { color: theme.colors.onBackground }]}>
              Edit Note
            </Text>
            <Button onPress={handleCancelEdit}>Cancel</Button>
          </View>

          <ScrollView contentContainerStyle={styles.editContent} keyboardShouldPersistTaps="handled">
            <TextInput
              mode="outlined"
              label="Title"
              value={title}
              onChangeText={setTitle}
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Content"
              value={content}
              onChangeText={setContent}
              multiline
              numberOfLines={10}
              style={[styles.input, styles.contentInput]}
            />

            {/* Color Picker */}
            <View style={styles.section}>
              <Text variant="labelLarge" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
                Color Label
              </Text>
              <View style={styles.colorPicker}>
                <TouchableRipple
                  onPress={() => setColor(null)}
                  style={[
                    styles.colorOption,
                    { borderColor: !color ? theme.colors.primary : 'transparent' },
                    { backgroundColor: theme.colors.surfaceVariant },
                  ]}
                  borderless
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={16}
                    color={theme.colors.onSurfaceVariant}
                  />
                </TouchableRipple>
                {NOTE_COLORS.map((c) => (
                  <TouchableRipple
                    key={c}
                    onPress={() => setColor(c)}
                    style={[
                      styles.colorOption,
                      { backgroundColor: c },
                      { borderColor: color === c ? theme.colors.primary : 'transparent' },
                    ]}
                    borderless
                  >
                    {color === c ? (
                      <MaterialCommunityIcons name="check" size={16} color="#fff" />
                    ) : (
                      <View />
                    )}
                  </TouchableRipple>
                ))}
              </View>
            </View>

            {/* Options */}
            <View style={styles.section}>
              <TouchableRipple
                onPress={() => setIsPinned(!isPinned)}
                style={styles.optionRow}
              >
                <View style={styles.optionContent}>
                  <MaterialCommunityIcons
                    name={isPinned ? 'pin' : 'pin-outline'}
                    size={24}
                    color={isPinned ? theme.colors.primary : theme.colors.onSurfaceVariant}
                  />
                  <Text variant="bodyLarge" style={{ marginLeft: 12, color: theme.colors.onSurface }}>
                    Pin to top
                  </Text>
                  <View style={styles.optionSpacer} />
                  <MaterialCommunityIcons
                    name={isPinned ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={24}
                    color={isPinned ? theme.colors.primary : theme.colors.onSurfaceVariant}
                  />
                </View>
              </TouchableRipple>

              <TouchableRipple
                onPress={() => setIsFavorite(!isFavorite)}
                style={styles.optionRow}
              >
                <View style={styles.optionContent}>
                  <MaterialCommunityIcons
                    name={isFavorite ? 'star' : 'star-outline'}
                    size={24}
                    color={isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
                  />
                  <Text variant="bodyLarge" style={{ marginLeft: 12, color: theme.colors.onSurface }}>
                    Add to favorites
                  </Text>
                  <View style={styles.optionSpacer} />
                  <MaterialCommunityIcons
                    name={isFavorite ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={24}
                    color={isFavorite ? theme.colors.primary : theme.colors.onSurfaceVariant}
                  />
                </View>
              </TouchableRipple>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Button
              mode="contained"
              onPress={handleSave}
              loading={isSaving}
              disabled={isSaving}
              style={styles.saveButton}
              contentStyle={styles.saveButtonContent}
            >
              Save Changes
            </Button>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => router.back()} />
        <View style={styles.headerActions}>
          <IconButton
            icon={note.isPinned ? 'pin' : 'pin-outline'}
            iconColor={note.isPinned ? theme.colors.primary : theme.colors.onSurfaceVariant}
            onPress={handleTogglePin}
          />
          <IconButton
            icon={note.isFavorite ? 'star' : 'star-outline'}
            iconColor={note.isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
            onPress={handleToggleFavorite}
          />
          <IconButton
            icon="pencil"
            onPress={() => setIsEditing(true)}
          />
          <IconButton
            icon="delete"
            iconColor={theme.colors.error}
            onPress={() => setShowDeleteDialog(true)}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.viewContent}>
        {/* Title */}
        <View style={styles.titleSection}>
          {note.color && (
            <View style={[styles.colorIndicator, { backgroundColor: note.color }]} />
          )}
          <Text variant="headlineMedium" style={[styles.noteTitle, { color: theme.colors.onBackground }]}>
            {note.title}
          </Text>
        </View>

        <Divider style={styles.divider} />

        {/* Content */}
        <View style={styles.contentSection}>
          <View style={styles.contentHeader}>
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              Note Content
            </Text>
            <IconButton
              icon="content-copy"
              size={20}
              onPress={handleCopyContent}
            />
          </View>
          <Text
            variant="bodyLarge"
            style={[styles.noteContent, { color: theme.colors.onSurface }]}
            selectable
          >
            {note.content}
          </Text>
        </View>

        <Divider style={styles.divider} />

        {/* Metadata */}
        <View style={styles.metadata}>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Created: {formatDateTime(note.createdAt)}
          </Text>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Modified: {formatDateTime(note.updatedAt)}
          </Text>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={showDeleteDialog}
        title="Delete Note"
        message={`Are you sure you want to delete "${note.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        confirmColor={theme.colors.error}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteDialog(false)}
      />

      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
      >
        {snackbarMessage}
      </Snackbar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notFound: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  headerTitle: {
    fontWeight: 'bold',
    paddingLeft: 12,
  },
  headerActions: {
    flexDirection: 'row',
  },
  viewContent: {
    padding: 16,
  },
  editContent: {
    padding: 16,
    paddingTop: 8,
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  colorIndicator: {
    width: 8,
    height: 40,
    borderRadius: 4,
  },
  noteTitle: {
    fontWeight: '600',
    flex: 1,
  },
  divider: {
    marginVertical: 16,
  },
  contentSection: {
    marginBottom: 8,
  },
  contentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  noteContent: {
    lineHeight: 24,
  },
  metadata: {
    gap: 4,
  },
  input: {
    marginBottom: 8,
  },
  contentInput: {
    minHeight: 200,
  },
  section: {
    marginTop: 16,
  },
  colorPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  optionRow: {
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionSpacer: {
    flex: 1,
  },
  footer: {
    padding: 16,
    paddingBottom: 24,
  },
  saveButton: {
    borderRadius: 12,
  },
  saveButtonContent: {
    paddingVertical: 8,
  },
});
