import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  Modal,
  Image,
  RefreshControl,
  Dimensions,
  Platform,
  ActionSheetIOS,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSongStore } from '../src/store/songStore';

const { width } = Dimensions.get('window');
const COLORS = {
  background: '#262626',
  secondary: '#1f1f1f',
  accent: '#ff4d66',
  text: '#ffffff',
  textSecondary: '#888888',
  red: '#ff4d66',
  yellow: '#ffcc00',
  green: '#4cd964',
};

type FilterType = 'all' | 'solo' | 'feat';

export default function HomePage() {
  const router = useRouter();
  const { songs, fetchSongs, updateSong, deleteSong, loading, hasPin, checkPin, verifyPin } = useSongStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const [actionModalVisible, setActionModalVisible] = useState(false);
  const [selectedSong, setSelectedSong] = useState<any>(null);

  useEffect(() => {
    fetchSongs();
    checkPin();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchSongs();
    setRefreshing(false);
  }, []);

  // Filtra le canzoni in base alla ricerca e al filtro selezionato
  const filteredSongs = songs.filter((song) => {
    const matchesSearch = song.songName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      song.featuring.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (!matchesSearch) return false;
    
    switch (filter) {
      case 'solo':
        return !song.featuring || song.featuring.trim() === '';
      case 'feat':
        return song.featuring && song.featuring.trim() !== '';
      default:
        return true;
    }
  });

  const handleSongPress = async (song: any) => {
    if (song.locked) {
      if (!hasPin) {
        Alert.alert('Errore', 'Nessun PIN impostato. Vai alle impostazioni per crearne uno.');
        return;
      }
      setSelectedSongId(song.id);
      setPinInput('');
      setPinModalVisible(true);
    } else {
      router.push(`/song/${song.id}`);
    }
  };

  const handlePinSubmit = async () => {
    if (pinInput.length !== 4) {
      Alert.alert('Errore', 'Il PIN deve essere di 4 cifre');
      return;
    }
    const isValid = await verifyPin(pinInput);
    if (isValid) {
      setPinModalVisible(false);
      setPinInput('');
      if (selectedSongId) {
        router.push(`/song/${selectedSongId}`);
      }
    } else {
      Alert.alert('Errore', 'PIN non valido');
      setPinInput('');
    }
  };

  const cycleStatus = async (songId: string, currentStatus: string) => {
    const statusCycle = { red: 'yellow', yellow: 'green', green: 'red' };
    const newStatus = statusCycle[currentStatus as keyof typeof statusCycle] || 'red';
    await updateSong(songId, { status: newStatus });
  };

  const toggleLock = async (songId: string, currentLocked: boolean) => {
    if (!currentLocked && !hasPin) {
      Alert.alert('Errore', 'Devi prima creare un PIN nelle impostazioni per bloccare le canzoni.');
      return;
    }
    await updateSong(songId, { locked: !currentLocked });
  };

  const handleDelete = async (songId: string) => {
    Alert.alert(
      'Elimina Canzone',
      'Sei sicuro di voler eliminare questa canzone?',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: () => deleteSong(songId),
        },
      ]
    );
  };

  const showActionMenu = (song: any) => {
    setSelectedSong(song);
    
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [
            'Annulla',
            'Modifica',
            song.favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti',
            'Elimina canzone'
          ],
          cancelButtonIndex: 0,
          destructiveButtonIndex: 3,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            router.push(`/edit/${song.id}`);
          } else if (buttonIndex === 2) {
            updateSong(song.id, { favorite: !song.favorite });
          } else if (buttonIndex === 3) {
            handleDelete(song.id);
          }
        }
      );
    } else {
      setActionModalVisible(true);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'red':
        return COLORS.red;
      case 'yellow':
        return COLORS.yellow;
      case 'green':
        return COLORS.green;
      default:
        return COLORS.red;
    }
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
          <View style={[styles.statusDot, { backgroundColor: getStatusColor(item.status) }]} />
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
        </View>
        <View style={styles.songActions}>
          {item.locked && (
            <Ionicons name="lock-closed" size={18} color={COLORS.accent} style={styles.lockIcon} />
          )}
          {item.favorite && (
            <Ionicons name="star" size={18} color={COLORS.yellow} style={styles.lockIcon} />
          )}
        </View>
      </View>
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: getStatusColor(item.status) + '33' }]}
          onPress={() => cycleStatus(item.id, item.status)}
        >
          <View style={[styles.statusIndicator, { backgroundColor: getStatusColor(item.status) }]} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: item.locked ? COLORS.accent + '33' : COLORS.secondary }]}
          onPress={() => toggleLock(item.id, item.locked)}
        >
          <Ionicons name={item.locked ? 'lock-closed' : 'lock-open'} size={16} color={COLORS.text} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => showActionMenu(item)}
        >
          <Ionicons name="ellipsis-horizontal" size={16} color={COLORS.text} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Music Notes</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => router.push('/favorites')} style={styles.headerBtn}>
            <Ionicons name="star" size={24} color={COLORS.yellow} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/settings')} style={styles.headerBtn}>
            <Ionicons name="settings-outline" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={COLORS.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cerca canzoni..."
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

      {/* Filtri */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterBtn, filter === 'all' && styles.filterBtnActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>Tutte</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filter === 'solo' && styles.filterBtnActive]}
          onPress={() => setFilter('solo')}
        >
          <Text style={[styles.filterText, filter === 'solo' && styles.filterTextActive]}>Da solo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filter === 'feat' && styles.filterBtnActive]}
          onPress={() => setFilter('feat')}
        >
          <Text style={[styles.filterText, filter === 'feat' && styles.filterTextActive]}>Feat</Text>
        </TouchableOpacity>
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
            <Ionicons name="musical-notes-outline" size={64} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>
              {searchQuery ? 'Nessuna canzone trovata' : 'Nessuna canzone ancora'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery ? 'Prova un\'altra ricerca' : 'Tocca + per creare la tua prima canzone'}
            </Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={() => router.push('/create')}>
        <Ionicons name="add" size={32} color={COLORS.text} />
      </TouchableOpacity>

      {/* PIN Modal */}
      <Modal visible={pinModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Inserisci PIN</Text>
            <TextInput
              style={styles.pinInput}
              value={pinInput}
              onChangeText={setPinInput}
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry
              placeholder="****"
              placeholderTextColor={COLORS.textSecondary}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => {
                  setPinModalVisible(false);
                  setPinInput('');
                }}
              >
                <Text style={styles.modalBtnText}>Annulla</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.confirmBtn]} onPress={handlePinSubmit}>
                <Text style={styles.modalBtnText}>Conferma</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Action Modal (Android) */}
      <Modal visible={actionModalVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setActionModalVisible(false)}
        >
          <View style={styles.actionMenuContent}>
            <TouchableOpacity
              style={styles.actionMenuItem}
              onPress={() => {
                setActionModalVisible(false);
                if (selectedSong) router.push(`/edit/${selectedSong.id}`);
              }}
            >
              <Ionicons name="create-outline" size={22} color={COLORS.text} />
              <Text style={styles.actionMenuText}>Modifica</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionMenuItem}
              onPress={() => {
                setActionModalVisible(false);
                if (selectedSong) updateSong(selectedSong.id, { favorite: !selectedSong.favorite });
              }}
            >
              <Ionicons name={selectedSong?.favorite ? 'star' : 'star-outline'} size={22} color={COLORS.yellow} />
              <Text style={styles.actionMenuText}>
                {selectedSong?.favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionMenuItem}
              onPress={() => {
                setActionModalVisible(false);
                if (selectedSong) handleDelete(selectedSong.id);
              }}
            >
              <Ionicons name="trash-outline" size={22} color={COLORS.red} />
              <Text style={[styles.actionMenuText, { color: COLORS.red }]}>Elimina canzone</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.text,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  headerBtn: {
    padding: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondary,
    marginHorizontal: 20,
    marginBottom: 12,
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
  filterContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  filterBtn: {
    flex: 1,
    backgroundColor: COLORS.secondary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  filterBtnActive: {
    backgroundColor: COLORS.accent,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.text,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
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
  statusDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.secondary,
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
  songActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lockIcon: {
    marginLeft: 8,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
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
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.secondary,
    borderRadius: 20,
    padding: 24,
    width: width - 48,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 20,
  },
  pinInput: {
    width: '100%',
    height: 56,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 12,
  },
  modalButtons: {
    flexDirection: 'row',
    marginTop: 24,
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: COLORS.background,
  },
  confirmBtn: {
    backgroundColor: COLORS.accent,
  },
  modalBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  actionMenuContent: {
    backgroundColor: COLORS.secondary,
    borderRadius: 16,
    padding: 8,
    width: width - 48,
  },
  actionMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  actionMenuText: {
    fontSize: 16,
    color: COLORS.text,
  },
});
