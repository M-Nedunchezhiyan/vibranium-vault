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
import { secureNoteRepository } from '@/services/database';
import { formatRelativeTime } from '@/utils/formatting';
import type { DecryptedSecureNote } from '@/types';

const NOTE_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
];

export default function SecureNotesScreen() {
  const theme = useTheme();
  const [notes, setNotes] = useState<DecryptedSecureNote[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadNotes = useCallback(async () => {
    try {
      const allNotes = await secureNoteRepository.findAll();
      setNotes(allNotes);
    } catch (error) {
      console.error('Failed to load notes:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleDeleteNote = (id: string, title: string) => {
    Alert.alert(
      'Delete Note',
      `Are you sure you want to delete "${title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await secureNoteRepository.delete(id);
            loadNotes();
          },
        },
      ]
    );
  };

  const handleTogglePin = async (id: string) => {
    await secureNoteRepository.togglePin(id);
    loadNotes();
  };

  const handleToggleFavorite = async (id: string) => {
    await secureNoteRepository.toggleFavorite(id);
    loadNotes();
  };

  const filteredNotes = notes.filter((note) =>
    note.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getPreview = (content: string, maxLength: number = 100) => {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + '...';
  };

  const renderItem = ({ item }: { item: DecryptedSecureNote }) => (
    <Card
      style={[
        styles.card,
        item.color && { borderLeftWidth: 4, borderLeftColor: item.color },
      ]}
      mode="elevated"
      onPress={() => router.push(`/(main)/notes/${item.id}` as any)}
    >
      <Card.Content style={styles.cardContent}>
        <View style={styles.noteHeader}>
          <View style={styles.titleRow}>
            {item.isPinned && (
              <MaterialCommunityIcons
                name="pin"
                size={16}
                color={theme.colors.primary}
                style={{ marginRight: 4 }}
              />
            )}
            <Text variant="titleMedium" style={styles.noteTitle} numberOfLines={1}>
              {item.title}
            </Text>
          </View>
          <View style={styles.noteActions}>
            <IconButton
              icon={item.isFavorite ? 'star' : 'star-outline'}
              iconColor={item.isFavorite ? '#f59e0b' : theme.colors.onSurfaceVariant}
              size={18}
              onPress={() => handleToggleFavorite(item.id)}
            />
            <IconButton
              icon="delete-outline"
              iconColor={theme.colors.error}
              size={18}
              onPress={() => handleDeleteNote(item.id, item.title)}
            />
          </View>
        </View>

        <Text
          variant="bodyMedium"
          style={[styles.notePreview, { color: theme.colors.onSurfaceVariant }]}
          numberOfLines={3}
        >
          {getPreview(item.content)}
        </Text>

        <View style={styles.noteFooter}>
          <Text
            variant="labelSmall"
            style={{ color: theme.colors.onSurfaceVariant }}
          >
            {formatRelativeTime(item.updatedAt)}
          </Text>
          <IconButton
            icon={item.isPinned ? 'pin-off' : 'pin'}
            iconColor={theme.colors.onSurfaceVariant}
            size={16}
            onPress={() => handleTogglePin(item.id)}
          />
        </View>
      </Card.Content>
    </Card>
  );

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
          Secure Notes
        </Text>
        <View style={styles.headerRight} />
      </View>

      <Searchbar
        placeholder="Search notes..."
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
      ) : filteredNotes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="note-text-outline"
            size={64}
            color={theme.colors.onSurfaceVariant}
          />
          <Text
            variant="titleMedium"
            style={[styles.emptyTitle, { color: theme.colors.onSurface }]}
          >
            No Notes
          </Text>
          <Text
            variant="bodyMedium"
            style={[styles.emptyText, { color: theme.colors.onSurfaceVariant }]}
          >
            Create your first secure note
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredNotes}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => router.push('/(main)/notes/new' as any)}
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
    paddingBottom: 8,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  noteTitle: {
    fontWeight: '600',
    flex: 1,
  },
  noteActions: {
    flexDirection: 'row',
  },
  notePreview: {
    marginTop: 8,
    lineHeight: 20,
  },
  noteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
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
