import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { theme } from '../src/utils/theme';
import { supabase } from '../src/utils/supabase';
import { Ionicons } from '@expo/vector-icons';

type AuthMode = 'sign-up' | 'sign-in';

export default function Onboarding() {
  const [mode, setMode] = useState<AuthMode>('sign-up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleAuth = async () => {
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      Alert.alert('Hold up', 'Enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }
    if (mode === 'sign-up' && password !== confirmPassword) {
      Alert.alert('Mismatch', 'Your passwords don\'t match. Try again.');
      return;
    }

    setLoading(true);

    if (mode === 'sign-up') {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setLoading(false);
        Alert.alert('Sign Up Failed', error.message);
        return;
      }

      if (data?.session) {
        setLoading(false);
        return;
      }

      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      setLoading(false);

      if (signInError) {
        Alert.alert(
          'Account Created ✅',
          'But auto sign-in failed: ' + signInError.message +
          '\n\nSwitch to "Welcome Back" and sign in manually.'
        );
        return;
      }

      if (signInData?.session) {
        await supabase.auth.setSession({
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
        });
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      setLoading(false);

      if (error) {
        Alert.alert('Sign In Failed', error.message);
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          {/* Brand Header */}
          <Text style={styles.emoji}>💸</Text>
          <Text style={styles.title}>WORTH IT?</Text>
          <Text style={styles.subtitle}>
            The financial reality check{'\n'}you didn't ask for.
          </Text>

          {/* Mode Toggle */}
          <View style={styles.modeToggle}>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'sign-up' && styles.modeBtnActive]}
              onPress={() => setMode('sign-up')}
            >
              <Text style={[styles.modeText, mode === 'sign-up' && styles.modeTextActive]}>
                New Here
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'sign-in' && styles.modeBtnActive]}
              onPress={() => setMode('sign-in')}
            >
              <Text style={[styles.modeText, mode === 'sign-in' && styles.modeTextActive]}>
                Welcome Back
              </Text>
            </TouchableOpacity>
          </View>

          {/* Auth Form */}
          <View style={styles.inputCard}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                style={styles.input}
                placeholder="your@email.com"
                placeholderTextColor="rgba(255,255,255,0.25)"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                keyboardAppearance="dark"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>PASSWORD</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Min 6 characters"
                  placeholderTextColor="rgba(255,255,255,0.25)"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  keyboardAppearance="dark"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={22} color="rgba(255,255,255,0.5)" />
                </TouchableOpacity>
              </View>
            </View>

            {mode === 'sign-up' && (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>CONFIRM PASSWORD</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Type it again"
                    placeholderTextColor="rgba(255,255,255,0.25)"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showConfirmPassword}
                    keyboardAppearance="dark"
                  />
                  <TouchableOpacity
                    style={styles.eyeBtn}
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    <Ionicons name={showConfirmPassword ? "eye-off-outline" : "eye-outline"} size={22} color="rgba(255,255,255,0.5)" />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.actionBtn, loading && { opacity: 0.6 }]}
            onPress={handleAuth}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.background} />
            ) : (
              <Text style={styles.actionBtnText}>
                {mode === 'sign-up' ? 'CREATE ACCOUNT' : 'SIGN IN'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    padding: theme.spacing.l,
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 64,
    textAlign: 'center',
    marginBottom: theme.spacing.m,
  },
  title: {
    fontSize: 36,
    fontWeight: '900',
    color: theme.colors.primary,
    textAlign: 'center',
    letterSpacing: 4,
    marginBottom: theme.spacing.s,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
    lineHeight: 22,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.m,
    padding: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: theme.spacing.s + 2,
    alignItems: 'center',
    borderRadius: theme.borderRadius.s,
  },
  modeBtnActive: {
    backgroundColor: 'rgba(57, 255, 20, 0.15)',
  },
  modeText: {
    color: 'rgba(255,255,255,0.4)',
    fontWeight: 'bold',
    fontSize: 14,
  },
  modeTextActive: {
    color: theme.colors.primary,
  },
  inputCard: {
    backgroundColor: theme.colors.card,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.l,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: theme.spacing.xl,
  },
  fieldGroup: {
    marginBottom: theme.spacing.m,
  },
  label: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: theme.spacing.xs,
    marginLeft: 4,
  },
  input: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    color: theme.colors.text,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.m,
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.15)',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: theme.borderRadius.m,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.15)',
  },
  passwordInput: {
    flex: 1,
    color: theme.colors.text,
    padding: theme.spacing.m,
    fontSize: 16,
  },
  eyeBtn: {
    paddingHorizontal: theme.spacing.m,
    paddingVertical: theme.spacing.m,
  },
  actionBtn: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.l,
    borderRadius: theme.borderRadius.xl,
    alignItems: 'center',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  actionBtnText: {
    color: theme.colors.background,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
