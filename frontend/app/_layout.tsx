import React, { useState, useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, View, Text, TextInput, TouchableOpacity, Modal, Dimensions, ActivityIndicator } from 'react-native';
import { useSongStore } from '../src/store/songStore';

const { width } = Dimensions.get('window');
const COLORS = {
  background: '#262626',
  secondary: '#1f1f1f',
  accent: '#ff4d66',
  text: '#ffffff',
  textSecondary: '#888888',
};

export default function RootLayout() {
  const { hasPin, pinChecked, checkPin, setPin } = useSongStore();
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    checkPin();
  }, []);

  useEffect(() => {
    if (pinChecked && !hasPin) {
      setShowPinSetup(true);
    }
  }, [pinChecked, hasPin]);

  const handleCreatePin = async () => {
    setError('');
    if (newPin.length !== 4) {
      setError('Il PIN deve essere di 4 cifre');
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setError('Il PIN deve contenere solo numeri');
      return;
    }
    if (newPin !== confirmPin) {
      setError('I PIN non corrispondono');
      return;
    }
    setLoading(true);
    const success = await setPin(newPin);
    setLoading(false);
    if (success) {
      setShowPinSetup(false);
      setNewPin('');
      setConfirmPin('');
    } else {
      setError('Errore nella creazione del PIN');
    }
  };

  if (!pinChecked) {
    return (
      <GestureHandlerRootView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.accent} />
        </View>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <StatusBar style="light" />
      
      {/* Modal setup PIN iniziale */}
      <Modal visible={showPinSetup} animationType="fade">
        <View style={styles.pinSetupContainer}>
          <View style={styles.pinSetupContent}>
            <Text style={styles.pinSetupTitle}>Benvenuto in Music Notes</Text>
            <Text style={styles.pinSetupSubtitle}>Crea un PIN di 4 cifre per proteggere le tue canzoni</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nuovo PIN</Text>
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
            
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            
            <TouchableOpacity
              style={[styles.createBtn, loading && styles.btnDisabled]}
              onPress={handleCreatePin}
              disabled={loading}
            >
              <Text style={styles.createBtnText}>
                {loading ? 'Creazione...' : 'Crea PIN'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#262626' },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="song/[id]" />
        <Stack.Screen name="favorites" />
        <Stack.Screen name="create" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="edit/[id]" options={{ presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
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
    backgroundColor: COLORS.background,
  },
  pinSetupContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  pinSetupContent: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.secondary,
    borderRadius: 24,
    padding: 24,
  },
  pinSetupTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  pinSetupSubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
  },
  inputGroup: {
    marginBottom: 20,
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
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 12,
  },
  errorText: {
    color: COLORS.accent,
    textAlign: 'center',
    marginBottom: 16,
  },
  createBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  createBtnText: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
});
