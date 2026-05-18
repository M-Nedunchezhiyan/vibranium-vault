import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Text, TextInput, Button, useTheme, IconButton, Divider, Snackbar, List, Chip } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { identityRepository } from '@/services/database';
import { formatDateTime } from '@/utils/formatting';
import { ConfirmDialog } from '@/components/ui';
import type { DecryptedIdentity, IdentityType } from '@/types';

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

const IDENTITY_LABELS: Record<IdentityType, string> = {
  passport: 'Passport',
  drivers_license: "Driver's License",
  national_id: 'National ID',
  social_security: 'Social Security',
  tax_id: 'Tax ID',
  health_insurance: 'Health Insurance',
  membership: 'Membership',
  other: 'Other',
};

export default function IdentityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();

  const [identity, setIdentity] = useState<DecryptedIdentity | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [showDocumentNumber, setShowDocumentNumber] = useState(false);

  // Edit form state
  const [formData, setFormData] = useState({
    name: '',
    identityType: 'passport' as IdentityType,
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: '',
    nationality: '',
    documentNumber: '',
    issueDate: '',
    expiryDate: '',
    issuingAuthority: '',
    issuingCountry: '',
    email: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: '',
    notes: '',
  });

  useEffect(() => {
    loadIdentity();
  }, [id]);

  const loadIdentity = async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const fetched = await identityRepository.findById(id);
      if (fetched) {
        setIdentity(fetched);
        populateForm(fetched);
      }
    } catch (error) {
      console.error('Failed to load identity:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const populateForm = (i: DecryptedIdentity) => {
    setFormData({
      name: i.name,
      identityType: i.identityType,
      firstName: i.firstName || '',
      middleName: i.middleName || '',
      lastName: i.lastName || '',
      dateOfBirth: i.dateOfBirth || '',
      gender: i.gender || '',
      nationality: i.nationality || '',
      documentNumber: i.documentNumber || '',
      issueDate: i.issueDate || '',
      expiryDate: i.expiryDate || '',
      issuingAuthority: i.issuingAuthority || '',
      issuingCountry: i.issuingCountry || '',
      email: i.email || '',
      phone: i.phone || '',
      addressLine1: i.addressLine1 || '',
      addressLine2: i.addressLine2 || '',
      city: i.city || '',
      state: i.state || '',
      postalCode: i.postalCode || '',
      country: i.country || '',
      notes: i.notes || '',
    });
  };

  const updateForm = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleCopy = async (value: string, label: string) => {
    await Clipboard.setStringAsync(value);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSnackbarMessage(`${label} copied`);
    setSnackbarVisible(true);
  };

  const formatDateInput = (text: string): string => {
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
    return formatted;
  };

  const handleSave = async () => {
    if (!identity || !formData.name.trim()) {
      Alert.alert('Error', 'Document name is required');
      return;
    }

    setIsSaving(true);
    try {
      await identityRepository.update(identity.id, {
        name: formData.name.trim(),
        identityType: formData.identityType,
        firstName: formData.firstName.trim() || undefined,
        middleName: formData.middleName.trim() || undefined,
        lastName: formData.lastName.trim() || undefined,
        dateOfBirth: formData.dateOfBirth || undefined,
        gender: formData.gender.trim() || undefined,
        nationality: formData.nationality.trim() || undefined,
        documentNumber: formData.documentNumber.trim() || undefined,
        issueDate: formData.issueDate || undefined,
        expiryDate: formData.expiryDate || undefined,
        issuingAuthority: formData.issuingAuthority.trim() || undefined,
        issuingCountry: formData.issuingCountry.trim() || undefined,
        email: formData.email.trim() || undefined,
        phone: formData.phone.trim() || undefined,
        addressLine1: formData.addressLine1.trim() || undefined,
        addressLine2: formData.addressLine2.trim() || undefined,
        city: formData.city.trim() || undefined,
        state: formData.state.trim() || undefined,
        postalCode: formData.postalCode.trim() || undefined,
        country: formData.country.trim() || undefined,
        notes: formData.notes.trim() || undefined,
      });
      await loadIdentity();
      setIsEditing(false);
      setSnackbarMessage('Identity updated');
      setSnackbarVisible(true);
    } catch (error) {
      console.error('Failed to update identity:', error);
      Alert.alert('Error', 'Failed to update identity');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!identity) return;
    await identityRepository.toggleFavorite(identity.id);
    await loadIdentity();
  };

  const handleDelete = async () => {
    if (!identity) return;
    try {
      await identityRepository.delete(identity.id);
      setShowDeleteDialog(false);
      router.back();
    } catch (error) {
      console.error('Failed to delete identity:', error);
      Alert.alert('Error', 'Failed to delete identity');
    }
  };

  const handleCancelEdit = () => {
    if (identity) {
      populateForm(identity);
    }
    setIsEditing(false);
  };

  const isExpired = (date: string | null) => {
    if (!date) return false;
    return new Date(date) < new Date();
  };

  const isExpiringSoon = (date: string | null) => {
    if (!date) return false;
    const expiry = new Date(date);
    const thirtyDays = new Date();
    thirtyDays.setDate(thirtyDays.getDate() + 30);
    return expiry <= thirtyDays && expiry > new Date();
  };

  const getTypeInfo = (type: IdentityType) => {
    return IDENTITY_TYPES.find((t) => t.value === type) || IDENTITY_TYPES[7];
  };

  const getFullName = () => {
    if (!identity) return null;
    const parts = [identity.firstName, identity.middleName, identity.lastName].filter(Boolean);
    return parts.length > 0 ? parts.join(' ') : null;
  };

  const getFullAddress = () => {
    if (!identity) return null;
    const parts = [
      identity.addressLine1,
      identity.addressLine2,
      [identity.city, identity.state, identity.postalCode].filter(Boolean).join(', '),
      identity.country,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join('\n') : null;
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

  if (!identity) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.notFound}>
          <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Identity not found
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
              Edit Identity
            </Text>
            <Button onPress={handleCancelEdit}>Cancel</Button>
          </View>

          <ScrollView contentContainerStyle={styles.editContent} keyboardShouldPersistTaps="handled">
            <TextInput
              mode="outlined"
              label="Document Name"
              value={formData.name}
              onChangeText={(text) => updateForm('name', text)}
              style={styles.input}
            />

            <Divider style={styles.sectionDivider} />

            <Text variant="titleMedium" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Personal Information
            </Text>

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="First Name"
                  value={formData.firstName}
                  onChangeText={(text) => updateForm('firstName', text)}
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Last Name"
                  value={formData.lastName}
                  onChangeText={(text) => updateForm('lastName', text)}
                />
              </View>
            </View>

            <TextInput
              mode="outlined"
              label="Middle Name"
              value={formData.middleName}
              onChangeText={(text) => updateForm('middleName', text)}
              style={styles.input}
            />

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Date of Birth"
                  placeholder="YYYY-MM-DD"
                  value={formData.dateOfBirth}
                  onChangeText={(text) => updateForm('dateOfBirth', formatDateInput(text))}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Gender"
                  value={formData.gender}
                  onChangeText={(text) => updateForm('gender', text)}
                />
              </View>
            </View>

            <Divider style={styles.sectionDivider} />

            <Text variant="titleMedium" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Document Details
            </Text>

            <TextInput
              mode="outlined"
              label="Document Number"
              value={formData.documentNumber}
              onChangeText={(text) => updateForm('documentNumber', text)}
              style={styles.input}
            />

            <View style={styles.row}>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Issue Date"
                  placeholder="YYYY-MM-DD"
                  value={formData.issueDate}
                  onChangeText={(text) => updateForm('issueDate', formatDateInput(text))}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfInput}>
                <TextInput
                  mode="outlined"
                  label="Expiry Date"
                  placeholder="YYYY-MM-DD"
                  value={formData.expiryDate}
                  onChangeText={(text) => updateForm('expiryDate', formatDateInput(text))}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <TextInput
              mode="outlined"
              label="Issuing Authority"
              value={formData.issuingAuthority}
              onChangeText={(text) => updateForm('issuingAuthority', text)}
              style={styles.input}
            />

            <Divider style={styles.sectionDivider} />

            <Text variant="titleMedium" style={{ color: theme.colors.onSurface, marginBottom: 12 }}>
              Contact & Address
            </Text>

            <TextInput
              mode="outlined"
              label="Email"
              value={formData.email}
              onChangeText={(text) => updateForm('email', text)}
              keyboardType="email-address"
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Phone"
              value={formData.phone}
              onChangeText={(text) => updateForm('phone', text)}
              keyboardType="phone-pad"
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Address Line 1"
              value={formData.addressLine1}
              onChangeText={(text) => updateForm('addressLine1', text)}
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="City"
              value={formData.city}
              onChangeText={(text) => updateForm('city', text)}
              style={styles.input}
            />

            <Divider style={styles.sectionDivider} />

            <TextInput
              mode="outlined"
              label="Notes"
              value={formData.notes}
              onChangeText={(text) => updateForm('notes', text)}
              multiline
              numberOfLines={3}
              style={styles.input}
            />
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

  const typeInfo = getTypeInfo(identity.identityType);
  const fullName = getFullName();
  const fullAddress = getFullAddress();
  const expired = isExpired(identity.expiryDate);
  const expiringSoon = isExpiringSoon(identity.expiryDate);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => router.back()} />
        <View style={styles.headerActions}>
          <IconButton
            icon={identity.isFavorite ? 'star' : 'star-outline'}
            iconColor={identity.isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
            onPress={handleToggleFavorite}
          />
          <IconButton icon="pencil" onPress={() => setIsEditing(true)} />
          <IconButton
            icon="delete"
            iconColor={theme.colors.error}
            onPress={() => setShowDeleteDialog(true)}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.viewContent}>
        {/* Header */}
        <View style={styles.identityHeader}>
          <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryContainer }]}>
            <MaterialCommunityIcons
              name={typeInfo.icon as any}
              size={40}
              color={theme.colors.primary}
            />
          </View>
          <Text variant="headlineMedium" style={{ color: theme.colors.onBackground, fontWeight: '600' }}>
            {identity.name}
          </Text>
          <View style={styles.chipRow}>
            <Chip compact icon={() => (
              <MaterialCommunityIcons name={typeInfo.icon as any} size={14} color={theme.colors.primary} />
            )}>
              {typeInfo.label}
            </Chip>
            {(expired || expiringSoon) && (
              <Chip
                compact
                style={{ backgroundColor: expired ? '#fee2e2' : '#fef3c7' }}
                textStyle={{ color: expired ? '#991b1b' : '#92400e' }}
              >
                {expired ? 'Expired' : 'Expiring Soon'}
              </Chip>
            )}
          </View>
        </View>

        <Divider style={styles.divider} />

        {/* Personal Info */}
        {fullName && (
          <View style={styles.section}>
            <Text variant="titleSmall" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
              Personal Information
            </Text>

            <FieldItem
              icon="account"
              label="Full Name"
              value={fullName}
              onCopy={() => handleCopy(fullName, 'Name')}
              theme={theme}
            />

            {identity.dateOfBirth && (
              <FieldItem
                icon="cake-variant"
                label="Date of Birth"
                value={identity.dateOfBirth}
                onCopy={() => handleCopy(identity.dateOfBirth!, 'Date of birth')}
                theme={theme}
              />
            )}

            {identity.gender && (
              <FieldItem
                icon="human"
                label="Gender"
                value={identity.gender}
                theme={theme}
              />
            )}

            {identity.nationality && (
              <FieldItem
                icon="flag"
                label="Nationality"
                value={identity.nationality}
                onCopy={() => handleCopy(identity.nationality!, 'Nationality')}
                theme={theme}
              />
            )}
          </View>
        )}

        {/* Document Details */}
        {identity.documentNumber && (
          <View style={styles.section}>
            <Divider style={styles.divider} />
            <Text variant="titleSmall" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
              Document Details
            </Text>

            <View style={styles.field}>
              <View style={styles.fieldIcon}>
                <MaterialCommunityIcons name="identifier" size={24} color={theme.colors.primary} />
              </View>
              <View style={styles.fieldContent}>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Document Number
                </Text>
                <Text variant="bodyLarge" style={{ color: theme.colors.onSurface, fontFamily: 'monospace' }}>
                  {showDocumentNumber ? identity.documentNumber : '••••••' + identity.documentNumber.slice(-4)}
                </Text>
              </View>
              <IconButton
                icon={showDocumentNumber ? 'eye-off' : 'eye'}
                size={20}
                onPress={() => setShowDocumentNumber(!showDocumentNumber)}
              />
              <IconButton
                icon="content-copy"
                size={20}
                onPress={() => handleCopy(identity.documentNumber!, 'Document number')}
              />
            </View>

            {identity.issueDate && (
              <FieldItem
                icon="calendar-start"
                label="Issue Date"
                value={identity.issueDate}
                theme={theme}
              />
            )}

            {identity.expiryDate && (
              <FieldItem
                icon="calendar-end"
                label="Expiry Date"
                value={identity.expiryDate}
                theme={theme}
                warning={expired || expiringSoon}
              />
            )}

            {identity.issuingAuthority && (
              <FieldItem
                icon="domain"
                label="Issuing Authority"
                value={identity.issuingAuthority}
                onCopy={() => handleCopy(identity.issuingAuthority!, 'Authority')}
                theme={theme}
              />
            )}

            {identity.issuingCountry && (
              <FieldItem
                icon="earth"
                label="Issuing Country"
                value={identity.issuingCountry}
                theme={theme}
              />
            )}
          </View>
        )}

        {/* Contact */}
        {(identity.email || identity.phone) && (
          <View style={styles.section}>
            <Divider style={styles.divider} />
            <Text variant="titleSmall" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
              Contact Information
            </Text>

            {identity.email && (
              <FieldItem
                icon="email"
                label="Email"
                value={identity.email}
                onCopy={() => handleCopy(identity.email!, 'Email')}
                theme={theme}
              />
            )}

            {identity.phone && (
              <FieldItem
                icon="phone"
                label="Phone"
                value={identity.phone}
                onCopy={() => handleCopy(identity.phone!, 'Phone')}
                theme={theme}
              />
            )}
          </View>
        )}

        {/* Address */}
        {fullAddress && (
          <View style={styles.section}>
            <Divider style={styles.divider} />
            <Text variant="titleSmall" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
              Address
            </Text>

            <FieldItem
              icon="map-marker"
              label="Address"
              value={fullAddress}
              onCopy={() => handleCopy(fullAddress, 'Address')}
              theme={theme}
              multiline
            />
          </View>
        )}

        {/* Notes */}
        {identity.notes && (
          <View style={styles.section}>
            <Divider style={styles.divider} />
            <View style={styles.notesSection}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Notes
              </Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurface, marginTop: 4 }}>
                {identity.notes}
              </Text>
            </View>
          </View>
        )}

        <Divider style={styles.divider} />

        {/* Metadata */}
        <View style={styles.metadata}>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Created: {formatDateTime(identity.createdAt)}
          </Text>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Modified: {formatDateTime(identity.updatedAt)}
          </Text>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={showDeleteDialog}
        title="Delete Identity"
        message={`Are you sure you want to delete "${identity.name}"? This action cannot be undone.`}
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

function FieldItem({
  icon,
  label,
  value,
  onCopy,
  theme,
  warning,
  multiline,
}: {
  icon: string;
  label: string;
  value: string;
  onCopy?: () => void;
  theme: any;
  warning?: boolean;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldIcon}>
        <MaterialCommunityIcons
          name={icon as any}
          size={24}
          color={warning ? theme.colors.error : theme.colors.primary}
        />
      </View>
      <View style={styles.fieldContent}>
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {label}
        </Text>
        <Text
          variant="bodyLarge"
          style={[
            { color: warning ? theme.colors.error : theme.colors.onSurface },
            multiline && { lineHeight: 22 },
          ]}
        >
          {value}
        </Text>
      </View>
      {onCopy && <IconButton icon="content-copy" size={20} onPress={onCopy} />}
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
    paddingBottom: 32,
  },
  editContent: {
    padding: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },
  identityHeader: {
    alignItems: 'center',
    gap: 8,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  divider: {
    marginVertical: 16,
  },
  section: {},
  sectionTitle: {
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionDivider: {
    marginVertical: 16,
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
