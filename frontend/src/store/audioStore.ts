import { create } from 'zustand';
import { Audio } from 'expo-av';

interface AudioState {
  // Beat player
  beatSound: Audio.Sound | null;
  beatSongId: string | null;
  beatUri: string | null;
  beatName: string;
  isPlaying: boolean;
  position: number;
  duration: number;
  isLoaded: boolean;
  
  // Actions
  loadBeat: (songId: string, uri: string, name: string, songName: string, imageUri?: string | null) => Promise<void>;
  play: () => Promise<void>;
  pause: () => Promise<void>;
  togglePlay: () => Promise<void>;
  seek: (position: number) => Promise<void>;
  skip: (seconds: number) => Promise<void>;
  stop: () => Promise<void>;
  unload: () => Promise<void>;
  updatePosition: (position: number, duration: number, isPlaying: boolean) => void;
}

export const useAudioStore = create<AudioState>((set, get) => ({
  beatSound: null,
  beatSongId: null,
  beatUri: null,
  beatName: '',
  isPlaying: false,
  position: 0,
  duration: 0,
  isLoaded: false,

  loadBeat: async (songId: string, uri: string, name: string, songName: string, imageUri?: string | null) => {
    const { beatSound, beatUri } = get();
    
    // Se è lo stesso beat, non ricaricare
    if (beatUri === uri && beatSound) {
      return;
    }
    
    // Scarica il beat precedente se esiste
    if (beatSound) {
      try {
        await beatSound.unloadAsync();
      } catch (e) {
        console.log('Error unloading previous beat:', e);
      }
    }
    
    try {
      // Configura audio per background playback
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        staysActiveInBackground: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
      
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: false, progressUpdateIntervalMillis: 500 },
        (status) => {
          if (status.isLoaded) {
            set({
              position: status.positionMillis || 0,
              duration: status.durationMillis || 0,
              isPlaying: status.isPlaying || false,
            });
          }
        }
      );
      
      set({
        beatSound: newSound,
        beatSongId: songId,
        beatUri: uri,
        beatName: name,
        isLoaded: true,
        position: 0,
        duration: 0,
        isPlaying: false,
      });
    } catch (error) {
      console.error('Error loading beat:', error);
      set({
        beatSound: null,
        beatSongId: null,
        beatUri: null,
        beatName: '',
        isLoaded: false,
      });
    }
  },

  play: async () => {
    const { beatSound } = get();
    if (!beatSound) return;
    
    try {
      await beatSound.playAsync();
      set({ isPlaying: true });
    } catch (error) {
      console.error('Error playing beat:', error);
    }
  },

  pause: async () => {
    const { beatSound } = get();
    if (!beatSound) return;
    
    try {
      await beatSound.pauseAsync();
      set({ isPlaying: false });
    } catch (error) {
      console.error('Error pausing beat:', error);
    }
  },

  togglePlay: async () => {
    const { isPlaying, play, pause } = get();
    if (isPlaying) {
      await pause();
    } else {
      await play();
    }
  },

  seek: async (position: number) => {
    const { beatSound } = get();
    if (!beatSound) return;
    
    try {
      await beatSound.setPositionAsync(position);
      set({ position });
    } catch (error) {
      console.error('Error seeking beat:', error);
    }
  },

  skip: async (seconds: number) => {
    const { beatSound, position, duration } = get();
    if (!beatSound) return;
    
    try {
      const newPosition = Math.max(0, Math.min(position + seconds * 1000, duration));
      await beatSound.setPositionAsync(newPosition);
      set({ position: newPosition });
    } catch (error) {
      console.error('Error skipping beat:', error);
    }
  },

  stop: async () => {
    const { beatSound } = get();
    if (!beatSound) return;
    
    try {
      await beatSound.stopAsync();
      await beatSound.setPositionAsync(0);
      set({ isPlaying: false, position: 0 });
    } catch (error) {
      console.error('Error stopping beat:', error);
    }
  },

  unload: async () => {
    const { beatSound } = get();
    if (!beatSound) return;
    
    try {
      await beatSound.unloadAsync();
    } catch (error) {
      console.error('Error unloading beat:', error);
    }
    
    set({
      beatSound: null,
      beatSongId: null,
      beatUri: null,
      beatName: '',
      isLoaded: false,
      isPlaying: false,
      position: 0,
      duration: 0,
    });
  },

  updatePosition: (position: number, duration: number, isPlaying: boolean) => {
    set({ position, duration, isPlaying });
  },
}));
