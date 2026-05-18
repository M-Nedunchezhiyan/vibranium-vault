import { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, FlatList, Alert } from 'react-native';
import {
  Text,
  FAB,
  Card,
  IconButton,
  useTheme,
  Searchbar,
  Chip,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { identityRepository } from '@/services/database';
import { formatRelativeTime } from '@/utils/formatting';
import type { DecryptedIdentity, IdentityType } from '@/types';

const IDENTITY_ICONS: Record<IdentityType, string> = {
  passport: 'passport',
  drivers_license: 'card-account-details',
  national_id: 'card-account-details-outline',
  social_security: 'shield-account',
  tax_id: 'file-document',
  health_insurance: 'hospital-box',
  membership: 'card-account-details-star',
  other: 'card-text',
};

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

export default function IdentitiesScreen() {
  const theme = useTheme();
  const [identities, setIdentities] = useState<DecryptedIdentity[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadIdentities = useCallback(async () => {
    try {
      const allIdentities = await identityRepository.findAll();
      setIdentities(allIdentities);
    } catch (error) {
      console.error('Failed to load identities:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIdentities();
  }, [loadIdentities]);

  const handleDeleteIdentity = (id: string, name: string) => {
    Alert.alert(
      'Delete Identity',
      `Are you sure you want to delete "${name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await identityRepository.delete(id);
            loadIdentities();
          },
        },
      ]
    );
  };

  const handleToggleFavorite = async (id: string) => {
    await identityRepository.toggleFavorite(id);
    loadIdentities();
  };

  const filteredIdentities = identities.filter(
    (identity) =>
      identity.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (identity.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (identity.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
  );

  const getFullName = (identity: DecryptedIdentity) => {
    const parts = [identity.firstName, identity.middleName, identity.lastName].filter(Boolean);
    return parts.length > 0 ? parts.join(' ') : null;
  };

  const isExpiringSoon = (expiryDate: string | null) => {
    if (!expiryDate) return false;
    const expiry = new Date(expiryDate);
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    return expiry <= thirtyDaysFromNow;
  };

  const isExpired = (expiryDate: string | null) => {
    if (!expiryDate) return false;
    return new Date(expiryDate) < new Date();
  };

  const renderItem = ({ item }: { item: DecryptedIdentity }) => {
    const fullName = getFullName(item);
    const expired = isExpired(item.expiryDate);
    const expiringSoon = isExpiringSoon(item.expiryDate);

    return (
      <Card
        style={styles.card}
        mode="elevated"
        onPress={() => router.push(`/(main)/identities/${item.id}` as any)}
      >
        <Card.Content style={styles.cardContent}>
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons
              name={IDENTITY_ICONS[item.identityType] as any}
              size={32}
              color={theme.colors.primary}
            />
          </View>

          <View style={styles.infoContainer}>
            <View style={styles.titleRow}>
              <Text variant="titleMedium" style={styles.identityName} numberOfLines={1}>
                {item.name}
              </Text>
              {(expired || expiringSoon) && (
                <Chip
                  compact
                  textStyle={{ fontSize: 10 }}
                  style={{
                    backgroundColor: expired ? '#fee2e2' : '#fef3c7',
                  }}
                >
                  {expired ? 'Expired' : 'Expiring'}
                </Chip>
              )}
            </View>

            <Text
              variant="labelMedium"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              {IDENTITY_LABELS[item.identityType]}
            </Text>

            {fullName && (
              <Text
                variant="bodyMedium"
                style={{ color: theme.colors.onSurface, marginTop: 4 }}
              >
                {fullName}
              </Text>
            )}

            {item.documentNumber && (
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}
              >
                ••••{item.documentNumber.slice(-4)}
              </Text>
            )}

            <Text
              variant="labelSmall"
              style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}
            >
              {formatRelativeTime(item.updatedAt)}
            </Text>
          </View>

          <View style={styles.actionsContainer}>
            <IconButton
              icon={item.isFavorite ? 'star' : 'star-outline'}
              iconColor={item.isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
              size={20}
              onPress={() => handleToggleFavorite(item.id)}
            />
            <IconButton
              icon="delete-outline"
              iconColor={theme.colors.error}
              size={20}
              onPress={() => handleDeleteIdentity(item.id, item.name)}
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
        <View style={styles.headerLeft}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={theme.colors.onBackground}
            onPress={() => router.back()}
          />
        </View>
        <Text
          variant="titleLarge"
          style={[styles.title, { color: theme.colors.onBackground }]}
        >
          Identity Documents
        </Text>
        <View style={styles.headerRight} />
      </View>

      <Searchbar
        placeholder="Search identities..."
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
      ) : filteredIdentities.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="card-account-details-outline"
            size={64}
            color={theme.colors.onSurfaceVariant}
          />
          <Text
            variant="titleMedium"
            style={[styles.emptyTitle, { color: theme.colors.onSurface }]}
          >
            No Identities
          </Text>
          <Text
            variant="bodyMedium"
            style={[styles.emptyText, { color: theme.colors.onSurfaceVariant }]}
          >
            Store your IDs, passports, and documents securely
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredIdentities}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => router.push('/(main)/identities/new' as any)}
        color={theme.colors.onPrimary}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  headerLeft: {
    width: 40,
  },
  headerRight: {
    width: 40,
  },
  title: {
    fontWeight: '600',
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
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoContainer: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  identityName: {
    fontWeight: '600',
    flex: 1,
  },
  actionsContainer: {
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
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
  },
});
