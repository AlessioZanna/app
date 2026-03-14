import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  ActionSheetIOS,
  Share,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Audio } from 'expo-av';
import * as DocumentPicker from 'expo-document-picker';
import Slider from '@react-native-community/slider';
import { useSongStore, Paragraph } from '../../src/store/songStore';
import { useAudioStore } from '../../src/store/audioStore';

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

export default function SongPage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentSong, fetchSong, updateSong, addParagraph, updateParagraph, deleteParagraph, duplicateParagraph } = useSongStore();
  
  // Global audio store for beat
  const {
    beatSongId,
    beatUri,
    beatName: globalBeatName,
    isPlaying: beatPlaying,
    position: beatPosition,
    duration: beatDuration,
    isLoaded: beatLoaded,
    loadBeat,
    togglePlay: toggleBeatPlay,
    skip: skipBeat,
    seek: seekBeat,
    unload: unloadBeat,
  } = useAudioStore();

  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [recordingParagraphId, setRecordingParagraphId] = useState<string | null>(null);
  const [playingParagraphId, setPlayingParagraphId] = useState<string | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isSeeking, setIsSeeking] = useState(false);
  const [sliderValue, setSliderValue] = useState(0);
  
  // Local state for smooth typing
  const [localParagraphContents, setLocalParagraphContents] = useState<{[key: string]: string}>({});
  const [localParagraphTitles, setLocalParagraphTitles] = useState<{[key: string]: string}>({});
<<<<<<< Updated upstream
  const debounceTimers = useRef<{[key: string]: NodeJS.Timeout}>({});
  const titleDebounceTimers = useRef<{[key: string]: NodeJS.Timeout}>({});
  
  // Refs for focus management
  const contentRefs = useRef<{[key: string]: TextInput | null}>({});
  const titleRefs = useRef<{[key: string]: TextInput | null}>({});
=======
  const debounceTimers = useRef<{[key: string]: number | undefined}>({});
const titleDebounceTimers = useRef<{[key: string]: number | undefined}>({});
>>>>>>> Stashed changes

  useEffect(() => {
    if (id) {
      fetchSong(id);
    }
    return () => {
      if (sound) sound.unloadAsync();
      Object.values(debounceTimers.current).forEach(timer => clearTimeout(timer));
      Object.values(titleDebounceTimers.current).forEach(timer => clearTimeout(timer));
      // NON discarica il beat - lo lasciamo globale per il background playback
    };
  }, [id]);

  useEffect(() => {
    if (currentSong?.paragraphs) {
      const contents: {[key: string]: string} = {};
      const titles: {[key: string]: string} = {};
      currentSong.paragraphs.forEach(p => {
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

  // Carica il beat se la canzone ha un beat e non è già caricato
  useEffect(() => {
    if (currentSong?.beatData && id) {
      // Carica solo se è un beat diverso
      if (beatUri !== currentSong.beatData) {
        loadBeat(
          id,
          currentSong.beatData,
          currentSong.beatName || 'Beat',
          currentSong.songName,
          currentSong.imageData
        );
      }
    }
  }, [currentSong?.beatData, id]);

  // Sincronizza slider con posizione
  useEffect(() => {
    if (!isSeeking) {
      setSliderValue(beatPosition);
    }
  }, [beatPosition, isSeeking]);

  const onSliderSlidingStart = () => {
    setIsSeeking(true);
  };

  const onSliderValueChange = (value: number) => {
    setSliderValue(value);
  };

  const onSliderSlidingComplete = async (value: number) => {
    await seekBeat(value);
    setIsSeeking(false);
  };

  const pickBeat = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/mpeg', 'audio/wav', 'audio/x-m4a', 'audio/aiff', 'audio/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        await updateSong(id!, {
          beatData: asset.uri,
          beatName: asset.name || 'Beat',
        });
        // Carica il nuovo beat
        if (currentSong) {
          await loadBeat(
            id!,
            asset.uri,
            asset.name || 'Beat',
            currentSong.songName,
            currentSong.imageData
          );
        }
      }
    } catch (error) {
      console.error('Error picking beat:', error);
      Alert.alert('Errore', 'Impossibile caricare il beat');
    }
  };

  const removeBeat = async () => {
    await unloadBeat();
    await updateSong(id!, { beatData: null, beatName: '' });
  };

  // Share text function
  const shareText = async () => {
    if (!currentSong) return;
    
    let text = `${currentSong.songName}`;
    if (currentSong.featuring) {
      text += ` (feat. ${currentSong.featuring})`;
    }
    text += '\n\n';
    
    currentSong.paragraphs.forEach(p => {
      text += `[${p.title}]\n`;
      text += `${p.content}\n\n`;
    });
    
    try {
      await Share.share({
        message: text,
        title: currentSong.songName,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  // Show menu with ActionSheetIOS on iOS
  const showMenu = () => {
    if (Platform.OS === 'ios') {
      const options = ['Annulla', 'Condividi testo'];
      if (currentSong?.beatData) {
        options.push('Cambia Beat', 'Rimuovi Beat');
      } else {
        options.push('Carica Beat');
      }
      
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex: 0,
          destructiveButtonIndex: currentSong?.beatData ? 3 : undefined,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            shareText();
          } else if (buttonIndex === 2) {
            pickBeat();
          } else if (buttonIndex === 3 && currentSong?.beatData) {
            removeBeat();
          }
        }
      );
    } else {
      // Android: show alert with options
      Alert.alert(
        'Opzioni',
        '',
        [
          { text: 'Condividi testo', onPress: shareText },
          { text: currentSong?.beatData ? 'Cambia Beat' : 'Carica Beat', onPress: pickBeat },
          ...(currentSong?.beatData ? [{ text: 'Rimuovi Beat', onPress: removeBeat, style: 'destructive' as const }] : []),
          { text: 'Annulla', style: 'cancel' },
        ]
      );
    }
  };

  // Recording functions
  const startRecording = async (paragraphId: string) => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permesso negato', 'Abbiamo bisogno del permesso per registrare audio.');
        return;
      }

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
        await updateParagraph(id!, recordingParagraphId, { recordingData: uri });
      }
      
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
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
      await sound.unloadAsync();
      setSound(null);
      setPlayingParagraphId(null);
    }
  };

  // Fix: delete recording with confirmation - CORRECTED
  const handleRecordingPress = (paragraph: Paragraph) => {
    if (playingParagraphId === paragraph.id) {
      stopPlaying();
    } else {
      playRecording(paragraph);
    }
  };

  const handleRecordingLongPress = (paragraphId: string) => {
    // Ferma la riproduzione se in corso
    if (playingParagraphId === paragraphId) {
      stopPlaying();
    }
    
    Alert.alert(
      'Elimina Registrazione',
      'Sei sicuro di voler eliminare questa registrazione?',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: async () => {
            try {
              // Aggiorna il paragrafo con recordingData = null
              await updateParagraph(id!, paragraphId, { recordingData: null });
              // Forza refresh della canzone
              await fetchSong(id!);
            } catch (error) {
              console.error('Error deleting recording:', error);
              Alert.alert('Errore', 'Impossibile eliminare la registrazione');
            }
          },
        },
      ]
    );
  };

  // Paragraph text handling with debouncing
  const handleTextChange = async (paragraphId: string, text: string) => {
    setLocalParagraphContents(prev => ({...prev, [paragraphId]: text}));
    
    if (debounceTimers.current[paragraphId]) {
      clearTimeout(debounceTimers.current[paragraphId]);
    }
    
    // Triple newline creates new paragraph
    if (text.endsWith('\n\n\n')) {
      const cleanText = text.slice(0, -3);
      setLocalParagraphContents(prev => ({...prev, [paragraphId]: cleanText}));
      await updateParagraph(id!, paragraphId, { content: cleanText });
      const paragraphCount = currentSong?.paragraphs.length || 0;
      const newParagraphId = await addParagraph(id!, `Verse ${paragraphCount + 1}`);
      
      // Focus on new paragraph title after a short delay
      if (newParagraphId) {
        setTimeout(() => {
          titleRefs.current[newParagraphId]?.focus();
        }, 100);
      }
      return;
    }
    
    debounceTimers.current[paragraphId] = setTimeout(() => {
      updateParagraph(id!, paragraphId, { content: text });
    }, 500);
  };
  
  const handleTitleChange = (paragraphId: string, text: string) => {
    setLocalParagraphTitles(prev => ({...prev, [paragraphId]: text}));
    
    if (titleDebounceTimers.current[paragraphId]) {
      clearTimeout(titleDebounceTimers.current[paragraphId]);
    }
    
    titleDebounceTimers.current[paragraphId] = setTimeout(() => {
      updateParagraph(id!, paragraphId, { title: text });
    }, 500);
  };

  // Handle Enter key in title - move focus to content
  const handleTitleSubmit = (paragraphId: string) => {
    contentRefs.current[paragraphId]?.focus();
  };
  
  const getParagraphContent = (paragraphId: string, serverContent: string) => {
    return localParagraphContents[paragraphId] !== undefined 
      ? localParagraphContents[paragraphId] 
      : serverContent;
  };
  
  const getParagraphTitle = (paragraphId: string, serverTitle: string) => {
    return localParagraphTitles[paragraphId] !== undefined 
      ? localParagraphTitles[paragraphId] 
      : serverTitle;
  };

  const handleAddParagraph = async () => {
    const paragraphCount = currentSong?.paragraphs.length || 0;
    const newParagraphId = await addParagraph(id!, `Verse ${paragraphCount + 1}`);
    if (newParagraphId) {
      setTimeout(() => {
        titleRefs.current[newParagraphId]?.focus();
      }, 100);
    }
  };

  const handleDuplicateParagraph = async (paragraphId: string) => {
    await duplicateParagraph(id!, paragraphId);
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

  // Verifica se il beat corrente appartiene a questa canzone
  const isCurrentSongBeat = beatSongId === id && beatLoaded;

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
          <TouchableOpacity onPress={showMenu} style={styles.headerBtn}>
            <Ionicons name="ellipsis-horizontal" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {/* Paragraphs */}
        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {currentSong.paragraphs.map((paragraph) => (
            <View key={paragraph.id} style={styles.paragraphCard}>
              <View style={styles.paragraphHeader}>
                <TextInput
                  ref={(ref) => { titleRefs.current[paragraph.id] = ref; }}
                  style={styles.paragraphTitle}
                  value={getParagraphTitle(paragraph.id, paragraph.title)}
                  onChangeText={(text) => handleTitleChange(paragraph.id, text)}
                  placeholder="Titolo sezione"
                  placeholderTextColor={COLORS.textSecondary}
                  returnKeyType="next"
                  onSubmitEditing={() => handleTitleSubmit(paragraph.id)}
                  blurOnSubmit={false}
                />
                <View style={styles.paragraphActions}>
                  {/* Duplicate button */}
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => handleDuplicateParagraph(paragraph.id)}
                  >
                    <Ionicons name="copy-outline" size={18} color={COLORS.textSecondary} />
                  </TouchableOpacity>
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
                      onPress={() => handleRecordingPress(paragraph)}
                      onLongPress={() => handleRecordingLongPress(paragraph.id)}
                      delayLongPress={500}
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
                ref={(ref) => { contentRefs.current[paragraph.id] = ref; }}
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

        {/* Spotify-style Beat Player */}
        <View style={styles.beatPlayer}>
          {currentSong.beatData ? (
            <>
              <View style={styles.playerRow}>
                {/* Album art */}
                <View style={styles.playerArt}>
                  {currentSong.imageData ? (
                    <Image source={{ uri: currentSong.imageData }} style={styles.playerArtImage} />
                  ) : (
                    <View style={styles.playerArtPlaceholder}>
                      <Ionicons name="musical-notes" size={24} color={COLORS.textSecondary} />
                    </View>
                  )}
                </View>
                
                {/* Song info */}
                <View style={styles.playerInfo}>
                  <Text style={styles.playerTitle} numberOfLines={1}>
                    {currentSong.songName}
                  </Text>
                  <Text style={styles.playerSubtitle} numberOfLines={1}>
                    {currentSong.beatName || 'Beat'}
                  </Text>
                </View>
                
                {/* Controls */}
                <View style={styles.playerControls}>
                  <TouchableOpacity onPress={() => skipBeat(-15)} style={styles.skipBtn}>
                    <Ionicons name="play-back" size={22} color={COLORS.text} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={toggleBeatPlay} style={styles.playBtn}>
                    <Ionicons name={beatPlaying && isCurrentSongBeat ? 'pause' : 'play'} size={28} color={COLORS.text} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => skipBeat(15)} style={styles.skipBtn}>
                    <Ionicons name="play-forward" size={22} color={COLORS.text} />
                  </TouchableOpacity>
                </View>
              </View>
              
              {/* Progress bar */}
              <View style={styles.progressContainer}>
                <Text style={styles.timeText}>{formatTime(isCurrentSongBeat ? sliderValue : 0)}</Text>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={beatDuration || 1}
                  value={isCurrentSongBeat ? sliderValue : 0}
                  onSlidingStart={onSliderSlidingStart}
                  onValueChange={onSliderValueChange}
                  onSlidingComplete={onSliderSlidingComplete}
                  minimumTrackTintColor={COLORS.accent}
                  maximumTrackTintColor={COLORS.background}
                  thumbTintColor={COLORS.accent}
                />
                <Text style={styles.timeText}>{formatTime(isCurrentSongBeat ? beatDuration : 0)}</Text>
              </View>
            </>
          ) : (
            <TouchableOpacity style={styles.addBeatBtn} onPress={pickBeat}>
              <Ionicons name="add-circle-outline" size={24} color={COLORS.accent} />
              <Text style={styles.addBeatText}>Carica Beat</Text>
            </TouchableOpacity>
          )}
        </View>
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
  // Spotify-style player
  beatPlayer: {
    backgroundColor: COLORS.secondary,
    padding: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  playerArt: {
    marginRight: 12,
  },
  playerArtImage: {
    width: 56,
    height: 56,
    borderRadius: 8,
  },
  playerArtPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerInfo: {
    flex: 1,
  },
  playerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  playerSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  playerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  skipBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slider: {
    flex: 1,
    height: 40,
  },
  timeText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    width: 40,
    textAlign: 'center',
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
});
