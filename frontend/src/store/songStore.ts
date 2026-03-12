import { create } from 'zustand';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export interface Paragraph {
  id: string;
  title: string;
  content: string;
  recordingData: string | null;
}

export interface Song {
  id: string;
  songName: string;
  featuring: string;
  imageData: string | null;
  status: 'red' | 'yellow' | 'green';
  locked: boolean;
  paragraphs: Paragraph[];
  beatData: string | null;
  beatName: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SongStore {
  songs: Song[];
  currentSong: Song | null;
  loading: boolean;
  hasPin: boolean;
  pinChecked: boolean;
  fetchSongs: () => Promise<void>;
  fetchSong: (id: string) => Promise<void>;
  createSong: (data: { songName: string; featuring?: string; imageData?: string }) => Promise<Song | null>;
  updateSong: (id: string, data: Partial<Song>) => Promise<void>;
  deleteSong: (id: string) => Promise<void>;
  addParagraph: (songId: string, title: string) => Promise<string | null>;
  updateParagraph: (songId: string, paragraphId: string, data: Partial<Paragraph>) => Promise<void>;
  deleteParagraph: (songId: string, paragraphId: string) => Promise<void>;
  duplicateParagraph: (songId: string, paragraphId: string) => Promise<void>;
  checkPin: () => Promise<void>;
  setPin: (pin: string) => Promise<boolean>;
  verifyPin: (pin: string) => Promise<boolean>;
  changePin: (oldPin: string, newPin: string) => Promise<boolean>;
  resetPin: (newPin: string, confirmPin: string) => Promise<boolean>;
}

export const useSongStore = create<SongStore>((set, get) => ({
  songs: [],
  currentSong: null,
  loading: false,
  hasPin: false,
  pinChecked: false,

  fetchSongs: async () => {
    set({ loading: true });
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs`);
      if (response.ok) {
        const songs = await response.json();
        set({ songs });
      }
    } catch (error) {
      console.error('Error fetching songs:', error);
    } finally {
      set({ loading: false });
    }
  },

  fetchSong: async (id: string) => {
    set({ loading: true });
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs/${id}`);
      if (response.ok) {
        const song = await response.json();
        set({ currentSong: song });
      }
    } catch (error) {
      console.error('Error fetching song:', error);
    } finally {
      set({ loading: false });
    }
  },

  createSong: async (data) => {
    set({ loading: true });
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        const song = await response.json();
        set((state) => ({ songs: [song, ...state.songs] }));
        return song;
      }
    } catch (error) {
      console.error('Error creating song:', error);
    } finally {
      set({ loading: false });
    }
    return null;
  },

  updateSong: async (id: string, data: Partial<Song>) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        const updatedSong = await response.json();
        set((state) => ({
          songs: state.songs.map((s) => (s.id === id ? updatedSong : s)),
          currentSong: state.currentSong?.id === id ? updatedSong : state.currentSong,
        }));
      }
    } catch (error) {
      console.error('Error updating song:', error);
    }
  },

  deleteSong: async (id: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs/${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        set((state) => ({
          songs: state.songs.filter((s) => s.id !== id),
        }));
      }
    } catch (error) {
      console.error('Error deleting song:', error);
    }
  },

  addParagraph: async (songId: string, title: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs/${songId}/paragraphs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content: '' }),
      });
      if (response.ok) {
        const updatedSong = await response.json();
        set((state) => ({
          songs: state.songs.map((s) => (s.id === songId ? updatedSong : s)),
          currentSong: state.currentSong?.id === songId ? updatedSong : state.currentSong,
        }));
        // Ritorna l'ID del nuovo paragrafo
        const newParagraph = updatedSong.paragraphs[updatedSong.paragraphs.length - 1];
        return newParagraph?.id || null;
      }
    } catch (error) {
      console.error('Error adding paragraph:', error);
    }
    return null;
  },

  updateParagraph: async (songId: string, paragraphId: string, data: Partial<Paragraph>) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs/${songId}/paragraphs/${paragraphId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        const updatedSong = await response.json();
        set((state) => ({
          songs: state.songs.map((s) => (s.id === songId ? updatedSong : s)),
          currentSong: state.currentSong?.id === songId ? updatedSong : state.currentSong,
        }));
      }
    } catch (error) {
      console.error('Error updating paragraph:', error);
    }
  },

  deleteParagraph: async (songId: string, paragraphId: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs/${songId}/paragraphs/${paragraphId}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        const updatedSong = await response.json();
        set((state) => ({
          songs: state.songs.map((s) => (s.id === songId ? updatedSong : s)),
          currentSong: state.currentSong?.id === songId ? updatedSong : state.currentSong,
        }));
      }
    } catch (error) {
      console.error('Error deleting paragraph:', error);
    }
  },

  duplicateParagraph: async (songId: string, paragraphId: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/songs/${songId}/paragraphs/${paragraphId}/duplicate`, {
        method: 'POST',
      });
      if (response.ok) {
        const updatedSong = await response.json();
        set((state) => ({
          songs: state.songs.map((s) => (s.id === songId ? updatedSong : s)),
          currentSong: state.currentSong?.id === songId ? updatedSong : state.currentSong,
        }));
      }
    } catch (error) {
      console.error('Error duplicating paragraph:', error);
    }
  },

  checkPin: async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/pin`);
      if (response.ok) {
        const data = await response.json();
        set({ hasPin: data.hasPin, pinChecked: true });
      } else {
        set({ pinChecked: true });
      }
    } catch (error) {
      console.error('Error checking PIN:', error);
      set({ pinChecked: true });
    }
  },

  setPin: async (pin: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (response.ok) {
        set({ hasPin: true });
        return true;
      }
    } catch (error) {
      console.error('Error setting PIN:', error);
    }
    return false;
  },

  verifyPin: async (pin: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/pin/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (response.ok) {
        const data = await response.json();
        return data.valid;
      }
    } catch (error) {
      console.error('Error verifying PIN:', error);
    }
    return false;
  },

  changePin: async (oldPin: string, newPin: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/pin`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPin, newPin }),
      });
      if (response.ok) {
        return true;
      }
    } catch (error) {
      console.error('Error changing PIN:', error);
    }
    return false;
  },

  resetPin: async (newPin: string, confirmPin: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/pin/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPin, confirmPin }),
      });
      if (response.ok) {
        set({ hasPin: true });
        return true;
      }
    } catch (error) {
      console.error('Error resetting PIN:', error);
    }
    return false;
  },
}));
