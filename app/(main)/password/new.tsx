import { useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, useTheme, HelperText, Menu, Divider } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVaultStore } from '@/stores';
import { usePasswordGenerator } from '@/hooks';
import { SecureInput, PasswordStrengthIndicator } from '@/components/ui';
import { validateTitle, validatePassword, validateUrl, validateEmail } from '@/utils/validation';
import { calculatePasswordStrength } from '@/utils/passwordStrength';

export default function NewPasswordScreen() {
  const theme = useTheme();
  const { addPassword, categories, isLoading } = useVaultStore();
  const { generate: generatePassword } = usePasswordGenerator();

  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [showCategoryMenu, setShowCategoryMenu] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const strength = password ? calculatePasswordStrength(password) : null;

  const validate = () => {
    const newErrors: Record<string, string> = {};

    const titleValidation = validateTitle(title);
    if (!titleValidation.isValid) newErrors.title = titleValidation.error!;

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) newErrors.password = passwordValidation.error!;

    if (url) {
      const urlValidation = validateUrl(url);
      if (!urlValidation.isValid) newErrors.url = urlValidation.error!;
    }

    if (email) {
      const emailValidation = validateEmail(email);
      if (!emailValidation.isValid) newErrors.email = emailValidation.error!;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    const id = await addPassword({
      title: title.trim(),
      username: username.trim() || undefined,
      email: email.trim() || undefined,
      password,
      url: url.trim() || undefined,
      notes: notes.trim() || undefined,
      categoryId: categoryId || undefined,
      isFavorite,
    });

    if (id) {
      router.back();
    }
  };

  const handleGeneratePassword = async () => {
    const newPassword = await generatePassword();
    setPassword(newPassword);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.header}>
          <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onBackground }]}>
            Add Password
          </Text>
          <Button onPress={() => router.back()}>Cancel</Button>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Title */}
          <TextInput
            mode="outlined"
            label="Title *"
            placeholder="e.g., Google Account"
            value={title}
            onChangeText={setTitle}
            error={!!errors.title}
            style={styles.input}
          />
          {errors.title && <HelperText type="error">{errors.title}</HelperText>}

          {/* Username */}
          <TextInput
            mode="outlined"
            label="Username"
            placeholder="e.g., johndoe"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            style={styles.input}
          />

          {/* Email */}
          <TextInput
            mode="outlined"
            label="Email"
            placeholder="e.g., john@example.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            error={!!errors.email}
            style={styles.input}
          />
          {errors.email && <HelperText type="error">{errors.email}</HelperText>}

          {/* Password */}
          <View style={styles.passwordRow}>
            <View style={styles.passwordInput}>
              <SecureInput
                value={password}
                onChangeText={setPassword}
                label="Password *"
                placeholder="Enter or generate password"
                error={errors.password}
              />
            </View>
            <Button
              mode="outlined"
              onPress={handleGeneratePassword}
              style={styles.generateButton}
              compact
            >
              Generate
            </Button>
          </View>
          {errors.password && <HelperText type="error">{errors.password}</HelperText>}
          {strength && <PasswordStrengthIndicator strength={strength} showFeedback={false} />}

          {/* URL */}
          <TextInput
            mode="outlined"
            label="Website URL"
            placeholder="e.g., https://google.com"
            value={url}
            onChangeText={setUrl}
            keyboardType="url"
            autoCapitalize="none"
            error={!!errors.url}
            style={styles.input}
          />
          {errors.url && <HelperText type="error">{errors.url}</HelperText>}

          {/* Category */}
          <View style={styles.categorySection}>
            <Menu
              visible={showCategoryMenu}
              onDismiss={() => setShowCategoryMenu(false)}
              anchor={
                <TextInput
                  mode="outlined"
                  label="Category"
                  value={selectedCategory?.name || 'None'}
                  editable={false}
                  right={<TextInput.Icon icon="chevron-down" onPress={() => setShowCategoryMenu(true)} />}
                  style={styles.input}
                  onPressIn={() => setShowCategoryMenu(true)}
                />
              }
            >
              <Menu.Item
                onPress={() => {
                  setCategoryId(null);
                  setShowCategoryMenu(false);
                }}
                title="None"
              />
              <Divider />
              {categories.map((cat) => (
                <Menu.Item
                  key={cat.id}
                  onPress={() => {
                    setCategoryId(cat.id);
                    setShowCategoryMenu(false);
                  }}
                  title={cat.name}
                  leadingIcon={() => (
                    <MaterialCommunityIcons name={cat.icon as any} size={20} color={cat.color} />
                  )}
                />
              ))}
            </Menu>
          </View>

          {/* Notes */}
          <TextInput
            mode="outlined"
            label="Notes"
            placeholder="Additional notes..."
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            style={[styles.input, styles.notesInput]}
          />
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
            Save Password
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
  title: {
    fontWeight: 'bold',
  },
  content: {
    padding: 16,
    paddingTop: 8,
    gap: 4,
  },
  input: {
    marginBottom: 8,
  },
  passwordRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  passwordInput: {
    flex: 1,
  },
  generateButton: {
    marginTop: 8,
    borderRadius: 8,
  },
  categorySection: {
    marginBottom: 8,
  },
  notesInput: {
    minHeight: 100,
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
