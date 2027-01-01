import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  ToastAndroid,
  View,
  useWindowDimensions,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, EyeOff, ImagePlus, Trash2 } from 'lucide-react-native';

import DuotoneIcon from '../../components/DuotoneIcon';
import {
  deleteGalleryPhoto,
  getGalleryPhotos,
  setPhotoBlur,
  uploadGalleryPhoto,
  uploadMainPhoto,
} from '../../api/photosApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import { memberPhotoUrl } from '../../config/images';
import { useAuth } from '../../context/AuthContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import useCurrentMember, { useStoreMember } from '../../query/useCurrentMember';
import { pickSquarePhoto } from '../../services/photoPicker';
import {
  colors,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import {
  STATUS_LABELS,
  canAddGalleryPhoto,
  galleryCount,
  photoStatus,
} from './myPhotos';
import MemberPlaceholder from '../../components/MemberPlaceholder';

// My Photos (signed-in stack, plainHeader), awaiting redesign: the main
// profile photo and up to 5 gallery photos. Photos are picked from the
// gallery or taken with the camera and cropped square (pickSquarePhoto),
// then uploaded; every new photo shows "Awaiting approval" until an admin
// approves it, and other members see it only then. The profile is the
// shared useCurrentMember query and the gallery a cached query, both
// refetched each time the screen is shown again and on pull to refresh; a
// failed gallery load keeps the last list with Retry. After a new main
// photo the profile is read again and stored with useStoreMember (the
// session and the shared query), so the header and My Profile show it. Uploading writes to the live database and files.
export default function MyPhotosScreen() {
  const { user } = useAuth();
  const memberId = user?.id;
  // Gallery tiles: squares, three to a row between the page's paddings. The
  // size is worked out here because in this wrapping row a percentage width
  // with aspectRatio drew them shorter than they are wide.
  const { width: screenWidth } = useWindowDimensions();
  const tileSize = Math.floor(
    (screenWidth - 2 * spacing.lg - 2 * spacing.sm) / 3,
  );
  const tileBox = { width: tileSize, height: tileSize };
  const storeMember = useStoreMember();
  const queryClient = useQueryClient();
  const galleryKey = queryKeys.galleryPhotos(memberId);
  const profileQuery = useCurrentMember();
  const galleryQuery = useQuery({
    queryKey: galleryKey,
    queryFn: getGalleryPhotos,
  });
  const profile = profileQuery.data ?? null;
  const photos = galleryQuery.data?.photos ?? [];
  const maxPhotos = galleryQuery.data?.maxPhotos ?? 5;
  const galleryLoaded = galleryQuery.data !== undefined;
  const loading = profileQuery.isFetching || galleryQuery.isFetching;
  const galleryError = galleryQuery.isError
    ? galleryQuery.error?.message || 'Unable to load your photos.'
    : '';
  const [refreshing, setRefreshing] = useState(false);
  // Changes the cached gallery list (an upload or a delete).
  const setPhotos = change => {
    queryClient.cancelQueries({ queryKey: galleryKey });
    queryClient.setQueryData(galleryKey, data =>
      data ? { ...data, photos: change(data.photos) } : data,
    );
  };
  const [mainBusy, setMainBusy] = useState(false);
  const [addingGallery, setAddingGallery] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [blurSaving, setBlurSaving] = useState(false);
  const mounted = useRef(true);
  const picking = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = () =>
    Promise.all([profileQuery.refetch(), galleryQuery.refetch()]);
  useRefetchOnFocus(load);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  // Asks for the camera or gallery, then picks and crops. Resolves to the
  // photo, or null when cancelled (a picker error is shown here).
  const choosePhoto = title =>
    new Promise(resolve => {
      const pick = async source => {
        if (picking.current) {
          resolve(null);
          return;
        }
        picking.current = true;
        try {
          resolve(await pickSquarePhoto(source));
        } catch (err) {
          Alert.alert('Photo not added', err.message);
          resolve(null);
        } finally {
          picking.current = false;
        }
      };
      Alert.alert(
        title,
        'Take a new photo or choose one from your phone. You can crop it next.',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
          { text: 'Choose from Gallery', onPress: () => pick('gallery') },
          { text: 'Take Photo', onPress: () => pick('camera') },
        ],
        { cancelable: true, onDismiss: () => resolve(null) },
      );
    });

  const changeMainPhoto = async () => {
    if (mainBusy) {
      return;
    }
    const photo = await choosePhoto('Profile photo');
    if (!photo || !mounted.current) {
      return;
    }
    setMainBusy(true);
    try {
      const result = await uploadMainPhoto(photo);
      // The new photo is saved: read the profile so the header and this
      // screen show it (a failed read leaves the old one until next focus).
      const reread = await profileQuery.refetch();
      if (reread.isSuccess) {
        storeMember(reread.data);
      }
      if (mounted.current) {
        Alert.alert('Photo uploaded', result.message);
      }
    } catch (err) {
      if (mounted.current) {
        Alert.alert(
          'Upload failed',
          err?.message || 'Unable to upload your photo. Please try again.',
        );
      }
    } finally {
      if (mounted.current) {
        setMainBusy(false);
      }
    }
  };

  const addGalleryPhoto = async () => {
    if (addingGallery || !canAddGalleryPhoto(photos, maxPhotos)) {
      return;
    }
    const photo = await choosePhoto('Add a photo');
    if (!photo || !mounted.current) {
      return;
    }
    setAddingGallery(true);
    try {
      const result = await uploadGalleryPhoto(photo);
      // Kept even if the screen has closed: the upload happened.
      if (result.photo) {
        setPhotos(current => [...current, result.photo]);
      }
      if (!mounted.current) {
        return;
      }
      Alert.alert('Photo uploaded', result.message);
    } catch (err) {
      if (mounted.current) {
        Alert.alert(
          'Upload failed',
          err?.message || 'Unable to upload your photo. Please try again.',
        );
        if (err?.code === 'GALLERY_LIMIT_REACHED') {
          load();
        }
      }
    } finally {
      if (mounted.current) {
        setAddingGallery(false);
      }
    }
  };

  const removeGalleryPhoto = photo => {
    if (deletingId !== null) {
      return;
    }
    Alert.alert('Delete this photo?', 'It will be removed from your profile.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingId(photo.id);
          try {
            await deleteGalleryPhoto(photo.id);
            setPhotos(current => current.filter(p => p.id !== photo.id));
          } catch (err) {
            if (mounted.current) {
              Alert.alert(
                'Photo not deleted',
                err?.message || 'Unable to delete the photo. Please try again.',
              );
            }
          } finally {
            if (mounted.current) {
              setDeletingId(null);
            }
          }
        },
      },
    ]);
  };

  const member = profile || user;
  const blurred = member?.photo_blurred === true;

  // Blur My Photos: saved at once; the profile (and the session's user) take
  // the new value, and a failed save leaves the switch as it was.
  const toggleBlur = async value => {
    if (blurSaving) {
      return;
    }
    setBlurSaving(true);
    try {
      const result = await setPhotoBlur(value);
      storeMember({ ...member, photo_blurred: result.photoBlurred });
      if (!mounted.current) {
        return;
      }
      ToastAndroid.show(result.message, ToastAndroid.SHORT);
    } catch (err) {
      if (mounted.current) {
        Alert.alert(
          'Setting not saved',
          err?.message || 'Unable to change this setting. Please try again.',
        );
      }
    } finally {
      if (mounted.current) {
        setBlurSaving(false);
      }
    }
  };

  const mainStatus = photoStatus(member?.photo, member?.photo_approved);
  const canAdd = galleryLoaded && canAddGalleryPhoto(photos, maxPhotos);

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.muted}>
          New photos are shown to other members once they are approved.
        </Text>

        <Text style={styles.sectionTitle} accessibilityRole="header">
          Profile Photo
        </Text>
        <View style={styles.card}>
          <View style={styles.mainPhoto}>
            <PhotoImage
              photo={member?.photo}
              gender={member?.gender}
              label="Your profile photo"
              iconSize={72}
            />
            {mainBusy ? <BusyOverlay /> : null}
          </View>
          {mainStatus ? <StatusPill status={mainStatus} /> : null}
          <AppButton
            title={member?.photo ? 'Change Profile Photo' : 'Add Profile Photo'}
            icon={Camera}
            onPress={changeMainPhoto}
            loading={mainBusy}
            style={styles.button}
          />
        </View>

        <Text style={styles.sectionTitle} accessibilityRole="header">
          Photo Privacy
        </Text>
        <View style={[styles.card, styles.privacy]}>
          <View
            style={[
              styles.privacyIcon,
              { backgroundColor: iconTone(EyeOff).soft },
            ]}
          >
            <DuotoneIcon icon={EyeOff} size={20} />
          </View>
          <View style={styles.fill}>
            <Text style={styles.privacyTitle}>Blur My Photos</Text>
            <Text style={styles.privacyText}>
              {blurred
                ? 'Other members see your photos blurred. You still see them clearly.'
                : 'Turn on to show your photos blurred to other members.'}
            </Text>
          </View>
          {blurSaving ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Switch
              value={blurred}
              onValueChange={toggleBlur}
              trackColor={{
                false: colors.fieldBorder,
                true: colors.primarySoft,
              }}
              thumbColor={blurred ? colors.primary : colors.surfaceSoft}
              accessibilityLabel="Blur My Photos"
            />
          )}
        </View>

        <View style={styles.galleryHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            More Photos
          </Text>
          {galleryLoaded ? (
            <Text style={styles.count}>{galleryCount(photos, maxPhotos)}</Text>
          ) : null}
        </View>
        <Text style={styles.caption}>
          {`Add up to ${maxPhotos} more photos of yourself.`}
        </Text>

        {galleryError ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Text style={styles.error}>{galleryError}</Text>
            <Pressable
              onPress={load}
              disabled={loading}
              style={styles.retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading your photos"
            >
              <Text style={styles.link}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {!galleryLoaded && loading ? (
          <ActivityIndicator
            color={colors.primary}
            style={styles.spinner}
            accessibilityLabel="Loading your photos"
          />
        ) : (
          <View style={styles.grid}>
            {photos.map((photo, index) => (
              <View
                key={photo.id}
                style={[styles.tile, tileBox, styles.photoTile]}
              >
                <PhotoImage
                  photo={photo.photo}
                  label={`Photo ${index + 1}`}
                  iconSize={32}
                />
                <View style={styles.tileFooter}>
                  <Text style={styles.tileStatus} numberOfLines={1}>
                    {
                      STATUS_LABELS[
                        photoStatus(photo.photo, photo.photo_approved)
                      ]
                    }
                  </Text>
                </View>
                <Pressable
                  onPress={() => removeGalleryPhoto(photo)}
                  disabled={deletingId !== null}
                  style={styles.delete}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete photo ${index + 1}`}
                >
                  <DuotoneIcon icon={Trash2} size={18} />
                </Pressable>
                {deletingId === photo.id ? <BusyOverlay /> : null}
              </View>
            ))}
            {canAdd ? (
              <Pressable
                onPress={addGalleryPhoto}
                disabled={addingGallery}
                style={({ pressed }) => [
                  styles.tile,
                  tileBox,
                  styles.addTile,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Add a photo"
                accessibilityState={{ busy: addingGallery }}
              >
                {addingGallery ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <>
                    <DuotoneIcon icon={ImagePlus} size={28} />
                    <Text style={styles.addText}>Add Photo</Text>
                  </>
                )}
              </Pressable>
            ) : null}
          </View>
        )}
        {galleryLoaded && !canAdd ? (
          <Text style={styles.caption}>
            {`You have added ${maxPhotos} photos. Delete one to add another.`}
          </Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function PhotoImage({ photo, label, iconSize, gender }) {
  const uri = memberPhotoUrl(photo);
  const [failed, setFailed] = useState(null);
  return uri && failed !== uri ? (
    <Image
      source={{ uri }}
      style={styles.image}
      resizeMode="cover"
      onError={() => setFailed(uri)}
      accessibilityLabel={label}
    />
  ) : (
    <View style={styles.empty}>
      <MemberPlaceholder gender={gender} iconSize={iconSize} />
    </View>
  );
}

function StatusPill({ status }) {
  return (
    <View
      style={[
        styles.pill,
        status === 'approved' ? styles.pillApproved : styles.pillPending,
      ]}
    >
      <Text
        style={[
          styles.pillText,
          status === 'approved' ? styles.approvedText : styles.pendingText,
        ]}
      >
        {STATUS_LABELS[status]}
      </Text>
    </View>
  );
}

function BusyOverlay() {
  return (
    <View style={styles.overlay}>
      <ActivityIndicator color={colors.white} />
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  // Photo Privacy: icon, text and switch in one row.
  privacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1 },
  privacyIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyTitle: { ...typography.label, color: colors.text },
  privacyText: { ...typography.caption, color: colors.textSecondary },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.xl,
  },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  count: { ...typography.label, color: colors.textSecondary },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error },
  errorBox: { marginTop: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  spinner: { marginTop: spacing.lg },
  card: {
    marginTop: spacing.md,
    padding: spacing.lg,
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  mainPhoto: {
    width: 200,
    height: 200,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSoft,
  },
  image: { width: '100%', height: '100%' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pill: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  pillApproved: { backgroundColor: colors.surfaceSoft },
  pillPending: { backgroundColor: colors.accentSoft },
  pillText: { ...typography.caption, fontFamily: typography.label.fontFamily },
  approvedText: { color: colors.success },
  pendingText: { color: colors.text },
  button: { marginTop: spacing.md, alignSelf: 'stretch' },
  galleryHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  tile: {
    overflow: 'hidden',
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
  },
  // Photo tiles only: the dashed Add Photo tile is an empty slot, and it
  // fades when pressed, which would show the shadow through it.
  photoTile: { ...shadows.card },
  tileFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    backgroundColor: colors.scrim,
  },
  tileStatus: {
    ...typography.caption,
    color: colors.white,
    textAlign: 'center',
  },
  delete: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  addTile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.fieldBorder,
  },
  addText: { ...typography.caption, color: colors.text },
  pressed: { opacity: 0.7 },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
});
