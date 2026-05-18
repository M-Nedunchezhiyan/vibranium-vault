import { useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, useTheme, HelperText, SegmentedButtons, TouchableRipple } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { creditCardRepository, detectCardType } from '@/services/database';
import type { CardType } from '@/types';

const CARD_COLORS = [
  '#1a1f71', // Visa blue
  '#eb001b', // Mastercard red
  '#006fcf', // Amex blue
  '#ff6600', // Discover orange
  '#6b7280', // Gray
  '#22c55e', // Green
  '#8b5cf6', // Purple
  '#000000', // Black
];

const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

export default function NewCardScreen() {
  const theme = useTheme();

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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [showCvv, setShowCvv] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const detectedCardType = cardNumber.length >= 4 ? detectCardType(cardNumber) : null;

  const formatCardNumberInput = (text: string) => {
    const cleaned = text.replace(/\D/g, '').slice(0, 19);
    const chunks = cleaned.match(/.{1,4}/g) || [];
    return chunks.join(' ');
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = 'Card name is required';
    }

    if (!cardholderName.trim()) {
      newErrors.cardholderName = 'Cardholder name is required';
    }

    const cleanNumber = cardNumber.replace(/\s/g, '');
    if (!cleanNumber) {
      newErrors.cardNumber = 'Card number is required';
    } else if (cleanNumber.length < 13 || cleanNumber.length > 19) {
      newErrors.cardNumber = 'Invalid card number length';
    }

    if (!expiryMonth) {
      newErrors.expiryMonth = 'Month is required';
    }

    if (!expiryYear) {
      newErrors.expiryYear = 'Year is required';
    } else if (expiryYear.length !== 4) {
      newErrors.expiryYear = 'Enter 4-digit year';
    }

    if (!cvv) {
      newErrors.cvv = 'CVV is required';
    } else if (cvv.length < 3 || cvv.length > 4) {
      newErrors.cvv = 'CVV must be 3-4 digits';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    setIsLoading(true);
    try {
      await creditCardRepository.create({
        name: name.trim(),
        cardholderName: cardholderName.trim(),
        cardNumber: cardNumber.replace(/\s/g, ''),
        expiryMonth,
        expiryYear,
        cvv,
        cardType: detectedCardType || undefined,
        billingAddress: billingAddress.trim() || undefined,
        pin: pin || undefined,
        notes: notes.trim() || undefined,
        color: color || undefined,
      });

      router.back();
    } catch (error) {
      console.error('Failed to create card:', error);
      setErrors({ general: 'Failed to save card. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  const getCardTypeIcon = (): string => {
    if (!detectedCardType) return 'credit-card-outline';
    return 'credit-card';
  };

  const getCardTypeLabel = (): string => {
    if (!detectedCardType || detectedCardType === 'other') return '';
    return detectedCardType.charAt(0).toUpperCase() + detectedCardType.slice(1);
  };

  // Generate year options (current year to +20 years)
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 21 }, (_, i) => (currentYear + i).toString());

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.header}>
          <Text variant="headlineSmall" style={[styles.headerTitle, { color: theme.colors.onBackground }]}>
            Add Card
          </Text>
          <Button onPress={() => router.back()}>Cancel</Button>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {errors.general && (
            <HelperText type="error" style={styles.generalError}>
              {errors.general}
            </HelperText>
          )}

          {/* Card Preview */}
          <View style={[styles.cardPreview, { backgroundColor: color || '#1a1f71' }]}>
            <View style={styles.cardPreviewHeader}>
              <Text style={styles.cardPreviewName}>{name || 'Card Name'}</Text>
              {detectedCardType && detectedCardType !== 'other' && (
                <Text style={styles.cardPreviewType}>{getCardTypeLabel()}</Text>
              )}
            </View>
            <Text style={styles.cardPreviewNumber}>
              {cardNumber || '**** **** **** ****'}
            </Text>
            <View style={styles.cardPreviewFooter}>
              <View>
                <Text style={styles.cardPreviewLabel}>CARDHOLDER</Text>
                <Text style={styles.cardPreviewValue}>
                  {cardholderName.toUpperCase() || 'YOUR NAME'}
                </Text>
              </View>
              <View>
                <Text style={styles.cardPreviewLabel}>EXPIRES</Text>
                <Text style={styles.cardPreviewValue}>
                  {expiryMonth || 'MM'}/{expiryYear ? expiryYear.slice(-2) : 'YY'}
                </Text>
              </View>
            </View>
          </View>

          {/* Card Name */}
          <TextInput
            mode="outlined"
            label="Card Name *"
            placeholder="e.g., Personal Visa"
            value={name}
            onChangeText={setName}
            error={!!errors.name}
            style={styles.input}
          />
          {errors.name && <HelperText type="error">{errors.name}</HelperText>}

          {/* Cardholder Name */}
          <TextInput
            mode="outlined"
            label="Cardholder Name *"
            placeholder="Name on card"
            value={cardholderName}
            onChangeText={setCardholderName}
            autoCapitalize="characters"
            error={!!errors.cardholderName}
            style={styles.input}
          />
          {errors.cardholderName && <HelperText type="error">{errors.cardholderName}</HelperText>}

          {/* Card Number */}
          <TextInput
            mode="outlined"
            label="Card Number *"
            placeholder="1234 5678 9012 3456"
            value={cardNumber}
            onChangeText={(text) => setCardNumber(formatCardNumberInput(text))}
            keyboardType="numeric"
            error={!!errors.cardNumber}
            style={styles.input}
            right={
              detectedCardType && (
                <TextInput.Icon
                  icon={getCardTypeIcon()}
                  color={theme.colors.primary}
                />
              )
            }
          />
          {errors.cardNumber && <HelperText type="error">{errors.cardNumber}</HelperText>}

          {/* Expiry Date */}
          <View style={styles.row}>
            <View style={styles.halfInput}>
              <TextInput
                mode="outlined"
                label="Month *"
                placeholder="MM"
                value={expiryMonth}
                onChangeText={(text) => setExpiryMonth(text.replace(/\D/g, '').slice(0, 2))}
                keyboardType="numeric"
                error={!!errors.expiryMonth}
                maxLength={2}
              />
              {errors.expiryMonth && <HelperText type="error">{errors.expiryMonth}</HelperText>}
            </View>
            <View style={styles.halfInput}>
              <TextInput
                mode="outlined"
                label="Year *"
                placeholder="YYYY"
                value={expiryYear}
                onChangeText={(text) => setExpiryYear(text.replace(/\D/g, '').slice(0, 4))}
                keyboardType="numeric"
                error={!!errors.expiryYear}
                maxLength={4}
              />
              {errors.expiryYear && <HelperText type="error">{errors.expiryYear}</HelperText>}
            </View>
          </View>

          {/* CVV */}
          <TextInput
            mode="outlined"
            label="CVV *"
            placeholder="123"
            value={cvv}
            onChangeText={(text) => setCvv(text.replace(/\D/g, '').slice(0, 4))}
            keyboardType="numeric"
            secureTextEntry={!showCvv}
            error={!!errors.cvv}
            style={styles.input}
            maxLength={4}
            right={
              <TextInput.Icon
                icon={showCvv ? 'eye-off' : 'eye'}
                onPress={() => setShowCvv(!showCvv)}
              />
            }
          />
          {errors.cvv && <HelperText type="error">{errors.cvv}</HelperText>}

          {/* PIN (Optional) */}
          <TextInput
            mode="outlined"
            label="PIN (Optional)"
            placeholder="****"
            value={pin}
            onChangeText={(text) => setPin(text.replace(/\D/g, '').slice(0, 6))}
            keyboardType="numeric"
            secureTextEntry={!showPin}
            style={styles.input}
            maxLength={6}
            right={
              <TextInput.Icon
                icon={showPin ? 'eye-off' : 'eye'}
                onPress={() => setShowPin(!showPin)}
              />
            }
          />

          {/* Billing Address (Optional) */}
          <TextInput
            mode="outlined"
            label="Billing Address (Optional)"
            placeholder="Enter billing address"
            value={billingAddress}
            onChangeText={setBillingAddress}
            multiline
            numberOfLines={2}
            style={styles.input}
          />

          {/* Notes (Optional) */}
          <TextInput
            mode="outlined"
            label="Notes (Optional)"
            placeholder="Additional notes..."
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={2}
            style={styles.input}
          />

          {/* Card Color */}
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
            loading={isLoading}
            disabled={isLoading}
            style={styles.saveButton}
            contentStyle={styles.saveButtonContent}
          >
            Save Card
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
  cardPreview: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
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
    textTransform: 'uppercase',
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
