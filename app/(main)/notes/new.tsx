import { useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, useTheme, HelperText, TouchableRipple } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { secureNoteRepository } from '@/services/database';

const NOTE_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
];

export default function NewNoteScreen() {
  const theme = useTheme();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const [isPinned, setIsPinned] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = 'Title is required';
    } else if (title.trim().length < 2) {
      newErrors.title = 'Title must be at least 2 characters';
    }

    if (!content.trim()) {
      newErrors.content = 'Note content is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    setIsLoading(true);
    try {
      await secureNoteRepository.create({
        title: title.trim(),
        content: content.trim(),
        color: color || undefined,
        isPinned,
        isFavorite,
      });

      router.back();
    } catch (error) {
      console.error('Failed to create note:', error);
      setErrors({ general: 'Failed to create note. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.header}>
          <Text variant="headlineSmall" style={[styles.headerTitle, { color: theme.colors.onBackground }]}>
            New Note
          </Text>
          <Button onPress={() => router.back()}>Cancel</Button>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {errors.general && (
            <HelperText type="error" style={styles.generalError}>
              {errors.general}
            </HelperText>
          )}

          {/* Title */}
          <TextInput
            mode="outlined"
            label="Title *"
            placeholder="Note title"
            value={title}
            onChangeText={setTitle}
            error={!!errors.title}
            style={styles.input}
          />
          {errors.title && <HelperText type="error">{errors.title}</HelperText>}

          {/* Content */}
          <TextInput
            mode="outlined"
            label="Content *"
            placeholder="Write your secure note here..."
            value={content}
            onChangeText={setContent}
            multiline
            numberOfLines={10}
            error={!!errors.content}
            style={[styles.input, styles.contentInput]}
          />
          {errors.content && <HelperText type="error">{errors.content}</HelperText>}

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
            <Text variant="labelLarge" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Options
            </Text>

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
            loading={isLoading}
            disabled={isLoading}
            style={styles.saveButton}
            contentStyle={styles.saveButtonContent}
          >
            Save Note
          </Button>
        </View>
      </KeyboardAvoidingView>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontWeight: 'bold',
  },
  content: {
    padding: 16,
    paddingTop: 8,
  },
  generalError: {
    marginBottom: 8,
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
