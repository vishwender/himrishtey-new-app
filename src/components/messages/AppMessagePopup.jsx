import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { X } from 'lucide-react-native';

import AppButton from '../AppButton';
import { getAppMessages } from '../../api/appApi';
import { useAppUpdate } from '../../context/AppUpdateContext';
import { useAuth } from '../../context/AuthContext';
import { subscribeReturn } from '../../services/appReturn';
import {
  loadSeen,
  markSeen,
  nextMessage,
} from '../../services/seenAppMessages';
import { colors, ICON_ROLES, radius, spacing, typography } from '../../theme';

// A message from staff ("Happy New Year!", admin panel → App Messages) in a
// pop-up over the main tabs, once per member on this phone. Looked for when
// the app opens, and again when it is opened again (appReturn) or returns
// after a failed try; one message each time. It counts as seen as soon as it shows,
// so reloading the app does not repeat it. Its button, if any, closes it and
// opens a screen (MESSAGE_ROUTES). Failures show nothing. Rendered
// by MainTabs; it waits while another screen or the update pop-up is on top.
export default function AppMessagePopup() {
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const navigation = useNavigation();
  const focused = useIsFocused();
  const updating = useAppUpdate().status !== null;
  const [message, setMessage] = useState(null);
  // Seen in this run of the app, in case saving it on the phone fails.
  const shown = useRef(new Set());

  useEffect(() => {
    setMessage(null);
    shown.current = new Set();
    if (memberId == null) {
      return undefined;
    }
    let active = true;
    let checking = false;
    let failed = false;

    const check = async () => {
      if (checking) {
        return;
      }
      checking = true;
      try {
        const messages = await getAppMessages();
        const seen = await loadSeen(memberId);
        const next = nextMessage(messages, [...seen, ...shown.current]);
        const image = next?.imageUrl ? await measureImage(next.imageUrl) : null;
        failed = false;
        if (active && next) {
          // One still waiting or open stays.
          setMessage(current => current ?? { ...next, image });
        }
      } catch {
        failed = true;
      } finally {
        checking = false;
      }
    };

    check();
    const unsubscribe = subscribeReturn(reopened => {
      if (reopened || failed) {
        check();
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [memberId]);

  const visible = Boolean(message) && focused && !updating;
  const messageId = message?.id;
  useEffect(() => {
    if (visible) {
      shown.current.add(messageId);
      markSeen(memberId, messageId).catch(() => {});
    }
  }, [visible, memberId, messageId]);

  if (!visible) {
    return null;
  }
  const close = () => setMessage(null);
  const { button } = message;
  const follow = () => {
    close();
    navigation.navigate(button.route);
  };
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={styles.overlay}>
        <View style={styles.card} accessibilityViewIsModal>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
          >
            {message.image ? (
              <Image
                source={{ uri: message.image.uri }}
                style={[styles.image, { aspectRatio: message.image.ratio }]}
                resizeMode="contain"
                accessible={false}
              />
            ) : (
              // Keeps the text clear of the close button.
              <View style={styles.closeSpace} />
            )}
            {message.title ? (
              <Text style={styles.title} accessibilityRole="header">
                {message.title}
              </Text>
            ) : null}
            {message.message ? (
              <Text style={styles.text}>{message.message}</Text>
            ) : null}
          </ScrollView>
          <View style={styles.buttons}>
            {button ? (
              <AppButton title={button.label} onPress={follow} />
            ) : null}
            <AppButton
              title={button ? 'Not Now' : 'OK'}
              variant={button ? 'secondary' : 'primary'}
              onPress={close}
            />
          </View>
          <Pressable
            onPress={close}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="Close message"
          >
            <X size={22} color={ICON_ROLES.close} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// Loads the image before the pop-up opens, so nothing jumps: {uri, ratio}
// (width / height; a very tall one is fitted into a 2:3 box), or null when it
// cannot be loaded (the message then shows without it).
async function measureImage(uri) {
  try {
    const { width, height } = await Image.getSize(uri);
    return width > 0 && height > 0
      ? { uri, ratio: Math.max(width / height, 2 / 3) }
      : null;
  } catch {
    return null;
  }
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.scrim,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    overflow: 'hidden',
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  scroll: { flexGrow: 0 },
  content: { paddingBottom: spacing.sm },
  image: { width: '100%', marginBottom: spacing.lg },
  closeSpace: { height: spacing.xl + spacing.lg },
  title: {
    ...typography.title,
    color: colors.heading,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  text: {
    ...typography.body,
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  buttons: { gap: spacing.md, margin: spacing.xl, marginTop: spacing.md },
  // White circle, so the X reads over any image.
  close: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
});
