import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '../src/utils/supabase';
import { getCurrencyCode } from '../src/utils/currency';
import { triggerHaptic } from '../src/utils/haptics';

export default function Snap() {
  const [analyzing, setAnalyzing] = useState(false);
  const [statusText, setStatusText] = useState('');

  const handleCapture = async (fromGallery: boolean = false) => {
    try {
      triggerHaptic('impactLight');
      
      let result;
      if (fromGallery) {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'We need access to your gallery.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.2,
          base64: true,
        });
      } else {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Denied', 'We need camera access to scan tags.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          quality: 0.2,
          base64: true,
        });
      }

      if (!result.canceled && result.assets[0].base64) {
        await processPhoto(result.assets[0]);
      }
    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', 'Could not open camera/gallery.');
    }
  };

  const processPhoto = async (photo: ImagePicker.ImagePickerAsset) => {
    setAnalyzing(true);
    setStatusText('Extracting price tag data...');

    try {
      let customPrompt = '';
      let exchangeRates = {};
      let purchaseHistory: any[] = [];
      let roastLevel = 4;
      let monthlyWage = 0;
      let userCountry = '';
      let displayCurrency = 'USD';

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile, error: profileErr } = await supabase.from('profiles').select('monthly_wage, country, display_currency').eq('id', user.id).single();
        if (profileErr) console.warn('snap.tsx profile fetch failed:', profileErr);
        if (profile?.monthly_wage) monthlyWage = Number(profile.monthly_wage);
        if (profile?.country) userCountry = profile.country;
        if (profile?.display_currency) displayCurrency = profile.display_currency;

        const { data: ratesData } = await supabase.from('currency_rates').select('rates').eq('base_currency', 'USD').single();
        if (ratesData) exchangeRates = ratesData.rates;
        
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const { data: historyData } = await supabase
          .from('purchases')
          .select('item_name, price, category')
          .eq('user_id', user.id)
          .gte('created_at', thirtyDaysAgo.toISOString())
          .order('created_at', { ascending: false });
          
        if (historyData) purchaseHistory = historyData;
      }

      // Race against a 30-second timeout
      const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error('timeout') }), 30000)
      );

      const requestPayload = { 
        image: photo.base64, 
        monthly_wage: monthlyWage,
        wage_currency: userCountry ? getCurrencyCode(userCountry) : 'USD',
        target_currency: displayCurrency,
        exchange_rates: exchangeRates,
        purchase_history: purchaseHistory,
        custom_prompt: customPrompt,
        roastLevel: roastLevel
      };
      console.log('Sending payload to scan-price-tag with roastLevel:', requestPayload.roastLevel);

      const apiPromise = supabase.functions.invoke('scan-price-tag', {
        body: requestPayload,
      });

      const { data, error } = await Promise.race([apiPromise, timeoutPromise]);

      if (error?.message === 'timeout') {
        setAnalyzing(false);
        console.warn('EDGE FUNCTION TIMEOUT: scan-price-tag timed out after 30s');
        Alert.alert('Scan Timed Out', 'The AI took too long. Try manual input.');
        router.replace({
          pathname: '/',
          params: {
            fallbackMode: 'true',
            photoUri: photo.uri,
            snapMessage: 'Scan timed out. Enter details manually!',
          },
        });
      } else if (error || !data?.success) {
        setAnalyzing(false);
        console.warn('EDGE FUNCTION FALLBACK: scan-price-tag failed —', error?.message ?? error, '| data:', JSON.stringify(data));
        Alert.alert('Scan Failed', 'Sorry, no tags found!');
      } else {
        setAnalyzing(false);
        console.log('EDGE FUNCTION SUCCESS: scan-price-tag returned', JSON.stringify({ name: data.name, price: data.price, category: data.category, score: data.score }));
        triggerHaptic('notificationSuccess');
        router.push({
          pathname: '/roast',
          params: {
            name: data.name,
            price: String(data.price),
            photoUri: photo.uri,
            category: data.category || 'Uncategorized',
            score: typeof data.score === 'number' ? String(data.score) : '50',
            insight: data.insight || 'Scan successful.',
            roast: data.aiMessage || data.insight,
            monthlyWage: String(monthlyWage),
            country: userCountry,
          },
        });
      }
    } catch (e: any) {
      setAnalyzing(false);
      console.warn('EDGE FUNCTION EXCEPTION: snap processPhoto threw —', e?.message ?? e);
      Alert.alert('Snap Failed', 'Could not process the image.');
      router.back();
    }
  };

  if (analyzing) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#00FF00" />
        <Text style={styles.loadingText}>{statusText}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Ionicons name="scan-outline" size={80} color="#00FF00" style={{ marginBottom: 20 }} />
        <Text style={styles.title}>Scan a Price Tag</Text>
        <Text style={styles.subtitle}>Let the AI judge your financial decisions.</Text>
        
        <TouchableOpacity style={styles.primaryBtn} onPress={() => handleCapture(false)} activeOpacity={0.8}>
          <Ionicons name="camera" size={24} color="#000" style={{ marginRight: 8 }} />
          <Text style={styles.primaryBtnText}>TAKE PHOTO</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => handleCapture(true)} activeOpacity={0.8}>
          <Ionicons name="image-outline" size={24} color="#FFF" style={{ marginRight: 8 }} />
          <Text style={styles.secondaryBtnText}>UPLOAD FROM GALLERY</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', justifyContent: 'center', alignItems: 'center' },
  content: { alignItems: 'center', padding: 24, width: '100%' },
  title: { color: '#FFF', fontSize: 28, fontWeight: '900', marginBottom: 8 },
  subtitle: { color: '#888', fontSize: 16, marginBottom: 40, textAlign: 'center' },
  loadingText: { color: '#00FF00', fontSize: 16, marginTop: 20, fontWeight: '600', letterSpacing: 1 },
  primaryBtn: {
    flexDirection: 'row',
    backgroundColor: '#00FF00',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 30,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryBtnText: { color: '#000', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  secondaryBtn: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 30,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#FFF', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
});
