import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSongStore } from '../src/store/songStore';

const COLORS = {
  background: '#262626',
  secondary: '#1f1f1f',
  accent: '#ff4d66',
  text: '#ffffff',
  textSecondary: '#888888',
  yellow: '#ffcc00',
};

export default function FavoritesPage() {
  const router = useRouter();
  const { songs, fetchSongs, updateSong, loading } = useSongStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchSongs();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchSongs();
    setRefreshing(false);
  }, []);

  const favoriteSongs = songs.filter((song) => song.favorite);

  const filteredSongs = favoriteSongs.filter(
    (song) =>
      song.songName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      song.featuring.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSongPress = (song: any) => {
    if (song.locked) {
      Alert.alert('Canzone Bloccata', 'Questa canzone è bloccata. Vai alla homepage per sbloccarla.');
      return;
    }
    router.push(`/song/${song.id}`);
  };

  const removeFavorite = async (songId: string) => {
    await updateSong(songId, { favorite: false });
  };

  const removeBeat = async (songId: string) => {
    Alert.alert(
      'Rimuovi Beat',
      'Sei sicuro di voler rimuovere il beat da questa canzone?',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Rimuovi',
          style: 'destructive',
          onPress: () => updateSong(songId, { beatData: null, beatName: '' }),
        },
      ]
    );
  };

  const renderSongItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.songCard}
      onPress={() => handleSongPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.songContent}>
        <View style={styles.songImageContainer}>
          {item.imageData ? (
            <Image source={{ uri: item.imageData }} style={styles.songImage} />
          ) : (
            <View style={[styles.songImage, styles.songImagePlaceholder]}>
              <Ionicons name="musical-notes" size={24} color={COLORS.textSecondary} />
            </View>
          )}
        </View>
        <View style={styles.songInfo}>
          <Text style={styles.songName} numberOfLines={1}>
            {item.songName}
          </Text>
          {item.featuring ? (
            <Text style={styles.featuring} numberOfLines={1}>
              feat. {item.featuring}
            </Text>
          ) : null}
          {item.beatName ? (
            <View style={styles.beatBadge}>
              <Ionicons name="musical-notes" size={12} color={COLORS.accent} />
              <Text style={styles.beatBadgeText}>{item.beatName}</Text>
            </View>
          ) : null}
        </View>
        {item.locked && (
          <Ionicons name="lock-closed" size={18} color={COLORS.accent} />
        )}
      </View>
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => removeFavorite(item.id)}
        >
          <Ionicons name="star-outline" size={16} color={COLORS.yellow} />
          <Text style={styles.actionBtnText}>Rimuovi</Text>
        </TouchableOpacity>
        {item.beatData && (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: '#ff3b3033' }]}
            onPress={() => removeBeat(item.id)}
          >
            <Ionicons name="musical-notes-outline" size={16} color="#ff3b30" />
            <Text style={[styles.actionBtnText, { color: '#ff3b30' }]}>Rimuovi Beat</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Preferiti</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={COLORS.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cerca nei preferiti..."
          placeholderTextColor={COLORS.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={filteredSongs}
        renderItem={renderSongItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="star-outline" size={64} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>
              {searchQuery ? 'Nessuna canzone trovata' : 'Nessun preferito ancora'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery
                ? 'Prova un\'altra ricerca'
                : 'Aggiungi canzoni ai preferiti dalla pagina della canzone'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondary,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    height: 48,
    color: COLORS.text,
    fontSize: 16,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  songCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
  },
  songContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  songImageContainer: {
    position: 'relative',
  },
  songImage: {
    width: 56,
    height: 56,
    borderRadius: 12,
  },
  songImagePlaceholder: {
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  songInfo: {
    flex: 1,
    marginLeft: 12,
  },
  songName: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
  featuring: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  beatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
    alignSelf: 'flex-start',
    gap: 4,
  },
  beatBadgeText: {
    fontSize: 11,
    color: COLORS.accent,
  },
  actionButtons: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.yellow,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
