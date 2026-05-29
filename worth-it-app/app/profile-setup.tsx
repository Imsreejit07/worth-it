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
import CountryPicker from '../src/components/CountryPicker';
import { getCurrencySymbol, getCurrencyCode } from '../src/utils/currency';

export default function ProfileSetup() {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [country, setCountry] = useState('');
  const [wage, setWage] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async () => {
    const trimmedName = name.trim();
    const parsedAge = parseInt(age, 10);
    const parsedWage = wage.trim() === '' ? 0 : parseFloat(wage);

    if (!trimmedName) {
      Alert.alert('Missing Name', 'We need your name to personalize your financial insights.');
      return;
    }
    if (isNaN(parsedAge) || parsedAge < 13 || parsedAge > 120) {
      Alert.alert('Invalid Age', 'Enter a valid age between 13 and 120.');
      return;
    }
    if (!country) {
      Alert.alert('Missing Country', 'Pick your country so we can accurately calculate exchange rates.');
      return;
    }
    if (wage.trim() !== '' && (isNaN(parsedWage) || parsedWage < 0)) {
      Alert.alert('Invalid Wage', 'Enter a valid number or leave it blank.');
      return;
    }

    setSaving(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      Alert.alert('Session Error', 'Something went wrong. Please restart the app.');
      setSaving(false);
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        name: trimmedName,
        age: parsedAge,
        country,
        display_currency: getCurrencyCode(country),
        monthly_wage: parsedWage,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    setSaving(false);

    if (error) {
      Alert.alert('Save Failed', error.message);
    }
    await supabase.auth.refreshSession();
  };

  const currencySymbol = getCurrencySymbol(country);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <Text style={styles.emoji}>🔥</Text>
          <Text style={styles.title}>Tell Us About You</Text>
          <Text style={styles.subtitle}>
            We need the cold hard facts{'\n'}to deliver the cold hard truth.
          </Text>

          <View style={styles.inputCard}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>NAME</Text>
              <TextInput
                style={styles.input}
                placeholder="What do we call you?"
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={name}
                onChangeText={setName}
                keyboardAppearance="dark"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>AGE</Text>
              <TextInput
                style={styles.input}
                placeholder="How old are you?"
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={age}
                onChangeText={setAge}
                keyboardType="number-pad"
                keyboardAppearance="dark"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>COUNTRY</Text>
              <CountryPicker
                selectedCountry={country}
                onSelect={setCountry}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>MONTHLY INCOME (AFTER TAX) - OPTIONAL</Text>
              <TextInput
                style={styles.input}
                placeholder={`${currencySymbol}0.00`}
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={wage}
                onChangeText={setWage}
                keyboardType="decimal-pad"
                keyboardAppearance="dark"
              />
            </View>
          </View>

          <TouchableOpacity
            style={[styles.actionBtn, saving && { opacity: 0.6 }]}
            onPress={handleSaveProfile}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color={theme.colors.background} />
            ) : (
              <Text style={styles.actionBtnText}>LET'S GO 🚀</Text>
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
    fontSize: 48,
    textAlign: 'center',
    marginBottom: theme.spacing.m,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: theme.colors.text,
    textAlign: 'center',
    marginBottom: theme.spacing.s,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
    lineHeight: 20,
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
