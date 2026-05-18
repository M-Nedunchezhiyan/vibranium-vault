import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, Button } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { VIBRANIUM } from '@/constants/theme';
import { VibraniumLogo } from '@/components/ui/VibraniumLogo';

export default function OnboardingScreen() {
  const features = [
    {
      icon: 'shield-half-full',
      title: 'Vibranium-Grade Encryption',
      description: 'AES-256 + HMAC-SHA256 authenticated encryption — indestructible like Vibranium',
      color: VIBRANIUM.glow,
    },
    {
      icon: 'database-lock',
      title: 'Local-First Storage',
      description: 'All data lives on your device — no cloud servers, no breaches',
      color: VIBRANIUM.glowBright,
    },
    {
      icon: 'fingerprint',
      title: 'Biometric Unlock',
      description: 'Face ID or fingerprint with animated Wakandan interface',
      color: VIBRANIUM.gold,
    },
    {
      icon: 'two-factor-authentication',
      title: 'Built-in Authenticator',
      description: 'TOTP codes for every account, right inside your vault',
      color: '#34D399',
    },
    {
      icon: 'cloud-upload-outline',
      title: 'Encrypted Backups',
      description: 'Optional encrypted backups to Google Drive — your data, your key',
      color: '#38BDF8',
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>

        {/* Hero */}
        <View style={styles.header}>
          <VibraniumLogo size={130} animated />
          <Text style={styles.appName}>VIBRANIUM VAULT</Text>
          <Text style={styles.tagline}>Wakandan-grade protection for your digital life</Text>
        </View>

        {/* Features */}
        <View style={styles.features}>
          {features.map((feature, index) => (
            <View key={index} style={styles.featureItem}>
              <View style={[styles.featureIcon, { borderColor: feature.color + '40', backgroundColor: feature.color + '15' }]}>
                <MaterialCommunityIcons
                  name={feature.icon as any}
                  size={22}
                  color={feature.color}
                />
              </View>
              <View style={styles.featureText}>
                <Text style={[styles.featureTitle, { color: VIBRANIUM.silverBright }]}>
                  {feature.title}
                </Text>
                <Text style={styles.featureDescription}>
                  {feature.description}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Notice */}
        <View style={styles.notice}>
          <MaterialCommunityIcons name="alert-circle-outline" size={18} color={VIBRANIUM.gold} />
          <Text style={styles.noticeText}>
            There is no master password recovery. If lost, your vault cannot be unlocked. Store it safely.
          </Text>
        </View>

      </ScrollView>

      <View style={styles.footer}>
        <Button
          mode="contained"
          onPress={() => router.push('/(auth)/create-master')}
          style={styles.button}
          contentStyle={styles.buttonContent}
          buttonColor={VIBRANIUM.royal}
          labelStyle={{ letterSpacing: 1.5, fontWeight: '700' }}
        >
          Enter Wakanda
        </Button>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VIBRANIUM.abyss,
  },
  content: {
    flexGrow: 1,
    padding: 28,
  },

  // Hero header
  header: {
    alignItems: 'center',
    marginTop: 36,
    marginBottom: 40,
    gap: 10,
  },
  appName: {
    color: VIBRANIUM.silverBright,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 4,
  },
  tagline: {
    color: VIBRANIUM.silverMid,
    fontSize: 12,
    letterSpacing: 1.5,
    textAlign: 'center',
    textTransform: 'uppercase',
  },

  // Features list
  features: {
    gap: 18,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  featureIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  featureText: {
    flex: 1,
    gap: 3,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  featureDescription: {
    fontSize: 12,
    color: VIBRANIUM.silverMid,
    lineHeight: 17,
  },

  // Notice
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 32,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(245,158,11,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.25)',
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    color: VIBRANIUM.silverMid,
    lineHeight: 18,
  },

  // Footer
  footer: {
    padding: 24,
    paddingBottom: 36,
  },
  button: {
    borderRadius: 14,
  },
  buttonContent: {
    paddingVertical: 10,
  },
});
