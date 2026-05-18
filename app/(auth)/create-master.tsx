import { useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, Button, useTheme, HelperText, MD3Theme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore } from '@/stores';
import { SecureInput, PasswordStrengthIndicator } from '@/components/ui';
import { calculatePasswordStrength } from '@/utils/passwordStrength';
import { validateMasterPassword, validatePasswordMatch } from '@/utils/validation';

export default function CreateMasterScreen() {
  const theme = useTheme();
  const { createMasterPassword, isLoading, error } = useAuthStore();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const strength = calculatePasswordStrength(password);

  const handleCreate = async () => {
    setLocalError(null);

    // Validate password
    const passwordValidation = validateMasterPassword(password);
    if (!passwordValidation.isValid) {
      setLocalError(passwordValidation.error!);
      return;
    }

    // Validate password match
    const matchValidation = validatePasswordMatch(password, confirmPassword);
    if (!matchValidation.isValid) {
      setLocalError(matchValidation.error!);
      return;
    }

    // Create master password
    const result = await createMasterPassword(password);

    if (result.success) {
      router.replace('/(main)/(tabs)/vault');
    }
  };

  const displayError = localError || error;
  const canSubmit = password.length >= 8 && confirmPassword.length > 0 && !isLoading;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onBackground }]}>
              Create Master Password
            </Text>
            <Text variant="bodyMedium" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
              This password will protect all your data. Make it strong and memorable.
            </Text>
          </View>

          <View style={styles.form}>
            <SecureInput
              value={password}
              onChangeText={setPassword}
              label="Master Password"
              placeholder="Enter your master password"
              autoFocus
            />

            {password.length > 0 && (
              <PasswordStrengthIndicator strength={strength} showFeedback />
            )}

            <View style={styles.confirmInput}>
              <SecureInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                label="Confirm Password"
                placeholder="Re-enter your master password"
                onSubmitEditing={handleCreate}
                returnKeyType="done"
              />
            </View>

            {displayError && (
              <HelperText type="error" visible style={styles.error}>
                {displayError}
              </HelperText>
            )}
          </View>

          <View style={styles.requirements}>
            <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
              Password Requirements:
            </Text>
            <View style={styles.requirementsList}>
              <RequirementItem
                met={password.length >= 8}
                text="At least 8 characters"
                theme={theme}
              />
              <RequirementItem
                met={/[A-Z]/.test(password)}
                text="One uppercase letter"
                theme={theme}
              />
              <RequirementItem
                met={/[a-z]/.test(password)}
                text="One lowercase letter"
                theme={theme}
              />
              <RequirementItem
                met={/[0-9]/.test(password)}
                text="One number"
                theme={theme}
              />
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Button
            mode="outlined"
            onPress={() => router.back()}
            style={styles.button}
            disabled={isLoading}
          >
            Back
          </Button>
          <Button
            mode="contained"
            onPress={handleCreate}
            style={[styles.button, styles.primaryButton]}
            loading={isLoading}
            disabled={!canSubmit}
          >
            Create Vault
          </Button>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function RequirementItem({
  met,
  text,
  theme,
}: {
  met: boolean;
  text: string;
  theme: MD3Theme;
}) {
  return (
    <View style={styles.requirement}>
      <Text
        style={{
          color: met ? theme.colors.primary : theme.colors.onSurfaceVariant,
          marginRight: 8,
        }}
      >
        {met ? '✓' : '○'}
      </Text>
      <Text
        variant="bodySmall"
        style={{
          color: met ? theme.colors.onBackground : theme.colors.onSurfaceVariant,
        }}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 24,
  },
  header: {
    marginTop: 16,
    marginBottom: 32,
  },
  title: {
    fontWeight: 'bold',
  },
  subtitle: {
    marginTop: 8,
  },
  form: {
    gap: 8,
  },
  confirmInput: {
    marginTop: 16,
  },
  error: {
    marginTop: 8,
  },
  requirements: {
    marginTop: 32,
  },
  requirementsList: {
    marginTop: 12,
    gap: 8,
  },
  requirement: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footer: {
    flexDirection: 'row',
    padding: 24,
    paddingBottom: 32,
    gap: 12,
  },
  button: {
    flex: 1,
    borderRadius: 12,
  },
  primaryButton: {
    flex: 2,
  },
});
