import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LifeBuoy,
  LogOut,
  Settings,
  Wallet,
} from 'lucide-react-native';

import DuotoneIcon from './DuotoneIcon';
import bannerSize from './bannerSize';
import NotificationsPanel from './notifications/NotificationsPanel';
import { memberPhotoUrl } from '../config/images';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import useBellShake from '../hooks/useBellShake';
import useCurrentMember from '../query/useCurrentMember';
import {
  accountCheck,
  accountStatus,
  planLabel,
} from '../screens/home/discoverFeed';
import { formatMoney } from '../screens/wallet/walletFeed';
import { planIcon } from '../screens/membership/tierIcon';
import {
  brand,
  colors,
  ICON_ROLES,
  ICON_TONES,
  radius,
  spacing,
  typography,
} from '../theme';
import MemberPlaceholder from './MemberPlaceholder';
import { logEvent } from '../services/analytics';

// Header shared by the main tabs, drawn behind the status bar (screens pass
// it as Screen's header with edges={['left', 'right']}). Both variants have
// the notifications bell (unread count; opens NotificationsPanel below the
// header) and the member's photo, which opens a menu with their name,
// profile ID and account status, plan (opens Membership), wallet balance
// (opens Wallet),
// Help & Support, Settings and Log out.
//
// - variant="banner" (Discover): the logo over brand.headerBanner.
// - variant="compact" (other tabs): the screen's title on a plain bar.
//
// Neither has a Search button: the tab bar's Search tab is the one way in.
//
// Detail screens use BandHeader (back arrow) instead.
export default function AppHeader({ variant = 'compact', title }) {
  const navigation = useNavigation();
  const banner = variant === 'banner';
  const { user, signOut } = useAuth();
  const {
    unreadCount,
    walletBalance,
    ready: notificationsReady,
  } = useNotifications();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Both variants include the status bar's height. brand.headerBanner is
  // drawn at its own shape across the full width, moved up so its mountains
  // start just below the buttons, and clipped by the header (bannerSize).
  const { imageHeight, imageTop, ...size } = bannerSize(width, insets.top);
  const height = banner ? size.height : 56 + insets.top;
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(64);
  // Whether the account is active, from the profile's is_active (the shared
  // useCurrentMember query: not loaded by the header itself, but read again
  // each time the menu opens, showing the last answer meanwhile).
  const profileQuery = useCurrentMember({ enabled: false });
  const memberId = user?.id;
  // Rings once after launch when the first check finds something unread.
  const bellTransform = useBellShake(memberId, notificationsReady, unreadCount);
  const status = accountStatus(accountCheck(profileQuery));
  // The plan's tier icon, as on the Membership screens (a crown without one).
  const PlanIcon = planIcon(user);

  const refetchProfile = profileQuery.refetch;
  useEffect(() => {
    if (menuOpen && memberId != null) {
      refetchProfile();
    }
  }, [menuOpen, memberId, refetchProfile]);

  const openMembership = () => {
    setMenuOpen(false);
    navigation.navigate('Membership');
  };

  const openWallet = () => {
    setMenuOpen(false);
    navigation.navigate('Wallet');
  };

  const openHelp = () => {
    setMenuOpen(false);
    navigation.navigate('Help');
  };

  const openSettings = () => {
    setMenuOpen(false);
    navigation.navigate('Settings');
  };

  const confirmLogout = () => {
    setMenuOpen(false);
    Alert.alert('Log out?', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => {
          logEvent('logout');
          signOut().catch(() =>
            Alert.alert('Unable to log out', 'Please try again.'),
          );
        },
      },
    ]);
  };

  return (
    <View
      style={[
        styles.header,
        banner ? styles.bannerHeader : styles.compactHeader,
        {
          height,
          paddingTop: insets.top + (banner ? spacing.sm : 0),
        },
      ]}
      onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}
    >
      {banner ? (
        <>
          <Image
            source={brand.headerBanner}
            style={[
              styles.banner,
              { top: imageTop, width, height: imageHeight },
            ]}
            resizeMode="stretch"
            accessible={false}
          />
          {/* Fades the banner's bottom edge into the category tabs below. */}
          <Svg
            style={styles.fade}
            // One spare dp so rounding never leaves the last pixel column
            // unfaded; the header clips the overflow.
            width={Math.ceil(width) + 1}
            height={FADE_HEIGHT}
            pointerEvents="none"
          >
            <Defs>
              <LinearGradient id="bannerFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.surface} stopOpacity="0" />
                <Stop
                  offset="0.5"
                  stopColor={colors.surface}
                  stopOpacity="0.35"
                />
                <Stop offset="1" stopColor={colors.surface} stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#bannerFade)" />
          </Svg>
          <Image
            source={brand.logo}
            style={styles.logo}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel={brand.name}
          />
        </>
      ) : (
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      )}
      <Pressable
        onPress={() => {
          setMenuOpen(false);
          setNotificationsOpen(true);
        }}
        style={styles.iconButton}
        accessibilityRole="button"
        accessibilityLabel={
          unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'
        }
        accessibilityState={{ expanded: notificationsOpen }}
      >
        <Animated.View style={[styles.bell, { transform: bellTransform }]}>
          <Bell size={24} color={ICON_ROLES.chrome} />
        </Animated.View>
        {unreadCount > 0 ? (
          <View style={styles.unread} pointerEvents="none">
            <Text style={styles.unreadText}>{unreadCount}</Text>
          </View>
        ) : null}
      </Pressable>
      <NotificationsPanel
        visible={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        top={headerHeight}
      />
      <Pressable
        onPress={() => {
          setNotificationsOpen(false);
          setMenuOpen(true);
        }}
        style={styles.profileButton}
        accessibilityRole="button"
        accessibilityLabel="Open profile menu"
        accessibilityState={{ expanded: menuOpen }}
      >
        <Avatar photo={user?.photo} gender={user?.gender} />
        <ChevronDown size={18} color={ICON_ROLES.chrome} />
      </Pressable>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setMenuOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close profile menu"
        />
        <View
          style={[styles.menu, { top: insets.top + 60 }]}
          accessibilityViewIsModal
        >
          <View style={styles.identity}>
            <Avatar photo={user?.photo} gender={user?.gender} />
            <View style={styles.fill}>
              <Text style={styles.name}>
                {String(user?.full_name || '').trim() || 'My Account'}
              </Text>
              {user?.profile_id ? (
                <Text style={styles.caption}>{user.profile_id}</Text>
              ) : null}
              {status.tone === 'muted' ? (
                <Text style={styles.caption}>{status.text}</Text>
              ) : (
                <View style={[styles.statusPill, STATUS_PILLS[status.tone]]}>
                  <Text style={[styles.statusText, STATUS_TONES[status.tone]]}>
                    {status.text}
                  </Text>
                </View>
              )}
            </View>
          </View>
          <Pressable
            style={styles.row}
            onPress={openMembership}
            accessibilityRole="button"
            accessibilityLabel={`Membership plan ${planLabel(user)}`}
            accessibilityHint="Opens your membership"
          >
            <DuotoneIcon icon={PlanIcon} size={20} />
            <Text style={[styles.value, styles.fill]} numberOfLines={2}>
              {planLabel(user)}
            </Text>
            <ChevronRight size={18} color={ICON_ROLES.navigation} />
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={openWallet}
            accessibilityRole="button"
            accessibilityLabel={
              walletBalance === null
                ? 'Wallet'
                : `Wallet balance ${formatMoney(walletBalance)}`
            }
            accessibilityHint="Opens your wallet"
          >
            <DuotoneIcon icon={Wallet} size={20} />
            <View style={styles.fill}>
              <Text style={styles.caption}>Wallet balance</Text>
              <Text style={styles.value}>
                {walletBalance === null
                  ? 'Open wallet'
                  : formatMoney(walletBalance)}
              </Text>
            </View>
            <ChevronRight size={18} color={ICON_ROLES.navigation} />
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={openHelp}
            accessibilityRole="button"
          >
            <DuotoneIcon icon={LifeBuoy} size={20} />
            <Text style={[styles.value, styles.fill]}>Help & Support</Text>
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={openSettings}
            accessibilityRole="button"
          >
            <DuotoneIcon icon={Settings} size={20} />
            <Text style={[styles.value, styles.fill]}>Settings</Text>
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={confirmLogout}
            accessibilityRole="button"
          >
            <DuotoneIcon icon={LogOut} size={20} />
            <Text style={[styles.value, styles.logout]}>Log out</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

function Avatar({ photo, gender }) {
  const uri = memberPhotoUrl(photo);
  const [failed, setFailed] = useState(null);
  return (
    <View style={styles.avatar}>
      {uri && failed !== uri ? (
        <Image
          source={{ uri }}
          style={styles.avatarImage}
          onError={() => setFailed(uri)}
        />
      ) : (
        <MemberPlaceholder gender={gender} iconSize={20} />
      )}
    </View>
  );
}

const FADE_HEIGHT = 32;

const STATUS_TONES = {
  success: { color: colors.success },
  error: { color: colors.error },
  muted: null,
};

// The account status pill: a pale green or red fill.
const STATUS_PILLS = {
  success: { backgroundColor: ICON_TONES.verified.soft },
  error: { backgroundColor: colors.errorSoft },
};

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
  },
  // Logo and buttons sit on the banner's sky at the top; the mountains show
  // below them.
  bannerHeader: { alignItems: 'flex-start', overflow: 'hidden' },
  compactHeader: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { ...typography.heading, flex: 1, color: colors.heading },
  banner: { position: 'absolute', left: 0 },
  fade: { position: 'absolute', bottom: 0, left: 0 },
  // Sized to the artwork (1017x314, as in BrandLogo) so it starts at the
  // left edge; the auto margin keeps the buttons on the right. Width must be
  // explicit: with only aspectRatio, Android uses the file's full size.
  logo: { width: (54 * 1017) / 314, height: 54, marginRight: 'auto' },
  // Swings from its top, like a ringing bell.
  bell: { transformOrigin: 'top' },
  iconButton: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unread: {
    position: 'absolute',
    top: spacing.xs,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  unreadText: {
    ...typography.caption,
    lineHeight: 14,
    color: colors.onPrimary,
  },
  profileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 48,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  avatarImage: { width: '100%', height: '100%' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  menu: {
    position: 'absolute',
    right: spacing.lg,
    width: 280,
    maxWidth: '90%',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 50,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  fill: { flex: 1 },
  name: { ...typography.label, color: colors.text },
  caption: { ...typography.caption, color: colors.textSecondary },
  value: { ...typography.label, color: colors.text },
  statusPill: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  statusText: { ...typography.caption, fontFamily: brand.fonts.semibold },

  logout: { flex: 1, color: colors.error },
});
