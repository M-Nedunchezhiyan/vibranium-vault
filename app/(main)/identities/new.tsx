import { useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, useTheme, HelperText, SegmentedButtons, Divider } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { identityRepository } from '@/services/database';
import type { IdentityType } from '@/types';

const IDENTITY_TYPES: { value: IdentityType; label: string; icon: string }[] = [
  { value: 'passport', label: 'Passport', icon: 'passport' },
  { value: 'drivers_license', label: "Driver's License", icon: 'card-account-details' },
  { value: 'national_id', label: 'National ID', icon: 'card-account-details-outline' },
  { value: 'social_security', label: 'Social Security', icon: 'shield-account' },
  { value: 'tax_id', label: 'Tax ID', icon: 'file-document' },
  { value: 'health_insurance', label: 'Health Insurance', icon: 'hospital-box' },
  { value: 'membership', label: 'Membership', icon: 'card-account-details-star' },
  { value: 'other', label: 'Other', icon: 'card-text' },
];

export default function NewIdentityScreen() {
  const theme = useTheme();

  // Basic info
  const [name, setName] = useState('');
  const [identityType, setIdentityType] = useState<IdentityType>('passport');

  // Personal info
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [nationality, setNationality] = useState('');

  // Document info
  const [documentNumber, setDocumentNumber] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [issuingCountry, setIssuingCountry] = useState('');

  // Contact
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Address
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');

  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = 'Document name is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const formatDateInput = (text: string, setter: (value: string) => void) => {
    // Allow only numbers and format as YYYY-MM-DD
    const cleaned = text.replace(/\D/g, '').slice(0, 8);
    let formatted = '';
    if (cleaned.length >= 4) {
      formatted = cleaned.slice(0, 4);
      if (cleaned.length >= 6) {
        formatted += '-' + cleaned.slice(4, 6);
        if (cleaned.length > 6) {
          formatted += '-' + cleaned.slice(6, 8);
        }
      } else if (cleaned.length > 4) {
        formatted += '-' + cleaned.slice(4);
      }
    } else {
      formatted = cleaned;
    }
    setter(formatted);
  };

  const handleSave = async () => {
    if (!validate()) return;

    setIsLoading(true);
    try {
      await identityRepository.create({
        name: name.trim(),
        identityType,
        firstName: firstName.trim() || undefined,
        middleName: middleName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        gender: gender.trim() || undefined,
        nationality: nationality.trim() || undefined,
        documentNumber: documentNumber.trim() || undefined,
        issueDate: issueDate || undefined,
        expiryDate: expiryDate || undefined,
        issuingAuthority: issuingAuthority.trim() || undefined,
        issuingCountry: issuingCountry.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        addressLine1: addressLine1.trim() || undefined,
        addressLine2: addressLine2.trim() || undefined,
        city: city.trim() || undefined,
        state: state.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        country: country.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      router.back();
    } catch (error) {
      console.error('Failed to create identity:', error);
      setErrors({ general: 'Failed to save identity. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  const currentType = IDENTITY_TYPES.find((t) => t.value === identityType);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.header}>
          <Text variant="headlineSmall" style={[styles.headerTitle, { color: theme.colors.onBackground }]}>
            Add Identity
          </Text>
          <Button onPress={() => router.back()}>Cancel</Button>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {errors.general && (
            <HelperText type="error" style={styles.generalError}>
              {errors.general}
            </HelperText>
          )}

          {/* Document Type */}
          <View style={styles.section}>
            <Text variant="labelLarge" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Document Type
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.typeSelector}>
                {IDENTITY_TYPES.map((type) => (
                  <Button
                    key={type.value}
                    mode={identityType === type.value ? 'contained' : 'outlined'}
                    onPress={() => setIdentityType(type.value)}
                    style={styles.typeButton}
                    compact
                    icon={() => (
                      <MaterialCommunityIcons
                        name={type.icon as any}
                        size={18}
                        color={identityType === type.value ? theme.colors.onPrimary : theme.colors.primary}
                      />
                    )}
                  >
                    {type.label}
                  </Button>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Document Name */}
          <TextInput
            mode="outlined"
            label="Document Name *"
            placeholder="e.g., My Passport"
            value={name}
            onChangeText={setName}
            error={!!errors.name}
            style={styles.input}
          />
          {errors.name && <HelperText type="error">{errors.name}</HelperText>}

          <Divider style={styles.sectionDivider} />

          {/* Personal Information */}
          <View style={styles.section}>
            <Text variant="titleMedium" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Personal Information
            </Text>

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="First Name"
                  value={firstName}
                  onChangeText={setFirstName}
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Last Name"
                  value={lastName}
                  onChangeText={setLastName}
                />
              </View>
            </View>

            <TextInput
              mode="outlined"
              label="Middle Name"
              value={middleName}
              onChangeText={setMiddleName}
              style={styles.input}
            />

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Date of Birth"
                  placeholder="YYYY-MM-DD"
                  value={dateOfBirth}
                  onChangeText={(text) => formatDateInput(text, setDateOfBirth)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Gender"
                  value={gender}
                  onChangeText={setGender}
                />
              </View>
            </View>

            <TextInput
              mode="outlined"
              label="Nationality"
              value={nationality}
              onChangeText={setNationality}
              style={styles.input}
            />
          </View>

          <Divider style={styles.sectionDivider} />

          {/* Document Details */}
          <View style={styles.section}>
            <Text variant="titleMedium" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Document Details
            </Text>

            <TextInput
              mode="outlined"
              label="Document Number"
              value={documentNumber}
              onChangeText={setDocumentNumber}
              style={styles.input}
            />

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Issue Date"
                  placeholder="YYYY-MM-DD"
                  value={issueDate}
                  onChangeText={(text) => formatDateInput(text, setIssueDate)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Expiry Date"
                  placeholder="YYYY-MM-DD"
                  value={expiryDate}
                  onChangeText={(text) => formatDateInput(text, setExpiryDate)}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <TextInput
              mode="outlined"
              label="Issuing Authority"
              value={issuingAuthority}
              onChangeText={setIssuingAuthority}
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Issuing Country"
              value={issuingCountry}
              onChangeText={setIssuingCountry}
              style={styles.input}
            />
          </View>

          <Divider style={styles.sectionDivider} />

          {/* Contact Information */}
          <View style={styles.section}>
            <Text variant="titleMedium" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Contact Information
            </Text>

            <TextInput
              mode="outlined"
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              style={styles.input}
            />
          </View>

          <Divider style={styles.sectionDivider} />

          {/* Address */}
          <View style={styles.section}>
            <Text variant="titleMedium" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Address
            </Text>

            <TextInput
              mode="outlined"
              label="Address Line 1"
              value={addressLine1}
              onChangeText={setAddressLine1}
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Address Line 2"
              value={addressLine2}
              onChangeText={setAddressLine2}
              style={styles.input}
            />

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="City"
                  value={city}
                  onChangeText={setCity}
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="State/Province"
                  value={state}
                  onChangeText={setState}
                />
              </View>
            </View>

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Postal Code"
                  value={postalCode}
                  onChangeText={setPostalCode}
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Country"
                  value={country}
                  onChangeText={setCountry}
                />
              </View>
            </View>
          </View>

          <Divider style={styles.sectionDivider} />

          {/* Notes */}
          <TextInput
            mode="outlined"
            label="Notes"
            placeholder="Additional notes..."
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            style={styles.input}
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
            Save Identity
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
    paddingBottom: 24,
  },
  generalError: {
    marginBottom: 8,
  },
  section: {
    marginBottom: 8,
  },
  sectionDivider: {
    marginVertical: 16,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
  },
  typeButton: {
    borderRadius: 8,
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
