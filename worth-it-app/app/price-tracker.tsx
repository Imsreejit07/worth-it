import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, FlatList, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { triggerHaptic } from '../src/utils/haptics';
import { supabase } from '../src/utils/supabase';
import { theme } from '../src/utils/theme';
import { getCurrencySymbol } from '../src/utils/currency';

interface PriceTrackerItem {
  id: string;
  item_name: string;
  target_price: number;
  current_price: number;
  currency: string;
  created_at: string;
}

export default function PriceTracker() {
  const [items, setItems] = useState<PriceTrackerItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTrackerItems = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('price_tracker')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (data) setItems(data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrackerItems();
  }, []);

  const deleteItem = async (id: string) => {
    triggerHaptic('impactLight');
    setItems(items.filter(item => item.id !== id));
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('price_tracker').delete().eq('id', id).eq('user_id', user.id);
    }
  };

  const renderItem = ({ item }: { item: PriceTrackerItem }) => {
    const symbol = getCurrencySymbol(item.currency === 'INR' ? 'India' : (item.currency === 'EUR' ? 'Germany' : 'United States'));
    const isAtTarget = item.current_price <= item.target_price;

    return (
      <View style={styles.itemCard}>
        <View style={styles.itemInfo}>
          <Text style={styles.itemName} numberOfLines={2}>{item.item_name}</Text>
          <View style={styles.priceRow}>
            <Text style={styles.currentPrice}>{symbol}{Number(item.current_price).toFixed(2)}</Text>
            <Text style={styles.targetPrice}>Target: {symbol}{Number(item.target_price).toFixed(2)}</Text>
          </View>
          {isAtTarget && (
            <View style={styles.badge}>
              <Ionicons name="checkmark-circle" size={12} color="#39FF14" style={{marginRight: 4}} />
              <Text style={styles.badgeText}>Target Reached</Text>
            </View>
          )}
        </View>
        <TouchableOpacity style={styles.deleteBtn} onPress={() => deleteItem(item.id)}>
          <Ionicons name="trash-outline" size={20} color="#FF3B30" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backBtn} 
          onPress={() => {
            triggerHaptic('selection');
            router.back();
          }}
        >
          <Ionicons name="chevron-back" size={28} color="#39FF14" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Price Tracker</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#39FF14" style={{ marginTop: 50 }} />
      ) : items.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="pulse-outline" size={64} color="#39FF14" style={{ marginBottom: 24, opacity: 0.8 }} />
          <Text style={styles.emptyTitle}>No Active Tracks</Text>
          <Text style={styles.emptySub}>Set target prices to monitor items.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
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
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 8,
  },
  emptySub: {
    color: '#888888',
    fontSize: 14,
  },
  listContent: {
    padding: 20,
  },
  itemCard: {
    backgroundColor: '#111',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  itemInfo: {
    flex: 1,
    marginRight: 16,
  },
  itemName: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  currentPrice: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800',
    marginRight: 12,
  },
  targetPrice: {
    color: '#888',
    fontSize: 12,
    fontWeight: '500',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(57, 255, 20, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  badgeText: {
    color: '#39FF14',
    fontSize: 10,
    fontWeight: '800',
  },
  deleteBtn: {
    padding: 8,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    borderRadius: 8,
  }
});
