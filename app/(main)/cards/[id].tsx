import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Text, TextInput, Button, useTheme, IconButton, Divider, TouchableRipple, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { creditCardRepository, maskCardNumber, formatCardNumber, detectCardType } from '@/services/database';
import { formatDateTime } from '@/utils/formatting';
import { ConfirmDialog } from '@/components/ui';
import type { DecryptedCreditCard, CardType } from '@/types';

const CARD_COLORS = [
  '#1a1f71', '#eb001b', '#006fcf', '#ff6600',
  '#6b7280', '#22c55e', '#8b5cf6', '#000000',
];

export default function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();

  const [card, setCard] = useState<DecryptedCreditCard | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Show/hide sensitive data
  const [showNumber, setShowNumber] = useState(false);
  const [showCvv, setShowCvv] = useState(false);
  const [showPin, setShowPin] = useState(false);

  // Edit form state
  const [name, setName] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('');
  const [expiryYear, setExpiryYear] = useState('');
  const [cvv, setCvv] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [pin, setPin] = useState('');
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState<string | null>(null);

  useEffect(() => {
    loadCard();
  }, [id]);

  const loadCard = async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const fetchedCard = await creditCardRepository.findById(id);
      if (fetchedCard) {
        setCard(fetchedCard);
        populateForm(fetchedCard);
      }
    } catch (error) {
      console.error('Failed to load card:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const populateForm = (c: DecryptedCreditCard) => {
    setName(c.name);
    setCardholderName(c.cardholderName);
    setCardNumber(formatCardNumber(c.cardNumber));
    setExpiryMonth(c.expiryMonth);
    setExpiryYear(c.expiryYear);
    setCvv(c.cvv);
    setBillingAddress(c.billingAddress || '');
    setPin(c.pin || '');
    setNotes(c.notes || '');
    setColor(c.color);
  };

  const handleCopy = async (value: string, label: string) => {
    await Clipboard.setStringAsync(value);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSnackbarMessage(`${label} copied`);
    setSnackbarVisible(true);
  };

  const handleSave = async () => {
    if (!card || !name.trim() || !cardholderName.trim() || !cardNumber.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setIsSaving(true);
    try {
      await creditCardRepository.update(card.id, {
        name: name.trim(),
        cardholderName: cardholderName.trim(),
        cardNumber: cardNumber.replace(/\s/g, ''),
        expiryMonth,
        expiryYear,
        cvv,
        cardType: detectCardType(cardNumber),
        billingAddress: billingAddress.trim() || undefined,
        pin: pin || undefined,
        notes: notes.trim() || undefined,
        color: color || undefined,
      });
      await loadCard();
      setIsEditing(false);
      setSnackbarMessage('Card updated successfully');
      setSnackbarVisible(true);
    } catch (error) {
      console.error('Failed to update card:', error);
      Alert.alert('Error', 'Failed to update card');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!card) return;
    await creditCardRepository.toggleFavorite(card.id);
    await loadCard();
  };

  const handleDelete = async () => {
    if (!card) return;
    try {
      await creditCardRepository.delete(card.id);
      setShowDeleteDialog(false);
      router.back();
    } catch (error) {
      console.error('Failed to delete card:', error);
      Alert.alert('Error', 'Failed to delete card');
    }
  };

  const handleCancelEdit = () => {
    if (card) {
      populateForm(card);
    }
    setIsEditing(false);
  };

  const formatCardNumberInput = (text: string) => {
    const cleaned = text.replace(/\D/g, '').slice(0, 19);
    const chunks = cleaned.match(/.{1,4}/g) || [];
    return chunks.join(' ');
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

  if (!card) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.notFound}>
          <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Card not found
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
              Edit Card
            </Text>
            <Button onPress={handleCancelEdit}>Cancel</Button>
          </View>

          <ScrollView contentContainerStyle={styles.editContent} keyboardShouldPersistTaps="handled">
            <TextInput
              mode="outlined"
              label="Card Name"
              value={name}
              onChangeText={setName}
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Cardholder Name"
              value={cardholderName}
              onChangeText={setCardholderName}
              autoCapitalize="characters"
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Card Number"
              value={cardNumber}
              onChangeText={(text) => setCardNumber(formatCardNumberInput(text))}
              keyboardType="numeric"
              style={styles.input}
            />

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Month"
                  value={expiryMonth}
                  onChangeText={(text) => setExpiryMonth(text.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Year"
                  value={expiryYear}
                  onChangeText={(text) => setExpiryYear(text.replace(/\D/g, '').slice(0, 4))}
                  keyboardType="numeric"
                  maxLength={4}
                />
              </View>
            </View>

            <TextInput
              mode="outlined"
              label="CVV"
              value={cvv}
              onChangeText={(text) => setCvv(text.replace(/\D/g, '').slice(0, 4))}
              keyboardType="numeric"
              secureTextEntry
              style={styles.input}
              maxLength={4}
            />

            <TextInput
              mode="outlined"
              label="PIN (Optional)"
              value={pin}
              onChangeText={(text) => setPin(text.replace(/\D/g, '').slice(0, 6))}
              keyboardType="numeric"
              secureTextEntry
              style={styles.input}
              maxLength={6}
            />

            <TextInput
              mode="outlined"
              label="Billing Address"
              value={billingAddress}
              onChangeText={setBillingAddress}
              multiline
              numberOfLines={2}
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Notes"
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={2}
              style={styles.input}
            />

            <View style={styles.section}>
              <Text variant="labelLarge" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
                Card Color
              </Text>
              <View style={styles.colorPicker}>
                {CARD_COLORS.map((c) => (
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
            icon={card.isFavorite ? 'star' : 'star-outline'}
            iconColor={card.isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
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
        {/* Card Preview */}
        <View style={[styles.cardPreview, { backgroundColor: card.color || '#1a1f71' }]}>
          <View style={styles.cardPreviewHeader}>
            <Text style={styles.cardPreviewName}>{card.name}</Text>
            {card.cardType && card.cardType !== 'other' && (
              <Text style={styles.cardPreviewType}>
                {card.cardType.toUpperCase()}
              </Text>
            )}
          </View>
          <TouchableRipple
            onPress={() => setShowNumber(!showNumber)}
            onLongPress={() => handleCopy(card.cardNumber, 'Card number')}
            style={styles.cardNumberTouchable}
          >
            <Text style={styles.cardPreviewNumber}>
              {showNumber ? formatCardNumber(card.cardNumber) : maskCardNumber(card.cardNumber)}
            </Text>
          </TouchableRipple>
          <View style={styles.cardPreviewFooter}>
            <View>
              <Text style={styles.cardPreviewLabel}>CARDHOLDER</Text>
              <Text style={styles.cardPreviewValue}>
                {card.cardholderName.toUpperCase()}
              </Text>
            </View>
            <View>
              <Text style={styles.cardPreviewLabel}>EXPIRES</Text>
              <Text style={styles.cardPreviewValue}>
                {card.expiryMonth.padStart(2, '0')}/{card.expiryYear.slice(-2)}
              </Text>
            </View>
          </View>
        </View>

        <Text variant="labelSmall" style={[styles.hintText, { color: theme.colors.onSurfaceVariant }]}>
          Tap card number to reveal, long press to copy
        </Text>

        <Divider style={styles.divider} />

        {/* Fields */}
        <View style={styles.fields}>
          {/* CVV */}
          <View style={styles.field}>
            <View style={styles.fieldIcon}>
              <MaterialCommunityIcons name="lock" size={24} color={theme.colors.primary} />
            </View>
            <View style={styles.fieldContent}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                CVV
              </Text>
              <Text variant="bodyLarge" style={{ color: theme.colors.onSurface, fontFamily: 'monospace' }}>
                {showCvv ? card.cvv : '***'}
              </Text>
            </View>
            <IconButton
              icon={showCvv ? 'eye-off' : 'eye'}
              size={20}
              onPress={() => setShowCvv(!showCvv)}
            />
            <IconButton
              icon="content-copy"
              size={20}
              onPress={() => handleCopy(card.cvv, 'CVV')}
            />
          </View>

          {/* PIN */}
          {card.pin && (
            <View style={styles.field}>
              <View style={styles.fieldIcon}>
                <MaterialCommunityIcons name="dialpad" size={24} color={theme.colors.primary} />
              </View>
              <View style={styles.fieldContent}>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  PIN
                </Text>
                <Text variant="bodyLarge" style={{ color: theme.colors.onSurface, fontFamily: 'monospace' }}>
                  {showPin ? card.pin : '****'}
                </Text>
              </View>
              <IconButton
                icon={showPin ? 'eye-off' : 'eye'}
                size={20}
                onPress={() => setShowPin(!showPin)}
              />
              <IconButton
                icon="content-copy"
                size={20}
                onPress={() => handleCopy(card.pin!, 'PIN')}
              />
            </View>
          )}

          {/* Billing Address */}
          {card.billingAddress && (
            <View style={styles.field}>
              <View style={styles.fieldIcon}>
                <MaterialCommunityIcons name="map-marker" size={24} color={theme.colors.primary} />
              </View>
              <View style={styles.fieldContent}>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Billing Address
                </Text>
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurface }}>
                  {card.billingAddress}
                </Text>
              </View>
              <IconButton
                icon="content-copy"
                size={20}
                onPress={() => handleCopy(card.billingAddress!, 'Address')}
              />
            </View>
          )}

          {/* Notes */}
          {card.notes && (
            <View style={styles.notesSection}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Notes
              </Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurface, marginTop: 4 }}>
                {card.notes}
              </Text>
            </View>
          )}
        </View>

        <Divider style={styles.divider} />

        {/* Metadata */}
        <View style={styles.metadata}>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Created: {formatDateTime(card.createdAt)}
          </Text>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Modified: {formatDateTime(card.updatedAt)}
          </Text>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={showDeleteDialog}
        title="Delete Card"
        message={`Are you sure you want to delete "${card.name}"? This action cannot be undone.`}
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
  cardPreview: {
    padding: 20,
    borderRadius: 16,
    aspectRatio: 1.6,
    justifyContent: 'space-between',
  },
  cardPreviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardPreviewName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cardPreviewType: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
  },
  cardNumberTouchable: {
    alignSelf: 'flex-start',
    padding: 4,
    borderRadius: 4,
  },
  cardPreviewNumber: {
    color: '#fff',
    fontSize: 22,
    fontFamily: 'monospace',
    letterSpacing: 2,
  },
  cardPreviewFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cardPreviewLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    marginBottom: 4,
  },
  cardPreviewValue: {
    color: '#fff',
    fontSize: 14,
  },
  hintText: {
    textAlign: 'center',
    marginTop: 8,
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
  notesSection: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
    marginTop: 8,
  },
  metadata: {
    gap: 4,
  },
  input: {
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  halfInput: {
    flex: 1,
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
