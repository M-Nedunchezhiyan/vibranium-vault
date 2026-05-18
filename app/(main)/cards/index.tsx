import { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, FlatList, Alert } from 'react-native';
import {
  Text,
  FAB,
  Card,
  IconButton,
  useTheme,
  Searchbar,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { creditCardRepository, maskCardNumber } from '@/services/database';
import type { DecryptedCreditCard, CardType } from '@/types';

const CARD_ICONS: Record<CardType, string> = {
  visa: 'credit-card',
  mastercard: 'credit-card',
  amex: 'credit-card',
  discover: 'credit-card',
  diners: 'credit-card',
  jcb: 'credit-card',
  unionpay: 'credit-card',
  other: 'credit-card-outline',
};

const CARD_COLORS: Record<CardType, string> = {
  visa: '#1a1f71',
  mastercard: '#eb001b',
  amex: '#006fcf',
  discover: '#ff6600',
  diners: '#004a97',
  jcb: '#0f4c81',
  unionpay: '#e21836',
  other: '#6b7280',
};

export default function CreditCardsScreen() {
  const theme = useTheme();
  const [cards, setCards] = useState<DecryptedCreditCard[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadCards = useCallback(async () => {
    try {
      const allCards = await creditCardRepository.findAll();
      setCards(allCards);
    } catch (error) {
      console.error('Failed to load cards:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const handleCopyNumber = async (number: string) => {
    await Clipboard.setStringAsync(number.replace(/\s/g, ''));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleDeleteCard = (id: string, name: string) => {
    Alert.alert(
      'Delete Card',
      `Are you sure you want to delete "${name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await creditCardRepository.delete(id);
            loadCards();
          },
        },
      ]
    );
  };

  const handleToggleFavorite = async (id: string) => {
    await creditCardRepository.toggleFavorite(id);
    loadCards();
  };

  const filteredCards = cards.filter(
    (card) =>
      card.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.cardholderName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatExpiry = (month: string, year: string) => {
    return `${month.padStart(2, '0')}/${year.slice(-2)}`;
  };

  const renderItem = ({ item }: { item: DecryptedCreditCard }) => {
    const cardType = item.cardType || 'other';
    const cardColor = item.color || CARD_COLORS[cardType];

    return (
      <Card
        style={[styles.card, { backgroundColor: cardColor }]}
        mode="elevated"
        onPress={() => router.push(`/(main)/cards/${item.id}` as any)}
      >
        <Card.Content style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text variant="titleMedium" style={styles.cardName}>
              {item.name}
            </Text>
            <View style={styles.cardActions}>
              <IconButton
                icon={item.isFavorite ? 'star' : 'star-outline'}
                iconColor={item.isFavorite ? '#f59e0b' : 'rgba(255,255,255,0.7)'}
                size={20}
                onPress={() => handleToggleFavorite(item.id)}
              />
            </View>
          </View>

          <Text
            variant="headlineSmall"
            style={styles.cardNumber}
            onPress={() => handleCopyNumber(item.cardNumber)}
          >
            {maskCardNumber(item.cardNumber)}
          </Text>

          <View style={styles.cardFooter}>
            <View>
              <Text variant="labelSmall" style={styles.cardLabel}>
                CARD HOLDER
              </Text>
              <Text variant="bodyMedium" style={styles.cardValue}>
                {item.cardholderName.toUpperCase()}
              </Text>
            </View>
            <View>
              <Text variant="labelSmall" style={styles.cardLabel}>
                EXPIRES
              </Text>
              <Text variant="bodyMedium" style={styles.cardValue}>
                {formatExpiry(item.expiryMonth, item.expiryYear)}
              </Text>
            </View>
            <View style={styles.cardTypeContainer}>
              <MaterialCommunityIcons
                name={CARD_ICONS[cardType] as any}
                size={32}
                color="rgba(255,255,255,0.9)"
              />
              <Text variant="labelSmall" style={styles.cardTypeLabel}>
                {cardType.toUpperCase()}
              </Text>
            </View>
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
          Credit Cards
        </Text>
        <View style={styles.headerRight} />
      </View>

      <Searchbar
        placeholder="Search cards..."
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
      ) : filteredCards.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="credit-card-outline"
            size={64}
            color={theme.colors.onSurfaceVariant}
          />
          <Text
            variant="titleMedium"
            style={[styles.emptyTitle, { color: theme.colors.onSurface }]}
          >
            No Cards
          </Text>
          <Text
            variant="bodyMedium"
            style={[styles.emptyText, { color: theme.colors.onSurfaceVariant }]}
          >
            Add your first credit card
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredCards}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => router.push('/(main)/cards/new' as any)}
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
    marginBottom: 16,
    borderRadius: 16,
  },
  cardContent: {
    padding: 20,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardName: {
    color: '#fff',
    fontWeight: '600',
  },
  cardActions: {
    flexDirection: 'row',
  },
  cardNumber: {
    color: '#fff',
    fontFamily: 'monospace',
    letterSpacing: 2,
    marginBottom: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  cardLabel: {
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 4,
  },
  cardValue: {
    color: '#fff',
  },
  cardTypeContainer: {
    alignItems: 'center',
  },
  cardTypeLabel: {
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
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
