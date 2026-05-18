import React from 'react';
import { FlatList, StyleSheet, RefreshControl, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import { PasswordCard } from './PasswordCard';
import { EmptyState } from '@/components/ui';
import type { DecryptedPassword, CategoryWithCount } from '@/types';

interface PasswordListProps {
  passwords: DecryptedPassword[];
  categories: CategoryWithCount[];
  isLoading: boolean;
  onRefresh: () => void;
  onPasswordPress: (password: DecryptedPassword) => void;
  onCopyPassword: (password: DecryptedPassword) => void;
  onToggleFavorite: (password: DecryptedPassword) => void;
  onAddPassword: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function PasswordList({
  passwords,
  categories,
  isLoading,
  onRefresh,
  onPasswordPress,
  onCopyPassword,
  onToggleFavorite,
  onAddPassword,
  emptyTitle = 'No passwords yet',
  emptyDescription = 'Add your first password to get started',
}: PasswordListProps) {
  const theme = useTheme();

  const getCategoryForPassword = (password: DecryptedPassword) => {
    return categories.find((c) => c.id === password.categoryId);
  };

  if (passwords.length === 0 && !isLoading) {
    return (
      <EmptyState
        icon="key-plus"
        title={emptyTitle}
        description={emptyDescription}
        actionLabel="Add Password"
        onAction={onAddPassword}
      />
    );
  }

  return (
    <FlatList
      data={passwords}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <PasswordCard
          password={item}
          category={getCategoryForPassword(item)}
          onPress={() => onPasswordPress(item)}
          onCopyPassword={() => onCopyPassword(item)}
          onToggleFavorite={() => onToggleFavorite(item)}
        />
      )}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={onRefresh}
          colors={[theme.colors.primary]}
          tintColor={theme.colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingVertical: 8,
    flexGrow: 1,
  },
  separator: {
    height: 4,
  },
});
