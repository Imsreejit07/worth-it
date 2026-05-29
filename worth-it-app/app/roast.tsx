import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Share,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { triggerHaptic } from '../src/utils/haptics';
import * as Sharing from 'expo-sharing';
import { BlurView } from 'expo-blur';
import ViewShot from 'react-native-view-shot';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/utils/theme';
import { calculateSweatFactor, calculateWeeklyBleed, calculateFutureRegret } from '../src/utils/mathLogic';
import { generateRoast, Purchase } from '../src/utils/roastLogic';
import { supabase } from '../src/utils/supabase';
import { getCurrencySymbol, getCurrencyCode, getSymbolFromCode } from '../src/utils/currency';
import { getScoreConfig } from '../src/utils/scoreLogic';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - theme.spacing.l * 2;
const CARD_HEIGHT = CARD_WIDTH * (16 / 9);

// Compute a client-side fallback score based on price vs monthly income ratio
function computeClientScore(price: number, monthlyIncome: number): number {
  if (monthlyIncome > 0) {
    if (price > monthlyIncome * 0.5) return 15;
    if (price > monthlyIncome * 0.15) return 40;
    if (price > monthlyIncome * 0.025) return 65;
    return 85;
  }
  if (price > 500) return 15;
  if (price > 100) return 40;
  if (price > 20) return 65;
  return 85;
}

const BUTTON_PAIRS = [
  { buy: "Do It Anyway", reject: "Rare Good Decision" },
  { buy: "Burn Money", reject: "Wallet Saved" },
  { buy: "Future Regret", reject: "Crisis Avoided" },
  { buy: "Swipe Away", reject: "Financial Maturity" },
  { buy: "Probably Worth It", reject: "Walk Away" },
  { buy: "Main Character Move", reject: "Budget Protected" },
  { buy: "Impulse Activated", reject: "Temptation Defeated" },
  { buy: "Treat Yourself", reject: "Stay Disciplined" },
  { buy: "Go Financially Blind", reject: "Smart Recovery" },
  { buy: "Looks Expensive Enough", reject: "Not Worth the Damage" },
  { buy: "Buy First, Think Later", reject: "Thinking Detected" },
  { buy: "Luxury Incoming", reject: "Savings Survived" },
  { buy: "Drain the Wallet", reject: "Mission Aborted" },
  { buy: "Looks Cool Though", reject: "Reality Check" },
  { buy: "Consumerism Wins", reject: "Humanity Wins" },
  { buy: "Regret Loading…", reject: "Disaster Avoided" },
  { buy: "Another Bad Idea", reject: "Character Development" },
  { buy: "Your Wallet Can Cry", reject: "Peace Restored" },
  { buy: "Looks Necessary", reject: "Definitely Not Needed" },
  { buy: "Go On Then", reject: "Be Sensible Once" }
];

export default function Roast() {
  const { name, price, monthlyWage, age, photoUri, country, category, score, insight, roast } = useLocalSearchParams();
  const viewShotRef = useRef<ViewShot>(null);
  const [purchaseHistory, setPurchaseHistory] = useState<Purchase[]>([]);
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [actionLoading, setActionLoading] = useState(false);

  const itemPrice = parseFloat(price as string);
  const wage = parseFloat((monthlyWage as string) || '0');
  const userAge = parseInt((age as string) || '22', 10);
  const hasPhoto = !!photoUri && (photoUri as string).length > 0;
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol(country as string));

  const sweatFactor = calculateSweatFactor(itemPrice, wage);
  const weeklyBleed = calculateWeeklyBleed(itemPrice, wage);
  const futureRegret = calculateFutureRegret(itemPrice, 10, 0.07);

  // Resolve category, score, and insight
  const resolvedCategory = (category as string) || 'Miscellaneous';
  let resolvedScore = parseInt(score as string, 10);
  if (isNaN(resolvedScore)) resolvedScore = computeClientScore(itemPrice, wage);
  const resolvedInsight = (insight as string) || 'No AI insight provided for this scan.';
  const scoreConfig = getScoreConfig(resolvedScore);

  const dynamicButtons = React.useMemo(() => {
    const randomIndex = Math.floor(Math.random() * BUTTON_PAIRS.length);
    return BUTTON_PAIRS[randomIndex];
  }, []);

  // Fetch purchase history and log current purchase
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch history
      const { data: history } = await supabase
        .from('purchases')
        .select('item_name, price, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (history) {
        setPurchaseHistory(history.map(h => ({
          item_name: h.item_name,
          price: Number(h.price),
          created_at: h.created_at,
        })));
      }

      // Fetch profile for currency symbol just like history.tsx
      const { data: profile } = await supabase
        .from('profiles')
        .select('display_currency')
        .eq('id', user.id)
        .single();

      let currentCode = 'USD';
      if (profile?.display_currency) {
        setCurrencySymbol(getSymbolFromCode(profile.display_currency));
        currentCode = profile.display_currency;
        setCurrencyCode(currentCode);
      }

    })();
  }, []);

  // Generate roast with dynamic Brain logic, or use backend AI roast if provided
  const roastMessage = React.useMemo(() => {
    if (roast && typeof roast === 'string' && roast.trim().length > 0) {
      return roast;
    }
    return generateRoast(
      itemPrice, wage, weeklyBleed, sweatFactor, futureRegret,
      userAge, name as string, purchaseHistory, currencySymbol
    );
  }, [roast, purchaseHistory, currencySymbol]);

  useEffect(() => {
    triggerHaptic('notificationError');
  }, []);

  const handleAddToWishlist = async () => {
    triggerHaptic('notificationSuccess');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      await supabase.from('wishlist').insert({
        user_id: user.id,
        item_name: name || 'Scanned Item',
        price: itemPrice,
        currency: currencyCode,
        category: resolvedCategory
      });
      router.push('/wishlist');
    } catch (e) {
      console.warn(e);
    }
  };

  const handleTrackPrice = async () => {
    triggerHaptic('notificationSuccess');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      await supabase.from('price_tracker').insert({
        user_id: user.id,
        item_name: name || 'Scanned Item',
        target_price: itemPrice * 0.8, // default target is 20% off
        current_price: itemPrice,
        currency: currencyCode,
      });
      router.push('/price-tracker');
    } catch (e) {
      console.warn(e);
    }
  };

  const handleShare = async () => {
    try {
      if (viewShotRef.current?.capture) {
        const uri = await viewShotRef.current.capture();
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Share the Shame',
          });
        } else {
          await Share.share({
            message: `I almost bought ${name} for ${currencySymbol}${itemPrice.toFixed(2)}. That's ${sweatFactor !== null ? sweatFactor + ' hours of my life' : 'way too much'}. 💀 #WorthItApp`,
          });
        }
      }
    } catch {
      await Share.share({
        message: `I almost bought ${name} for ${currencySymbol}${itemPrice.toFixed(2)}. That's ${sweatFactor !== null ? sweatFactor + ' hours of my life' : 'way too much'}. 💀 #WorthItApp`,
      });
    }
  };

  const handleAction = async (status: 'bought' | 'rejected') => {
    try {
      setActionLoading(true);
      triggerHaptic('selection');
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.back();
        return;
      }

      const { data: ratesData } = await supabase.from('currency_rates').select('rates').eq('base_currency', 'USD').single();
      const rate = ratesData?.rates?.[currencyCode] || 1;
      const basePriceUsd = itemPrice / rate;
      
      const { error } = await supabase.from('purchases').insert({
        user_id: user.id,
        item_name: name as string,
        price: itemPrice,
        base_price_usd: basePriceUsd,
        category: resolvedCategory,
        score: resolvedScore,
        insight: resolvedInsight,
        original_currency: currencyCode,
        status,
      });
        
      if (error) throw error;
      
      router.replace('/(tabs)/history');
    } catch (err) {
      console.error('Failed to update status:', err);
      // fallback routing if it fails
      router.back();
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* 9:16 Capturable Card */}
      <ViewShot
        ref={viewShotRef}
        options={{ format: 'png', quality: 1.0 }}
        style={styles.cardWrapper}
      >
        <View style={styles.card}>
          {/* Blurred photo background */}
          {hasPhoto && (
            <View style={StyleSheet.absoluteFill}>
              <Image
                source={{ uri: photoUri as string }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
            </View>
          )}

          <View style={[StyleSheet.absoluteFill, styles.darkOverlay]} />

          {/* Content */}
          <View style={styles.cardContent}>
            <View style={styles.headerSection}>
              {/* Score Label Badge instead of raw score */}
              <View style={[styles.scoreBadge, { borderColor: scoreConfig.color }]}>
                <Ionicons name={scoreConfig.icon} size={14} color={scoreConfig.color} style={{ marginRight: 6 }} />
                <Text style={[styles.scoreBadgeText, { color: scoreConfig.color }]}>{scoreConfig.label}</Text>
              </View>
              
              <Text style={styles.itemName} numberOfLines={2}>{name}</Text>
              
              {/* Insight string right underneath item name */}
              <Text style={styles.itemInsight} numberOfLines={2}>{resolvedInsight}</Text>
              
              <Text style={styles.itemPrice}>{currencySymbol}{itemPrice.toFixed(2)}</Text>
            </View>

            <View style={styles.statsGrid}>
              {sweatFactor !== null && (
                <>
                  <View style={styles.statCell}>
                    <Text style={styles.statIcon}>⏱️</Text>
                    <Text style={styles.statValue}>{sweatFactor}</Text>
                    <Text style={styles.statLabel}>HOURS OF WORK</Text>
                  </View>
                  <View style={styles.statCell}>
                    <Text style={styles.statIcon}>🩸</Text>
                    <Text style={styles.statValue}>{weeklyBleed}%</Text>
                    <Text style={styles.statLabel}>WEEKLY BLEED</Text>
                  </View>
                </>
              )}
              <View style={[styles.statCell, styles.statCellWide]}>
                <Text style={styles.statIcon}>📈</Text>
                <Text style={[styles.statValue, { color: theme.colors.danger }]}>
                  {currencySymbol}{futureRegret}
                </Text>
                <Text style={styles.statLabel}>
                  {sweatFactor === null ? 'FUTURE REGRET (SINCE YOU HID YOUR WAGE)' : 'FUTURE REGRET (10 YRS)'}
                </Text>
              </View>
            </View>

            <View style={styles.roastBubble}>
              <Text style={styles.roastText}>"{roastMessage}"</Text>
            </View>

            <Text style={styles.watermark}>worthit.app 💀</Text>
          </View>
        </View>
      </ViewShot>

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.shareBtn} onPress={handleShare} activeOpacity={0.8}>
          <Text style={styles.shareBtnText}>📤 SHARE THE SHAME</Text>
        </TouchableOpacity>
        
        <View style={styles.decisionRow}>
          <TouchableOpacity 
            style={styles.rejectedBtn} 
            onPress={() => handleAction('rejected')} 
            activeOpacity={0.8}
            disabled={actionLoading}
          >
            <Text style={styles.rejectedBtnText}>{dynamicButtons.reject}</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.boughtBtn} 
            onPress={() => handleAction('bought')} 
            activeOpacity={0.8}
            disabled={actionLoading}
          >
            <Text style={styles.boughtBtnText}>{dynamicButtons.buy}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.utilityRow}>
          <TouchableOpacity style={styles.utilityBtn} onPress={handleAddToWishlist} activeOpacity={0.8}>
            <Ionicons name="heart-outline" size={18} color="#39FF14" style={{ marginRight: 6 }} />
            <Text style={styles.utilityBtnText}>Wishlist</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.utilityBtn} onPress={handleTrackPrice} activeOpacity={0.8}>
            <Ionicons name="pulse-outline" size={18} color="#39FF14" style={{ marginRight: 6 }} />
            <Text style={styles.utilityBtnText}>Track Price</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: theme.colors.background,
    justifyContent: 'center', alignItems: 'center',
    paddingVertical: theme.spacing.m,
  },
  cardWrapper: {
    width: CARD_WIDTH, height: CARD_HEIGHT,
    borderRadius: theme.borderRadius.l,
    overflow: 'hidden',
    marginBottom: theme.spacing.l,
  },
  card: {
    flex: 1, backgroundColor: '#0A0A0A',
    borderRadius: theme.borderRadius.l, overflow: 'hidden',
  },
  darkOverlay: { backgroundColor: 'rgba(0, 0, 0, 0.65)' },
  cardContent: {
    flex: 1, padding: theme.spacing.l,
    justifyContent: 'space-between',
  },
  headerSection: { alignItems: 'center' },
  scoreBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 4,
    borderRadius: 16, borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    marginBottom: theme.spacing.m,
  },
  scoreBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  itemName: {
    color: '#FFFFFF', fontSize: 20, fontWeight: '800',
    textAlign: 'center', marginBottom: 4,
  },
  itemInsight: {
    color: '#888888', fontSize: 11, fontStyle: 'italic',
    textAlign: 'center', marginBottom: 16, paddingHorizontal: 16,
  },
  itemPrice: { color: theme.colors.text, fontSize: 42, fontWeight: '900' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  statCell: {
    width: '48%', backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: theme.borderRadius.m, padding: theme.spacing.m,
    alignItems: 'center', marginBottom: theme.spacing.s,
  },
  statCellWide: { width: '100%' },
  statIcon: { fontSize: 20, marginBottom: theme.spacing.xs },
  statValue: { color: theme.colors.primary, fontSize: 22, fontWeight: '900' },
  statLabel: {
    color: 'rgba(255,255,255,0.4)', fontSize: 9,
    fontWeight: '800', letterSpacing: 1, marginTop: 2, textAlign: 'center',
  },
  roastBubble: {
    backgroundColor: 'rgba(57, 255, 20, 0.1)',
    borderLeftWidth: 3, borderLeftColor: theme.colors.primary,
    borderRadius: theme.borderRadius.m, padding: theme.spacing.m,
  },
  roastText: {
    color: theme.colors.text, fontSize: 14,
    fontWeight: '700', fontStyle: 'italic', lineHeight: 20,
  },
  watermark: {
    color: 'rgba(255,255,255,0.2)', fontSize: 11,
    textAlign: 'center', fontWeight: '600',
  },
  actions: { width: CARD_WIDTH },
  shareBtn: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.m, borderRadius: theme.borderRadius.xl,
    alignItems: 'center', marginBottom: theme.spacing.m,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5, shadowRadius: 12, elevation: 6,
  },
  shareBtnText: {
    color: '#000000', fontSize: 16, fontWeight: '900', letterSpacing: 1,
  },
  decisionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  rejectedBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    borderWidth: 1,
    borderColor: '#FF3B30',
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.m,
    alignItems: 'center',
  },
  rejectedBtnText: {
    color: '#FF3B30',
    fontSize: 14,
    fontWeight: '800',
  },
  boughtBtn: {
    flex: 1,
    backgroundColor: 'rgba(57, 255, 20, 0.1)',
    borderWidth: 1,
    borderColor: '#39FF14',
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.m,
    alignItems: 'center',
  },
  boughtBtnText: {
    color: '#39FF14',
    fontSize: 14,
    fontWeight: '800',
  },
  utilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
  },
  utilityBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: theme.spacing.s,
    borderRadius: theme.borderRadius.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  utilityBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
