import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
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
  green: '#4cd964',
};

export default function SettingsPage() {
  const router = useRouter();
  const { hasPin, checkPin, setPin, changePin, resetPin } = useSongStore();
  const [mode, setMode] = useState<'view' | 'create' | 'change' | 'reset'>('view');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkPin();
  }, []);

  const handleCreatePin = async () => {
    if (newPin.length !== 4) {
      Alert.alert('Errore', 'Il PIN deve essere di 4 cifre');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('Errore', 'I PIN non corrispondono');
      return;
    }
    setLoading(true);
    const success = await setPin(newPin);
    setLoading(false);
    if (success) {
      Alert.alert('Successo', 'PIN creato con successo');
      setMode('view');
      setNewPin('');
      setConfirmPin('');
    } else {
      Alert.alert('Errore', 'Impossibile creare il PIN');
    }
  };

  const handleChangePin = async () => {
    if (currentPin.length !== 4) {
      Alert.alert('Errore', 'Inserisci il PIN attuale');
      return;
    }
    if (newPin.length !== 4) {
      Alert.alert('Errore', 'Il nuovo PIN deve essere di 4 cifre');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('Errore', 'I nuovi PIN non corrispondono');
      return;
    }

    setLoading(true);
    const success = await changePin(currentPin, newPin);
    setLoading(false);

    if (success) {
      Alert.alert('Successo', 'PIN modificato con successo');
      setMode('view');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    } else {
      Alert.alert('Errore', 'PIN attuale non valido');
    }
  };

  const handleResetPin = async () => {
    if (newPin.length !== 4) {
      Alert.alert('Errore', 'Il nuovo PIN deve essere di 4 cifre');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('Errore', 'I PIN non corrispondono');
      return;
    }

    setLoading(true);
    const success = await resetPin(newPin, confirmPin);
    setLoading(false);

    if (success) {
      Alert.alert('Successo', 'PIN reimpostato con successo');
      setMode('view');
      setNewPin('');
      setConfirmPin('');
    } else {
      Alert.alert('Errore', 'Impossibile reimpostare il PIN');
    }
  };

  const renderPinSection = () => {
    if (mode === 'view') {
      return (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="lock-closed" size={24} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Protezione PIN</Text>
          </View>
          <View style={styles.sectionContent}>
            <View style={styles.pinStatus}>
              <Text style={styles.pinStatusText}>
                {hasPin ? 'PIN attivo' : 'Nessun PIN impostato'}
              </Text>
              {hasPin && (
                <View style={styles.pinActiveIndicator}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
                </View>
              )}
            </View>
            {hasPin ? (
              <View style={styles.pinButtons}>
                <TouchableOpacity
                  style={styles.pinBtn}
                  onPress={() => setMode('change')}
                >
                  <Text style={styles.pinBtnText}>Cambia PIN</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pinBtn, styles.pinBtnDanger]}
                  onPress={() => setMode('reset')}
                >
                  <Text style={styles.pinBtnText}>Reimposta PIN</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.pinBtn, styles.pinBtnPrimary]}
                onPress={() => setMode('create')}
              >
                <Text style={[styles.pinBtnText, styles.pinBtnTextPrimary]}>Crea PIN</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      );
    }

    if (mode === 'create') {
      return (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="add-circle" size={24} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Crea PIN</Text>
          </View>
          <View style={styles.sectionContent}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nuovo PIN (4 cifre)</Text>
              <TextInput
                style={styles.pinInput}
                value={newPin}
                onChangeText={setNewPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="****"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Conferma PIN</Text>
              <TextInput
                style={styles.pinInput}
                value={confirmPin}
                onChangeText={setConfirmPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="****"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.btn, styles.btnCancel]}
                onPress={() => {
                  setMode('view');
                  setNewPin('');
                  setConfirmPin('');
                }}
              >
                <Text style={styles.btnText}>Annulla</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnPrimary, loading && styles.btnDisabled]}
                onPress={handleCreatePin}
                disabled={loading}
              >
                <Text style={styles.btnTextPrimary}>
                  {loading ? 'Creazione...' : 'Crea'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    }

    if (mode === 'change') {
      return (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="key" size={24} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Cambia PIN</Text>
          </View>
          <View style={styles.sectionContent}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>PIN Attuale</Text>
              <TextInput
                style={styles.pinInput}
                value={currentPin}
                onChangeText={setCurrentPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="****"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nuovo PIN (4 cifre)</Text>
              <TextInput
                style={styles.pinInput}
                value={newPin}
                onChangeText={setNewPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="****"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Conferma Nuovo PIN</Text>
              <TextInput
                style={styles.pinInput}
                value={confirmPin}
                onChangeText={setConfirmPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="****"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.btn, styles.btnCancel]}
                onPress={() => {
                  setMode('view');
                  setCurrentPin('');
                  setNewPin('');
                  setConfirmPin('');
                }}
              >
                <Text style={styles.btnText}>Annulla</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnPrimary, loading && styles.btnDisabled]}
                onPress={handleChangePin}
                disabled={loading}
              >
                <Text style={styles.btnTextPrimary}>
                  {loading ? 'Modifica...' : 'Modifica'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    }

    if (mode === 'reset') {
      return (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="refresh" size={24} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Reimposta PIN</Text>
          </View>
          <View style={styles.sectionContent}>
            <Text style={styles.warningText}>
              Stai reimpostando il PIN senza conoscere quello attuale. Inserisci e conferma il nuovo PIN.
            </Text>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nuovo PIN (4 cifre)</Text>
              <TextInput
                style={styles.pinInput}
                value={newPin}
                onChangeText={setNewPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="****"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Conferma Nuovo PIN</Text>
              <TextInput
                style={styles.pinInput}
                value={confirmPin}
                onChangeText={setConfirmPin}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="****"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.btn, styles.btnCancel]}
                onPress={() => {
                  setMode('view');
                  setNewPin('');
                  setConfirmPin('');
                }}
              >
                <Text style={styles.btnText}>Annulla</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnPrimary, loading && styles.btnDisabled]}
                onPress={handleResetPin}
                disabled={loading}
              >
                <Text style={styles.btnTextPrimary}>
                  {loading ? 'Reimpostazione...' : 'Reimposta'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="close" size={28} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.title}>Impostazioni</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {renderPinSection()}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="information-circle" size={24} color={COLORS.accent} />
              <Text style={styles.sectionTitle}>Info App</Text>
            </View>
            <View style={styles.sectionContent}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Nome</Text>
                <Text style={styles.infoValue}>Music Notes</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Versione</Text>
                <Text style={styles.infoValue}>1.0.0</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Per</Text>
                <Text style={styles.infoValue}>Rapper & Songwriter</Text>
              </View>
            </View>
          </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.secondary,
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
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  section: {
    backgroundColor: COLORS.secondary,
    borderRadius: 16,
    marginBottom: 20,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
  sectionContent: {
    padding: 16,
  },
  pinStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  pinStatusText: {
    fontSize: 15,
    color: COLORS.text,
  },
  pinActiveIndicator: {
    marginLeft: 8,
  },
  pinButtons: {
    gap: 12,
  },
  pinBtn: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  pinBtnPrimary: {
    backgroundColor: COLORS.accent,
  },
  pinBtnDanger: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  pinBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  pinBtnTextPrimary: {
    color: COLORS.text,
  },
  warningText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  pinInput: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 16,
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  btn: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnCancel: {
    backgroundColor: COLORS.background,
  },
  btnPrimary: {
    backgroundColor: COLORS.accent,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  btnTextPrimary: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
  },
  infoLabel: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
});
