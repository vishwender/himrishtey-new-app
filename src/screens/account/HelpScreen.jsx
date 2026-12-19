import React from 'react';
import {
  Alert,
  Animated,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  ChevronRight,
  FileText,
  Info,
  Lock,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react-native';

import AccountRow from '../../components/account/AccountRow';
import Screen from '../../components/Screen';
import SocialLogo from '../../components/SocialLogo';
import useTapAnimation from '../../components/tapMotion';
import {
  brand,
  colors,
  ICON_ROLES,
  iconColor,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { INFORMATION_PAGES, contactLinks } from './information';

const PAGE_ICONS = {
  about: Info,
  privacy: Lock,
  terms: FileText,
  refund: RotateCcw,
  childSafety: ShieldCheck,
};

async function openLink(url) {
  try {
    await Linking.openURL(url);
  } catch (error) {
    Alert.alert(
      'Unable to open',
      'No app could open this. You can copy the details from this screen instead.',
    );
  }
}

// One contact detail: icon and label, the selectable value, and an action.
function ContactCard({ icon: Icon, label, value, action, url }) {
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Icon size={22} color={iconColor(Icon)} />
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={styles.value} selectable>
        {value}
      </Text>
      <Pressable
        onPress={() => openLink(url)}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={action}
      >
        <Text style={styles.actionText}>{action}</Text>
        <ChevronRight size={18} color={ICON_ROLES.navigation} />
      </Pressable>
    </View>
  );
}

// One social page: the platform's logo in a white circle, as on the
// website's footer, with its name below. The logo pops on tap while the
// page opens (in its app when installed, else the browser).
function SocialButton({ item }) {
  const tap = useTapAnimation('pop');
  return (
    <Pressable
      onPress={() => {
        tap.play();
        openLink(item.url);
      }}
      style={({ pressed }) => [styles.social, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityLabel={`${brand.name} on ${item.label}`}
    >
      <View style={styles.socialCircle}>
        <Animated.View style={tap.style}>
          <SocialLogo name={item.key} color={item.color} />
        </Animated.View>
      </View>
      <Text style={styles.socialLabel}>{item.label}</Text>
    </Pressable>
  );
}

// "Help & Support" (in both stacks: from the header's photo menu and
// Account's Help & Support row when signed in, from Login's "Need help?"
// when not). Contact us: brand.support's address, phone and email, each
// selectable, with Open in Maps, Call support and Email support. Follow us:
// the brand's social pages (brand.social, the website's links). Policies:
// the brand's information pages (INFORMATION_PAGES), each opening
// Information; the API serves them without signing in. The old app's About
// and Contact, merged, awaiting redesign. Child Safety Standards is still
// to come.
export default function HelpScreen() {
  const navigation = useNavigation();
  const support = brand.support;
  const links = contactLinks(support);
  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Help & Support
        </Text>
        <Text style={styles.muted}>
          We're here to help with your profile, membership and account. Please
          include your Profile ID when you contact us.
        </Text>

        <Text style={styles.sectionTitle} accessibilityRole="header">
          Contact us
        </Text>
        <ContactCard
          icon={Phone}
          label="Phone number"
          value={support.phone}
          action="Call support"
          url={links.phone}
        />
        <ContactCard
          icon={Mail}
          label="Email"
          value={support.email}
          action="Email support"
          url={links.email}
        />
        <ContactCard
          icon={MapPin}
          label="Address"
          value={support.address}
          action="Open in Maps"
          url={links.maps}
        />

        <Text style={styles.sectionTitle} accessibilityRole="header">
          Follow us
        </Text>
        <View style={styles.card}>
          <Text style={styles.cardText}>
            Follow {brand.name} for news and updates.
          </Text>
          <View style={styles.socialRow}>
            {brand.social.map(item => (
              <SocialButton key={item.key} item={item} />
            ))}
          </View>
        </View>

        <Text style={styles.sectionTitle} accessibilityRole="header">
          Policies
        </Text>
        <View style={[styles.card, styles.list]}>
          {INFORMATION_PAGES.map((page, index) => (
            <View key={page.key} style={index ? styles.divided : null}>
              <AccountRow
                icon={PAGE_ICONS[page.key]}
                title={page.title}
                subtitle={page.subtitle}
                onPress={() =>
                  navigation.navigate('Information', { page: page.key })
                }
              />
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.xl,
  },
  card: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  list: { paddingVertical: 0 },
  divided: { borderTopWidth: 1, borderTopColor: colors.border },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { ...typography.button, color: colors.heading },
  value: { ...typography.body, color: colors.text, marginTop: spacing.sm },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    alignSelf: 'flex-start',
  },
  pressed: { opacity: 0.7 },
  actionText: { ...typography.label, color: colors.primary },
  cardText: { ...typography.body, color: colors.textSecondary },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  social: { alignItems: 'center', gap: spacing.xs, minWidth: 64 },
  socialCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  socialLabel: { ...typography.caption, color: colors.text },
});
