import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView, LayoutAnimation, UIManager, Linking } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { triggerHaptic } from '../src/utils/haptics';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FAQS = [
  { q: "How is my Discipline Score calculated?", a: "Your Discipline Score is evaluated using a proprietary behavioral algorithm that factors in the item's relative cost, your monthly income, and a volatility threshold to determine the objective quality of your financial decision." },
  { q: "What is the 'Future Regret' metric?", a: "Future Regret calculates the precise opportunity cost of a purchase. It projects how much the spent capital would be worth in 10 years if invested in a standard index fund yielding a 7% annual return." },
  { q: "Can I change my base currency?", a: "Yes, you can change your localized region and currency directly from the Profile tab under 'Account & Financials'." },
  { q: "Can I disable Financial Insights?", a: "No. The behavioral analysis is core to the product's methodology. We believe strict accountability is required to reshape spending habits." }
];

export default function Help() {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const toggleExpand = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIndex(expandedIndex === index ? null : index);
    triggerHaptic('selection');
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
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.contactCard}>
          <Ionicons name="mail-outline" size={32} color="#39FF14" style={{ marginBottom: 16 }} />
          <Text style={styles.contactTitle}>Get in Touch</Text>
          <Text style={styles.contactSub}>Found a bug? Have a suggestion? Drop us a line.</Text>
          <TouchableOpacity 
            style={styles.contactBtn} 
            activeOpacity={0.8}
            onPress={() => { triggerHaptic('selection'); Linking.openURL('mailto:support@worthit.app'); }}
          >
            <Text style={styles.contactBtnText}>support@worthit.app</Text>
          </TouchableOpacity>

          <View style={styles.socialRow}>
            <TouchableOpacity style={styles.socialBtn} onPress={() => { triggerHaptic('selection'); Linking.openURL('https://twitter.com/worthitapp'); }}>
              <Ionicons name="logo-twitter" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.socialBtn} onPress={() => { triggerHaptic('selection'); Linking.openURL('https://instagram.com/worthitapp'); }}>
              <Ionicons name="logo-instagram" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.socialBtn} onPress={() => { triggerHaptic('selection'); Linking.openURL('https://linkedin.com/company/worthitapp'); }}>
              <Ionicons name="logo-linkedin" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionHeader}>Frequently Asked Questions</Text>
        
        <View style={styles.faqList}>
          {FAQS.map((faq, index) => {
            const isExpanded = expandedIndex === index;
            return (
              <View key={index} style={styles.faqItem}>
                <TouchableOpacity 
                  style={styles.faqQuestionRow} 
                  onPress={() => toggleExpand(index)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.faqQuestionText}>{faq.q}</Text>
                  <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={20} color="#888" />
                </TouchableOpacity>
                {isExpanded && (
                  <View style={styles.faqAnswerContainer}>
                    <Text style={styles.faqAnswerText}>{faq.a}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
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
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  contactCard: {
    backgroundColor: '#111',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 32,
  },
  contactTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  contactSub: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  contactBtn: {
    backgroundColor: 'rgba(57, 255, 20, 0.1)',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.3)',
  },
  contactBtnText: {
    color: '#39FF14',
    fontSize: 14,
    fontWeight: '700',
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    gap: 16,
  },
  socialBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeader: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 16,
  },
  faqList: {
    backgroundColor: '#111',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
  faqItem: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  faqQuestionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
  },
  faqQuestionText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
    marginRight: 16,
  },
  faqAnswerContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  faqAnswerText: {
    color: '#888',
    fontSize: 14,
    lineHeight: 22,
  },
});
