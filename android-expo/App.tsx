import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.tagline}>शुद्धतेची परंपरा, विश्वासाची चव!</Text>
        <Text style={styles.title}>Govardhan Goshala</Text>
        <Text style={styles.subtitle}>Pure Gir Cow Dairy Products · Maharashtra</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Gir Cow Milk — 1 Litre</Text>
          <Text style={styles.price}>One Time: ₹100  ·  Subscription: ₹90</Text>
          <Text style={styles.meta}>Milk Pouch (₹0 Deposit) · Glass Bottle (+₹30 Refundable Deposit)</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Connect Live Firebase Config</Text>
          <Text style={styles.meta}>
            Copy firebase-applet-config.json credentials into android-expo/firebaseConfig.ts and enable Phone OTP login in Firebase Console to fetch live products, orders, subscriptions, and bottle ledger records.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FBF8F0' },
  content: { padding: 24, gap: 16 },
  tagline: { color: '#C99A2E', fontSize: 13, fontWeight: '600' },
  title: { color: '#163828', fontSize: 28, fontWeight: '700' },
  subtitle: { color: '#4A544E', fontSize: 14, marginBottom: 8 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E0D6BC', gap: 6 },
  cardTitle: { color: '#161B18', fontSize: 16, fontWeight: '600' },
  price: { color: '#163828', fontSize: 14, fontWeight: '700' },
  meta: { color: '#4A544E', fontSize: 13, lineHeight: 19 }
});
