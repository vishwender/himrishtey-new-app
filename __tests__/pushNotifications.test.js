import {
  handleBackgroundEvent,
  handleBackgroundMessage,
  loadPushEnabled,
  pushIcon,
  pushRoute,
  savePushEnabled,
  showPushNotification,
  subscribePressed,
} from '../src/services/pushNotifications';
import { loadUnread } from '../src/services/unreadNotifications';

const notifee = require('@notifee/react-native').default;

test('each notification type opens its screen', () => {
  expect(pushRoute({ type: 'interest_received' })).toEqual({
    name: 'ActivityInterests',
    params: { direction: 'received' },
  });
  for (const type of ['interest_accepted', 'interest_rejected']) {
    expect(pushRoute({ type })).toEqual({
      name: 'ActivityInterests',
      params: { direction: 'sent' },
    });
  }
  expect(pushRoute({ type: 'profile_viewed' })).toEqual({
    name: 'ActivityProfiles',
    params: { section: 'viewed_you' },
  });
  expect(pushRoute({ type: 'profile_liked', profile_id: ' HIM7 ' })).toEqual({
    name: 'MemberProfile',
    params: { profileId: 'HIM7' },
  });
  expect(pushRoute({ type: 'contact_viewed', profile_id: 'HIM8' })).toEqual({
    name: 'MemberProfile',
    params: { profileId: 'HIM8' },
  });
  expect(pushRoute({ type: 'membership_expiry' }).name).toBe('Membership');
  expect(pushRoute({ type: 'low_wallet' }).name).toBe('Wallet');
});

test('an unknown type or a missing profile ID just opens the app', () => {
  expect(pushRoute({ type: 'something_new' })).toBeNull();
  expect(pushRoute({ type: 'profile_liked' })).toBeNull();
  expect(pushRoute(undefined)).toBeNull();
});

test('each notification type has its card icon; others get the bell', () => {
  expect(
    [
      'interest_received',
      'interest_accepted',
      'interest_rejected',
      'profile_viewed',
      'profile_liked',
      'contact_viewed',
      'membership_expiry',
      'low_wallet',
    ].map(pushIcon),
  ).toEqual([
    'inbox',
    'send',
    'send',
    'eye',
    'heart',
    'lockOpen',
    'calendarClock',
    'wallet',
  ]);
  expect(pushIcon(' profile_liked ')).toBe('heart');
  expect(pushIcon('something_new')).toBe('bell');
  expect(pushIcon('toString')).toBe('bell');
  expect(pushIcon(undefined)).toBe('bell');
});

test('push is on unless turned off, per account', async () => {
  expect(await loadPushEnabled(41)).toBe(true);
  await savePushEnabled(41, false);
  expect(await loadPushEnabled(41)).toBe(false);
  expect(await loadPushEnabled(42)).toBe(true);
});

test('a data-only message is shown from its data', async () => {
  notifee.displayNotification.mockClear();
  await showPushNotification({
    messageId: 'm7',
    data: {
      title: 'New like',
      body: 'HIM2 liked your profile.',
      type: 'profile_liked',
    },
  });
  expect(notifee.displayNotification).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 'm7',
      title: 'New like',
      body: 'HIM2 liked your profile.',
      android: expect.objectContaining({ largeIcon: 'ic_notification_large' }),
    }),
  );
});

test('in the background a data-only message is kept and drawn; one Android shows is only kept', async () => {
  const AsyncStorage =
    require('@react-native-async-storage/async-storage').default;
  await AsyncStorage.clear();
  notifee.displayNotification.mockClear();

  await handleBackgroundMessage({
    messageId: 'b1',
    data: {
      title: 'New interest',
      body: 'HIM3 sent you an interest.',
      type: 'interest_received',
    },
  });
  expect((await loadUnread()).map(item => item.id)).toEqual(['b1']);
  expect(notifee.displayNotification).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'b1', title: 'New interest' }),
  );

  notifee.displayNotification.mockClear();
  await handleBackgroundMessage({
    messageId: 'b2',
    notification: { title: 'Old style', body: 'Shown by Android.' },
    data: { type: 'low_wallet' },
  });
  expect((await loadUnread()).map(item => item.id)).toEqual(['b2', 'b1']);
  expect(notifee.displayNotification).not.toHaveBeenCalled();
});

test('a background tap marks the push read and reaches the app, even before it subscribes', async () => {
  const AsyncStorage =
    require('@react-native-async-storage/async-storage').default;
  await AsyncStorage.clear();
  await handleBackgroundMessage({
    messageId: 't1',
    data: {
      title: 'New like',
      body: 'HIM2 liked you.',
      type: 'profile_liked',
      profile_id: 'HIM2',
    },
  });
  const tapped = {
    id: 't1',
    data: { type: 'profile_liked', profile_id: 'HIM2' },
  };

  // Dismissing is not a tap.
  await handleBackgroundEvent({ type: 0, detail: { notification: tapped } });
  expect((await loadUnread()).map(item => item.id)).toEqual(['t1']);

  await handleBackgroundEvent({ type: 1, detail: { notification: tapped } });
  expect(await loadUnread()).toEqual([]);

  const listener = jest.fn();
  const stop = subscribePressed(listener);
  expect(listener).toHaveBeenCalledWith(tapped);

  await handleBackgroundEvent({ type: 1, detail: { notification: tapped } });
  expect(listener).toHaveBeenCalledTimes(2);
  stop();
  await handleBackgroundEvent({ type: 1, detail: { notification: tapped } });
  expect(listener).toHaveBeenCalledTimes(2);
  // Kept for the next subscriber.
  const next = jest.fn();
  subscribePressed(next)();
  expect(next).toHaveBeenCalledWith(tapped);
});

test('a message received while open is shown with its data', async () => {
  await showPushNotification({
    notification: { title: 'New interest', body: 'HIM9 sent you an interest' },
    data: { type: 'interest_received' },
  });
  expect(notifee.displayNotification).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'New interest',
      body: 'HIM9 sent you an interest',
      data: { type: 'interest_received' },
      android: expect.objectContaining({
        channelId: 'general',
        smallIcon: 'ic_notification',
        largeIcon: 'ic_notification_large',
      }),
    }),
  );

  notifee.displayNotification.mockClear();
  await showPushNotification({ data: {} });
  expect(notifee.displayNotification).not.toHaveBeenCalled();
});

test('the channel is prepared at startup once, and retried after a failure', async () => {
  // A fresh copy of the module: the channel is cached per module.
  let prepare;
  let freshNotifee;
  jest.isolateModules(() => {
    prepare = require('../src/services/pushNotifications').preparePushChannel;
    freshNotifee = require('@notifee/react-native').default;
  });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  freshNotifee.createChannel.mockClear();

  freshNotifee.createChannel.mockRejectedValueOnce(new Error('no channel'));
  prepare();
  await flush();
  expect(freshNotifee.createChannel).toHaveBeenCalledTimes(1);

  prepare();
  await flush();
  prepare();
  await flush();
  expect(freshNotifee.createChannel).toHaveBeenCalledTimes(2);
  expect(freshNotifee.createChannel).toHaveBeenLastCalledWith({
    id: 'general',
    name: 'Notifications',
    importance: 4,
  });
});
