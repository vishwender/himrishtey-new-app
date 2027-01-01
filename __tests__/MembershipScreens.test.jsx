import React from 'react';
import { Alert, ScrollView } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import RazorpayCheckout from 'react-native-razorpay';

import ConfirmingPayment from '../src/components/ConfirmingPayment';
import { getCurrentMember } from '../src/api/authApi';
import {
  createPurchase,
  getMembershipPlans,
  getMemberships,
  getPendingPurchases,
  getRecentPurchases,
  requestCallback,
  verifyPurchase,
} from '../src/api/membershipApi';
import MembershipCompareScreen from '../src/screens/membership/MembershipCompareScreen';
import MembershipPlansScreen from '../src/screens/membership/MembershipPlansScreen';
import MembershipScreen from '../src/screens/membership/MembershipScreen';
import createTestQueryClient from '../jest/queryClient';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));
jest.mock('../src/api/membershipApi', () => ({
  createPurchase: jest.fn(),
  getPendingPurchases: jest.fn(),
  verifyPurchase: jest.fn(),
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
const mockUpdateUser = jest.fn();
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, updateUser: mockUpdateUser }),
}));

const mockNavigate = jest.fn();
// The latest focus effect, so a test can show the screen again.
let mockFocusEffect;
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    // Runs like a mount effect: the screen counts as focused once.
    useFocusEffect: effect => {
      mockFocusEffect = effect;
      useEffect(effect, [effect]);
    },
  };
});

const { act } = ReactTestRenderer;

const purchase = {
  id: 'buy-1',
  order_id: 'order_9',
  plan_name: 'Gold 90',
  amount_in_paise: 200000,
  razorpay_key: 'rzp_test_x',
  status: 'pending',
};
const started = { ...purchase, status: 'paid', already_processed: false };

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getCurrentMember.mockResolvedValue({ ...mockUser, plan_name: 'Gold' });
  getPendingPurchases.mockResolvedValue([]);
  createPurchase.mockResolvedValue(purchase);
  verifyPurchase.mockReset();
  verifyPurchase.mockResolvedValue(purchase);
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

// A fresh cache per test (see ActivitiesScreens.test.jsx).
const newClient = () => createTestQueryClient();

async function render(element, client = newClient()) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <SafeAreaProvider>{element}</SafeAreaProvider>
      </QueryClientProvider>,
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
    expect(text).toContain('ACTIVE');
    expect(text).toContain('1 Oct 2026');
    expect(text).toContain('31 Dec 2026');
    expect(text).toContain('Days remaining');
    expect(text).toContain('19 days');
    expect(text).not.toContain('Membership expires');
    expect(text).toContain('Gold 90');
    expect(text).toContain('₹1,999');
    expect(text).toContain('Activated 1 Oct 2026');

    await screen.press('View Membership Plans');
    expect(mockNavigate).toHaveBeenCalledWith('MembershipPlans');
  });

  test('offers the next type up and opens its plans; links to Compare', async () => {
    getMemberships.mockResolvedValue([
      { id: 1, name: 'Normal Membership' },
      { id: 2, name: 'Premium Membership' },
    ]);
    const plans = {
      1: [{ id: 4, plan_name: 'Silver', view_contact: 20, final_cost: 1500 }],
      2: [{ id: 5, plan_name: 'GOLD+', view_contact: 70, final_cost: 3519 }],
    };
    getMembershipPlans.mockImplementation(async id => ({ plans: plans[id] }));
    const screen = await render(<MembershipScreen />);
    expect(screen.texts()).toContain('Upgrade to Premium');
    expect(screen.texts()).toContain('Up to 70 contact views');
    expect(screen.texts()).toContain('Plans from ₹3,519');
    expect(screen.texts()).toContain('replaces your current plan');

    await screen.press('Upgrade Now');
    expect(mockNavigate).toHaveBeenCalledWith('MembershipPlans', { typeId: 2 });
    await screen.press('Compare Plans');
    expect(mockNavigate).toHaveBeenCalledWith('MembershipCompare');
  });

  test('without an upgrade, only Compare Plans is offered', async () => {
    getMemberships.mockRejectedValue({ message: 'offline' });
    const screen = await render(<MembershipScreen />);
    expect(screen.find('Upgrade Now')).toHaveLength(0);
    expect(screen.find('Compare Plans').length).toBeGreaterThan(0);
  });

  test('shown again, it rereads both without dropping what it shows', async () => {
    const screen = await render(<MembershipScreen />);
    getCurrentMember.mockResolvedValue({ ...mockUser, plan_name: 'Platinum' });

    let shown;
    act(() => {
      shown = mockFocusEffect();
    });
    expect(screen.texts()).toContain('Gold 90');
    await act(async () => shown);
    await act(async () => {});
    expect(getCurrentMember).toHaveBeenCalledTimes(2);
    expect(getRecentPurchases).toHaveBeenCalledTimes(2);
    expect(screen.texts()).toContain('Platinum');
  });

  test('7 days or fewer left shows a note; an expired plan is INACTIVE', async () => {
    getCurrentMember.mockResolvedValue({
      ...mockUser,
      membership_days_remaining: 5,
    });
    let screen = await render(<MembershipScreen />);
    expect(screen.texts()).toContain('Membership expires in 5 days.');
    expect(screen.texts()).toContain('ACTIVE');
    expect(screen.texts()).not.toContain('INACTIVE');
    act(() => mounted.unmount());

    getCurrentMember.mockResolvedValue({
      ...mockUser,
      membership_days_remaining: -3,
    });
    screen = await render(<MembershipScreen />);
    expect(screen.texts()).toContain('INACTIVE');
    expect(screen.texts()).toContain('Expired');
    expect(screen.texts()).not.toContain('Membership expires');
  });

  test("the plan shows its tier's icon; no plan shows the crown", async () => {
    // The lucide mock draws each icon as a component named after it.
    const icons = screen =>
      screen.root
        .findAll(n => typeof n.type === 'function' && n.type.displayName)
        .map(n => n.type.displayName);

    getCurrentMember.mockResolvedValue({ ...mockUser, plan_name: 'Premium+' });
    let screen = await render(<MembershipScreen />);
    expect(icons(screen)).toContain('Gem');
    expect(icons(screen)).not.toContain('Crown');
    act(() => mounted.unmount());

    // The API's membership type decides, not the plan's name.
    getCurrentMember.mockResolvedValue({
      ...mockUser,
      plan_name: 'Gold',
      membership_type_name: 'Normal Membership',
    });
    screen = await render(<MembershipScreen />);
    expect(icons(screen)).toContain('Award');
    expect(icons(screen)).not.toContain('Crown');
    act(() => mounted.unmount());

    // Without a type, by name: a Premium plan, despite its "+".
    getCurrentMember.mockResolvedValue({ ...mockUser, plan_name: 'GOLD+' });
    screen = await render(<MembershipScreen />);
    expect(icons(screen)).toContain('Crown');
    expect(icons(screen)).not.toContain('Gem');
    act(() => mounted.unmount());

    getCurrentMember.mockResolvedValue({
      ...mockUser,
      plan_id: '0',
      plan_name: null,
    });
    screen = await render(<MembershipScreen />);
    expect(icons(screen)).toContain('Crown');
    expect(icons(screen)).not.toContain('Gem');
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
  test('selecting a type tile loads its plans once and shows them', async () => {
    const screen = await render(<MembershipPlansScreen />);
    const tile = name => screen.find(name)[0];
    expect(screen.texts()).toContain('Premium');
    expect(screen.texts()).toContain(
      'Choose a membership type to see its plans.',
    );
    expect(screen.texts()).not.toContain('Best for families');
    expect(screen.texts()).not.toContain('Gold 90');
    expect(tile('Premium').props.accessibilityState).toEqual({
      selected: false,
    });

    await screen.press('Premium');
    expect(getMembershipPlans).toHaveBeenCalledWith(1);
    expect(tile('Premium').props.accessibilityState).toEqual({
      selected: true,
    });
    expect(tile('Basic').props.accessibilityState).toEqual({
      selected: false,
    });
    expect(screen.texts()).not.toContain('Choose a membership type');
    const checks = () =>
      screen.root.findAll(
        n => n.type === 'View' && n.props.testID === 'selected-check',
      );
    expect(checks()).toHaveLength(1);
    expect(
      tile('Premium').findAll(
        n => n.type === 'View' && n.props.testID === 'selected-check',
      ),
    ).toHaveLength(1);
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
    expect(screen.texts()).not.toContain('20% OFF');
    expect(screen.texts()).not.toContain('Best for families');
    expect(screen.texts()).toContain(
      'Choose a membership type to see its plans.',
    );
    expect(
      screen.root.findAll(
        n => n.type === 'View' && n.props.testID === 'selected-check',
      ),
    ).toHaveLength(0);
    await screen.press('Premium');
    // Both types' plans, once each, for the tiles' prices.
    expect(getMembershipPlans).toHaveBeenCalledTimes(2);
  });

  test('the tiles show prices, and the note when charges are added', async () => {
    const charged = {
      plan_in_paise: 200000,
      gst_in_paise: 36000,
      platform_fee_in_paise: 4000,
      total_in_paise: 240000,
    };
    getMembershipPlans.mockImplementation(async id => {
      if (id === 2) {
        throw { message: 'offline' };
      }
      return {
        plans: [
          { id: 8, plan_name: 'Gold 180', final_cost: 3000 },
          { id: 7, plan_name: 'Gold 90', final_cost: 2000, price: charged },
        ],
      };
    });
    const screen = await render(<MembershipPlansScreen />);
    const price = name => screen.find(name)[0].props.accessibilityValue;
    expect(price('Premium')).toEqual({ text: 'From ₹2,000' });
    expect(screen.texts()).toContain('Premium | From ₹2,000');
    // Its plans failed: no price, and the tile still works.
    expect(price('Basic')).toBeUndefined();
    expect(screen.texts()).toContain(
      'Prices do not include 18% GST and the 2% platform fee.',
    );
  });

  test('without added charges there is no note', async () => {
    const screen = await render(<MembershipPlansScreen />);
    expect(screen.texts()).toContain('₹2,000');
    expect(screen.texts()).not.toContain('Prices do not include');
  });

  test('opened from the upgrade, its type is already selected', async () => {
    const screen = await render(
      <MembershipPlansScreen route={{ params: { typeId: 1 } }} />,
    );
    expect(getMembershipPlans).toHaveBeenCalledWith(1);
    expect(screen.texts()).toContain('Gold 90');
  });

  test('selecting a type scrolls to its card, once', async () => {
    const screen = await render(<MembershipPlansScreen />);
    // The details card calls the ScrollView's scrollTo through its ref.
    const details = () =>
      screen.root.findAll(
        n =>
          typeof n.props.onLayout === 'function' &&
          n.findAll(
            t => t.type === 'Text' && t.props.children === 'More contacts',
          ).length > 0,
      )[0];
    const scrollTo = jest
      .spyOn(ScrollView.prototype, 'scrollTo')
      .mockImplementation(() => {});

    await screen.press('Premium');
    act(() =>
      details().props.onLayout({ nativeEvent: { layout: { y: 900 } } }),
    );
    expect(scrollTo).toHaveBeenCalledWith({ y: 888, animated: true });

    // A second layout (e.g. the plans arriving) does not scroll again.
    act(() =>
      details().props.onLayout({ nativeEvent: { layout: { y: 900 } } }),
    );
    expect(scrollTo).toHaveBeenCalledTimes(1);
    scrollTo.mockRestore();
  });

  test('opened again, the types show at once and the plans stay loaded', async () => {
    const client = newClient();
    const first = await render(<MembershipPlansScreen />, client);
    await first.press('Premium');
    act(() => mounted.unmount());

    getMemberships.mockReturnValue(new Promise(() => {}));
    const screen = await render(<MembershipPlansScreen />, client);
    expect(screen.texts()).toContain('Premium');
    // A new opening starts with no type selected.
    expect(screen.texts()).toContain('Choose a membership type');
    await screen.press('Premium');
    expect(getMembershipPlans).toHaveBeenCalledTimes(2);
    expect(screen.texts()).toContain('Gold 90');
  });

  test('each tier tile has its own icon', async () => {
    getMemberships.mockResolvedValueOnce(
      ['Premium Plus', 'Free', 'Gold Club', 'Premium', 'Normal'].map(
        (name, id) => ({ id: id + 1, name }),
      ),
    );
    const screen = await render(<MembershipPlansScreen />);
    // The lucide mock draws each icon as a component named after it.
    const iconOf = name =>
      screen
        .find(name)[0]
        .findAll(n => typeof n.type === 'function' && n.type.displayName)
        .map(n => n.type.displayName)
        .find(icon => icon !== 'View');
    expect(iconOf('Free')).toBe('Ticket');
    expect(iconOf('Normal')).toBe('Award');
    expect(iconOf('Premium')).toBe('Crown');
    expect(iconOf('Premium + Membership')).toBe('Gem');
    expect(iconOf('Gold Club')).toBe('Crown');

    // The selected type's card shows the same icon before its name.
    await screen.press('Premium + Membership');
    const cardTitle = screen.root.find(
      n =>
        n.props.title === 'Premium + Membership' &&
        typeof n.props.icon === 'function',
    );
    expect(cardTitle.props.icon.displayName).toBe('Gem');
  });

  describe('Buy', () => {
    const paid = {
      razorpay_payment_id: 'pay_9',
      razorpay_order_id: 'order_9',
      razorpay_signature: 'sig',
    };
    const confirmations = () =>
      Alert.alert.mock.calls.filter(call => call[0] === 'Confirm payment');
    // Presses Pay in the latest "Confirm payment" alert.
    const pay = async () => {
      const buttons = confirmations().at(-1)[2];
      // Pressed, not awaited to the end (some payments are kept waiting).
      await act(async () => {
        buttons.find(button => button.text.startsWith('Pay')).onPress();
      });
    };
    const buy = async () => {
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Premium');
      await screen.press('Buy Gold 90');
      await pay();
      return screen;
    };
    const lastAlert = () => Alert.alert.mock.calls.at(-1);

    test('asks to confirm the amount first; Cancel pays nothing', async () => {
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Premium');
      await screen.press('Buy Gold 90');
      const [title, message, buttons] = confirmations().at(-1);
      expect(title).toBe('Confirm payment');
      expect(message).toBe('Gold 90\n\nPrice: ₹2,000');
      expect(buttons.map(button => button.text)).toEqual([
        'Cancel',
        'Pay ₹2,000',
      ]);
      expect(createPurchase).not.toHaveBeenCalled();
    });

    test('with GST and the platform fee, shows them and pays the total', async () => {
      getMembershipPlans.mockResolvedValue({
        membership: null,
        plans: [
          {
            id: 7,
            plan_name: 'Gold 90',
            duration_days: 90,
            final_cost: '1500.00',
            price: {
              plan_in_paise: 150000,
              gst_in_paise: 27000,
              platform_fee_in_paise: 3000,
              total_in_paise: 180000,
            },
          },
        ],
      });
      RazorpayCheckout.open.mockResolvedValueOnce(paid);
      verifyPurchase
        .mockResolvedValueOnce(purchase)
        .mockResolvedValueOnce(started);
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Premium');
      expect(screen.texts()).toMatch(
        /Plan price \| ₹1,500 \| GST \(18%\) \| ₹270 \| Platform fee \(2%\) \| ₹30 \| Total payable \| ₹1,800/,
      );
      await screen.press('Buy Gold 90');
      expect(confirmations().at(-1)[1]).toBe(
        'Gold 90\n\nPlan price: ₹1,500\nGST (18%): ₹270\nPlatform fee (2%): ₹30\nTotal payable: ₹1,800',
      );
      expect(confirmations().at(-1)[2][1].text).toBe('Pay ₹1,800');
      await pay();
      expect(createPurchase).toHaveBeenCalledWith(
        7,
        180000,
        expect.any(String),
      );
    });

    test('pays the price shown and starts the membership', async () => {
      RazorpayCheckout.open.mockResolvedValueOnce(paid);
      verifyPurchase
        .mockResolvedValueOnce(purchase)
        .mockResolvedValueOnce(started);
      await buy();

      expect(createPurchase).toHaveBeenCalledWith(
        7,
        200000,
        expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        ),
      );
      expect(RazorpayCheckout.open.mock.calls[0][0]).toMatchObject({
        order_id: 'order_9',
        amount: 200000,
        key: 'rzp_test_x',
      });
      expect(lastAlert()).toEqual([
        'Membership activated',
        'Your Gold 90 membership is now active.',
      ]);
      expect(mockUpdateUser).toHaveBeenCalledWith(
        expect.objectContaining({ plan_name: 'Gold' }),
      );
    });

    test('covers the screen while the payment is being confirmed', async () => {
      let fail;
      RazorpayCheckout.open.mockResolvedValueOnce(paid);
      verifyPurchase.mockResolvedValueOnce(purchase).mockReturnValueOnce(
        new Promise((resolve, reject) => {
          fail = reject;
        }),
      );
      const screen = await buy();
      const covered = () =>
        screen.root.findByType(ConfirmingPayment).props.visible;
      expect(covered()).toBe(true);
      expect(screen.texts()).toContain('Confirming your payment...');

      await act(async () => fail({ message: 'Unable to reach the server.' }));
      expect(covered()).toBe(false);
      expect(lastAlert()[0]).toBe('Payment not confirmed yet');
    });

    test('cancelled: the membership does not change', async () => {
      const screen = await buy();
      expect(lastAlert()[0]).toBe('Payment cancelled');
      expect(verifyPurchase).toHaveBeenCalledTimes(1);
      expect(mockUpdateUser).not.toHaveBeenCalled();
      // It can be tried again.
      await screen.press('Buy Gold 90');
      await pay();
      expect(createPurchase).toHaveBeenCalledTimes(2);
    });

    test('a second tap does not start a second payment', async () => {
      const screen = await render(<MembershipPlansScreen />);
      await screen.press('Premium');
      await screen.press('Buy Gold 90');
      const buttons = confirmations().at(-1)[2];
      await act(async () => {
        buttons[1].onPress();
        buttons[1].onPress();
      });
      expect(createPurchase).toHaveBeenCalledTimes(1);
    });

    test('a purchase already paid is not paid again', async () => {
      verifyPurchase.mockResolvedValueOnce(started);
      await buy();
      expect(RazorpayCheckout.open).not.toHaveBeenCalled();
      expect(lastAlert()[0]).toBe('Membership activated');
    });

    test('a changed price reloads the plans and charges nothing', async () => {
      createPurchase.mockRejectedValueOnce({
        status: 409,
        message: 'The plan price changed. Refresh plans before paying.',
      });
      await buy();
      expect(RazorpayCheckout.open).not.toHaveBeenCalled();
      expect(lastAlert()[0]).toBe('Price changed');
      // Both types on opening, then both again for the tiles' prices.
      expect(getMembershipPlans).toHaveBeenCalledTimes(4);
    });

    test('a payment not confirmed yet says not to pay again', async () => {
      RazorpayCheckout.open.mockResolvedValueOnce(paid);
      verifyPurchase
        .mockResolvedValueOnce(purchase)
        .mockRejectedValueOnce({ message: 'Unable to reach the server.' });
      await buy();
      expect(lastAlert()[0]).toBe('Payment not confirmed yet');
      expect(lastAlert()[1]).toContain('do not pay again');
    });

    test('a purchase paid earlier starts when the screen opens', async () => {
      getPendingPurchases.mockResolvedValueOnce([purchase]);
      verifyPurchase.mockResolvedValueOnce(started);
      await render(<MembershipPlansScreen />);
      expect(verifyPurchase).toHaveBeenCalledWith('buy-1');
      expect(lastAlert()[0]).toBe('Membership activated');
    });
  });

  test('a failed plan load shows Retry for that type', async () => {
    const loaded = await getMembershipPlans();
    getMembershipPlans.mockImplementation(async id => {
      if (id === 2) {
        throw { message: 'Membership not found.' };
      }
      return loaded;
    });
    const screen = await render(<MembershipPlansScreen />);
    await screen.press('Basic');
    expect(screen.texts()).toContain('Membership not found.');
    // Basic has no services and its terms are 'None': no empty headings.
    expect(screen.texts()).not.toContain('Services');
    expect(screen.texts()).not.toContain('Terms');
    expect(screen.texts()).not.toContain('None');

    getMembershipPlans.mockClear();
    getMembershipPlans.mockResolvedValue(loaded);
    await screen.press('Retry Basic plans');
    expect(getMembershipPlans).toHaveBeenCalledTimes(1);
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

  test('refresh clears the selection and reloads the types and plans', async () => {
    const screen = await render(<MembershipPlansScreen />);
    await screen.press('Premium');
    await act(async () =>
      screen.root
        .find(n => typeof n.props.onRefresh === 'function')
        .props.onRefresh(),
    );
    expect(getMemberships).toHaveBeenCalledTimes(2);
    expect(screen.texts()).not.toContain('Gold 90');
    expect(getMembershipPlans).toHaveBeenCalledTimes(4);
    await screen.press('Premium');
    expect(getMembershipPlans).toHaveBeenCalledTimes(4);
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
      const helpTitle = screen.root.find(
        n =>
          n.props.title === 'Need Help Choosing?' &&
          typeof n.props.icon === 'function',
      );
      expect(helpTitle.props.icon.displayName).toBe('LifeBuoy');

      await screen.press('Request a Callback');
      expect(Alert.alert).toHaveBeenLastCalledWith(
        'Request a callback?',
        'Would you like the HimRishtey team to contact you about membership plans?',
        expect.any(Array),
      );
      expect(requestCallback).not.toHaveBeenCalled();

      await answerAlert('Request Callback');
      expect(requestCallback).toHaveBeenCalledTimes(1);
      expect(Alert.alert).toHaveBeenLastCalledWith(
        'Request sent',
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
        'Unable to request callback',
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
        'Unable to request callback',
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

describe('MembershipPlansScreen: Compare Plans', () => {
  test('opens the compare screen', async () => {
    const screen = await render(<MembershipPlansScreen />);
    await screen.press('Compare Plans');
    expect(mockNavigate).toHaveBeenCalledWith('MembershipCompare');
  });
});

describe('MembershipCompareScreen', () => {
  const freePlans = [
    {
      id: 9,
      plan_name: 'Free',
      duration_days: 100,
      view_contact: 0,
      final_cost: '',
    },
  ];
  const premiumPlans = [
    {
      id: 2,
      plan_name: 'Gold',
      duration_days: 365,
      view_contact: 40,
      final_cost: 2015,
    },
    {
      id: 1,
      plan_name: 'SILVER',
      duration_days: 150,
      view_contact: 20,
      final_cost: 1500,
    },
  ];
  beforeEach(() => {
    getMemberships.mockResolvedValue([
      {
        id: 2,
        name: 'Premium Plus',
        plan_guide: 'Unlimited Contact view_Personal Relationship Manager.',
      },
      {
        id: 1,
        name: 'Free Membership',
        plan_guide: 'Profile Registration_unlimited contact view',
      },
    ]);
    getMembershipPlans.mockImplementation(async id => ({
      membership: null,
      plans: id === 2 ? premiumPlans : freePlans,
    }));
  });

  const glanceLabels = screen =>
    screen.root
      .findAll(
        n =>
          n.type === 'View' &&
          n.props.accessible &&
          /contacts/.test(String(n.props.accessibilityLabel)),
      )
      .map(n => n.props.accessibilityLabel);

  test('Plans at a glance lists each plan under its type', async () => {
    const screen = await render(<MembershipCompareScreen />);
    expect(getMembershipPlans).toHaveBeenCalledWith(1);
    expect(getMembershipPlans).toHaveBeenCalledWith(2);
    expect(screen.texts()).toMatch(
      /Plans at a glance \| Plan \| Duration \| Contacts \| Price \| Free \| Free \| 100 days/,
    );
    expect(glanceLabels(screen)).toEqual([
      'Free: 100 days, 0 contacts, Free',
      'Silver: 5 months, 20 contacts, ₹1,500',
      'Gold: 1 year, 40 contacts, ₹2,015',
    ]);
    expect(screen.texts()).toContain("What's included");
  });

  test('a type whose plans fail offers Retry for it', async () => {
    getMembershipPlans.mockImplementation(async id => {
      if (id === 1) {
        throw { message: 'offline' };
      }
      return { membership: null, plans: premiumPlans };
    });
    const screen = await render(<MembershipCompareScreen />);
    expect(screen.texts()).toContain('Unable to load plans.');
    getMembershipPlans.mockResolvedValue({
      membership: null,
      plans: freePlans,
    });
    await screen.press('Retry Free plans');
    expect(screen.texts()).not.toContain('Unable to load plans.');
    expect(glanceLabels(screen)[0]).toBe('Free: 100 days, 0 contacts, Free');
  });

  const marks = screen =>
    screen.root
      .findAll(
        n =>
          n.type === 'View' &&
          (n.props.testID === 'included' || n.props.testID === 'not-included'),
      )
      .map(n => n.props.testID);

  test('shows each type as a column and ticks its tier services', async () => {
    const screen = await render(<MembershipCompareScreen />);
    // Tier order, short names; the app's list, not plan_guide.
    expect(screen.texts()).toMatch(/Free \| Premium \+/);
    expect(screen.texts()).toContain('Horoscope Entry');
    expect(screen.texts()).not.toMatch(/\| Profile Registration \|/);
    // Columns Free, Premium +: four shared services, then seven paid ones.
    expect(marks(screen)).toEqual([
      ...Array(8).fill('included'),
      ...Array(7).fill(['not-included', 'included']).flat(),
    ]);
    const row = screen.root.find(
      n =>
        n.type === 'View' &&
        n.props.accessible &&
        String(n.props.accessibilityLabel).startsWith('Personal'),
    );
    expect(row.props.accessibilityLabel).toBe(
      'Personal Relationship Manager: Free not included, Premium + included',
    );
  });

  test('a type outside the tiers shows a dash', async () => {
    getMemberships.mockResolvedValue([
      { id: 1, name: 'Free Membership', plan_guide: '' },
      { id: 5, name: 'Festive Offer', plan_guide: '' },
    ]);
    const screen = await render(<MembershipCompareScreen />);
    const dashes = screen.root.findAll(
      n => n.type === 'View' && n.props.testID === 'unknown',
    );
    expect(dashes).toHaveLength(11);
  });

  test('the headings stay at the top while the rows scroll', async () => {
    const screen = await render(<MembershipCompareScreen />);
    expect(
      screen.root.findByType(ScrollView).props.stickyHeaderIndices,
    ).toEqual([2]);
  });

  test('shown again or pulled, it rereads the types', async () => {
    const screen = await render(<MembershipCompareScreen />);
    await act(async () => mockFocusEffect());
    expect(getMemberships).toHaveBeenCalledTimes(2);
    await act(async () =>
      screen.root
        .find(n => typeof n.props.onRefresh === 'function')
        .props.onRefresh(),
    );
    expect(getMemberships).toHaveBeenCalledTimes(3);
  });

  test('a failed load shows Retry, then the tables', async () => {
    getMemberships.mockRejectedValueOnce({ message: 'offline' });
    const screen = await render(<MembershipCompareScreen />);
    expect(screen.texts()).toContain('offline');

    getMemberships.mockResolvedValueOnce([
      { id: 1, name: 'Free', plan_guide: '' },
    ]);
    await screen.press('Retry');
    expect(glanceLabels(screen)).toEqual(['Free: 100 days, 0 contacts, Free']);
    expect(screen.texts()).toContain("What's included");
    expect(marks(screen)).toEqual([
      ...Array(4).fill('included'),
      ...Array(7).fill('not-included'),
    ]);
  });

  test('no types say so', async () => {
    getMemberships.mockResolvedValue([]);
    const screen = await render(<MembershipCompareScreen />);
    expect(screen.texts()).toContain(
      'No membership plans are currently available.',
    );
  });
});
