import { useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Searchbar, FAB, Chip, useTheme, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useVaultStore, useAuthStore } from '@/stores';
import { useClipboard } from '@/hooks';
import { PasswordList } from '@/components/password';
import type { DecryptedPassword } from '@/types';

export default function VaultScreen() {
  const theme = useTheme();
  const { copy, copiedField, timeout } = useClipboard();
  const lock = useAuthStore((state) => state.lock);

  const {
    passwords,
    categories,
    isLoading,
    searchQuery,
    selectedCategoryId,
    showFavoritesOnly,
    setSearchQuery,
    setSelectedCategory,
    setShowFavoritesOnly,
    toggleFavorite,
    refreshVault,
    getFilteredPasswords,
  } = useVaultStore();

  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  const filteredPasswords = getFilteredPasswords();

  const handlePasswordPress = useCallback((password: DecryptedPassword) => {
    router.push(`/(main)/password/${password.id}`);
  }, []);

  const handleCopyPassword = useCallback(async (password: DecryptedPassword) => {
    await copy(password.password, 'password');
    setSnackbarMessage(`Password copied! Clearing in ${timeout}s`);
    setSnackbarVisible(true);
  }, [copy, timeout]);

  const handleToggleFavorite = useCallback(async (password: DecryptedPassword) => {
    await toggleFavorite(password.id);
  }, [toggleFavorite]);

  const handleAddPassword = useCallback(() => {
    router.push('/(main)/password/new');
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshVault();
    }, [refreshVault])
  );

  const handleCategoryFilter = useCallback((categoryId: string | null) => {
    setSelectedCategory(selectedCategoryId === categoryId ? null : categoryId);
    setShowFavoritesOnly(false);
  }, [selectedCategoryId, setSelectedCategory, setShowFavoritesOnly]);

  const handleFavoritesFilter = useCallback(() => {
    setShowFavoritesOnly(!showFavoritesOnly);
    setSelectedCategory(null);
  }, [showFavoritesOnly, setShowFavoritesOnly, setSelectedCategory]);

  // Determine empty state message based on filters
  let emptyTitle = 'No passwords yet';
  let emptyDescription = 'Add your first password to get started';

  if (searchQuery) {
    emptyTitle = 'No results found';
    emptyDescription = `No passwords match "${searchQuery}"`;
  } else if (showFavoritesOnly) {
    emptyTitle = 'No favorites';
    emptyDescription = 'Star passwords to add them to favorites';
  } else if (selectedCategoryId) {
    const category = categories.find((c) => c.id === selectedCategoryId);
    emptyTitle = `No ${category?.name || ''} passwords`;
    emptyDescription = 'Add passwords to this category';
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Searchbar
          placeholder="Search passwords..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[styles.searchbar, { backgroundColor: theme.colors.surfaceVariant }]}
          inputStyle={{ color: theme.colors.onSurface }}
          iconColor={theme.colors.onSurfaceVariant}
          placeholderTextColor={theme.colors.onSurfaceVariant}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersScroll}
          contentContainerStyle={styles.filters}
        >
          <Chip
            selected={showFavoritesOnly}
            onPress={handleFavoritesFilter}
            style={styles.chip}
            icon="star"
          >
            Favorites
          </Chip>
          {categories.map((category) => (
            <Chip
              key={category.id}
              selected={selectedCategoryId === category.id}
              onPress={() => handleCategoryFilter(category.id)}
              style={styles.chip}
            >
              {category.name}
            </Chip>
          ))}
        </ScrollView>
      </View>

      <PasswordList
        passwords={filteredPasswords}
        categories={categories}
        isLoading={isLoading}
        onRefresh={refreshVault}
        onPasswordPress={handlePasswordPress}
        onCopyPassword={handleCopyPassword}
        onToggleFavorite={handleToggleFavorite}
        onAddPassword={handleAddPassword}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
      />

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color="#fff"
        onPress={handleAddPassword}
      />

      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
        action={{
          label: 'Dismiss',
          onPress: () => setSnackbarVisible(false),
        }}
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
  header: {
    padding: 16,
    paddingBottom: 8,
  },
  searchbar: {
    borderRadius: 12,
    elevation: 0,
  },
  filtersScroll: {
    marginTop: 12,
  },
  filters: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    height: 32,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    borderRadius: 16,
  },
});
