import {
  loadPushEnabled,
  pushRoute,
  savePushEnabled,
  showForegroundNotification,
} from '../src/services/pushNotifications';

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

test('push is on unless turned off, per account', async () => {
  expect(await loadPushEnabled(41)).toBe(true);
  await savePushEnabled(41, false);
  expect(await loadPushEnabled(41)).toBe(false);
  expect(await loadPushEnabled(42)).toBe(true);
});

test('a message received while open is shown with its data', async () => {
  await showForegroundNotification({
    notification: { title: 'New interest', body: 'HIM9 sent you an interest' },
    data: { type: 'interest_received' },
  });
  expect(notifee.displayNotification).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'New interest',
      body: 'HIM9 sent you an interest',
      data: { type: 'interest_received' },
      android: expect.objectContaining({ channelId: 'general' }),
    }),
  );

  notifee.displayNotification.mockClear();
  await showForegroundNotification({ data: {} });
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
