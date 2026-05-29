import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  TextInput,
  Image,
  FlatList,
  Modal,
  Pressable
} from 'react-native';
import { router, useNavigation } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons, Feather } from '@expo/vector-icons';
import { theme } from '../../src/utils/theme';
import { supabase } from '../../src/utils/supabase';
import { getCurrencySymbol, getCurrencyCode, getSymbolFromCode } from '../../src/utils/currency';
import { triggerHaptic } from '../../src/utils/haptics';
import { DeviceEventEmitter } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export default function Profile() {
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [displayCurrency, setDisplayCurrency] = useState('USD');
  const [monthlyWage, setMonthlyWage] = useState(0);
  const [memberSince, setMemberSince] = useState('');
  const [totalChecks, setTotalChecks] = useState(0);
  const [totalSaved, setTotalSaved] = useState(0);
  const [disciplineScore, setDisciplineScore] = useState(50);
  
  // Modals / Dropdowns
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showWageModal, setShowWageModal] = useState(false);
  
  const [newPassword, setNewPassword] = useState('');
  const [newWageText, setNewWageText] = useState('');
  const [newNameText, setNewNameText] = useState('');
  const [showNameModal, setShowNameModal] = useState(false);
  
  const navigation = useNavigation();

  const currencySymbol = getSymbolFromCode(displayCurrency);

  const fetchData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setEmail(user.email || '');
      if (user.created_at) {
        const d = new Date(user.created_at);
        setMemberSince(d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));
      }

      // Fetch profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('name, country, display_currency, monthly_wage')
        .eq('id', user.id)
        .single();

      if (profile) {
        if (profile.name) setName(profile.name);
        if (profile.country) setCountry(profile.country);
        if (profile.display_currency) setDisplayCurrency(profile.display_currency);
        if (profile.monthly_wage) setMonthlyWage(Number(profile.monthly_wage));
      }

      // Fetch exchange rates
      const { data: ratesData } = await supabase.from('currency_rates').select('rates').eq('base_currency', 'USD').single();
      const exchangeRates = ratesData?.rates || {};
      
      let currentCurrencyCode = profile?.display_currency || 'USD';

      // Fetch purchase stats
      const { data: purchaseData, count } = await supabase
        .from('purchases')
        .select('id, price, status, score, original_currency', { count: 'exact' })
        .eq('user_id', user.id);

      if (count !== null && count !== undefined) setTotalChecks(count);
      
      if (purchaseData) {
        let saved = 0;
        let goodCount = 0;
        
        purchaseData.forEach((p: any) => {
          if (p.status === 'rejected') goodCount++;
          else if (p.status === 'bought' && p.score !== null && p.score >= 55) goodCount++;

          if (p.status === 'rejected') {
            const itemCurrency = p.original_currency || 'USD';
            if (itemCurrency === currentCurrencyCode) {
              saved += Number(p.price);
            } else {
              const itemRate = itemCurrency === 'USD' ? 1 : exchangeRates[itemCurrency];
              const targetRate = currentCurrencyCode === 'USD' ? 1 : exchangeRates[currentCurrencyCode];
              if (itemRate && targetRate) {
                saved += (Number(p.price) / itemRate) * targetRate;
              } else {
                saved += Number(p.price);
              }
            }
          }
        });
        
        setTotalSaved(saved);
        setDisciplineScore(purchaseData.length > 0 ? Math.round((goodCount / purchaseData.length) * 100) : 100);
      }
    } catch (err) {
      console.error('Profile fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const unsub = navigation.addListener('focus', () => {
      fetchData();
    });
    const eventSub = DeviceEventEmitter.addListener('REGION_CHANGED', () => {
      fetchData();
    });
    return () => {
      unsub();
      eventSub.remove();
    };
  }, [navigation, fetchData]);

  // Gauge SVG math
  const GAUGE_SIZE = 120;
  const STROKE_W = 6;
  const radius = (GAUGE_SIZE - STROKE_W) / 2;
  const circumference = radius * 2 * Math.PI;
  const arcLength = circumference * 0.75; 
  const cappedScore = Math.min(Math.max(disciplineScore, 0), 100);
  const progressOffset = arcLength * (1 - (cappedScore / 100));

  const getScoreLabel = () => {
    if (disciplineScore >= 80) return 'Financial Gladiator';
    if (disciplineScore >= 60) return 'Room for Growth';
    if (disciplineScore >= 40) return 'Dangerously Average';
    return 'Financial Menace';
  };

  const getScoreLabelColor = () => {
    if (disciplineScore >= 80) return '#39FF14';
    if (disciplineScore >= 50) return '#FFC107';
    return '#FF3B30';
  };

  const handleSignOut = async () => {
    triggerHaptic('notificationWarning');
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await supabase.auth.signOut();
          } catch (e) {
            console.warn('Log out error:', e);
          }
          router.replace('/onboarding');
        },
      },
    ]);
  };

  const handleUpdateName = async () => {
    if (!newNameText.trim()) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.from('profiles').update({ name: newNameText }).eq('id', user.id);
      setName(newNameText);
      setShowNameModal(false);
      triggerHaptic('notificationSuccess');
    } catch (e) {
      Alert.alert('Error', 'Failed to update name.');
    }
  };

  const handleCurrencySelect = async (selectedCountry: string) => {
    setShowCurrencyModal(false);
    const code = getCurrencyCode(selectedCountry);
    if (code === displayCurrency) return;
    
    setDisplayCurrency(code);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('profiles').update({ display_currency: code }).eq('id', user.id);
      DeviceEventEmitter.emit('REGION_CHANGED');
    }
  };

  const handleUpdateWage = async () => {
    const parsedWage = newWageText.trim() === '' ? 0 : parseFloat(newWageText);
    if (isNaN(parsedWage) || parsedWage < 0) {
      Alert.alert('Error', 'Please enter a valid number.');
      return;
    }
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.from('profiles').update({ monthly_wage: parsedWage }).eq('id', user.id);
      setMonthlyWage(parsedWage);
      setShowWageModal(false);
      triggerHaptic('notificationSuccess');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update monthly income.');
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long.');
      return;
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      Alert.alert('Success', 'Password updated successfully.');
      setShowPasswordModal(false);
      setNewPassword('');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update password.');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#39FF14" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* PREMIUM PROFILE HEADER */}
        <View style={styles.profileHeaderCard}>
          <LinearGradient
            colors={['rgba(255,255,255,0.08)', 'transparent']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{name ? name.charAt(0).toUpperCase() : 'U'}</Text>
            </View>
            <TouchableOpacity style={styles.editAvatarBtn} onPress={() => { setNewNameText(name); setShowNameModal(true); }}>
              <Feather name="edit-2" size={12} color="#000" />
            </TouchableOpacity>
          </View>
          
          <Text style={styles.userName}>{name}</Text>
          <Text style={styles.userEmail}>{email}</Text>
          <View style={[styles.proBadge, { backgroundColor: getScoreLabelColor() }]}>
            <Ionicons name={disciplineScore >= 60 ? "trending-up" : "warning"} size={10} color="#000" />
            <Text style={styles.proBadgeText}>{
              disciplineScore >= 80 ? 'GLADIATOR' : 
              disciplineScore >= 60 ? 'GROWING' : 
              disciplineScore >= 40 ? 'AVERAGE' : 'MENACE'
            }</Text>
          </View>
        </View>

        {/* DISCIPLINE GAUGE CARD */}
        <View style={styles.gaugeCard}>
          <Text style={styles.sectionTitle}>Discipline Score</Text>
          <View style={styles.gaugeWrapper}>
            <View style={styles.gaugeContainer}>
              <Svg width={GAUGE_SIZE} height={GAUGE_SIZE} style={{ transform: [{ rotate: '135deg' }] }}>
                <Circle cx={GAUGE_SIZE/2} cy={GAUGE_SIZE/2} r={radius} stroke="rgba(255,255,255,0.1)" strokeWidth={STROKE_W} fill="none" strokeDasharray={circumference} strokeDashoffset={circumference * 0.25} strokeLinecap="round" />
                <Circle cx={GAUGE_SIZE/2} cy={GAUGE_SIZE/2} r={radius} stroke={getScoreLabelColor()} strokeWidth={STROKE_W} fill="none" strokeDasharray={circumference} strokeDashoffset={progressOffset + (circumference * 0.25)} strokeLinecap="round" />
              </Svg>
              <View style={styles.gaugeInner}>
                <Text style={styles.gaugeScoreText}>{disciplineScore}</Text>
              </View>
            </View>
            <View style={styles.gaugeLabels}>
              <Text style={[styles.gaugeStatusLabel, { color: getScoreLabelColor() }]}>{getScoreLabel()}</Text>
              <Text style={styles.gaugeSubLabel}>Based on your past purchase history</Text>
            </View>
          </View>
        </View>

        {/* FINANCIAL STATS */}
        <Text style={styles.sectionTitle}>Lifetime Stats</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Feather name="activity" size={20} color="#39FF14" />
            <Text style={styles.statValue}>{totalChecks}</Text>
            <Text style={styles.statDesc}>Total Scans</Text>
          </View>
          <View style={styles.statBox}>
            <Feather name="dollar-sign" size={20} color="#39FF14" />
            <Text style={styles.statValue}>{currencySymbol}{Math.round(totalSaved).toLocaleString()}</Text>
            <Text style={styles.statDesc}>Money Saved</Text>
          </View>
        </View>

        {/* ACCOUNT SETTINGS */}
        <Text style={styles.sectionTitle}>Account & Financials</Text>
        <View style={styles.settingsGroup}>
          <TouchableOpacity style={styles.settingItem} onPress={() => { setNewWageText(monthlyWage.toString()); setShowWageModal(true); }}>
            <View style={styles.settingLeft}>
              <Feather name="briefcase" size={20} color="#888" />
              <Text style={styles.settingLabel}>Monthly Income</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{getCurrencySymbol(country)}{monthlyWage.toLocaleString()} ({getCurrencyCode(country)})</Text>
              <Feather name="chevron-right" size={20} color="#555" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem} onPress={() => setShowCurrencyModal(true)}>
            <View style={styles.settingLeft}>
              <Feather name="globe" size={20} color="#888" />
              <Text style={styles.settingLabel}>Display Currency</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={styles.settingValue}>{displayCurrency || 'Not Set'}</Text>
              <Feather name="chevron-right" size={20} color="#555" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem} onPress={() => setShowPasswordModal(true)}>
            <View style={styles.settingLeft}>
              <Feather name="lock" size={20} color="#888" />
              <Text style={styles.settingLabel}>Change Password</Text>
            </View>
            <View style={styles.settingRight}>
              <Feather name="chevron-right" size={20} color="#555" />
            </View>
          </TouchableOpacity>
        </View>

        {/* LOGOUT */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut} activeOpacity={0.7}>
          <LinearGradient
            colors={['rgba(255, 59, 48, 0.1)', 'rgba(255, 59, 48, 0.02)']}
            style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
          />
          <Ionicons name="power" size={20} color="#FF3B30" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
        
        <Text style={styles.footerText}>Member since {memberSince}</Text>
      </ScrollView>

      {/* --- MODALS --- */}
      {/* Name Modal */}
      <Modal visible={showNameModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowNameModal(false)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Update Name</Text>
            <TextInput
              style={styles.modalInput}
              value={newNameText}
              onChangeText={setNewNameText}
              placeholder="Your Name"
              placeholderTextColor="#666"
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setShowNameModal(false)}>
                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={handleUpdateName}>
                <Text style={styles.modalBtnTextSave}>Save</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Wage Modal */}
      <Modal visible={showWageModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowWageModal(false)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Monthly Income</Text>
            <Text style={styles.modalSub}>This helps us calculate your sweat factor.</Text>
            <TextInput
              style={styles.modalInput}
              value={newWageText}
              onChangeText={setNewWageText}
              keyboardType="numeric"
              placeholder="e.g. 4000"
              placeholderTextColor="#666"
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setShowWageModal(false)}>
                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={handleUpdateWage}>
                <Text style={styles.modalBtnTextSave}>Save</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Password Modal */}
      <Modal visible={showPasswordModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowPasswordModal(false)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>New Password</Text>
            <TextInput
              style={styles.modalInput}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="At least 6 characters"
              placeholderTextColor="#666"
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setShowPasswordModal(false)}>
                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={handleChangePassword}>
                <Text style={styles.modalBtnTextSave}>Update</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Currency Modal */}
      {/* Currency / Region Modal */}
      <Modal visible={showCurrencyModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => { triggerHaptic('selection'); setShowCurrencyModal(false); }}>
          <Pressable style={[styles.modalContent, { maxHeight: '80%' }]} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Select Region</Text>
            <Text style={styles.modalSub}>Currency will be updated automatically.</Text>
            
            <FlatList
              data={['United States', 'India', 'United Kingdom', 'Germany', 'Japan', 'Canada', 'Australia', 'Brazil']}
              keyExtractor={(item) => item}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.currencyOption} onPress={() => { triggerHaptic('selection'); handleCurrencySelect(item); }}>
                  <Text style={styles.currencyOptionText}>{item}</Text>
                  {item === country && <Feather name="check" size={20} color="#39FF14" />}
                </TouchableOpacity>
              )}
            />

            <TouchableOpacity style={styles.modalBtnCancel} onPress={() => { triggerHaptic('selection'); setShowCurrencyModal(false); }}>
              <Text style={styles.modalBtnTextCancel}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loadingContainer: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 60, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', backgroundColor: 'rgba(0,0,0,0.8)',
  },
  headerIcon: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#FFF', fontSize: 16, fontWeight: '900', letterSpacing: 2 },
  
  scrollContent: { padding: 16, paddingBottom: 60 },

  profileHeaderCard: {
    backgroundColor: '#0A0A0A', borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 24,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', overflow: 'hidden'
  },
  avatarWrap: { marginBottom: 16, position: 'relative' },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(57, 255, 20, 0.1)', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#39FF14' },
  avatarText: { color: '#39FF14', fontSize: 32, fontWeight: '900' },
  editAvatarBtn: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#39FF14', width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  userName: { color: '#FFF', fontSize: 24, fontWeight: '800', marginBottom: 4 },
  userEmail: { color: '#888', fontSize: 14, marginBottom: 12 },
  proBadge: { flexDirection: 'row', backgroundColor: '#39FF14', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignItems: 'center' },
  proBadgeText: { color: '#000', fontSize: 10, fontWeight: '900', marginLeft: 4, letterSpacing: 1 },

  sectionTitle: { color: '#FFF', fontSize: 18, fontWeight: '800', marginBottom: 12, marginTop: 8 },

  gaugeCard: { backgroundColor: '#0A0A0A', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', marginBottom: 24 },
  gaugeWrapper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gaugeContainer: { width: 120, height: 120, position: 'relative', justifyContent: 'center', alignItems: 'center' },
  gaugeInner: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  gaugeScoreText: { color: '#FFF', fontSize: 32, fontWeight: '900' },
  gaugeLabels: { flex: 1, marginLeft: 20 },
  gaugeStatusLabel: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  gaugeSubLabel: { color: '#888', fontSize: 12, lineHeight: 18 },

  statsGrid: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statBox: { flex: 1, backgroundColor: '#0A0A0A', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  statValue: { color: '#FFF', fontSize: 22, fontWeight: '900', marginTop: 12, marginBottom: 4 },
  statDesc: { color: '#888', fontSize: 12, fontWeight: '600' },

  settingsGroup: { backgroundColor: '#0A0A0A', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', marginBottom: 24, overflow: 'hidden' },
  settingItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.02)' },
  settingLeft: { flexDirection: 'row', alignItems: 'center' },
  settingLabel: { color: '#FFF', fontSize: 15, fontWeight: '500', marginLeft: 12 },
  settingRight: { flexDirection: 'row', alignItems: 'center' },
  settingValue: { color: '#888', fontSize: 14, marginRight: 8 },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginTop: 24,
    marginBottom: 32,
    borderRadius: 12,
  },
  logoutText: {
    color: '#FF3B30',
    fontSize: 16,
    fontWeight: '700',
  },
  footerText: { color: '#555', fontSize: 12, textAlign: 'center', marginBottom: 40 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#111', borderRadius: 20, padding: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { color: '#FFF', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  modalSub: { color: '#888', fontSize: 14, marginBottom: 16 },
  modalInput: { backgroundColor: '#000', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', borderRadius: 12, color: '#FFF', padding: 16, fontSize: 16, marginBottom: 20 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  modalBtnCancel: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' },
  modalBtnTextCancel: { color: '#FFF', fontWeight: '600' },
  modalBtnSave: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, backgroundColor: '#39FF14' },
  modalBtnTextSave: { color: '#000', fontWeight: '800' },

  bottomSheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  bottomSheet: { backgroundColor: '#111', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  currencyOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  currencyOptionText: { color: '#FFF', fontSize: 16, fontWeight: '500' },
  closeSheetBtn: { marginTop: 24, padding: 16, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, alignItems: 'center' },
  closeSheetText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
