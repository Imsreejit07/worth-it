import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  SafeAreaView,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle } from 'react-native-svg';
import { theme } from '../utils/theme';
import { supabase } from '../utils/supabase';
import { getCurrencySymbol, getCurrencyCode } from '../utils/currency';
import { router, usePathname } from 'expo-router';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { triggerHaptic } from '../utils/haptics';

const { width: SCREEN_W } = Dimensions.get('window');

interface DrawerMenuProps {
  visible: boolean;
  onClose: () => void;
  userName: string;
}

const DRAWER_WIDTH = SCREEN_W * 0.8;

export default function DrawerMenu({ visible, onClose, userName }: DrawerMenuProps) {
  const [shouldRender, setShouldRender] = useState(visible);
  const pathname = usePathname();
  
  // Animation Values
  const translateX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  // Stagger items
  const staggerValues = useRef([...Array(8)].map(() => new Animated.Value(20))).current;
  const staggerOpacities = useRef([...Array(8)].map(() => new Animated.Value(0))).current;

  // Real Data States
  const [totalSaved, setTotalSaved] = useState<number>(0);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [disciplineScore, setDisciplineScore] = useState(50);

  if (visible && !shouldRender) {
    setShouldRender(true);
  }

  useEffect(() => {
    // Pulse animation loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    if (visible) {
      triggerHaptic('impactHeavy');
      
      // Fetch dynamic saved amount
      (async () => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return;

          const { data: profile } = await supabase.from('profiles').select('country').eq('id', user.id).single();
          let cCode = 'USD';
          if (profile?.country) {
            setCurrencySymbol(getCurrencySymbol(profile.country));
            cCode = getCurrencyCode(profile.country);
          }

          const { data: ratesData } = await supabase.from('currency_rates').select('rates').eq('base_currency', 'USD').single();
          const exchangeRates = ratesData?.rates || {};

          const { data: purchases } = await supabase.from('purchases').select('price, original_currency, status, score').eq('user_id', user.id);
          
          if (purchases && purchases.length > 0) {
            let goodCount = 0;
            const total = purchases.reduce((sum, item) => {
              if (item.status === 'rejected') goodCount++;
              else if (item.status === 'bought' && item.score !== null && item.score >= 55) goodCount++;

              if (item.status !== 'rejected') return sum;
              
              const itemCurrency = item.original_currency || 'USD';
              if (itemCurrency === cCode) return sum + Number(item.price);
              
              const itemRate = itemCurrency === 'USD' ? 1 : exchangeRates[itemCurrency];
              const targetRate = cCode === 'USD' ? 1 : exchangeRates[cCode];
              
              if (itemRate && targetRate) {
                return sum + (Number(item.price) / itemRate) * targetRate;
              }
              return sum;
            }, 0);
            setTotalSaved(total);
            setDisciplineScore(Math.round((goodCount / purchases.length) * 100));
          } else {
            setTotalSaved(0);
            setDisciplineScore(50);
          }
        } catch (err) {
          console.error("Failed to fetch saved amount:", err);
        }
      })();
      
      Animated.parallel([
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
          damping: 22,
          stiffness: 220,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 76,
          duration: 1200,
          delay: 200,
          useNativeDriver: false,
        }),
      ]).start();

      // Stagger entrance for items
      Animated.stagger(
        60,
        staggerValues.map((val, i) =>
          Animated.parallel([
            Animated.spring(val, {
              toValue: 0,
              useNativeDriver: true,
              damping: 15,
            }),
            Animated.timing(staggerOpacities[i], {
              toValue: 1,
              duration: 300,
              useNativeDriver: true,
            }),
          ])
        )
      ).start();

    } else {
      Animated.parallel([
        Animated.spring(translateX, {
          toValue: -DRAWER_WIDTH,
          useNativeDriver: true,
          damping: 22,
          stiffness: 220,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setShouldRender(false);
          // reset animations
          progressAnim.setValue(0);
          staggerValues.forEach(v => v.setValue(20));
          staggerOpacities.forEach(v => v.setValue(0));
        }
      });
    }
  }, [visible]);

  const handleLogOut = async () => {
    triggerHaptic('notificationError');
    try {
      onClose();
      await supabase.auth.signOut();
    } catch (e) {
      console.warn("Log out error:", e);
    } finally {
      router.replace('/onboarding');
    }
  };

  const getScoreLabel = () => {
    if (disciplineScore >= 80) return 'GLADIATOR';
    if (disciplineScore >= 60) return 'GROWING';
    if (disciplineScore >= 40) return 'AVERAGE';
    return 'MENACE';
  };

  const getScoreLabelColor = () => {
    if (disciplineScore >= 80) return '#39FF14';
    if (disciplineScore >= 60) return '#3B82F6';
    if (disciplineScore >= 40) return '#FFC107';
    return '#FF3B30';
  };

  const navigateTo = (path: any) => {
    triggerHaptic('selection');
    onClose();
    if (pathname !== path) {
      router.push(path);
    }
  };

  if (!shouldRender) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? 'box-none' : 'none'}>
      {/* Backdrop */}
      <Animated.View
        style={[styles.backdrop, { opacity: backdropOpacity }]}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill} />
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          onPress={() => {
            triggerHaptic('impactLight');
            onClose();
          }}
          activeOpacity={1}
          disabled={!visible}
        />
      </Animated.View>

      {/* Drawer Panel */}
      <Animated.View
        style={[styles.drawer, { transform: [{ translateX }] }]}
      >
        <LinearGradient
          colors={['rgba(20,20,20,0.95)', 'rgba(6,6,6,0.98)', 'rgba(2,2,2,1)']}
          style={StyleSheet.absoluteFill}
        />
        
        {/* Animated glowing border edge */}
        <LinearGradient
          colors={['rgba(57, 255, 20, 0)', 'rgba(57, 255, 20, 0.8)', 'rgba(57, 255, 20, 0)']}
          style={styles.glowingBorder}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />

        <SafeAreaView style={styles.drawerInner}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            
            {/* 1. UPPER PROFILE CONTAINER & DISCIPLINE SCORE */}
            <Animated.View 
              style={[styles.profileContainer, { opacity: staggerOpacities[0], transform: [{ translateY: staggerValues[0] }] }]}
            >
              <View style={styles.profileRow}>
                <View style={styles.avatarContainer}>
                  {/* Pulsing ring */}
                  <Animated.View style={[styles.avatarPulse, { transform: [{ scale: pulseAnim }] }]} />
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {userName ? userName.charAt(0).toUpperCase() : 'S'}
                    </Text>
                  </View>
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.profileGreeting}>Welcome back,</Text>
                  <Text style={styles.profileName} numberOfLines={1}>{userName || 'Sreejit Das'}</Text>
                  
                  <View style={[styles.proBadge, { backgroundColor: getScoreLabelColor() }]}>
                    <Ionicons name={disciplineScore >= 60 ? "trending-up" : "warning"} size={10} color="#000" style={{ marginRight: 2 }} />
                    <Text style={styles.proBadgeText}>{getScoreLabel()}</Text>
                  </View>
                </View>
              </View>


            </Animated.View>

            {/* 2. "YOU'VE SAVED" METRIC CARD */}
            <Animated.View style={[styles.savedCardWrapper, { opacity: staggerOpacities[1], transform: [{ translateY: staggerValues[1] }] }]}>
              <LinearGradient
                colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
                style={styles.savedCard}
              >
                <View style={styles.savedLeft}>
                  <Text style={styles.savedLabel}>You've saved</Text>
                  <Text style={styles.savedAmount}>{currencySymbol}{Math.round(totalSaved).toLocaleString()}</Text>
                  <Text style={styles.savedSubtext}>from impulsive spending</Text>
                </View>
                <View style={styles.savedRight}>
                  <Svg width="60" height="30" viewBox="0 0 60 30" style={styles.sparkline}>
                    {/* Shadow for sparkline */}
                    <Path
                      d="M 0 25 L 15 20 L 30 18 L 45 10 L 60 5"
                      fill="none"
                      stroke="rgba(57, 255, 20, 0.3)"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <Path
                      d="M 0 25 L 15 20 L 30 18 L 45 10 L 60 5"
                      fill="none"
                      stroke="#39FF14"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <Circle cx="0" cy="25" r="2.5" fill="#39FF14" />
                    <Circle cx="15" cy="20" r="2.5" fill="#39FF14" />
                    <Circle cx="30" cy="18" r="2.5" fill="#39FF14" />
                    <Circle cx="45" cy="10" r="2.5" fill="#39FF14" />
                    <Circle cx="60" cy="5" r="2.5" fill="#39FF14" />
                  </Svg>
                  <Ionicons name="chevron-forward" size={16} color="#888888" />
                </View>
              </LinearGradient>
            </Animated.View>

            {/* 3. NAVIGATION SECTIONS */}
            <Animated.View style={[styles.navSection, { opacity: staggerOpacities[2], transform: [{ translateY: staggerValues[2] }] }]}>
              <Text style={styles.sectionHeader}>MAIN</Text>
              
              <TouchableOpacity style={[styles.navItem, pathname === '/' || pathname === '/(tabs)' || pathname === '/(tabs)/index' ? styles.navItemActive : null]} onPress={() => navigateTo('/')}>
                {pathname === '/' || pathname === '/(tabs)' || pathname === '/(tabs)/index' ? (
                  <LinearGradient colors={['rgba(57, 255, 20, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} start={{x: 0, y: 0}} end={{x: 1, y: 0}} />
                ) : null}
                <Ionicons name="home-outline" size={22} color="#39FF14" style={styles.navIcon} />
                <Text style={styles.navLabel}>Home</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={[styles.navItem, pathname === '/(tabs)/history' ? styles.navItemActive : null]} onPress={() => navigateTo('/(tabs)/history')}>
                {pathname === '/(tabs)/history' ? (
                  <LinearGradient colors={['rgba(57, 255, 20, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} start={{x: 0, y: 0}} end={{x: 1, y: 0}} />
                ) : null}
                <Ionicons name="document-text-outline" size={22} color="#39FF14" style={styles.navIcon} />
                <Text style={styles.navLabel}>Purchase History</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={[styles.navItem, pathname === '/snap' ? styles.navItemActive : null]} onPress={() => navigateTo('/snap')}>
                {pathname === '/snap' ? (
                  <LinearGradient colors={['rgba(57, 255, 20, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} start={{x: 0, y: 0}} end={{x: 1, y: 0}} />
                ) : null}
                <Ionicons name="scan-outline" size={22} color="#39FF14" style={styles.navIcon} />
                <Text style={styles.navLabel}>AI Scan</Text>
              </TouchableOpacity>
            </Animated.View>
            
            <Animated.View style={{ opacity: staggerOpacities[3] }}><View style={styles.divider} /></Animated.View>

            <Animated.View style={[styles.navSection, { opacity: staggerOpacities[4], transform: [{ translateY: staggerValues[4] }] }]}>
              <Text style={styles.sectionHeader}>TOOLS</Text>
              <TouchableOpacity style={styles.navItem} onPress={() => navigateTo('/price-tracker')}>
                <Ionicons name="pulse-outline" size={22} color="#39FF14" style={styles.navIcon} />
                <Text style={styles.navLabel}>Price Tracker</Text>
                
                <LinearGradient
                  colors={['rgba(255, 59, 48, 0.2)', 'rgba(255, 59, 48, 0.05)']}
                  style={styles.hotBadge}
                >
                  <Text style={styles.hotBadgeText}>Hot</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity style={styles.navItem} onPress={() => navigateTo('/wishlist')}>
                <Ionicons name="heart-outline" size={22} color="#39FF14" style={styles.navIcon} />
                <Text style={styles.navLabel}>Wishlist</Text>
              </TouchableOpacity>
            </Animated.View>
            
            <Animated.View style={{ opacity: staggerOpacities[5] }}><View style={styles.divider} /></Animated.View>

            <Animated.View style={[styles.navSection, { opacity: staggerOpacities[6], transform: [{ translateY: staggerValues[6] }] }]}>
              <Text style={styles.sectionHeader}>MORE</Text>

              <TouchableOpacity style={styles.navItem} onPress={() => navigateTo('/settings')}>
                <Ionicons name="settings-outline" size={22} color="#39FF14" style={styles.navIcon} />
                <Text style={styles.navLabel}>Settings</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.navItem} onPress={() => navigateTo('/help')}>
                <Ionicons name="help-circle-outline" size={22} color="#39FF14" style={styles.navIcon} />
                <Text style={styles.navLabel}>Help & Support</Text>
              </TouchableOpacity>
            </Animated.View>

            {/* 4. LOWER SOCIAL CARD & LOG OUT */}
            <Animated.View style={[styles.leaderboardCardWrapper, { opacity: staggerOpacities[7], transform: [{ translateY: staggerValues[7] }] }]}>

              <TouchableOpacity style={styles.logoutBtn} onPress={handleLogOut}>
                <Ionicons name="log-out-outline" size={22} color="#FF3B30" style={styles.logoutIcon} />
                <Text style={styles.logoutText}>Log Out</Text>
              </TouchableOpacity>

              {/* 5. SIDEBAR FOOTER */}
              <View style={styles.footer}>
                <Text style={styles.footerText}>Worth It? v2.0  •  Built for smart spenders</Text>
              </View>
            </Animated.View>

          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: DRAWER_WIDTH,
    backgroundColor: 'transparent',
    borderRightWidth: 1,
    borderRightColor: 'rgba(57,255,20,0.2)',
    elevation: 25,
    shadowColor: '#000',
    shadowOffset: { width: 10, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 30,
    overflow: 'hidden',
  },
  glowingBorder: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 2,
    zIndex: 10,
    shadowColor: '#39FF14',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  drawerInner: {
    flex: 1,
    zIndex: 5,
  },
  scrollContent: {
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 60,
  },
  
  // 1. Profile Section
  profileContainer: {
    marginBottom: 32,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    position: 'relative',
  },
  avatarPulse: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(57, 255, 20, 0.15)',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: 'rgba(57, 255, 20, 0.8)',
    backgroundColor: 'rgba(57, 255, 20, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#39FF14',
    fontSize: 28,
    fontWeight: '900',
    textShadowColor: 'rgba(57, 255, 20, 0.5)',
    textShadowRadius: 10,
  },
  userInfo: {
    flex: 1,
  },
  profileName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  profileGreeting: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#39FF14',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  proBadgeText: {
    color: '#000',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  scoreWidget: {
    width: '100%',
  },
  scoreLabel: {
    color: '#888888',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 4,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  scoreValues: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreBig: {
    color: '#39FF14',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -1,
  },
  scoreSmall: {
    color: '#666666',
    fontSize: 14,
    fontWeight: '700',
  },
  scoreStatus: {
    color: '#39FF14',
    fontSize: 12,
    fontWeight: '800',
    textShadowColor: 'rgba(57,255,20,0.5)',
    textShadowRadius: 8,
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 3,
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  progressBarFill: {
    position: 'absolute',
    height: '100%',
    backgroundColor: '#39FF14',
    borderRadius: 3,
    zIndex: 2,
  },
  progressBarGlow: {
    position: 'absolute',
    height: '100%',
    backgroundColor: '#39FF14',
    borderRadius: 3,
    shadowColor: '#39FF14',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    zIndex: 1,
  },

  // 2. Saved Card
  savedCardWrapper: {
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  savedCard: {
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  savedLeft: {
    flex: 1,
  },
  savedLabel: {
    color: '#888888',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  savedAmount: {
    color: '#39FF14',
    fontSize: 26,
    fontWeight: '900',
    marginBottom: 2,
    letterSpacing: -0.5,
  },
  savedSubtext: {
    color: '#666666',
    fontSize: 11,
    fontWeight: '500',
  },
  savedRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sparkline: {
    marginRight: 10,
  },

  // 3. Navigation Sections
  navSection: {
    marginBottom: 8,
  },
  sectionHeader: {
    color: '#555555',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 12,
    marginLeft: 8,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginBottom: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  navItemActive: {
    borderLeftWidth: 2,
    borderLeftColor: '#39FF14',
  },
  navIcon: {
    marginRight: 16,
    width: 24,
    textAlign: 'center',
    textShadowColor: 'rgba(57,255,20,0.3)',
    textShadowRadius: 8,
  },
  navLabel: {
    color: '#E0E0E0',
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  hotBadge: {
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 48, 0.4)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  hotBadgeText: {
    color: '#FF3B30',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 16,
    marginHorizontal: 8,
  },

  // 4. Lower Cards & Log Out
  leaderboardCardWrapper: {
    marginTop: 8,
  },
  leaderboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.2)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  leaderboardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  shieldIconContainer: {
    backgroundColor: 'rgba(57, 255, 20, 0.1)',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  leaderboardTextCol: {
    marginLeft: 14,
  },
  leaderboardTitle: {
    color: '#E0E0E0',
    fontSize: 13,
    fontWeight: '600',
  },
  leaderboardSub: {
    color: '#888888',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '500',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginBottom: 32,
    borderRadius: 12,
  },
  logoutIcon: {
    marginRight: 16,
    width: 24,
    textAlign: 'center',
    textShadowColor: 'rgba(255, 59, 48, 0.4)',
    textShadowRadius: 8,
  },
  logoutText: {
    color: '#FF3B30',
    fontSize: 16,
    fontWeight: '700',
  },

  // 5. Footer
  footer: {
    alignItems: 'center',
    marginTop: 10,
  },
  footerText: {
    color: '#444444',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});
