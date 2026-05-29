import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, LogBox } from 'react-native';

LogBox.ignoreLogs(['AuthApiError: Invalid Refresh Token: Refresh Token Not Found']);
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../src/utils/supabase';
import { theme } from '../src/utils/theme';
import { initHaptics } from '../src/utils/haptics';
import { registerForPushNotificationsAsync } from '../src/utils/notifications';

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [profileComplete, setProfileComplete] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  // Subscribe to auth state changes
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        checkProfileComplete(session.user.id);
      } else {
        setProfileComplete(null);
        setIsLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        checkProfileComplete(session.user.id);
      } else {
        setProfileComplete(null);
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Initialize haptics
  useEffect(() => {
    initHaptics();
  }, []);

  // Check if profile has name + country filled in
  async function checkProfileComplete(userId: string) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('name, country')
        .eq('id', userId)
        .single();

      if (error || !data?.name || !data?.country) {
        setProfileComplete(false);
      } else {
        setProfileComplete(true);
        // Register for push notifications once profile is verified
        registerForPushNotificationsAsync(userId).catch(console.warn);
      }
    } catch {
      setProfileComplete(false);
    }
    setIsLoading(false);
  }

  // Redirect based on auth + profile state
  useEffect(() => {
    if (isLoading) return;

    const inOnboarding = segments[0] === 'onboarding';
    const inProfileSetup = segments[0] === 'profile-setup';

    if (!session) {
      // Not authenticated → force to onboarding
      if (!inOnboarding) {
        router.replace('/onboarding');
      }
    } else if (profileComplete === false) {
      // Authenticated but profile incomplete → force to profile setup
      if (!inProfileSetup) {
        router.replace('/profile-setup');
      }
    } else if (profileComplete === true) {
      // Fully set up → go to home if stuck on auth screens
      if (inOnboarding || inProfileSetup) {
        router.replace('/(tabs)');
      }
    }
  }, [session, profileComplete, isLoading, segments]);

  // Loading spinner during initial session check
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: theme.colors.background,
          },
          headerTintColor: theme.colors.primary,
          headerTitleStyle: {
            fontWeight: 'bold',
          },
          contentStyle: {
            backgroundColor: theme.colors.background,
          },
          headerShown: false,
        }}
      >
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="profile-setup" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="snap" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="roast" options={{ title: 'Financial Insight', presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false, presentation: 'modal' }} />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
