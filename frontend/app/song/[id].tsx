import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Audio } from 'expo-av';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { useSongStore, Paragraph } from '../../src/store/songStore';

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

// Directory for storing audio files persistently
const AUDIO_DIR = FileSystem.documentDirectory + 'audio/';

// Ensure audio directory exists
const ensureAudioDir = async () => {
  try {
    await FileSystem.makeDirectoryAsync(AUDIO_DIR, { intermediates: true });
  } catch (error) {
    // Directory might already exist, which is fine
    console.log('Audio directory ready');
  }
};

// Helper function to copy file (replacing deprecated copyAsync)
const copyFile = async (fromUri: string, toUri: string) => {
  try {
    // Read file as base64
    const fileContent = await FileSystem.readAsStringAsync(fromUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    // Write file to new location
    await FileSystem.writeAsStringAsync(toUri, fileContent, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return true;
  } catch (error) {
    console.error('Error copying file:', error);
    return false;
  }
};

export default function SongPage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentSong, fetchSong, updateSong, addParagraph, updateParagraph, deleteParagraph } = useSongStore();

  const [menuVisible, setMenuVisible] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [recordingParagraphId, setRecordingParagraphId] = useState<string | null>(null);
  const [playingParagraphId, setPlayingParagraphId] = useState<string | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  
  // Beat player state
  const [beatSound, setBeatSound] = useState<Audio.Sound | null>(null);
  const [beatPlaying, setBeatPlaying] = useState(false);
  const [beatPosition, setBeatPosition] = useState(0);
  const [beatDuration, setBeatDuration] = useState(0);
  
  // Local paragraph content state for smooth typing (BUG 3 FIX)
  const [localParagraphContents, setLocalParagraphContents] = useState<{[key: string]: string}>({});
  // Local paragraph title state for smooth typing (NEW FIX)
  const [localParagraphTitles, setLocalParagraphTitles] = useState<{[key: string]: string}>({});
  const debounceTimers = useRef<{[key: string]: NodeJS.Timeout}>({});
  const titleDebounceTimers = useRef<{[key: string]: NodeJS.Timeout}>({});

  useEffect(() => {
    if (id) {
      fetchSong(id);
    }
    ensureAudioDir();
    return () => {
      if (sound) sound.unloadAsync();
      if (beatSound) beatSound.unloadAsync();
      // Clear all debounce timers
      Object.values(debounceTimers.current).forEach(timer => clearTimeout(timer));
      Object.values(titleDebounceTimers.current).forEach(timer => clearTimeout(timer));
    };
  }, [id]);

  // Initialize local paragraph contents and titles when song loads
  useEffect(() => {
    if (currentSong?.paragraphs) {
      const contents: {[key: string]: string} = {};
      const titles: {[key: string]: string} = {};
      currentSong.paragraphs.forEach(p => {
        // Only update if not already set or if from server (no local edits)
        if (localParagraphContents[p.id] === undefined) {
          contents[p.id] = p.content;
        }
        if (localParagraphTitles[p.id] === undefined) {
          titles[p.id] = p.title;
        }
      });
      if (Object.keys(contents).length > 0) {
        setLocalParagraphContents(prev => ({...prev, ...contents}));
      }
      if (Object.keys(titles).length > 0) {
        setLocalParagraphTitles(prev => ({...prev, ...titles}));
      }
    }
  }, [currentSong?.paragraphs]);

  useEffect(() => {
    if (currentSong?.beatData) {
      loadBeat();
    }
  }, [currentSong?.beatData]);

  const loadBeat = async () => {
    if (!currentSong?.beatData) return;
    try {
      if (beatSound) {
        await beatSound.unloadAsync();
      }
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: currentSong.beatData },
        { shouldPlay: false },
        onBeatStatusUpdate
      );
      setBeatSound(newSound);
    } catch (error) {
      console.error('Error loading beat:', error);
    }
  };

  const onBeatStatusUpdate = (status: any) => {
    if (status.isLoaded) {
      setBeatPosition(status.positionMillis || 0);
      setBeatDuration(status.durationMillis || 0);
      setBeatPlaying(status.isPlaying || false);
    }
  };

  const toggleBeatPlay = async () => {
    if (!beatSound) return;
    try {
      if (beatPlaying) {
        await beatSound.pauseAsync();
      } else {
        await beatSound.playAsync();
      }
    } catch (error) {
      console.error('Error toggling beat:', error);
    }
  };

  const skipBeat = async (seconds: number) => {
    if (!beatSound) return;
    try {
      const newPosition = Math.max(0, Math.min(beatPosition + seconds * 1000, beatDuration));
      await beatSound.setPositionAsync(newPosition);
    } catch (error) {
      console.error('Error skipping beat:', error);
    }
  };

  const pickBeat = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/mpeg', 'audio/wav', 'audio/x-m4a', 'audio/aiff', 'audio/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        
        // Ensure audio directory exists
        await ensureAudioDir();
        
        // Generate unique filename and copy to Documents folder for persistence
        const fileExtension = asset.name?.split('.').pop() || 'mp3';
        const newFileName = `beat_${Date.now()}.${fileExtension}`;
        const newFilePath = AUDIO_DIR + newFileName;
        
        // Copy file to persistent Documents folder using helper function
        const copySuccess = await copyFile(asset.uri, newFilePath);
        
        if (copySuccess) {
          // Save the file URI path
          await updateSong(id!, {
            beatData: newFilePath,
            beatName: asset.name || 'Beat',
          });
        } else {
          Alert.alert('Errore', 'Impossibile copiare il file beat');
        }
      }
    } catch (error) {
      console.error('Error picking beat:', error);
      Alert.alert('Errore', 'Impossibile caricare il beat');
    }
  };

  const removeBeat = async () => {
    if (beatSound) {
      await beatSound.unloadAsync();
      setBeatSound(null);
    }
    await updateSong(id!, { beatData: null, beatName: '' });
  };

  // Recording functions (BUG 2 FIX)
  const startRecording = async (paragraphId: string) => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permesso negato', 'Abbiamo bisogno del permesso per registrare audio.');
        return;
      }

      // Configure audio session for recording and playback
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(newRecording);
      setRecordingParagraphId(paragraphId);
    } catch (error) {
      console.error('Error starting recording:', error);
      Alert.alert('Errore', 'Impossibile avviare la registrazione');
    }
  };

  const stopRecording = async () => {
    if (!recording || !recordingParagraphId) return;
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      
      if (uri) {
        // Ensure audio directory exists
        await ensureAudioDir();
        
        // Copy recording to persistent Documents folder using helper function
        const newFileName = `recording_${recordingParagraphId}_${Date.now()}.m4a`;
        const newFilePath = AUDIO_DIR + newFileName;
        
        const copySuccess = await copyFile(uri, newFilePath);
        
        if (copySuccess) {
          // Save the file URI path
          await updateParagraph(id!, recordingParagraphId, { recordingData: newFilePath });
        } else {
          Alert.alert('Errore', 'Impossibile salvare la registrazione');
        }
      }
      
      // Reset audio mode for playback
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });
      
      setRecording(null);
      setRecordingParagraphId(null);
    } catch (error) {
      console.error('Error stopping recording:', error);
      Alert.alert('Errore', 'Impossibile salvare la registrazione');
      setRecording(null);
      setRecordingParagraphId(null);
    }
  };

  const playRecording = async (paragraph: Paragraph) => {
    if (!paragraph.recordingData) return;
    try {
      if (sound) {
        await sound.unloadAsync();
      }
      
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: paragraph.recordingData },
        { shouldPlay: true },
        (status) => {
          if (status.isLoaded && !status.isPlaying && status.didJustFinish) {
            setPlayingParagraphId(null);
          }
        }
      );
      setSound(newSound);
      setPlayingParagraphId(paragraph.id);
    } catch (error) {
      console.error('Error playing recording:', error);
    }
  };

  const stopPlaying = async () => {
    if (sound) {
      await sound.stopAsync();
      setPlayingParagraphId(null);
    }
  };

  const deleteRecording = async (paragraphId: string) => {
    Alert.alert(
      'Elimina Registrazione',
      'Sei sicuro di voler eliminare questa registrazione?',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: () => updateParagraph(id!, paragraphId, { recordingData: null }),
        },
      ]
    );
  };

  // Paragraph functions (BUG 3 FIX - debounced text updates for smooth typing)
  const handleTextChange = (paragraphId: string, text: string) => {
    // Update local state immediately for responsive UI
    setLocalParagraphContents(prev => ({...prev, [paragraphId]: text}));
    
    // Clear existing debounce timer for this paragraph
    if (debounceTimers.current[paragraphId]) {
      clearTimeout(debounceTimers.current[paragraphId]);
    }
    
    // Check for triple newline to create new paragraph (immediate action)
    if (text.endsWith('\n\n\n')) {
      const cleanText = text.slice(0, -3);
      setLocalParagraphContents(prev => ({...prev, [paragraphId]: cleanText}));
      updateParagraph(id!, paragraphId, { content: cleanText });
      const paragraphCount = currentSong?.paragraphs.length || 0;
      addParagraph(id!, `Verse ${paragraphCount + 1}`);
      return;
    }
    
    // Debounce the API update (500ms delay for smooth typing)
    debounceTimers.current[paragraphId] = setTimeout(() => {
      updateParagraph(id!, paragraphId, { content: text });
    }, 500);
  };
  
  // Handle title change with debouncing (same pattern as content)
  const handleTitleChange = (paragraphId: string, text: string) => {
    // Update local state immediately for responsive UI
    setLocalParagraphTitles(prev => ({...prev, [paragraphId]: text}));
    
    // Clear existing debounce timer for this title
    if (titleDebounceTimers.current[paragraphId]) {
      clearTimeout(titleDebounceTimers.current[paragraphId]);
    }
    
    // Debounce the API update (500ms delay for smooth typing)
    titleDebounceTimers.current[paragraphId] = setTimeout(() => {
      updateParagraph(id!, paragraphId, { title: text });
    }, 500);
  };
  
  // Get paragraph content - use local state if available, otherwise from server
  const getParagraphContent = (paragraphId: string, serverContent: string) => {
    return localParagraphContents[paragraphId] !== undefined 
      ? localParagraphContents[paragraphId] 
      : serverContent;
  };
  
  // Get paragraph title - use local state if available, otherwise from server
  const getParagraphTitle = (paragraphId: string, serverTitle: string) => {
    return localParagraphTitles[paragraphId] !== undefined 
      ? localParagraphTitles[paragraphId] 
      : serverTitle;
  };

  const handleAddParagraph = () => {
    const paragraphCount = currentSong?.paragraphs.length || 0;
    addParagraph(id!, `Verse ${paragraphCount + 1}`);
  };

  const handleDeleteParagraph = (paragraphId: string) => {
    if ((currentSong?.paragraphs.length || 0) <= 1) {
      Alert.alert('Errore', 'Devi avere almeno un paragrafo');
      return;
    }
    Alert.alert(
      'Elimina Paragrafo',
      'Sei sicuro di voler eliminare questo paragrafo?',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: () => deleteParagraph(id!, paragraphId),
        },
      ]
    );
  };

  const toggleFavorite = async () => {
    if (currentSong) {
      await updateSong(id!, { favorite: !currentSong.favorite });
    }
  };

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!currentSong) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Caricamento...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
            <Ionicons name="chevron-back" size={28} color={COLORS.text} />
          </TouchableOpacity>
          <View style={styles.headerTitle}>
            <Text style={styles.title} numberOfLines={1}>
              {currentSong.songName}
            </Text>
            {currentSong.featuring && (
              <Text style={styles.subtitle}>feat. {currentSong.featuring}</Text>
            )}
          </View>
          <TouchableOpacity onPress={toggleFavorite} style={styles.headerBtn}>
            <Ionicons
              name={currentSong.favorite ? 'star' : 'star-outline'}
              size={24}
              color={currentSong.favorite ? COLORS.yellow : COLORS.text}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMenuVisible(true)} style={styles.headerBtn}>
            <Ionicons name="ellipsis-horizontal" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {/* Paragraphs */}
        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {currentSong.paragraphs.map((paragraph, index) => (
            <View key={paragraph.id} style={styles.paragraphCard}>
              <View style={styles.paragraphHeader}>
                <TextInput
                  style={styles.paragraphTitle}
                  value={paragraph.title}
                  onChangeText={(text) =>
                    updateParagraph(id!, paragraph.id, { title: text })
                  }
                  placeholder="Titolo sezione"
                  placeholderTextColor={COLORS.textSecondary}
                />
                <View style={styles.paragraphActions}>
                  {/* Recording button */}
                  {recordingParagraphId === paragraph.id ? (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.recordingBtn]}
                      onPress={stopRecording}
                    >
                      <Ionicons name="stop" size={18} color={COLORS.text} />
                    </TouchableOpacity>
                  ) : paragraph.recordingData ? (
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() =>
                        playingParagraphId === paragraph.id
                          ? stopPlaying()
                          : playRecording(paragraph)
                      }
                      onLongPress={() => deleteRecording(paragraph.id)}
                    >
                      <Ionicons
                        name={playingParagraphId === paragraph.id ? 'pause' : 'play'}
                        size={18}
                        color={COLORS.accent}
                      />
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => startRecording(paragraph.id)}
                    >
                      <Ionicons name="mic" size={18} color={COLORS.textSecondary} />
                    </TouchableOpacity>
                  )}
                  {/* Delete paragraph */}
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => handleDeleteParagraph(paragraph.id)}
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
              <TextInput
                style={styles.paragraphContent}
                value={getParagraphContent(paragraph.id, paragraph.content)}
                onChangeText={(text) => handleTextChange(paragraph.id, text)}
                placeholder="Scrivi il testo qui...\n\n(Triplo invio per nuovo paragrafo)"
                placeholderTextColor={COLORS.textSecondary}
                multiline
                textAlignVertical="top"
              />
            </View>
          ))}

          <TouchableOpacity style={styles.addParagraphBtn} onPress={handleAddParagraph}>
            <Ionicons name="add" size={24} color={COLORS.accent} />
            <Text style={styles.addParagraphText}>Aggiungi Paragrafo</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Beat Player */}
        <View style={styles.beatPlayer}>
          {currentSong.beatData ? (
            <>
              <View style={styles.beatInfo}>
                <Ionicons name="musical-notes" size={20} color={COLORS.accent} />
                <Text style={styles.beatName} numberOfLines={1}>
                  {currentSong.beatName || 'Beat'}
                </Text>
              </View>
              <View style={styles.beatControls}>
                <TouchableOpacity onPress={() => skipBeat(-15)} style={styles.beatBtn}>
                  <Ionicons name="play-back" size={20} color={COLORS.text} />
                  <Text style={styles.skipText}>15</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={toggleBeatPlay} style={styles.beatPlayBtn}>
                  <Ionicons name={beatPlaying ? 'pause' : 'play'} size={24} color={COLORS.text} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => skipBeat(15)} style={styles.beatBtn}>
                  <Ionicons name="play-forward" size={20} color={COLORS.text} />
                  <Text style={styles.skipText}>15</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.beatProgress}>
                <View
                  style={[
                    styles.beatProgressFill,
                    { width: `${beatDuration > 0 ? (beatPosition / beatDuration) * 100 : 0}%` },
                  ]}
                />
              </View>
              <View style={styles.beatTime}>
                <Text style={styles.timeText}>{formatTime(beatPosition)}</Text>
                <Text style={styles.timeText}>{formatTime(beatDuration)}</Text>
              </View>
            </>
          ) : (
            <TouchableOpacity style={styles.addBeatBtn} onPress={pickBeat}>
              <Ionicons name="add-circle-outline" size={24} color={COLORS.accent} />
              <Text style={styles.addBeatText}>Carica Beat</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Menu Modal */}
        <Modal visible={menuVisible} transparent animationType="fade">
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setMenuVisible(false)}
          >
            <View style={styles.menuContent}>
              {currentSong.beatData && (
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    setMenuVisible(false);
                    removeBeat();
                  }}
                >
                  <Ionicons name="trash-outline" size={22} color={COLORS.red} />
                  <Text style={[styles.menuText, { color: COLORS.red }]}>Rimuovi Beat</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => {
                  setMenuVisible(false);
                  pickBeat();
                }}
              >
                <Ionicons name="musical-notes-outline" size={22} color={COLORS.text} />
                <Text style={styles.menuText}>
                  {currentSong.beatData ? 'Cambia Beat' : 'Carica Beat'}
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.text,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.secondary,
  },
  headerBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    marginHorizontal: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  paragraphCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  paragraphHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
  },
  paragraphTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  paragraphActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordingBtn: {
    backgroundColor: COLORS.red,
  },
  paragraphContent: {
    padding: 12,
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 24,
    minHeight: 120,
  },
  addParagraphBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.accent,
    borderStyle: 'dashed',
    gap: 8,
  },
  addParagraphText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.accent,
  },
  beatPlayer: {
    backgroundColor: COLORS.secondary,
    padding: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  beatInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  beatName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  beatControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    marginBottom: 12,
  },
  beatBtn: {
    alignItems: 'center',
  },
  skipText: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  beatPlayBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  beatProgress: {
    height: 4,
    backgroundColor: COLORS.background,
    borderRadius: 2,
    marginBottom: 8,
  },
  beatProgressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 2,
  },
  beatTime: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  addBeatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  addBeatText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.accent,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  menuContent: {
    backgroundColor: COLORS.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    paddingBottom: 32,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  menuText: {
    fontSize: 16,
    color: COLORS.text,
  },
});
