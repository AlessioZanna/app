import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useSongStore } from '../../src/store/songStore';

const COLORS = {
  background: '#262626',
  secondary: '#1f1f1f',
  accent: '#ff4d66',
  text: '#ffffff',
  textSecondary: '#888888',
};

export default function EditSong() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { songs, updateSong } = useSongStore();
  const [songName, setSongName] = useState('');
  const [featuring, setFeaturing] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const song = songs.find(s => s.id === id);
    if (song) {
      setSongName(song.songName);
      setFeaturing(song.featuring);
      setImageData(song.imageData);
    }
  }, [id, songs]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permesso negato', 'Abbiamo bisogno del permesso per accedere alla galleria.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setImageData(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const handleSave = async () => {
    if (!songName.trim()) {
      Alert.alert('Errore', 'Inserisci il nome della canzone');
      return;
    }

    setLoading(true);
    await updateSong(id!, {
      songName: songName.trim(),
      featuring: featuring.trim(),
      imageData: imageData || undefined,
    });
    setLoading(false);
    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.title}>Modifica Canzone</Text>
            <View style={{ width: 40 }} />
          </View>

          <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
            {imageData ? (
              <Image source={{ uri: imageData }} style={styles.image} />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons name="image-outline" size={48} color={COLORS.textSecondary} />
                <Text style={styles.imageText}>Cambia Copertina</Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nome Canzone *</Text>
              <TextInput
                style={styles.input}
                value={songName}
                onChangeText={setSongName}
                placeholder="Inserisci il titolo..."
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Featuring</Text>
              <TextInput
                style={styles.input}
                value={featuring}
                onChangeText={setFeaturing}
                placeholder="Artisti ospiti..."
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, loading && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            <Text style={styles.saveBtnText}>
              {loading ? 'Salvataggio...' : 'Salva Modifiche'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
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
  imagePicker: {
    alignSelf: 'center',
    marginBottom: 32,
  },
  image: {
    width: 160,
    height: 160,
    borderRadius: 16,
  },
  imagePlaceholder: {
    width: 160,
    height: 160,
    borderRadius: 16,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.background,
    borderStyle: 'dashed',
  },
  imageText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 8,
  },
  form: {
    gap: 20,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  input: {
    backgroundColor: COLORS.secondary,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
});
