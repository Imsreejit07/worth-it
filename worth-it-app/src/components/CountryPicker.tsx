/**
 * Smart Country Picker Component
 * Custom modal with searchable country list and emoji flags.
 * Styled to match the app's dark theme — no external dependencies.
 */

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  FlatList,
  StyleSheet,
} from 'react-native';
import { theme } from '../utils/theme';

interface Country {
  name: string;
  code: string;
  flag: string;
}

// Top countries + full list
const COUNTRIES: Country[] = [
  { name: 'India', code: 'IN', flag: '🇮🇳' },
  { name: 'United States', code: 'US', flag: '🇺🇸' },
  { name: 'United Kingdom', code: 'GB', flag: '🇬🇧' },
  { name: 'Canada', code: 'CA', flag: '🇨🇦' },
  { name: 'Australia', code: 'AU', flag: '🇦🇺' },
  { name: 'Germany', code: 'DE', flag: '🇩🇪' },
  { name: 'France', code: 'FR', flag: '🇫🇷' },
  { name: 'Japan', code: 'JP', flag: '🇯🇵' },
  { name: 'South Korea', code: 'KR', flag: '🇰🇷' },
  { name: 'Brazil', code: 'BR', flag: '🇧🇷' },
  { name: 'Mexico', code: 'MX', flag: '🇲🇽' },
  { name: 'Italy', code: 'IT', flag: '🇮🇹' },
  { name: 'Spain', code: 'ES', flag: '🇪🇸' },
  { name: 'Netherlands', code: 'NL', flag: '🇳🇱' },
  { name: 'Sweden', code: 'SE', flag: '🇸🇪' },
  { name: 'Switzerland', code: 'CH', flag: '🇨🇭' },
  { name: 'Singapore', code: 'SG', flag: '🇸🇬' },
  { name: 'New Zealand', code: 'NZ', flag: '🇳🇿' },
  { name: 'Ireland', code: 'IE', flag: '🇮🇪' },
  { name: 'Norway', code: 'NO', flag: '🇳🇴' },
  { name: 'Denmark', code: 'DK', flag: '🇩🇰' },
  { name: 'Portugal', code: 'PT', flag: '🇵🇹' },
  { name: 'Poland', code: 'PL', flag: '🇵🇱' },
  { name: 'Belgium', code: 'BE', flag: '🇧🇪' },
  { name: 'Austria', code: 'AT', flag: '🇦🇹' },
  { name: 'China', code: 'CN', flag: '🇨🇳' },
  { name: 'Russia', code: 'RU', flag: '🇷🇺' },
  { name: 'South Africa', code: 'ZA', flag: '🇿🇦' },
  { name: 'Nigeria', code: 'NG', flag: '🇳🇬' },
  { name: 'UAE', code: 'AE', flag: '🇦🇪' },
  { name: 'Saudi Arabia', code: 'SA', flag: '🇸🇦' },
  { name: 'Indonesia', code: 'ID', flag: '🇮🇩' },
  { name: 'Thailand', code: 'TH', flag: '🇹🇭' },
  { name: 'Vietnam', code: 'VN', flag: '🇻🇳' },
  { name: 'Philippines', code: 'PH', flag: '🇵🇭' },
  { name: 'Malaysia', code: 'MY', flag: '🇲🇾' },
  { name: 'Pakistan', code: 'PK', flag: '🇵🇰' },
  { name: 'Bangladesh', code: 'BD', flag: '🇧🇩' },
  { name: 'Egypt', code: 'EG', flag: '🇪🇬' },
  { name: 'Turkey', code: 'TR', flag: '🇹🇷' },
  { name: 'Argentina', code: 'AR', flag: '🇦🇷' },
  { name: 'Colombia', code: 'CO', flag: '🇨🇴' },
  { name: 'Chile', code: 'CL', flag: '🇨🇱' },
  { name: 'Peru', code: 'PE', flag: '🇵🇪' },
  { name: 'Israel', code: 'IL', flag: '🇮🇱' },
  { name: 'Finland', code: 'FI', flag: '🇫🇮' },
  { name: 'Greece', code: 'GR', flag: '🇬🇷' },
  { name: 'Czech Republic', code: 'CZ', flag: '🇨🇿' },
  { name: 'Romania', code: 'RO', flag: '🇷🇴' },
  { name: 'Kenya', code: 'KE', flag: '🇰🇪' },
  { name: 'Other', code: 'OTHER', flag: '🌍' },
];

interface CountryPickerProps {
  selectedCountry: string;
  onSelect: (country: string) => void;
}

export default function CountryPicker({ selectedCountry, onSelect }: CountryPickerProps) {
  const [modalVisible, setModalVisible] = useState(false);
  const [search, setSearch] = useState('');

  const selected = COUNTRIES.find(c => c.name === selectedCountry);

  const filtered = useMemo(() => {
    if (!search) return COUNTRIES;
    const q = search.toLowerCase();
    return COUNTRIES.filter(
      c => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [search]);

  const handleSelect = (country: Country) => {
    onSelect(country.name);
    setModalVisible(false);
    setSearch('');
  };

  return (
    <>
      <TouchableOpacity
        style={styles.trigger}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.7}
      >
        <Text style={styles.triggerFlag}>{selected?.flag || '🌍'}</Text>
        <Text style={styles.triggerText}>
          {selected?.name || 'Select your country'}
        </Text>
        <Text style={styles.triggerArrow}>▾</Text>
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Country</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={styles.searchContainer}>
              <TextInput
                style={styles.searchInput}
                placeholder="Search countries..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={search}
                onChangeText={setSearch}
                keyboardAppearance="dark"
                autoFocus
              />
            </View>

            {/* Country List */}
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.countryRow,
                    item.name === selectedCountry && styles.countryRowSelected,
                  ]}
                  onPress={() => handleSelect(item)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.countryFlag}>{item.flag}</Text>
                  <Text style={styles.countryName}>{item.name}</Text>
                  {item.name === selectedCountry && (
                    <Text style={styles.checkmark}>✓</Text>
                  )}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // Trigger Button
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.m,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.15)',
  },
  triggerFlag: {
    fontSize: 24,
    marginRight: theme.spacing.m,
  },
  triggerText: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 16,
  },
  triggerArrow: {
    color: theme.colors.primary,
    fontSize: 16,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0A0A0A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '75%',
    borderTopWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.2)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.l,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  modalClose: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 22,
    padding: theme.spacing.xs,
  },
  searchContainer: {
    paddingHorizontal: theme.spacing.l,
    paddingBottom: theme.spacing.m,
  },
  searchInput: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    color: theme.colors.text,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.m,
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.1)',
  },
  // Country Rows
  countryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.m,
    paddingHorizontal: theme.spacing.l,
  },
  countryRowSelected: {
    backgroundColor: 'rgba(57, 255, 20, 0.08)',
  },
  countryFlag: {
    fontSize: 28,
    marginRight: theme.spacing.m,
  },
  countryName: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 16,
  },
  checkmark: {
    color: theme.colors.primary,
    fontSize: 18,
    fontWeight: '900',
  },
  separator: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginHorizontal: theme.spacing.l,
  },
});
