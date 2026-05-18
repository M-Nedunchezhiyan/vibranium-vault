import { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, FlatList, Alert, Modal } from 'react-native';
import {
  Text,
  FAB,
  Card,
  IconButton,
  useTheme,
  Searchbar,
  Portal,
  Dialog,
  TextInput,
  Button,
  ProgressBar,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { totpRepository } from '@/services/database';
import {
  generateTOTPWithTime,
  parseOTPAuthURI,
  isValidBase32Secret,
} from '@/services/totp';
import type { DecryptedTOTPCode } from '@/types';

interface TOTPWithCode extends DecryptedTOTPCode {
  currentCode: string;
  remainingSeconds: number;
}

export default function AuthenticatorScreen() {
  const theme = useTheme();
  const [codes, setCodes] = useState<TOTPWithCode[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [newIssuer, setNewIssuer] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [scanned, setScanned] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [permission, requestPermission] = useCameraPermissions();

  const loadCodes = useCallback(async () => {
    try {
      const totpCodes = await totpRepository.findAll();
      const codesWithTOTP: TOTPWithCode[] = [];

      for (const code of totpCodes) {
        const { code: currentCode, remainingSeconds } = await generateTOTPWithTime(
          code.secret,
          {
            algorithm: code.algorithm,
            digits: code.digits,
            period: code.period,
          }
        );

        codesWithTOTP.push({
          ...code,
          currentCode,
          remainingSeconds,
        });
      }

      setCodes(codesWithTOTP);
    } catch (error) {
      console.error('Failed to load TOTP codes:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load codes on mount
  useEffect(() => {
    loadCodes();
  }, [loadCodes]);

  // Update codes every second using a ref to avoid stale closures
  const codesRef = useRef<TOTPWithCode[]>([]);
  codesRef.current = codes;

  useEffect(() => {
    const updateCodes = async () => {
      const currentCodes = codesRef.current;
      if (currentCodes.length === 0) return;

      const updatedCodes: TOTPWithCode[] = [];

      for (const code of currentCodes) {
        try {
          const { code: currentCode, remainingSeconds } = await generateTOTPWithTime(
            code.secret,
            {
              algorithm: code.algorithm,
              digits: code.digits,
              period: code.period,
            }
          );

          updatedCodes.push({
            ...code,
            currentCode,
            remainingSeconds,
          });
        } catch (error) {
          console.error('Failed to generate TOTP for', code.name, error);
          // Keep old code on error
          updatedCodes.push(code);
        }
      }

      setCodes(updatedCodes);
    };

    // Start interval immediately
    timerRef.current = setInterval(updateCodes, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const handleCopyCode = async (code: string) => {
    await Clipboard.setStringAsync(code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleScanQR = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert(
          'Permission Required',
          'Camera permission is required to scan QR codes.'
        );
        return;
      }
    }
    setScanned(false);
    setShowScanner(true);
  };

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const parsed = parseOTPAuthURI(data);
    if (!parsed) {
      Alert.alert('Invalid QR Code', 'This QR code is not a valid authenticator code.', [
        { text: 'Try Again', onPress: () => setScanned(false) },
        { text: 'Cancel', onPress: () => setShowScanner(false) },
      ]);
      return;
    }

    setShowScanner(false);

    try {
      await totpRepository.create({
        name: parsed.label,
        secret: parsed.secret,
        issuer: parsed.issuer,
        algorithm: parsed.algorithm,
        digits: parsed.digits,
        period: parsed.period,
      });

      Alert.alert('Success', `Added ${parsed.issuer || parsed.label}`);
      loadCodes();
    } catch (error) {
      Alert.alert('Error', 'Failed to add authenticator');
    }
  };

  const handleAddCode = async () => {
    if (!newName.trim()) {
      Alert.alert('Error', 'Name is required');
      return;
    }

    if (!newSecret.trim()) {
      Alert.alert('Error', 'Secret key is required');
      return;
    }

    // Check if it's an otpauth:// URI
    const parsed = parseOTPAuthURI(newSecret.trim());
    if (parsed) {
      setIsAdding(true);
      try {
        await totpRepository.create({
          name: parsed.label || newName.trim(),
          secret: parsed.secret,
          issuer: parsed.issuer || newIssuer.trim() || undefined,
          algorithm: parsed.algorithm,
          digits: parsed.digits,
          period: parsed.period,
        });
        setShowAddDialog(false);
        setNewName('');
        setNewSecret('');
        setNewIssuer('');
        loadCodes();
      } catch (error) {
        Alert.alert('Error', 'Failed to add authenticator');
      } finally {
        setIsAdding(false);
      }
      return;
    }

    // Validate raw secret
    if (!isValidBase32Secret(newSecret.trim())) {
      Alert.alert('Error', 'Invalid secret key. Must be a valid base32 string.');
      return;
    }

    setIsAdding(true);
    try {
      await totpRepository.create({
        name: newName.trim(),
        secret: newSecret.trim().toUpperCase().replace(/\s/g, ''),
        issuer: newIssuer.trim() || undefined,
      });
      setShowAddDialog(false);
      setNewName('');
      setNewSecret('');
      setNewIssuer('');
      loadCodes();
    } catch (error) {
      Alert.alert('Error', 'Failed to add authenticator');
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteCode = (id: string, name: string) => {
    Alert.alert(
      'Delete Authenticator',
      `Are you sure you want to delete "${name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await totpRepository.delete(id);
            loadCodes();
          },
        },
      ]
    );
  };

  const filteredCodes = codes.filter(
    (code) =>
      code.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (code.issuer?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
  );

  const formatCode = (code: string) => {
    const mid = Math.floor(code.length / 2);
    return `${code.slice(0, mid)} ${code.slice(mid)}`;
  };

  const renderItem = ({ item }: { item: TOTPWithCode }) => {
    const progress = item.remainingSeconds / item.period;

    return (
      <Card style={styles.card} mode="elevated">
        <Card.Content style={styles.cardContent}>
          <View style={styles.codeInfo}>
            <View style={styles.issuerRow}>
              <MaterialCommunityIcons
                name="shield-key"
                size={20}
                color={theme.colors.primary}
              />
              <Text
                variant="labelMedium"
                style={[styles.issuer, { color: theme.colors.onSurfaceVariant }]}
              >
                {item.issuer || 'Authenticator'}
              </Text>
            </View>
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurface }}>
              {item.name}
            </Text>
            <Text
              variant="headlineMedium"
              style={[styles.code, { color: theme.colors.primary }]}
              onPress={() => handleCopyCode(item.currentCode)}
            >
              {formatCode(item.currentCode)}
            </Text>
            <ProgressBar
              progress={progress}
              color={progress < 0.2 ? theme.colors.error : theme.colors.primary}
              style={styles.progressBar}
            />
            <Text
              variant="labelSmall"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              {item.remainingSeconds}s remaining
            </Text>
          </View>
          <View style={styles.actions}>
            <IconButton
              icon="content-copy"
              iconColor={theme.colors.primary}
              size={24}
              onPress={() => handleCopyCode(item.currentCode)}
            />
            <IconButton
              icon="delete-outline"
              iconColor={theme.colors.error}
              size={24}
              onPress={() => handleDeleteCode(item.id, item.name)}
            />
          </View>
        </Card.Content>
      </Card>
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      edges={['top']}
    >
      <View style={styles.header}>
        <Text
          variant="headlineSmall"
          style={[styles.title, { color: theme.colors.onBackground }]}
        >
          Authenticator
        </Text>
      </View>

      <Searchbar
        placeholder="Search accounts..."
        value={searchQuery}
        onChangeText={setSearchQuery}
        style={styles.searchBar}
      />

      {isLoading ? (
        <View style={styles.emptyContainer}>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Loading...
          </Text>
        </View>
      ) : filteredCodes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="shield-key-outline"
            size={64}
            color={theme.colors.onSurfaceVariant}
          />
          <Text
            variant="titleMedium"
            style={[styles.emptyTitle, { color: theme.colors.onSurface }]}
          >
            No Authenticators
          </Text>
          <Text
            variant="bodyMedium"
            style={[styles.emptyText, { color: theme.colors.onSurfaceVariant }]}
          >
            Scan a QR code or add manually to get started
          </Text>
          <Button
            mode="contained"
            onPress={handleScanQR}
            icon="qrcode-scan"
            style={{ marginTop: 16 }}
          >
            Scan QR Code
          </Button>
        </View>
      ) : (
        <FlatList
          data={filteredCodes}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB Group */}
      <View style={styles.fabContainer}>
        <FAB
          icon="qrcode-scan"
          style={[styles.fabSecondary, { backgroundColor: theme.colors.secondaryContainer }]}
          onPress={handleScanQR}
          color={theme.colors.onSecondaryContainer}
          size="small"
        />
        <FAB
          icon="plus"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={() => setShowAddDialog(true)}
          color={theme.colors.onPrimary}
        />
      </View>

      {/* QR Scanner Modal */}
      <Modal
        visible={showScanner}
        animationType="slide"
        onRequestClose={() => setShowScanner(false)}
      >
        <View style={styles.scannerContainer}>
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{
              barcodeTypes: ['qr'],
            }}
            onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
          />
          <View style={styles.scannerOverlay}>
            <View style={styles.scannerHeader}>
              <IconButton
                icon="close"
                iconColor="#fff"
                size={28}
                onPress={() => setShowScanner(false)}
              />
              <Text variant="titleMedium" style={styles.scannerTitle}>
                Scan QR Code
              </Text>
              <View style={{ width: 48 }} />
            </View>
            <View style={styles.scannerFrame}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>
            <Text variant="bodyMedium" style={styles.scannerHint}>
              Point camera at the QR code from your authenticator setup
            </Text>
          </View>
        </View>
      </Modal>

      {/* Add Dialog */}
      <Portal>
        <Dialog visible={showAddDialog} onDismiss={() => setShowAddDialog(false)}>
          <Dialog.Title>Add Manually</Dialog.Title>
          <Dialog.Content>
            <Text
              variant="bodySmall"
              style={{ color: theme.colors.onSurfaceVariant, marginBottom: 16 }}
            >
              Enter the secret key from your service, or paste an otpauth:// URI.
            </Text>
            <TextInput
              mode="outlined"
              label="Account Name *"
              value={newName}
              onChangeText={setNewName}
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Secret Key or URI *"
              value={newSecret}
              onChangeText={setNewSecret}
              autoCapitalize="characters"
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Issuer (optional)"
              value={newIssuer}
              onChangeText={setNewIssuer}
              style={styles.input}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onPress={handleAddCode} loading={isAdding} disabled={isAdding}>
              Add
            </Button>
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
    padding: 16,
    paddingBottom: 8,
  },
  title: {
    fontWeight: 'bold',
  },
  searchBar: {
    marginHorizontal: 16,
    marginBottom: 8,
  },
  list: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    marginBottom: 12,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  codeInfo: {
    flex: 1,
  },
  issuerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  issuer: {
    marginLeft: 6,
  },
  code: {
    fontFamily: 'monospace',
    fontWeight: 'bold',
    marginVertical: 8,
    letterSpacing: 4,
  },
  progressBar: {
    height: 3,
    borderRadius: 2,
    marginBottom: 4,
  },
  actions: {
    flexDirection: 'column',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    marginTop: 16,
    fontWeight: '600',
  },
  emptyText: {
    marginTop: 8,
    textAlign: 'center',
  },
  fabContainer: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    alignItems: 'center',
  },
  fabSecondary: {
    marginBottom: 12,
  },
  fab: {},
  input: {
    marginBottom: 12,
  },
  scannerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 60,
  },
  scannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
  },
  scannerTitle: {
    color: '#fff',
    fontWeight: '600',
  },
  scannerFrame: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderColor: '#fff',
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 12,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 12,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 12,
  },
  scannerHint: {
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
