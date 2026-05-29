import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/utils/theme';
import { supabase } from '../src/utils/supabase';
import { getCurrencySymbol } from '../src/utils/currency';
import { getVibrationIntensity, setVibrationIntensity, triggerHaptic } from '../src/utils/haptics';
import { LinearGradient } from 'expo-linear-gradient';

export default function Settings() {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(true);
  
  // Modals / Dropdowns
  const [showAccountPrivacy, setShowAccountPrivacy] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  
  const currencySymbol = getCurrencySymbol(country);

  useEffect(() => {
    async function fetchSettings() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        
        setEmail(user.email || '');

        const { data: profile } = await supabase
          .from('profiles')
          .select('country')
          .eq('id', user.id)
          .single();

        if (profile?.country) {
          setCountry(profile.country);
        }

        setVibrationEnabled(getVibrationIntensity());
        
      } catch (err) {
        console.error('Settings fetch error:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  const handleDeleteAccount = async () => {
    triggerHaptic('notificationWarning');
    Alert.alert('Delete Account', 'Are you sure? This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await supabase.auth.signOut();
            router.replace('/onboarding');
          } catch (e) {}
        }
      }
    ]);
  };

  const handleCurrencySelect = async (selectedCountry: string) => {
    triggerHaptic('selection');
    setShowCurrencyModal(false);
    if (selectedCountry.toLowerCase() === country.toLowerCase()) return;
    
    setCountry(selectedCountry);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('profiles').update({ country: selectedCountry }).eq('id', user.id);
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long.');
      return;
    }
    try {
      setIsUpdatingPassword(true);
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      
      triggerHaptic('notificationSuccess');
      Alert.alert('Success', 'Your password has been updated successfully.');
      setShowPasswordModal(false);
      setNewPassword('');
    } catch (e: any) {
      triggerHaptic('notificationError');
      Alert.alert('Error', e.message || 'Failed to update password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleVibrationChange = async (enabled: boolean) => {
    triggerHaptic('selection');
    setVibrationEnabled(enabled);
    await setVibrationIntensity(enabled);
    // Test the new haptic setting
    setTimeout(() => {
      if(enabled) triggerHaptic('impactHeavy');
    }, 100);
  };

  const supportedCountries = ['United States', 'India', 'United Kingdom', 'Germany', 'Japan', 'Canada', 'Australia', 'Brazil'];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#39FF14" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Custom Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => { triggerHaptic('selection'); router.back(); }}>
          <Ionicons name="chevron-back" size={28} color="#39FF14" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* ─── Main Settings List ─── */}
        <View style={styles.settingsCardWrapper}>
          <View style={styles.settingsCard}>
          {/* Account & Privacy */}
          <TouchableOpacity 
            style={styles.settingItem} 
            activeOpacity={0.7}
            onPress={() => { triggerHaptic('selection'); setShowAccountPrivacy(!showAccountPrivacy); }}
          >
            <Ionicons name="lock-closed-outline" size={22} color="#888888" style={styles.settingIcon} />
            <Text style={styles.settingLabel}>Account & Privacy</Text>
            <Ionicons name={showAccountPrivacy ? "chevron-down-outline" : "chevron-forward-outline"} size={18} color="#333333" />
          </TouchableOpacity>

          {showAccountPrivacy && (
            <View style={styles.expandedSection}>
              <View style={styles.expandedItem}>
                <Text style={styles.expandedLabel}>Email Address</Text>
                <Text style={styles.expandedValue}>{email}</Text>
              </View>
              <TouchableOpacity style={styles.expandedItem} activeOpacity={0.7} onPress={() => { triggerHaptic('selection'); setShowPasswordModal(true); }}>
                <Text style={styles.expandedLabel}>Change Password</Text>
                <Ionicons name="chevron-forward-outline" size={16} color="#555555" />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.expandedItem, { borderBottomWidth: 0 }]} activeOpacity={0.7} onPress={handleDeleteAccount}>
                <Text style={styles.deleteAccountText}>Delete Account</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.settingDivider} />

          {/* Set Local Currency */}
          <TouchableOpacity style={styles.settingItem} activeOpacity={0.7} onPress={() => { triggerHaptic('selection'); setShowCurrencyModal(true); }}>
            <Ionicons name="cash-outline" size={22} color="#888888" style={styles.settingIcon} />
            <Text style={styles.settingLabel}>Set Local Currency</Text>
            <Text style={styles.settingValueGreen}>{currencySymbol}</Text>
          </TouchableOpacity>

          <View style={styles.settingDivider} />

          {/* Vibration Motor */}
          <View style={styles.settingItemColumn}>
            <View style={styles.settingItemRow}>
              <Ionicons name="hardware-chip-outline" size={22} color="#888888" style={styles.settingIcon} />
              <Text style={styles.settingLabel}>Haptic Feedback</Text>
            </View>
            <View style={styles.vibrationControls}>
              <TouchableOpacity
                style={styles.vibBtnContainer}
                activeOpacity={0.8}
                onPress={() => handleVibrationChange(true)}
              >
                {vibrationEnabled ? (
                  <LinearGradient
                    colors={['#5cff00', '#00b300']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={styles.vibBtnGradient}
                  >
                    <Text style={styles.vibBtnTextActive}>ON</Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.vibBtnInactive}>
                    <Text style={styles.vibBtnTextInactive}>ON</Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.vibBtnContainer}
                activeOpacity={0.8}
                onPress={() => handleVibrationChange(false)}
              >
                {!vibrationEnabled ? (
                  <LinearGradient
                    colors={['#FF3B30', '#B00000']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={styles.vibBtnGradient}
                  >
                    <Text style={[styles.vibBtnTextActive, { color: '#FFF' }]}>OFF</Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.vibBtnInactive}>
                    <Text style={styles.vibBtnTextInactive}>OFF</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

        </View>
        </View>

        {/* ─── App Version Footer ─── */}
        <Text style={styles.versionText}>Worth It? v2.0</Text>

        {/* ─── Modals ─── */}
        <Modal visible={showCurrencyModal} transparent={true} animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Select Region</Text>
              <Text style={styles.modalSubtitle}>Currency will be automatically mapped</Text>
              {supportedCountries.map((c) => (
                <TouchableOpacity key={c} style={styles.modalItem} onPress={() => handleCurrencySelect(c)}>
                  <Text style={styles.modalItemText}>{c}</Text>
                  {c.toLowerCase() === country.toLowerCase() && (
                    <Ionicons name="checkmark" size={20} color="#39FF14" />
                  )}
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => { triggerHaptic('selection'); setShowCurrencyModal(false); }}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal visible={showPasswordModal} transparent={true} animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <Text style={styles.modalSubtitle}>Enter your new password below. It must be at least 6 characters long.</Text>
              <TextInput
                style={styles.passwordInput}
                placeholder="New Password"
                placeholderTextColor="#555555"
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.passwordActions}>
                <TouchableOpacity 
                  style={[styles.passwordBtn, { backgroundColor: '#1a1a1a', borderColor: '#333333' }]} 
                  onPress={() => { triggerHaptic('selection'); setShowPasswordModal(false); }}
                  disabled={isUpdatingPassword}
                >
                  <Text style={styles.passwordBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.passwordBtn, { backgroundColor: 'rgba(57, 255, 20, 0.1)', borderColor: '#39FF14' }]} 
                  onPress={handleChangePassword}
                  disabled={isUpdatingPassword}
                >
                  {isUpdatingPassword ? (
                    <ActivityIndicator color="#39FF14" size="small" />
                  ) : (
                    <Text style={[styles.passwordBtnText, { color: '#39FF14' }]}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#060606',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#060606',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 80,
  },
  settingsCardWrapper: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1A1A1A',
    backgroundColor: '#0A0A0A',
    marginBottom: 32,
    overflow: 'hidden',
  },
  settingsCard: {
    paddingVertical: 0,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  settingItemColumn: {
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  settingItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingIcon: {
    marginRight: 14,
    width: 24,
  },
  settingLabel: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  settingValueGreen: {
    color: '#39FF14',
    fontSize: 16,
    fontWeight: '700',
  },
  settingDivider: {
    height: 1,
    backgroundColor: '#121212',
    marginLeft: 58,
  },
  expandedSection: {
    backgroundColor: '#080808',
    paddingHorizontal: 20,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: '#121212',
  },
  expandedItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#121212',
  },
  expandedLabel: {
    color: '#888888',
    fontSize: 14,
  },
  expandedValue: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  deleteAccountText: {
    color: '#FF3B30',
    fontSize: 14,
    fontWeight: '600',
  },
  vibrationControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 12,
  },
  vibBtnContainer: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  vibBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  vibBtnInactive: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#222',
    borderRadius: 12,
  },
  vibBtnTextActive: {
    color: '#060606',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  vibBtnTextInactive: {
    color: '#666',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },
  versionText: {
    color: 'rgba(255,255,255,0.15)',
    fontSize: 12,
    textAlign: 'center',
    paddingBottom: 40,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#121212',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#222222',
    padding: 24,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  modalSubtitle: {
    color: '#888888',
    fontSize: 12,
    marginBottom: 20,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#222222',
  },
  modalItemText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  modalCancelBtn: {
    marginTop: 24,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
  },
  modalCancelText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  passwordInput: {
    backgroundColor: '#0A0A0A',
    borderWidth: 1,
    borderColor: '#222222',
    borderRadius: 12,
    color: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 24,
  },
  passwordActions: {
    flexDirection: 'row',
    gap: 12,
  },
  passwordBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passwordBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
