import { useState } from 'react';
import { View, StyleSheet, FlatList, Alert } from 'react-native';
import { Text, FAB, useTheme, IconButton, TextInput, Button, Portal, Dialog } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVaultStore } from '@/stores';
import { CATEGORY_ICONS, CATEGORY_COLORS } from '@/constants/categories';
import type { CategoryWithCount } from '@/types';

export default function ManageCategoriesScreen() {
  const theme = useTheme();
  const { categories, addCategory, updateCategory, deleteCategory, isLoading } = useVaultStore();

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryWithCount | null>(null);
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState<string>(CATEGORY_ICONS[0]);
  const [selectedColor, setSelectedColor] = useState<string>(CATEGORY_COLORS[0]);

  const resetForm = () => {
    setName('');
    setSelectedIcon(CATEGORY_ICONS[0]);
    setSelectedColor(CATEGORY_COLORS[0]);
    setEditingCategory(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setShowAddDialog(true);
  };

  const handleOpenEdit = (category: CategoryWithCount) => {
    setEditingCategory(category);
    setName(category.name);
    setSelectedIcon(category.icon);
    setSelectedColor(category.color);
    setShowAddDialog(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a category name');
      return;
    }

    if (editingCategory) {
      await updateCategory(editingCategory.id, name.trim(), selectedIcon, selectedColor);
    } else {
      await addCategory(name.trim(), selectedIcon, selectedColor);
    }

    setShowAddDialog(false);
    resetForm();
  };

  const handleDelete = (category: CategoryWithCount) => {
    if (category.isDefault) {
      Alert.alert('Cannot Delete', 'Default categories cannot be deleted');
      return;
    }

    Alert.alert(
      'Delete Category',
      `Are you sure you want to delete "${category.name}"? ${category.passwordCount} password(s) will be uncategorized.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteCategory(category.id),
        },
      ]
    );
  };

  const renderCategory = ({ item }: { item: CategoryWithCount }) => (
    <View style={[styles.categoryItem, { backgroundColor: theme.colors.surface }]}>
      <View style={[styles.categoryIcon, { backgroundColor: item.color }]}>
        <MaterialCommunityIcons name={item.icon as any} size={24} color="#fff" />
      </View>
      <View style={styles.categoryInfo}>
        <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>
          {item.name}
        </Text>
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {item.passwordCount} passwords {item.isDefault ? '• Default' : ''}
        </Text>
      </View>
      <IconButton
        icon="pencil"
        onPress={() => handleOpenEdit(item)}
        disabled={item.isDefault}
      />
      <IconButton
        icon="delete"
        iconColor={theme.colors.error}
        onPress={() => handleDelete(item)}
        disabled={item.isDefault}
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Text variant="titleLarge" style={[styles.title, { color: theme.colors.onBackground }]}>
          Manage Categories
        </Text>
        <View style={{ width: 48 }} />
      </View>

      <FlatList
        data={categories}
        keyExtractor={(item) => item.id}
        renderItem={renderCategory}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color="#fff"
        onPress={handleOpenAdd}
      />

      {/* Add/Edit Dialog */}
      <Portal>
        <Dialog visible={showAddDialog} onDismiss={() => setShowAddDialog(false)}>
          <Dialog.Title>
            {editingCategory ? 'Edit Category' : 'Add Category'}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              mode="outlined"
              label="Name"
              value={name}
              onChangeText={setName}
              style={styles.dialogInput}
            />

            <Text variant="labelMedium" style={styles.sectionLabel}>
              Icon
            </Text>
            <View style={styles.iconGrid}>
              {CATEGORY_ICONS.slice(0, 12).map((icon) => (
                <IconButton
                  key={icon}
                  icon={icon}
                  mode={selectedIcon === icon ? 'contained' : 'outlined'}
                  onPress={() => setSelectedIcon(icon)}
                  size={24}
                  style={[
                    styles.iconOption,
                    selectedIcon === icon && { backgroundColor: selectedColor },
                  ]}
                  iconColor={selectedIcon === icon ? '#fff' : theme.colors.onSurfaceVariant}
                />
              ))}
            </View>

            <Text variant="labelMedium" style={styles.sectionLabel}>
              Color
            </Text>
            <View style={styles.colorGrid}>
              {CATEGORY_COLORS.map((color) => (
                <IconButton
                  key={color}
                  icon={selectedColor === color ? 'check' : 'circle'}
                  onPress={() => setSelectedColor(color)}
                  size={24}
                  style={[styles.colorOption, { backgroundColor: color }]}
                  iconColor="#fff"
                />
              ))}
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onPress={handleSave} loading={isLoading}>
              {editingCategory ? 'Save' : 'Add'}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  title: {
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  separator: {
    height: 8,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
  },
  categoryIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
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
  dialogInput: {
    marginBottom: 16,
  },
  sectionLabel: {
    marginBottom: 8,
    marginTop: 8,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  iconOption: {
    margin: 2,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  colorOption: {
    margin: 2,
    borderRadius: 20,
  },
});
