import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { triggerHaptic } from '../src/utils/haptics';
import { supabase } from '../src/utils/supabase';

interface DbNotification {
  id: string;
  title: string;
  message: string;
  type: 'price_drop' | 'alternative' | 'sentiment' | 'system' | 'admin_broadcast';
  is_read: boolean;
  created_at: string;
}

export default function Notifications() {
  const [notifications, setNotifications] = useState<DbNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 1. Fetch user notifications
      const { data: userNotifs } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      // 2. Fetch admin broadcasts
      const { data: broadcasts } = await supabase
        .from('admin_broadcasts')
        .select('*')
        .order('created_at', { ascending: false });

      // 3. Fetch read broadcasts
      const { data: readBroadcasts } = await supabase
        .from('user_broadcast_reads')
        .select('broadcast_id')
        .eq('user_id', user.id);

      const readIds = new Set(readBroadcasts?.map(r => r.broadcast_id) || []);

      // Filter out read broadcasts
      const unreadBroadcasts: DbNotification[] = (broadcasts || [])
        .filter(b => !readIds.has(b.id))
        .map(b => ({
          id: b.id,
          title: b.title,
          message: b.message,
          type: 'admin_broadcast',
          is_read: false,
          created_at: b.created_at
        }));

      // Combine and sort
      const combined = [...(userNotifs || []), ...unreadBroadcasts].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setNotifications(combined as DbNotification[]);
    } catch (err) {
      console.error('Error in fetchNotifications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleNotificationPress = async (item: DbNotification) => {
    triggerHaptic('impactLight');
    
    if (item.type === 'admin_broadcast') {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Optimistically remove from list (auto-dismiss per requirements)
      setNotifications(prev => prev.filter(n => n.id !== item.id));

      await supabase
        .from('user_broadcast_reads')
        .insert({ user_id: user.id, broadcast_id: item.id });
    } else if (!item.is_read) {
      // Optimistically update UI
      setNotifications(prev =>
        prev.map(n => n.id === item.id ? { ...n, is_read: true } : n)
      );

      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', item.id);
    }
  };

  const handleMarkAllAsRead = async () => {
    triggerHaptic('notificationSuccess');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Optimistically update local state (remove broadcasts, mark rest read)
    setNotifications(prev => prev
      .filter(n => n.type !== 'admin_broadcast')
      .map(n => ({ ...n, is_read: true }))
    );

    try {
      // Mark regular notifications read
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      // Mark all broadcasts read
      const unreadBroadcasts = notifications.filter(n => n.type === 'admin_broadcast');
      if (unreadBroadcasts.length > 0) {
        const inserts = unreadBroadcasts.map(b => ({ user_id: user.id, broadcast_id: b.id }));
        await supabase.from('user_broadcast_reads').insert(inserts);
      }
    } catch (err) {
      console.error('Error marking all as read:', err);
    }
  };

  const getNotificationIcon = (type: DbNotification['type']) => {
    switch (type) {
      case 'price_drop': return <Ionicons name="trending-down-outline" size={24} color="#39FF14" />;
      case 'alternative': return <Ionicons name="swap-horizontal-outline" size={24} color="#A855F7" />;
      case 'sentiment': return <Ionicons name="chatbubble-ellipses-outline" size={24} color="#3B82F6" />;
      case 'admin_broadcast': return <Ionicons name="megaphone-outline" size={24} color="#FF3B30" />;
      case 'system':
      default: return <Ionicons name="settings-outline" size={24} color="#888888" />;
    }
  };

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 6000);

    if (diffMins < 60) return `${diffMins || 1}m ago`;
    else if (diffHours < 24) return `${diffHours}h ago`;
    else return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const renderItem = ({ item }: { item: DbNotification }) => (
    <TouchableOpacity
      style={[styles.card, !item.is_read && styles.unreadCard, item.type === 'admin_broadcast' && styles.broadcastCard]}
      onPress={() => handleNotificationPress(item)}
      activeOpacity={0.8}
    >
      <View style={styles.cardHeader}>
        <View style={styles.iconContainer}>
          {getNotificationIcon(item.type)}
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardMessage}>{item.message}</Text>
          <Text style={styles.cardTime}>{formatDate(item.created_at)}</Text>
        </View>
        {!item.is_read && <View style={[styles.unreadDot, item.type === 'admin_broadcast' && { backgroundColor: '#FF3B30', shadowColor: '#FF3B30' }]} />}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color="#39FF14" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Reality Feed</Text>
        {notifications.some(n => !n.is_read) ? (
          <TouchableOpacity onPress={handleMarkAllAsRead} style={styles.markReadBtn}>
            <Ionicons name="checkmark-done-outline" size={24} color="#39FF14" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#39FF14" />
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="notifications-off-outline" size={64} color="#333333" style={{ marginBottom: 16 }} />
          <Text style={styles.emptyTitle}>Silent Night</Text>
          <Text style={styles.emptySubtitle}>No dynamic feedback alerts yet. Run more reality checks!</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); fetchNotifications(); }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#060606', paddingTop: Platform.OS === 'android' ? 40 : 0 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#121212' },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  markReadBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  emptyTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  emptySubtitle: { color: '#888888', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  listContent: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#111', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', padding: 16, marginBottom: 12, overflow: 'hidden' },
  unreadCard: { borderColor: 'rgba(57, 255, 20, 0.3)', backgroundColor: 'rgba(57, 255, 20, 0.02)' },
  broadcastCard: { borderColor: 'rgba(255, 59, 48, 0.3)', backgroundColor: 'rgba(255, 59, 48, 0.05)' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  iconContainer: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  textContainer: { flex: 1 },
  cardTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginBottom: 4 },
  cardMessage: { color: '#888888', fontSize: 13, lineHeight: 18, marginBottom: 8 },
  cardTime: { color: '#444444', fontSize: 11, fontWeight: '600' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#39FF14', position: 'absolute', top: 4, right: 0, shadowColor: '#39FF14', shadowOpacity: 0.8, shadowRadius: 4 },
});
