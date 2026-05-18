import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Text, Button, useTheme, Portal, Dialog, TextInput, ActivityIndicator } from 'react-native-paper';
import QRCode from 'react-native-qrcode-svg';
import { generateQRShareData } from '@/services/share/qrCode';
import type { DecryptedPassword } from '@/types';

interface QRCodeShareProps {
  password: DecryptedPassword;
  visible: boolean;
  onDismiss: () => void;
}

export function QRCodeShare({ password, visible, onDismiss }: QRCodeShareProps) {
  const theme = useTheme();
  const [qrData, setQrData] = useState<string | null>(null);
  const [shareKey, setShareKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [includeNotes, setIncludeNotes] = useState(false);
  const [expirationMinutes, setExpirationMinutes] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (visible) {
      generateQR();
    } else {
      setQrData(null);
      setShareKey(null);
    }
  }, [visible, includeNotes, expirationMinutes]);

  const generateQR = async () => {
    setIsLoading(true);
    try {
      const result = await generateQRShareData(password, {
        includeNotes,
        expirationMinutes,
      });

      if (result) {
        setQrData(result.qrData);
        setShareKey(result.shareKey);
      } else {
        Alert.alert('Error', 'Failed to generate QR code');
      }
    } catch (error) {
      console.error('QR generation error:', error);
      Alert.alert('Error', 'Failed to generate QR code');
    }
    setIsLoading(false);
  };

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>Share via QR Code</Dialog.Title>
        <Dialog.Content>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" />
              <Text variant="bodyMedium" style={{ marginTop: 16 }}>
                Generating QR code...
              </Text>
            </View>
          ) : qrData && shareKey ? (
            <View style={styles.qrContainer}>
              <View style={styles.qrWrapper}>
                <QRCode
                  value={qrData}
                  size={200}
                  backgroundColor="white"
                  color="black"
                />
              </View>

              <Text variant="titleMedium" style={[styles.passwordTitle, { color: theme.colors.onSurface }]}>
                {password.title}
              </Text>

              <View style={styles.keySection}>
                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  Share Key (required to decrypt):
                </Text>
                <View style={[styles.keyContainer, { backgroundColor: theme.colors.surfaceVariant }]}>
                  <Text
                    variant="bodyMedium"
                    style={[styles.keyText, { color: theme.colors.onSurface }]}
                    selectable
                  >
                    {shareKey}
                  </Text>
                </View>
              </View>

              <Text variant="bodySmall" style={[styles.instructions, { color: theme.colors.onSurfaceVariant }]}>
                The recipient needs to:{'\n'}
                1. Scan this QR code with SecureVault{'\n'}
                2. Enter the share key above{'\n'}
                {expirationMinutes && `\nThis QR code expires in ${expirationMinutes} minutes.`}
              </Text>
            </View>
          ) : (
            <Text variant="bodyMedium" style={{ color: theme.colors.error }}>
              Failed to generate QR code
            </Text>
          )}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Close</Button>
          {qrData && (
            <Button onPress={generateQR}>Regenerate</Button>
          )}
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    maxWidth: 400,
    alignSelf: 'center',
    width: '90%',
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 32,
  },
  qrContainer: {
    alignItems: 'center',
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 16,
  },
  passwordTitle: {
    fontWeight: '600',
    marginBottom: 16,
  },
  keySection: {
    width: '100%',
    marginBottom: 16,
  },
  keyContainer: {
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  keyText: {
    fontFamily: 'monospace',
    textAlign: 'center',
  },
  instructions: {
    textAlign: 'center',
    lineHeight: 20,
  },
});
