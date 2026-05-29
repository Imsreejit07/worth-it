import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
  Animated,
  LayoutAnimation,
  UIManager
} from 'react-native';
import { useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LineChart } from 'react-native-chart-kit';
import { Ionicons, Feather } from '@expo/vector-icons';
import { theme } from '../../src/utils/theme';
import { supabase } from '../../src/utils/supabase';
import { getCurrencySymbol, getCurrencyCode, getSymbolFromCode } from '../../src/utils/currency';
import { DeviceEventEmitter } from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width: SCREEN_W } = Dimensions.get('window');

interface PurchaseRow {
  id: string;
  item_name: string;
  price: number;
  category: string | null;
  score: number;
  created_at: string;
}

export default function Insights() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const navigation = useNavigation();
  const [timeFilter, setTimeFilter] = useState<'today' | 'weekly' | 'monthly'>('monthly');
  const [dropdownExpanded, setDropdownExpanded] = useState<Record<string, boolean>>({});

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('display_currency')
        .eq('id', user.id)
        .single();

      const { data: ratesData } = await supabase.from('currency_rates').select('rates').eq('base_currency', 'USD').single();
      const exchangeRates = ratesData?.rates || {};

      let currencyCode = 'USD';
      if (profile?.display_currency) {
        setCurrencySymbol(getSymbolFromCode(profile.display_currency));
        currencyCode = profile.display_currency;
      }

      const { data: purchaseData } = await supabase
        .from('purchases')
        .select('id, item_name, price, base_price_usd, category, score, created_at, original_currency')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (purchaseData) {
        setPurchases(
          purchaseData.map((d: any) => {
            let baseUsd = d.base_price_usd !== null ? Number(d.base_price_usd) : Number(d.price);
            let finalPrice = baseUsd;

            if (currencyCode !== 'USD' && Object.keys(exchangeRates).length > 0) {
              const targetRate = exchangeRates[currencyCode];
              if (targetRate) {
                finalPrice = baseUsd * targetRate;
              }
            }

            return {
              ...d,
              price: finalPrice,
              category: d.category || 'Miscellaneous',
              score: d.score ?? 50,
            };
          })
        );
      }
    } catch (err) {
      console.error('Insights fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const unsub = navigation.addListener('focus', () => {
      fetchData();
    });
    return unsub;
  }, [navigation]);

  const toggleDropdown = (category: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setDropdownExpanded((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  // Filter Purchases based on selected time
  const now = new Date();
  const filteredPurchases = purchases.filter((p) => {
    const d = new Date(p.created_at);
    if (timeFilter === 'today') {
      return d.toDateString() === now.toDateString();
    }
    if (timeFilter === 'weekly') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return d >= weekAgo;
    }
    if (timeFilter === 'monthly') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    return true;
  });

  const totalSaved = purchases.reduce((s, p) => s + p.price, 0);
  const filteredSaved = filteredPurchases.reduce((s, p) => s + p.price, 0);
  const scansThisPeriod = filteredPurchases.length;

  // Deterministic Chart Logic & Analytics Validation Layer
  let chartLabels: string[] = [];
  let chartData: number[] = [];

  try {
    if (timeFilter === 'monthly') {
      chartLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].slice(0, now.getMonth() + 1);
      chartData = new Array(chartLabels.length).fill(0);
      purchases.forEach(p => {
        const d = new Date(p.created_at);
        if (d.getFullYear() === now.getFullYear() && d.getMonth() < chartData.length) {
          chartData[d.getMonth()] += p.price;
        }
      });
      if (chartLabels.length > 6) {
        chartLabels = chartLabels.slice(-6);
        chartData = chartData.slice(-6);
      }
    } else if (timeFilter === 'weekly') {
      chartLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      chartData = new Array(7).fill(0);
      filteredPurchases.forEach(p => {
        const d = new Date(p.created_at);
        chartData[d.getDay()] += p.price;
      });
      chartLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const sun = chartData[0];
      chartData = [...chartData.slice(1), sun];
    } else {
      chartLabels = ['Morning', 'Afternoon', 'Evening', 'Night'];
      chartData = new Array(4).fill(0);
      filteredPurchases.forEach(p => {
        const h = new Date(p.created_at).getHours();
        if (h >= 5 && h < 12) chartData[0] += p.price;
        else if (h >= 12 && h < 17) chartData[1] += p.price;
        else if (h >= 17 && h < 21) chartData[2] += p.price;
        else chartData[3] += p.price;
      });
    }

    if (chartLabels.length !== chartData.length) throw new Error("Chart dimensions mismatch");
    if (chartData.some(v => v < 0 || isNaN(v))) throw new Error("Invalid or negative chart data detected");
    
    const chartTotal = chartData.reduce((a, b) => a + b, 0);
    if (timeFilter !== 'monthly' && Math.abs(chartTotal - filteredSaved) > 1.0) {
       console.warn(`Analytics Mismatch: Chart Total (${chartTotal}) != Filtered Total (${filteredSaved})`);
    }
  } catch (err) {
    console.error("Analytics Validation Failed:", err);
    chartData = chartLabels.map(() => 0);
  }

  // Category breakdown for heat
  const categoryMap: Record<string, { count: number; total: number; badCount: number; items: PurchaseRow[] }> = {};
  filteredPurchases.forEach((p) => {
    const cat = p.category || 'Miscellaneous';
    if (!categoryMap[cat]) categoryMap[cat] = { count: 0, total: 0, badCount: 0, items: [] };
    categoryMap[cat].count += 1;
    categoryMap[cat].total += p.price;
    categoryMap[cat].items.push(p);
    if (p.score < 55) {
      categoryMap[cat].badCount += 1;
    }
  });

  const sortedCategories = Object.entries(categoryMap).sort((a, b) => b[1].total - a[1].total);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#39FF14" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 20) }]}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => DeviceEventEmitter.emit('openDrawer')}>
          <Feather name="menu" size={24} color="#39FF14" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerBrand}>WORTH IT</Text>
          <Text style={styles.headerSubtitle}>Purchase Intelligence</Text>
        </View>
        <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.navigate('notifications' as never)}>
          <Ionicons name="notifications-outline" size={24} color="#39FF14" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Toggle Filters */}
        <View style={styles.filterRow}>
          {['today', 'weekly', 'monthly'].map((filter) => (
            <TouchableOpacity
              key={filter}
              style={[styles.filterBtn, timeFilter === filter && styles.filterBtnActive]}
              onPress={() => setTimeFilter(filter as any)}
            >
              <Text style={[styles.filterBtnText, timeFilter === filter && styles.filterBtnTextActive]}>
                {filter.charAt(0).toUpperCase() + filter.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Top Summary Cards */}
        <View style={styles.topCardsRow}>
          <View style={styles.topCard}>
            <View style={styles.topCardHeader}>
              <Ionicons name="wallet-outline" size={22} color="#39FF14" />
              <Text style={styles.topCardTitle}>Money Tracked</Text>
            </View>
            <Text style={styles.topCardValue}>{currencySymbol}{totalSaved.toLocaleString(undefined, { maximumFractionDigits: 0 })}</Text>
            <Text style={styles.topCardSubtitle}>All time</Text>
          </View>

          <View style={styles.topCard}>
            <View style={styles.topCardHeader}>
              <Ionicons name="scan-outline" size={22} color="#39FF14" />
              <Text style={styles.topCardTitle}>Scans</Text>
            </View>
            <Text style={styles.topCardValue}>{scansThisPeriod}</Text>
            <Text style={styles.topCardSubtitle}>This {timeFilter.replace('ly', '').replace('today', 'day')}</Text>
          </View>
        </View>

        {/* Dynamic Chart-Kit Chart */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={styles.chartTitle}>Spending Pattern</Text>
              <Text style={styles.chartSubtitle}>{timeFilter} spending overview</Text>
            </View>
          </View>

          <LineChart
            data={{
              labels: chartLabels,
              datasets: [{ data: chartData.map(d => d === 0 ? 1 : d) }] // prevent zero errors
            }}
            width={SCREEN_W - 32}
            height={220}
            yAxisLabel={currencySymbol}
            chartConfig={{
              backgroundColor: '#0A0A0A',
              backgroundGradientFrom: '#0A0A0A',
              backgroundGradientTo: '#0A0A0A',
              decimalPlaces: 0,
              color: (opacity = 1) => `rgba(168, 85, 247, ${opacity})`,
              labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
              style: { borderRadius: 16 },
              propsForDots: { r: "4", strokeWidth: "2", stroke: "#A855F7" }
            }}
            bezier
            style={{ marginVertical: 8, borderRadius: 16 }}
          />
        </View>

        <Text style={styles.sectionHeader}>Spending Insights</Text>
        {sortedCategories.length > 0 ? (
          sortedCategories.map(([cat, data], index) => {
            const isHighRisk = data.badCount > 0;
            const isExpanded = dropdownExpanded[cat];
            
            return (
              <View key={cat} style={[styles.insightCard, index > 0 && { marginTop: 12 }]}>
                <TouchableOpacity onPress={() => toggleDropdown(cat)} style={styles.insightTopRow} activeOpacity={0.8}>
                  <View style={styles.insightTopLeft}>
                    <View style={isHighRisk ? styles.redBadgeIcon : styles.greenBadgeIcon}>
                      <Ionicons name="bag-handle-outline" size={20} color={isHighRisk ? "#FF3B30" : "#39FF14"} />
                    </View>
                    <View>
                      <Text style={styles.insightCategoryName}>{cat}</Text>
                      <Text style={isHighRisk ? styles.insightRiskLevel : styles.insightRiskLevelSafe}>
                        {data.count} items ({currencySymbol}{data.total.toFixed(0)})
                      </Text>
                    </View>
                  </View>
                  <Feather name={isExpanded ? "chevron-up" : "chevron-down"} size={20} color="#555555" />
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.dropdownContent}>
                    {data.items.map((item, idx) => (
                      <View key={item.id} style={styles.dropdownItem}>
                        <Text style={styles.dropdownItemName} numberOfLines={1}>• {item.item_name}</Text>
                        <Text style={styles.dropdownItemPrice}>{currencySymbol}{item.price.toFixed(2)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })
        ) : (
          <View style={[styles.insightCard, { paddingVertical: 30, alignItems: 'center' }]}>
            <Text style={{ color: '#888', fontSize: 14 }}>Not enough data for this period.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  loadingContainer: { flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', backgroundColor: 'rgba(0,0,0,0.8)',
  },
  headerIcon: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitleContainer: { alignItems: 'center' },
  headerBrand: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: 2 },
  headerSubtitle: { color: '#888888', fontSize: 11, fontWeight: '600', marginTop: 2, letterSpacing: 0.5, textTransform: 'uppercase' },
  scrollContent: { padding: 16, paddingBottom: 100 },
  
  filterRow: {
    flexDirection: 'row', backgroundColor: '#111', borderRadius: 20, padding: 4, marginBottom: 20,
  },
  filterBtn: {
    flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 16,
  },
  filterBtnActive: { backgroundColor: '#39FF14' },
  filterBtnText: { color: '#888', fontSize: 13, fontWeight: '700' },
  filterBtnTextActive: { color: '#000', fontWeight: '900' },

  topCardsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24, gap: 12 },
  topCard: { flex: 1, backgroundColor: '#0A0A0A', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  topCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  topCardTitle: { color: '#888888', fontSize: 12, fontWeight: '700', marginLeft: 8, textTransform: 'uppercase' },
  topCardValue: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginBottom: 4 },
  topCardSubtitle: { color: '#555555', fontSize: 11, fontWeight: '600' },

  chartCard: { backgroundColor: '#0A0A0A', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', marginBottom: 24 },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  chartTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  chartSubtitle: { color: '#888888', fontSize: 12, marginTop: 4 },

  sectionHeader: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', marginBottom: 16, letterSpacing: 0.5 },
  
  insightCard: { backgroundColor: '#0A0A0A', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  insightTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  insightTopLeft: { flexDirection: 'row', alignItems: 'center' },
  redBadgeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 59, 48, 0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  greenBadgeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(57, 255, 20, 0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  insightCategoryName: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  insightRiskLevel: { color: '#FF3B30', fontSize: 12, fontWeight: '600' },
  insightRiskLevelSafe: { color: '#39FF14', fontSize: 12, fontWeight: '600' },
  
  dropdownContent: {
    marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)'
  },
  dropdownItem: {
    flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8
  },
  dropdownItemName: { color: '#888', fontSize: 13, flex: 1, marginRight: 10 },
  dropdownItemPrice: { color: '#FFF', fontSize: 13, fontWeight: '600' },
});
