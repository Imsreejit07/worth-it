import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  DeviceEventEmitter,
} from 'react-native';
import { router, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/utils/theme';
import { supabase } from '../../src/utils/supabase';
import { getCurrencySymbol, getCurrencyCode, getSymbolFromCode, convertCurrency } from '../../src/utils/currency';

import { getScoreConfig } from '../../src/utils/scoreLogic';

interface PurchaseRow {
  id: string;
  item_name: string;
  price: number;
  category: string | null;
  score: number;
  insight: string | null;
  created_at: string;
  original_currency: string | null;
  status: 'pending' | 'bought' | 'rejected';
}

export default function History() {
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'price_desc' | 'price_asc' | 'score'>('date_desc');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const navigation = useNavigation();

  // The Converting Brain: Dynamically recalculates total when history, local currency, or exchange rates change
  const dynamicTotal = React.useMemo(() => {
    if (!purchases || Object.keys(exchangeRates).length === 0 || !currencyCode) return 0;

    return purchases.reduce((sum, item) => {
      if (item.status !== 'rejected') return sum;
      
      const baseUsd = (item as any).base_price_usd !== null ? Number((item as any).base_price_usd) : Number(item.price);
      const targetRate = currencyCode === 'USD' ? 1 : exchangeRates[currencyCode];
      
      if (targetRate) {
        return sum + (baseUsd * targetRate);
      }

      return sum;
    }, 0);
  }, [purchases, currencyCode, exchangeRates]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch profile for currency
      const { data: profile } = await supabase
        .from('profiles')
        .select('display_currency')
        .eq('id', user.id)
        .single();

      if (profile) {
        if (profile.display_currency) {
          setCurrencySymbol(getSymbolFromCode(profile.display_currency));
          setCurrencyCode(profile.display_currency);
        }
      }

      // Fetch exchange rates
      const { data: ratesData } = await supabase.from('currency_rates').select('rates').eq('base_currency', 'USD').single();
      if (ratesData?.rates) {
        setExchangeRates(ratesData.rates);
      }

      // Fetch purchases — now including original_currency and status
      const { data, error } = await supabase
        .from('purchases')
        .select('id, item_name, price, base_price_usd, category, score, insight, created_at, original_currency, status')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('History fetch error:', error);
      }

      if (data) {
        const parsedData = data.map(d => {
          const originalCode = d.original_currency || 'USD';
          const originalPrice = Number(d.price);
          
          return {
            ...d,
            price: originalPrice,
            originalCode: originalCode,
            itemSymbol: getSymbolFromCode(originalCode)
          };
        });
        setPurchases(parsedData);
      }
    } catch (err) {
      console.error('History fetch error:', err);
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

  const handleClearHistory = () => {
    Alert.alert('Clear History', 'Are you sure you want to delete all your purchase history? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              await supabase.from('purchases').delete().eq('user_id', user.id);
              setPurchases([]);
            }
          } catch (e) {
            Alert.alert('Error', 'Failed to clear history');
          }
        }
      }
    ]);
  };

  const toggleExpand = (id: string) => {
    setExpandedItemId(prev => prev === id ? null : id);
  };

  const handleDeleteItem = (id: string) => {
    Alert.alert('Delete Record', 'Are you sure you want to delete this purchase?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await supabase.from('purchases').delete().eq('id', id);
            setPurchases(prev => {
              const updated = prev.filter(p => p.id !== id);
              return updated;
            });
            if (expandedItemId === id) setExpandedItemId(null);
          } catch (e) {
            Alert.alert('Error', 'Failed to delete record');
          }
        }
      }
    ]);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  // Helper to get normalized price for sorting
  const getDisplayPrice = (item: any) => {
    const itemCurrency = item.originalCode || 'USD';
    let displayPrice = item.price;
    if (itemCurrency !== currencyCode && Object.keys(exchangeRates).length > 0) {
      const itemRate = itemCurrency === 'USD' ? 1 : exchangeRates[itemCurrency];
      const targetRate = currencyCode === 'USD' ? 1 : exchangeRates[currencyCode];
      if (itemRate && targetRate) {
        displayPrice = (item.price / itemRate) * targetRate;
      }
    }
    return displayPrice;
  };

  // Sort purchases client-side based on selected filter
  const sortedPurchases = React.useMemo(() => {
    return [...purchases].sort((a, b) => {
      if (sortBy === 'date_desc') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sortBy === 'date_asc') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (sortBy === 'price_desc') return getDisplayPrice(b) - getDisplayPrice(a);
      if (sortBy === 'price_asc') return getDisplayPrice(a) - getDisplayPrice(b);
      if (sortBy === 'score') return a.score - b.score;
      return 0;
    });
  }, [purchases, sortBy, currencyCode, exchangeRates]);

  // AI Insight based on real data
  const badPurchases = purchases.filter(p => p.status === 'bought' && p.score < 55).length;
  const aiInsight = purchases.length > 0
    ? badPurchases > 0
      ? `You bought ${badPurchases} financially inefficient item${badPurchases > 1 ? 's' : ''}`
      : `You saved ${currencySymbol}${dynamicTotal.toFixed(0)} — ITEMS CHECKED: ${purchases.length}`
    : 'Run reality checks to start tracking.';

  const renderItem = ({ item, index }: { item: PurchaseRow; index: number }) => {
    const config = getScoreConfig(item.score);
    const isExpanded = expandedItemId === item.id;

    // Convert individual item price dynamically
    const itemCurrency = (item as any).originalCode || 'USD';
    let displayPrice = item.price;
    if (itemCurrency !== currencyCode && Object.keys(exchangeRates).length > 0) {
      const itemRate = itemCurrency === 'USD' ? 1 : exchangeRates[itemCurrency];
      const targetRate = currencyCode === 'USD' ? 1 : exchangeRates[currencyCode];
      if (itemRate && targetRate) {
        displayPrice = (item.price / itemRate) * targetRate;
      }
    }

    return (
      <View>
        <TouchableOpacity 
          style={[styles.row, index === 0 && styles.rowFirst, isExpanded && { borderBottomWidth: 0 }]} 
          onPress={() => toggleExpand(item.id)} 
          activeOpacity={0.7}
        >
          {/* Glowing Status Box */}
          <View style={[styles.statusBox, { borderColor: config.color, shadowColor: config.color }]}>
            <Ionicons name={config.icon} size={24} color={config.color} />
            <Text style={[styles.statusBoxText, { color: config.color }]}>{config.label}</Text>
          </View>

          {/* Info */}
          <View style={styles.rowCenter}>
            <Text style={styles.rowName} numberOfLines={1}>{item.item_name}</Text>
            {item.insight && !isExpanded && <Text style={styles.rowInsight} numberOfLines={2}>{item.insight}</Text>}
            <View style={styles.rowMeta}>
              <Text style={styles.rowDate}>{formatDate(item.created_at)}</Text>
              {item.category && (
                <View style={[styles.badge, { borderColor: '#333333' }]}>
                  <Text style={[styles.badgeText, { color: '#888888' }]}>{item.category}</Text>
                </View>
              )}
              {item.status && (
                <View style={[
                  styles.badge, 
                  { borderColor: item.status === 'bought' ? 'rgba(57, 255, 20, 0.3)' : item.status === 'rejected' ? 'rgba(255, 59, 48, 0.3)' : '#333333' },
                  { backgroundColor: item.status === 'bought' ? 'rgba(57, 255, 20, 0.1)' : item.status === 'rejected' ? 'rgba(255, 59, 48, 0.1)' : 'transparent' }
                ]}>
                  <Text style={[
                    styles.badgeText, 
                    { color: item.status === 'bought' ? '#39FF14' : item.status === 'rejected' ? '#FF3B30' : '#888888' }
                  ]}>
                    {item.status === 'rejected' ? 'REJECTED' : item.status === 'bought' ? 'BOUGHT IT' : 'PENDING'}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Price & Chevron */}
          <View style={styles.rowRight}>
            <Text style={[styles.rowPrice, { color: config.color }]}>
              {currencySymbol}{displayPrice.toFixed(2)}
            </Text>
            <Ionicons name={isExpanded ? "chevron-down" : "chevron-forward"} size={16} color="#555" style={{ marginLeft: 8 }} />
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.expandedContent}>
            {item.insight && <Text style={styles.expandedInsight}>{item.insight}</Text>}
            <TouchableOpacity style={styles.deleteItemBtn} onPress={() => handleDeleteItem(item.id)}>
              <Ionicons name="trash-outline" size={16} color="#FF3B30" />
              <Text style={styles.deleteItemText}>Delete Record</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#00FF00" />
        </TouchableOpacity>
        <Text style={styles.title}>Purchase History</Text>
        <View style={{ width: 40 }} />

        {/* Filters and Clear */}
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setShowFilterModal(true)}>
            <Ionicons name="options-outline" size={16} color="#00FF00" />
            <Text style={styles.filterText}>Filters</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.clearBtn} onPress={handleClearHistory}>
            <Text style={styles.clearText}>Clear</Text>
            <Ionicons name="trash-outline" size={16} color="#FF3B30" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>TOTAL SAVED</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text style={styles.summaryValue}>{currencySymbol}{dynamicTotal.toFixed(2)}</Text>
              <Text style={styles.summarySubtext}>{currencyCode}</Text>
            </View>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>ITEMS CHECKED</Text>
            <Text style={styles.summaryCount}>{purchases.length}</Text>
          </View>
        </View>
        <View style={styles.insightSection}>
          <Ionicons name="stats-chart" size={14} color="#00FF00" />
          <Text style={styles.insightText}>
            <Text style={{ color: '#00FF00', fontWeight: 'bold' }}>AI Insight: </Text>
            {aiInsight}
          </Text>
        </View>
      </View>

      {/* List */}
      {loading ? (
        <ActivityIndicator size="large" color="#00FF00" style={{ marginTop: 40 }} />
      ) : purchases.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>🛒</Text>
          <Text style={styles.emptyText}>No purchases yet.</Text>
          <Text style={styles.emptyHint}>Run a reality check to start tracking.</Text>
        </View>
      ) : (
        <FlatList
          data={sortedPurchases}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Filter Modal */}
      <Modal visible={showFilterModal} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Sort By</Text>
            {[
              { id: 'date_desc', label: 'Newest First' },
              { id: 'date_asc', label: 'Oldest First' },
              { id: 'price_desc', label: 'Highest Price' },
              { id: 'price_asc', label: 'Lowest Price' },
              { id: 'score', label: 'Worst Decision First' },
            ].map(opt => (
              <TouchableOpacity
                key={opt.id}
                style={styles.modalItem}
                onPress={() => {
                  setSortBy(opt.id as any);
                  setShowFilterModal(false);
                }}
              >
                <Text style={styles.modalItemText}>{opt.label}</Text>
                {sortBy === opt.id && <Ionicons name="checkmark" size={20} color="#00FF00" />}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowFilterModal(false)}>
              <Text style={styles.modalCancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#060606',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    flexWrap: 'wrap',
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'flex-end',
    marginTop: 16,
    gap: 12,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.3)',
    backgroundColor: 'rgba(57, 255, 20, 0.05)',
  },
  filterText: {
    color: '#00FF00',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 48, 0.3)',
    backgroundColor: 'rgba(255, 59, 48, 0.05)',
  },
  clearText: {
    color: '#FF3B30',
    fontSize: 12,
    fontWeight: '600',
    marginRight: 6,
  },

  // Summary
  summaryCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: '#121212',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.15)',
    overflow: 'hidden',
  },
  summaryTop: {
    flexDirection: 'row',
    padding: 16,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
  },
  summaryValue: {
    color: '#00FF00',
    fontSize: 24,
    fontWeight: '900',
  },
  summarySubtext: {
    color: '#888888',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 6,
    letterSpacing: 0.5,
  },
  summaryCount: {
    color: '#00FF00',
    fontSize: 24,
    fontWeight: '900',
  },
  insightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
  },
  insightText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    marginLeft: 6,
    flexShrink: 1,
  },

  // List
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  rowFirst: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  statusBox: {
    width: 56,
    height: 64,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    marginRight: 14,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 4,
  },
  statusBoxText: {
    fontSize: 6,
    fontWeight: '900',
    marginTop: 3,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  rowCenter: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 16,
  },
  rowName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  rowInsight: {
    color: '#888888',
    fontSize: 11,
    fontStyle: 'italic',
    marginBottom: 6,
    lineHeight: 14,
  },
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  rowDate: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '600',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 80,
  },
  rowPrice: {
    fontSize: 15,
    fontWeight: '900',
  },
  convertedText: {
    color: '#888888',
    fontSize: 9,
    marginTop: 2,
    fontWeight: '500',
  },
  expandedContent: {
    paddingLeft: 70,
    paddingRight: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  expandedInsight: {
    color: '#DDDDDD',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  deleteItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 48, 0.3)',
  },
  deleteItemText: {
    color: '#FF3B30',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },

  // Empty
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyEmoji: { fontSize: 48, marginBottom: 16, textAlign: 'center' },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyHint: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 14,
    textAlign: 'center',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#121212',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 16,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222222',
  },
  modalItemText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  modalCancelBtn: {
    marginTop: 24,
    alignItems: 'center',
    paddingVertical: 12,
  },
  modalCancelText: {
    color: '#00FF00',
    fontSize: 16,
    fontWeight: '700',
  },
});
