import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
  ScrollView,
  Dimensions,
  DeviceEventEmitter,
} from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { triggerHaptic } from '../../src/utils/haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { theme } from '../../src/utils/theme';
import { supabase } from '../../src/utils/supabase';
import { getCurrencySymbol, getCurrencyCode } from '../../src/utils/currency';

const { width } = Dimensions.get('window');

const GaugeCircle = ({ value, color, text, subtext }: { value: number, color: string, text: string, subtext: string }) => {
  const size = 110;
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circum = radius * 2 * Math.PI;
  const gaugeLength = circum * 0.75;
  const offset = circum - gaugeLength; 
  
  const fillPercentage = value / 100;
  const progressOffset = circum - (gaugeLength * fillPercentage);

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '135deg' }] }}>
        <Circle
          stroke="#222222"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={`${gaugeLength} ${circum}`}
          strokeDashoffset={0}
          strokeLinecap="round"
          fill="none"
        />
        <Circle
          stroke={color}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={`${gaugeLength} ${circum}`}
          strokeDashoffset={progressOffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 32, fontWeight: '900' }}>{text}</Text>
          {subtext && <Text style={{ color: '#888888', fontSize: 12, fontWeight: '500', marginLeft: 2 }}>{subtext}</Text>}
        </View>
      </View>
    </View>
  );
};

export default function Home() {
  const params = useLocalSearchParams();

  const [mode, setMode] = useState<'link' | 'manual'>(
    params.fallbackMode === 'true' ? 'manual' : 'link'
  );
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(
    (params.photoUri as string) || null
  );
  const [monthlyWage, setMonthlyWage] = useState<number>(0);
  const [userAge, setUserAge] = useState<number>(22);
  const [userCountry, setUserCountry] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);

  const currencySymbol = getCurrencySymbol(userCountry);
  const navigation = useNavigation();

  const glowOpacity = useSharedValue(0.5);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from('profiles')
            .select('country, monthly_wage, age')
            .eq('id', user.id)
            .single();
          if (data) {
            if (data.country) setUserCountry(data.country);
            if (data.monthly_wage) setMonthlyWage(Number(data.monthly_wage));
            if (data.age) setUserAge(Number(data.age));
          }
        }
      } catch (err) {
        console.error('Error loading user profile:', err);
      }
    };

    loadProfile();
    const unsub = navigation.addListener('focus', () => {
      loadProfile();
    });
    
    const eventSub = DeviceEventEmitter.addListener('REGION_CHANGED', () => {
      loadProfile();
    });

    return () => {
      unsub();
      eventSub.remove();
    };
  }, [navigation]);

  useEffect(() => {
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.5, { duration: 1000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.02, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

  }, []);

  const handleHowItWorks = () => {
    Alert.alert(
      "How It Works 🧠",
      "1. Enter a product URL or input manual details.\n\n" +
      "2. Our scrapers fetch pricing, market averages, and descriptions.\n\n" +
      "3. We calculate your Financial Insight based on:\n" +
      "   • Sweat Factor (hours of work required to earn it)\n" +
      "   • Weekly Bleed (% of your weekly income)\n" +
      "   • Future Regret (compound value if invested at 7% over 10 years)\n\n" +
      "4. You receive an intelligent, psychological behavioral analysis before you spend.",
      [{ text: "Understood", style: "default" }]
    );
  };

  const handleRunRealityCheck = async () => {
    triggerHaptic('impactHeavy');

    let itemPrice = parseFloat(price);
    let itemName = name;
    let itemCategory = 'Uncategorized';
    let itemScore = 0;
    let itemInsight = '';

    if (mode === 'link') {
      if (!url) {
        Alert.alert('Missing URL', 'Paste a product URL or switch to Manual.');
        return;
      }
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        let exchangeRates = {};
        let purchaseHistory: any[] = [];
        
        if (user) {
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

        const { data, error } = await supabase.functions.invoke('scrape-url', {
          body: { 
            url, 
            monthly_wage: monthlyWage,
            user_currency: userCountry ? getCurrencySymbol(userCountry) : 'USD',
            exchange_rates: exchangeRates,
            purchase_history: purchaseHistory
          },
        });
        if (error || !data?.success || !data?.name || !data?.price) {
          console.error('EDGE FUNCTION CRASH: scrape-url failed —', error?.message ?? error, '| data:', JSON.stringify(data));
          Alert.alert('Scrape Failed', 'Could not read that URL. Switching to manual.');
          setMode('manual');
          return;
        }
        console.log('EDGE FUNCTION SUCCESS: scrape-url returned', JSON.stringify({ name: data.name, price: data.price, category: data.category, score: data.score }));
        itemName = data.name;
        itemPrice = Number(data.price);
        itemCategory = data.category || 'Uncategorized';
        itemScore = typeof data.score === 'number' ? data.score : 0;
        itemInsight = data.insight || '';
      } catch (e: any) {
        console.error('EDGE FUNCTION CRASH: scrape-url threw —', e?.message ?? e);
        Alert.alert('Network Error', 'Try manual input.');
        setMode('manual');
        return;
      }
    }

    if (!itemName || isNaN(itemPrice) || itemPrice <= 0) {
      Alert.alert('Invalid Input', 'Provide a valid item name and price.');
      return;
    }

    let manualRoast = '';

    if (mode === 'manual') {
      try {
        setAnalyzing(true);
        const { data: { user } } = await supabase.auth.getUser();
        let exchangeRates = {};
        let purchaseHistory: any[] = [];
        
        if (user) {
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

        const { data, error } = await supabase.functions.invoke('analyze-manual-entry', {
          body: { 
            itemName, 
            price: itemPrice, 
            currencyCode: userCountry ? getCurrencyCode(userCountry) : 'USD',
            monthly_wage: monthlyWage,
            age: userAge,
            exchange_rates: exchangeRates,
            purchase_history: purchaseHistory
          },
        });
        
        if (error || !data?.success) {
          console.error('EDGE FUNCTION CRASH: analyze-manual-entry failed — error:', JSON.stringify(error), '| data:', JSON.stringify(data));
          // Fallback to client logic handled below
        } else {
          itemCategory = data.category || 'Miscellaneous';
          itemScore = typeof data.score === 'number' ? data.score : 0;
          itemInsight = data.insight || '';
          manualRoast = data.roast || '';
        }
      } catch (e: any) {
        console.error('EDGE FUNCTION CRASH: analyze-manual-entry threw —', e?.message ?? e);
      } finally {
        setAnalyzing(false);
      }
    }

    // For manual mode (or if AI didn't return a score/insight), compute client-side fallback
    if (!itemScore && !itemInsight) {
      if (monthlyWage > 0) {
        if (itemPrice > monthlyWage * 0.5) { itemScore = 15; itemInsight = 'You cannot afford this right now.'; }
        else if (itemPrice > monthlyWage * 0.15) { itemScore = 40; itemInsight = 'This is a hefty chunk of your income.'; }
        else if (itemPrice > monthlyWage * 0.025) { itemScore = 65; itemInsight = 'Fair price for the value.'; }
        else { itemScore = 85; itemInsight = 'Solid deal, barely dents your budget.'; }
      } else {
        if (itemPrice > 500) { itemScore = 15; itemInsight = 'Very expensive. Impulse check.'; }
        else if (itemPrice > 100) { itemScore = 40; itemInsight = 'Think twice before pulling the trigger.'; }
        else if (itemPrice > 20) { itemScore = 65; itemInsight = 'Seems reasonably priced.'; }
        else { itemScore = 85; itemInsight = 'Low cost, high potential utility.'; }
      }
    }

    router.push({
      pathname: '/roast',
      params: {
        name: itemName,
        price: String(itemPrice),
        monthlyWage: String(monthlyWage),
        age: String(userAge),
        photoUri: photoUri || '',
        country: userCountry,
        category: itemCategory,
        score: String(itemScore),
        insight: itemInsight,
        roast: manualRoast,
      },
    });
  };

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          {/* Hero Section */}
          <View style={styles.heroRow}>
            {/* Left Column (55% width, flexShrink 1) */}
            <View style={styles.heroLeft}>
              <Text style={styles.heroTitle}>Buy smart.</Text>
              <Text 
                style={styles.heroHighlight}
                adjustsFontSizeToFit={true}
                numberOfLines={1}
                minimumFontScale={0.5}
              >
                Not impulsive.
              </Text>
              
              <Text style={styles.heroSubtext}>
                Psychological financial analysis to prevent impulsive spending.
              </Text>
            </View>

            {/* Right Column Holographic Visual */}
            <View style={styles.heroRight}>
              {/* Hologram Base (SVG Ellipse) */}
              <View style={styles.hologramBaseContainer}>
                <Svg width="120" height="40" viewBox="0 0 120 40">
                  <Ellipse 
                    cx="60" 
                    cy="20" 
                    rx="50" 
                    ry="15" 
                    stroke="#00FF00" 
                    strokeWidth="2" 
                    fill="rgba(0, 255, 0, 0.1)" 
                  />
                  <Ellipse 
                    cx="60" 
                    cy="20" 
                    rx="30" 
                    ry="8" 
                    stroke="#00FF00" 
                    strokeWidth="1" 
                    fill="none" 
                  />
                </Svg>
              </View>

              {/* Worth Meter Graphic (Transparent PNG with Green Glow) */}
              <View style={styles.worthMeterWrapper}>
                <Image 
                  source={require('../../assets/worth_meter.png')} 
                  style={styles.worthMeterGraphic} 
                  resizeMode="contain" 
                />
              </View>
            </View>
          </View>

          {/* Snap It */}
          <TouchableOpacity
            style={styles.snapBtn}
            onPress={() => router.push('/snap')}
            activeOpacity={0.8}
          >
            <View style={styles.snapIconContainer}>
              <Ionicons name="scan-outline" size={24} color="#00FF00" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.snapBtnText}>SNAP IT</Text>
              <Text style={styles.snapBtnHint}>AI-powered price tag scanner</Text>
            </View>
            <Ionicons name="chevron-forward-outline" size={20} color="#888888" />
          </TouchableOpacity>

          {photoUri && (
            <View style={styles.photoPreview}>
              <Image source={{ uri: photoUri }} style={styles.photoThumb} />
              <TouchableOpacity onPress={() => setPhotoUri(null)}>
                <Text style={styles.photoRemove}>✕ Remove</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Core Input System */}
          <View style={styles.inputCard}>
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[styles.toggleBtn, mode === 'link' && styles.toggleBtnActive]}
                onPress={() => setMode('link')}
              >
                <Ionicons 
                  name="link-outline" 
                  size={16} 
                  color={mode === 'link' ? '#00FF00' : '#888888'} 
                  style={{ marginRight: 6 }} 
                />
                <Text style={[styles.toggleText, mode === 'link' && styles.toggleTextActive]}>
                  Paste URL
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, mode === 'manual' && styles.toggleBtnActive]}
                onPress={() => setMode('manual')}
              >
                <Ionicons 
                  name="create-outline" 
                  size={16} 
                  color={mode === 'manual' ? '#00FF00' : '#888888'} 
                  style={{ marginRight: 6 }} 
                />
                <Text style={[styles.toggleText, mode === 'manual' && styles.toggleTextActive]}>
                  Manual Entry
                </Text>
              </TouchableOpacity>
            </View>

            {mode === 'link' ? (
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.input}
                  placeholder="https://store.com/item..."
                  placeholderTextColor="#888888"
                  value={url}
                  onChangeText={setUrl}
                  autoCapitalize="none"
                  keyboardAppearance="dark"
                />
                <TouchableOpacity style={styles.inputInnerIcon} onPress={() => router.push('/snap')}>
                  <Ionicons name="scan-outline" size={20} color="#00FF00" />
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <TextInput
                  style={[styles.input, { marginBottom: 12 }]}
                  placeholder="Item Name (e.g. Sneakers)"
                  placeholderTextColor="#888888"
                  value={name}
                  onChangeText={setName}
                  keyboardAppearance="dark"
                />
                <TextInput
                  style={styles.input}
                  placeholder={`Price (${currencySymbol})`}
                  placeholderTextColor="#888888"
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                  keyboardAppearance="dark"
                />
              </>
            )}

            <View style={styles.inputFooter}>
              <View style={styles.footerRow}>
                <Ionicons name="lock-closed-outline" size={12} color="#888888" />
                <Text style={styles.footerText}>We don't store your links</Text>
              </View>
              <TouchableOpacity style={styles.footerRow} onPress={handleHowItWorks} activeOpacity={0.7}>
                <Text style={styles.footerTextGreen}>How it works</Text>
                <Ionicons name="information-circle-outline" size={14} color="#00FF00" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Climax CTA */}
          <View style={styles.ctaContainer}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={handleRunRealityCheck}
              activeOpacity={0.8}
              disabled={analyzing}
            >
              <LinearGradient
                colors={['#5cff00', '#00b300']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.actionBtnGradient}
              >
                <Ionicons name="analytics" size={20} color="#060606" style={{ marginRight: 8 }} />
                <Text style={styles.actionBtnText}>{analyzing ? 'ANALYZING...' : 'RUN FINANCIAL INSIGHT'}</Text>
              </LinearGradient>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
              <Ionicons name="sparkles-outline" size={14} color="#00FF00" style={{ marginRight: 4 }} />
              <Text style={styles.ctaSubtext}>Takes 5-10 seconds • Scans prices, reviews, alternatives & more</Text>
            </View>
          </View>

          {/* Result Preview List */}
          <Text style={styles.gridTitle}>PREVIEW OF YOUR RESULTS</Text>
          <View style={styles.previewList}>
            
            {/* 1. Time Spent */}
            <View style={styles.previewListItem}>
              <View style={[styles.previewIconBox, { backgroundColor: 'rgba(168, 85, 247, 0.1)' }]}>
                <Ionicons name="time-outline" size={24} color="#A855F7" />
              </View>
              <View style={styles.previewListText}>
                <Text style={styles.previewListLabel}>TIME SPENT</Text>
                <Text style={styles.previewListSubtext}>Hours of life</Text>
              </View>
              <Text style={styles.previewListValue}>14h</Text>
            </View>

            {/* 2. Weekly Bleed */}
            <View style={styles.previewListItem}>
              <View style={[styles.previewIconBox, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]}>
                <Ionicons name="water-outline" size={24} color="#FF3B30" />
              </View>
              <View style={styles.previewListText}>
                <Text style={styles.previewListLabel}>WEEKLY BLEED</Text>
                <Text style={styles.previewListSubtext}>Of your income</Text>
              </View>
              <Text style={styles.previewListValue}>3.5%</Text>
            </View>

            {/* 3. Future Regret */}
            <View style={[styles.previewListItem, { borderBottomWidth: 0 }]}>
              <View style={[styles.previewIconBox, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]}>
                <Ionicons name="trending-up-outline" size={24} color="#FF3B30" />
              </View>
              <View style={styles.previewListText}>
                <Text style={styles.previewListLabel}>FUTURE REGRET</Text>
                <Text style={styles.previewListSubtext}>Based on trends</Text>
              </View>
              <Text style={[styles.previewListValue, { color: '#FF3B30' }]}>HIGH</Text>
            </View>

          </View>

          {/* Bottom Trust Bar */}
          <View style={styles.trustBarRow}>
            <View style={styles.trustItem}>
              <Ionicons name="shield-checkmark-outline" size={16} color="#00FF00" style={{ marginRight: 6 }} />
              <Text style={styles.trustBoxText}>Backed by real data. Not opinions.</Text>
            </View>
            <View style={styles.trustItem}>
              <Ionicons name="lock-closed-outline" size={16} color="#888888" style={{ marginRight: 6 }} />
              <Text style={styles.trustBoxText}>No data stored. 100% private.</Text>
            </View>
          </View>
          
          <View style={{ height: 100 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#060606' },
  container: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingTop: 24,
  },
  // Hero Section
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
    zIndex: 10,
  },
  heroLeft: {
    width: '55%',
    flexShrink: 1,
    paddingRight: 8,
  },
  heroTitle: {
    fontSize: 40,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 44,
  },
  heroHighlight: {
    fontSize: 40,
    fontWeight: '900',
    color: '#00FF00',
    letterSpacing: -1,
    lineHeight: 44,
    marginBottom: 12,
  },
  heroSubtext: {
    color: '#888888',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 20,
  },
  // Hero Right Visual
  heroRight: {
    width: '45%',
    height: 220,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hologramBaseContainer: {
    position: 'absolute',
    bottom: 10,
    shadowColor: '#00FF00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 10,
  },
  worthMeterWrapper: {
    position: 'absolute',
    bottom: 25,
    shadowColor: '#00FF00',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 10,
    zIndex: 5,
  },
  worthMeterGraphic: {
    width: 170,
    height: 136,
  },
  // Snap It
  snapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121212',
    borderRadius: 16,
    padding: 16,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#222222',
  },
  snapIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#222222',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  snapBtnText: {
    color: '#00FF00',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1,
  },
  snapBtnHint: {
    color: '#888888',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  // Photo
  photoPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121212',
    padding: 8,
    borderRadius: 12,
    marginBottom: 32,
  },
  photoThumb: {
    width: 50, height: 50,
    borderRadius: 8,
    marginRight: 16,
  },
  photoRemove: { color: '#FF3B30', fontSize: 13, fontWeight: 'bold' },
  // Input Card
  inputCard: {
    backgroundColor: 'transparent',
    marginBottom: 32,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#121212',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#222222',
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  toggleBtnActive: { backgroundColor: '#222222' },
  toggleText: { color: '#888888', fontWeight: '700', fontSize: 13 },
  toggleTextActive: { color: '#00FF00' },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: '#121212',
    color: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#222222',
  },
  inputInnerIcon: {
    position: 'absolute',
    right: 16,
  },
  inputFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    color: '#888888',
    fontSize: 12,
  },
  footerTextGreen: {
    color: '#00FF00',
    fontSize: 12,
  },
  // CTA
  ctaContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  actionBtn: {
    width: '100%',
    borderRadius: 30,
    shadowColor: '#00FF00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  actionBtnGradient: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 30,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#060606',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  ctaSubtext: {
    color: '#888888',
    fontSize: 11,
    fontWeight: '500',
  },
  // Grid
  gridTitle: {
    color: '#888888',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 16,
  },
  previewList: {
    backgroundColor: '#121212',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
    paddingHorizontal: 20,
  },
  previewListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  previewIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  previewListText: {
    flex: 1,
  },
  previewListLabel: {
    color: '#E0E0E0',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  previewListSubtext: {
    color: '#888888',
    fontSize: 12,
    marginTop: 4,
  },
  previewListValue: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
  // Trust Bar
  trustBarRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-start',
    gap: 16,
  },
  trustItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  trustBoxText: {
    flex: 1,
    color: '#888888',
    fontSize: 10,
    lineHeight: 14,
  },
});
