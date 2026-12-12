import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getCurrentMember } from '../src/api/authApi';
import {
  getMembershipPlans,
  getMemberships,
  getRecentPurchases,
  requestCallback,
} from '../src/api/membershipApi';
import MembershipPlansScreen from '../src/screens/membership/MembershipPlansScreen';
import MembershipScreen from '../src/screens/membership/MembershipScreen';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));
jest.mock('../src/api/membershipApi', () => ({
  getMemberships: jest.fn(),
  getMembershipPlans: jest.fn(),
  getRecentPurchases: jest.fn(),
  requestCallback: jest.fn(),
}));

const mockUser = {
  id: 1,
  profile_id: 'HR1',
  plan_id: '4',
  plan_name: 'Silver',
  plan_activation_date: '2026-10-01',
  membership_expires_on: '2026-12-31',
  membership_days_remaining: 19,
};
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    // Runs like a mount effect: the screen counts as focused once.
    useFocusEffect: effect => useEffect(effect, [effect]),
  };
});

const { act } = ReactTestRenderer;

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getCurrentMember.mockResolvedValue({ ...mockUser, plan_name: 'Gold' });
  getRecentPurchases.mockResolvedValue([
    {
      id: 'p1',
      plan_name: 'Gold 90',
      amount_in_paise: 199900,
      activated_on: '2026-10-01',
    },
  ]);
  getMemberships.mockResolvedValue([
    {
      id: 1,
      name: 'Premium',
      plan_guide: 'Best for families_Personal Relationship Manager.',
      plan_description: 'More contacts',
      terms_and_conditions: 'No refunds. plans may change.',
    },
    {
      id: 2,
      name: 'Basic',
      plan_guide: null,
      plan_description: null,
      terms_and_conditions: 'None',
    },
  ]);
  getMembershipPlans.mockResolvedValue({
    membership: null,
    plans: [
      {
        id: 7,
        plan_name: 'Gold 90',
        duration_days: 90,
        view_contact: 30,
        view_profile: 100,
        plan_cost: 2500,
        discount_percentage: 20,
        final_cost: '2000.00',
      },
    ],
  });
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function render(element) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>{element}</SafeAreaProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const find = label =>
    root.findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
  const press = async label => {
    await act(async () => find(label)[0].props.onPress());
  };
  return { root, texts, find, press };
}

describe('MembershipScreen', () => {
  test('shows the refreshed plan, its dates and recent purchases', async () => {
    const screen = await render(<MembershipScreen />);
    const text = screen.texts();

    expect(getCurrentMember).toHaveBeenCalledTimes(1);
    expect(text).toContain('Gold');
    expect(text).toContain('Active');
    expect(text).toContain('1 Oct 2026');
    expect(text).toContain('31 Dec 2026');
    expect(text).toContain('19 days');
    expect(text).toContain('Gold 90');
    expect(text).toContain('₹1,999 · Activated 1 Oct 2026');

    await screen.press('View Membership Plans');
    expect(mockNavigate).toHaveBeenCalledWith('MembershipPlans');
  });

  test('a failed profile read keeps the session details and offers Retry', async () => {
    getCurrentMember.mockRejectedValue({ message: 'offline' });
    const screen = await render(<MembershipScreen />);
    const text = screen.texts();

    expect(text).toContain('Unable to refresh membership details.');
    expect(text).toContain('Showing your last available account details.');
    expect(text).toContain('Silver');
    expect(text).toContain('Gold 90');

    getCurrentMember.mockResolvedValue({ ...mockUser, plan_name: 'Gold' });
    await screen.press('Retry membership details');
    expect(screen.texts()).not.toContain('Unable to refresh');
  });

  test('a profile for another member counts as failed', async () => {
    getCurrentMember.mockResolvedValue({
      ...mockUser,
      id: 2,
      plan_name: 'Other',
    });
    const screen = await render(<MembershipScreen />);
    expect(screen.texts()).toContain('Unable to refresh membership details.');
    expect(screen.texts()).not.toContain('Other');
  });

  test('purchases fail on their own; no plan and no purchases say so', async () => {
    getRecentPurchases.mockRejectedValue({ message: 'offline' });
    getCurrentMember.mockResolvedValue({
      ...mockUser,
      plan_id: '0',
      plan_name: null,
    });
    const screen = await render(<MembershipScreen />);
    let text = screen.texts();
    expect(text).toContain('Unable to load recent verified purchases.');
    expect(text).toContain('No membership plan');

    getRecentPurchases.mockResolvedValue([]);
    await screen.press('Retry purchases');
    text = screen.texts();
    expect(text).toContain('No verified purchases yet.');
    expect(text).not.toContain('Unable to load recent');
  });
});

describe('MembershipPlansScreen', () => {
  test('opening a type loads its plans once and shows them', async () => {
    const screen = await render(<MembershipPlansScreen />);
    expect(screen.texts()).toContain('Premium');
    expect(screen.texts()).not.toContain('Best for families');
    expect(screen.texts()).not.toContain('Gold 90');

    await screen.press('Premium');
    expect(getMembershipPlans).toHaveBeenCalledWith(1);
    const text = screen.texts();
    // In order: description, services (each its own Text after a heading),
    // the plan card, then the terms as sentences.
    expect(text).toContain(
      'Premium | More contacts | Services | Best for families | Personal Relationship Manager | Gold 90 |',
    );
    expect(text).toContain('₹2,000');
    expect(text).toContain('20% OFF');
    expect(text).toContain('Regular price: ₹2,500');
    expect(text).toContain('90 days');
    expect(text).toContain(
      'Buy Gold 90 | Terms & Conditions | No refunds. | Plans may change.',
    );

    await screen.press('Premium');
    expect(screen.texts()).not.toContain('₹2,000');
    expect(screen.texts()).not.toContain('Best for families');
    await screen.press('Premium');
    expect(getMembershipPlans).toHaveBeenCalledTimes(1);
  });

  test('Buy says buying a membership is not available yet', async () => {
    const screen = await render(<MembershipPlansScreen />);
    await screen.press('Premium');
    await screen.press('Buy Gold 90');
    expect(Alert.alert).toHaveBeenCalledWith(
      'Buy Membership',
      'You selected Gold 90. Buying a membership is not available in the app yet.',
    );
  });

  test('a failed plan load shows Retry for that type', async () => {
    getMembershipPlans.mockRejectedValueOnce({
      message: 'Membership not found.',
    });
    const screen = await render(<MembershipPlansScreen />);
    await screen.press('Basic');
    expect(screen.texts()).toContain('Membership not found.');
    // Basic has no services and its terms are 'None': no empty headings.
    expect(screen.texts()).not.toContain('Services');
    expect(screen.texts()).not.toContain('Terms');
    expect(screen.texts()).not.toContain('None');

    await screen.press('Retry Basic plans');
    expect(getMembershipPlans).toHaveBeenCalledTimes(2);
    expect(screen.texts()).toContain('Gold 90');
  });

  test('a failed list shows Retry; an empty one says so', async () => {
    getMemberships.mockRejectedValueOnce({ message: 'offline' });
    const screen = await render(<MembershipPlansScreen />);
    expect(screen.texts()).toContain('offline');

    getMemberships.mockResolvedValueOnce([]);
    await screen.press('Retry');
    expect(screen.texts()).toContain(
      'No membership plans are currently available.',
    );
  });

  test('refresh clears loaded plans and reloads the types', async () => {
    const screen = await render(<MembershipPlansScreen />);
    await screen.press('Premium');
    await act(async () =>
      screen.root
        .find(n => typeof n.props.onRefresh === 'function')
        .props.onRefresh(),
    );
    expect(getMemberships).toHaveBeenCalledTimes(2);
    expect(screen.texts()).not.toContain('Gold 90');
    await screen.press('Premium');
    expect(getMembershipPlans).toHaveBeenCalledTimes(2);
  });

  describe('Request a Callback', () => {
    // Presses a button of the last Alert.alert call.
    const answerAlert = async text => {
      const buttons = Alert.alert.mock.calls.at(-1)[2];
      await act(async () => buttons.find(b => b.text === text).onPress());
    };

    test('asks first, then sends and confirms', async () => {
      requestCallback.mockResolvedValue({
        message: 'Your callback request has been sent successfully.',
        cooldownSeconds: 600,
      });
      const screen = await render(<MembershipPlansScreen />);
      expect(screen.texts()).toContain('Need Help Choosing?');

      await screen.press('Request a Callback');
      expect(Alert.alert).toHaveBeenLastCalledWith(
        'Request a Callback',
        'Would you like the HimRishtey team to contact you about membership plans?',
        expect.any(Array),
      );
      expect(requestCallback).not.toHaveBeenCalled();

      await answerAlert('Request Callback');
      expect(requestCallback).toHaveBeenCalledTimes(1);
      expect(Alert.alert).toHaveBeenLastCalledWith(
        'Request Sent',
        'Your callback request has been sent successfully.',
      );
    });

    test('Cancel sends nothing', async () => {
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Request a Callback');
      const cancel = Alert.alert.mock.calls
        .at(-1)[2]
        .find(b => b.text === 'Cancel');
      expect(cancel.onPress).toBeUndefined();
      expect(requestCallback).not.toHaveBeenCalled();
    });

    test('a refused request says how long to wait', async () => {
      requestCallback.mockRejectedValue({
        status: 429,
        message: 'A callback request was already sent recently.',
        original: { response: { data: { retry_after: 400 } } },
      });
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Request a Callback');
      await answerAlert('Request Callback');
      expect(Alert.alert).toHaveBeenLastCalledWith(
        'Unable to Request Callback',
        'A callback request was already sent recently. You can request another callback in 7 minutes.',
      );
    });

    test('other failures show the message', async () => {
      requestCallback.mockRejectedValue({
        status: 503,
        message: 'Unable to send the callback request. Please try again.',
      });
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Request a Callback');
      await answerAlert('Request Callback');
      expect(Alert.alert).toHaveBeenLastCalledWith(
        'Unable to Request Callback',
        'Unable to send the callback request. Please try again.',
      );
    });

    test('a second confirm while sending sends only one request', async () => {
      let finish;
      requestCallback.mockReturnValue(
        new Promise(resolve => (finish = resolve)),
      );
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Request a Callback');
      const buttons = Alert.alert.mock.calls.at(-1)[2];
      const send = buttons.find(b => b.text === 'Request Callback').onPress;
      await act(async () => {
        send();
        send();
      });
      expect(requestCallback).toHaveBeenCalledTimes(1);
      await act(async () => finish({ message: 'Sent.' }));
    });
  });
});
