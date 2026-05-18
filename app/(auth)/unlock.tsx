import { useState, useEffect } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, Button, HelperText, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '@/stores';
import { SecureInput } from '@/components/ui';
import { BiometricButton, type BiometricStatus } from '@/components/ui/BiometricButton';
import { VibraniumLogo } from '@/components/ui/VibraniumLogo';
import { getBiometricTypeName, getBiometricStatus } from '@/services/auth';
import { VIBRANIUM } from '@/constants/theme';

export default function UnlockScreen() {
  const theme = useTheme();
  const {
    unlockWithPassword,
    unlockWithBiometrics,
    isBiometricEnabled,
    isBiometricAvailable,
    isLoading,
    error,
    clearError,
    getLockoutInfo,
  } = useAuthStore();

  const [password, setPassword] = useState('');
  const [biometricName, setBiometricName] = useState('Biometric');
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const [biometricStatus, setBiometricStatus] = useState<BiometricStatus>('idle');

  useEffect(() => {
    async function init() {
      const status = await getBiometricStatus();
      setBiometricName(getBiometricTypeName(status.biometricTypes));

      const lockoutInfo = await getLockoutInfo();
      if (lockoutInfo.isLockedOut) {
        setLockoutRemaining(lockoutInfo.remainingTime);
      }

      if (isBiometricEnabled && !lockoutInfo.isLockedOut) {
        handleBiometricUnlock();
      }
    }

    init();
  }, []);

  // Countdown timer for lockout
  useEffect(() => {
    if (lockoutRemaining > 0) {
      const timer = setInterval(() => {
        setLockoutRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [lockoutRemaining]);

  const handleUnlock = async () => {
    clearError();
    if (!password.trim()) return;

    const result = await unlockWithPassword(password);

    if (result.success) {
      router.replace('/(main)/(tabs)/vault');
    } else {
      const lockoutInfo = await getLockoutInfo();
      if (lockoutInfo.isLockedOut) {
        setLockoutRemaining(lockoutInfo.remainingTime);
      }
    }
  };

  const handleBiometricUnlock = async () => {
    clearError();
    setBiometricStatus('scanning');

    const result = await unlockWithBiometrics();

    if (result.success) {
      setBiometricStatus('success');
      setTimeout(() => router.replace('/(main)/(tabs)/vault'), 400);
    } else {
      setBiometricStatus('error');
      setTimeout(() => setBiometricStatus('idle'), 1200);
    }
  };

  const isLockedOut = lockoutRemaining > 0;
  const canSubmit = password.length > 0 && !isLoading && !isLockedOut;

  const formatLockoutTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const showBiometric = isBiometricEnabled && isBiometricAvailable && !isLockedOut;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>

          {/* Header */}
          <View style={styles.header}>
            <VibraniumLogo size={110} animated />
            <Text style={styles.appName}>VIBRANIUM VAULT</Text>
            <Text style={styles.tagline}>Wakandan-grade protection</Text>
          </View>

          {/* Lockout banner */}
          {isLockedOut && (
            <View style={styles.lockoutBanner}>
              <MaterialCommunityIcons name="lock-clock" size={22} color={VIBRANIUM.error} />
              <View style={styles.lockoutText}>
                <Text style={styles.lockoutTitle}>Too many failed attempts</Text>
                <Text style={styles.lockoutSubtitle}>
                  Vault locked for {formatLockoutTime(lockoutRemaining)}
                </Text>
              </View>
            </View>
          )}

          {/* Biometric button */}
          {showBiometric && (
            <View style={styles.biometricSection}>
              <BiometricButton
                onPress={handleBiometricUnlock}
                label={`Unlock with ${biometricName}`}
                disabled={isLoading}
                status={biometricStatus}
              />
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or enter password</Text>
                <View style={styles.dividerLine} />
              </View>
            </View>
          )}

          {/* Password form */}
          <View style={styles.form}>
            <SecureInput
              value={password}
              onChangeText={setPassword}
              label="Master Password"
              placeholder="Enter your master password"
              disabled={isLockedOut}
              autoFocus={!isBiometricEnabled}
              onSubmitEditing={handleUnlock}
              returnKeyType="done"
            />

            {error && !isLockedOut && (
              <HelperText type="error" visible style={styles.error}>
                {error}
              </HelperText>
            )}

            <Button
              mode="contained"
              onPress={handleUnlock}
              style={styles.unlockButton}
              contentStyle={styles.buttonContent}
              buttonColor={VIBRANIUM.royal}
              loading={isLoading}
              disabled={!canSubmit}
            >
              Unlock Vault
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VIBRANIUM.abyss,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 28,
    justifyContent: 'center',
    gap: 28,
  },

  // Header
  header: {
    alignItems: 'center',
    gap: 8,
  },
  appName: {
    color: VIBRANIUM.silverBright,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 4,
  },
  tagline: {
    color: VIBRANIUM.silverMid,
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },

  // Lockout
  lockoutBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
  },
  lockoutText: { flex: 1 },
  lockoutTitle: {
    color: VIBRANIUM.error,
    fontWeight: '600',
    fontSize: 13,
  },
  lockoutSubtitle: {
    color: VIBRANIUM.error,
    fontSize: 12,
    opacity: 0.8,
  },

  // Biometric
  biometricSection: {
    alignItems: 'center',
    gap: 24,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: VIBRANIUM.chamber,
  },
  dividerText: {
    color: VIBRANIUM.silverDim,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },

  // Form
  form: {
    gap: 12,
  },
  error: {
    marginTop: -4,
  },
  unlockButton: {
    borderRadius: 12,
    marginTop: 4,
  },
  buttonContent: {
    paddingVertical: 8,
  },
});
