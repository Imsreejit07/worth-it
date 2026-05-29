import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Image, Alert, DeviceEventEmitter } from 'react-native';
import { Tabs, router, useNavigation } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../src/utils/theme';
import DrawerMenu from '../../src/components/DrawerMenu';
import { supabase } from '../../src/utils/supabase';

export default function TabsLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userName, setUserName] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', user.id)
          .single();
        if (data?.name) {
          setUserName(data.name);
        }
      }
    })();
  }, []);

  const [hasUnread, setHasUnread] = useState(false);
  const navigation = useNavigation();

  const checkUnread = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (!error && count !== null) {
        setHasUnread(count > 0);
      }
    } catch (err) {
      console.error('Error checking unread:', err);
    }
  };

  useEffect(() => {
    let channel: any;
    let isMounted = true;

    const setup = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !isMounted) return;

      // Force cleanup of any zombie channels from Fast Refresh
      await supabase.removeAllChannels();

      checkUnread();

      channel = supabase
        .channel(`notifications_${user.id}_${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            if (isMounted) checkUnread();
          }
        )
        .subscribe();
    };

    setup();

    const unsubscribeFocus = navigation.addListener('focus', () => {
      checkUnread();
    });

    const drawerListener = DeviceEventEmitter.addListener('openDrawer', () => {
      setDrawerOpen(true);
    });

    return () => {
      isMounted = false;
      if (channel) supabase.removeChannel(channel);
      unsubscribeFocus();
      drawerListener.remove();
    };
  }, [navigation]);

  const CustomHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => setDrawerOpen(true)} style={styles.headerIcon}>
        <Ionicons name="menu" size={28} color={theme.colors.primary} />
      </TouchableOpacity>
      
      <Text style={styles.headerBrand}>WORTH IT?</Text>
      
      <TouchableOpacity onPress={() => router.push('/notifications')} style={styles.headerIcon}>
        <Ionicons name="notifications-outline" size={24} color={theme.colors.primary} />
        {hasUnread && <View style={styles.unreadBadge} />}
      </TouchableOpacity>
    </View>
  );

  return (
    <>
      <Tabs
        screenOptions={{
          header: () => <CustomHeader />,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: 'rgba(255,255,255,0.4)',
          tabBarShowLabel: false,
          tabBarBackground: () => (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0A0A0A' }]} />
          ),
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: 'History',
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="time-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="scan"
          options={{
            title: 'Scan',
            tabBarIcon: () => (
              <TouchableOpacity
                style={styles.fabBtn}
                onPress={() => router.push('/snap')}
                activeOpacity={0.8}
              >
                <Image 
                  source={require('../../assets/scan_button.png')} 
                  style={styles.fabIcon} 
                  resizeMode="contain" 
                />
              </TouchableOpacity>
            ),
          }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              router.push('/snap');
            },
          }}
        />
        <Tabs.Screen
          name="insights"
          options={{
            title: 'Insights',
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="pie-chart-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-outline" size={size} color={color} />
            ),
          }}
        />
      </Tabs>

      <DrawerMenu
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        userName={userName}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.l,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: theme.spacing.m,
    backgroundColor: '#060606',
    borderBottomWidth: 1,
    borderBottomColor: '#222222',
  },
  headerIcon: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  unreadBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00FF00',
    shadowColor: '#00FF00',
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  headerBrand: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 4,
    textShadowColor: 'rgba(57, 255, 20, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  tabBar: {
    position: 'absolute',
    borderTopWidth: 0,
    elevation: 0,
    backgroundColor: '#0A0A0A',
    height: Platform.OS === 'ios' ? 90 : 80,
    paddingBottom: Platform.OS === 'ios' ? 20 : 0,
  },
  fabBtn: {
    width: 68,
    height: 68,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? -5 : 0,
    transform: [{ scale: 1.8 }],
  },
  fabIcon: {
    width: '100%',
    height: '100%',
  },
});
