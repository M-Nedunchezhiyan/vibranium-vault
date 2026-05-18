import { View, StyleSheet, FlatList } from 'react-native';
import { Text, Card, FAB, useTheme, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVaultStore } from '@/stores';
import { EmptyState } from '@/components/ui';
import type { CategoryWithCount } from '@/types';

export default function CategoriesScreen() {
  const theme = useTheme();
  const { categories, isLoading, loadCategories, setSelectedCategory } = useVaultStore();

  const handleCategoryPress = (category: CategoryWithCount) => {
    setSelectedCategory(category.id);
    router.push('/(main)/(tabs)/vault');
  };

  const handleManageCategories = () => {
    router.push('/(main)/category/manage');
  };

  const renderCategory = ({ item }: { item: CategoryWithCount }) => (
    <Card
      style={styles.card}
      onPress={() => handleCategoryPress(item)}
      mode="elevated"
    >
      <Card.Content style={styles.cardContent}>
        <View style={[styles.iconContainer, { backgroundColor: item.color }]}>
          <MaterialCommunityIcons
            name={item.icon as any}
            size={28}
            color="#fff"
          />
        </View>
        <View style={styles.categoryInfo}>
          <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>
            {item.name}
          </Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {item.passwordCount} {item.passwordCount === 1 ? 'password' : 'passwords'}
          </Text>
        </View>
        <IconButton
          icon="chevron-right"
          iconColor={theme.colors.onSurfaceVariant}
          size={24}
        />
      </Card.Content>
    </Card>
  );

  if (categories.length === 0 && !isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
        <EmptyState
          icon="folder-plus"
          title="No categories"
          description="Categories help you organize your passwords"
          actionLabel="Manage Categories"
          onAction={handleManageCategories}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onBackground }]}>
          Categories
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Organize your passwords by type
        </Text>
      </View>

      <FlatList
        data={categories}
        keyExtractor={(item) => item.id}
        renderItem={renderCategory}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onRefresh={loadCategories}
        refreshing={isLoading}
      />

      <FAB
        icon="pencil"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color="#fff"
        onPress={handleManageCategories}
        label="Manage"
      />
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
  listContent: {
    padding: 16,
    paddingTop: 8,
    gap: 8,
  },
  card: {
    marginBottom: 8,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  categoryInfo: {
    flex: 1,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    borderRadius: 16,
  },
});
