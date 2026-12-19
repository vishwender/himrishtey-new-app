import React from 'react';
import { Alert, Linking, StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getInformationPage } from '../src/api/informationApi';
import HelpScreen from '../src/screens/account/HelpScreen';
import InformationScreen from '../src/screens/account/InformationScreen';
import { typography } from '../src/theme';

jest.mock('../src/api/informationApi', () => ({
  getInformationPage: jest.fn(),
}));

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const { act } = ReactTestRenderer;

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getInformationPage.mockResolvedValue({
    title: 'Privacy Policy',
    content: 'We keep your details safe.',
    updatedAt: '2026-11-05 10:00:00',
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
  const press = async label => {
    // By accessibility label, or by AppButton's title.
    const [node] = root.findAll(
      n =>
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label || n.props.title === label),
    );
    await act(async () => node.props.onPress());
  };
  return { root, texts, press };
}

describe('Help & Support', () => {
  test('lists the policies and opens each one', async () => {
    const screen = await render(<HelpScreen />);
    const text = screen.texts();
    expect(text).toContain('Help & Support');
    expect(text).toContain('Contact us');
    expect(text).toContain('Policies');

    await screen.press('Privacy Policy');
    expect(mockNavigate).toHaveBeenLastCalledWith('Information', {
      page: 'privacy',
    });
    await screen.press('Refund & Cancellation Policy');
    expect(mockNavigate).toHaveBeenLastCalledWith('Information', {
      page: 'refund',
    });
    await screen.press('Child Safety Standards');
    expect(mockNavigate).toHaveBeenLastCalledWith('Information', {
      page: 'childSafety',
    });
  });

  test('shows the contact details and opens maps, phone and email', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const screen = await render(<HelpScreen />);
    const text = screen.texts();
    expect(text).toContain('+91 9459170004');
    expect(text).toContain('himrishtey@gmail.com');
    expect(text).toContain('Palampur');

    await screen.press('Call support');
    expect(openURL).toHaveBeenLastCalledWith('tel:+919459170004');
    await screen.press('Email support');
    expect(openURL).toHaveBeenLastCalledWith('mailto:himrishtey@gmail.com');
    await screen.press('Open in Maps');
    expect(openURL.mock.calls.at(-1)[0]).toMatch(
      /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=1st%20Floor/,
    );
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test("opens the brand's social media pages", async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const screen = await render(<HelpScreen />);
    const text = screen.texts();
    expect(text).toContain('Follow us');
    expect(text).toContain('Instagram');

    await screen.press('HimRishtey on Facebook');
    expect(openURL).toHaveBeenLastCalledWith(
      'https://www.facebook.com/himrishtey/',
    );
    await screen.press('HimRishtey on Instagram');
    expect(openURL).toHaveBeenLastCalledWith(
      'https://www.instagram.com/himrishtey/',
    );
    await screen.press('HimRishtey on YouTube');
    expect(openURL).toHaveBeenLastCalledWith(
      'https://www.youtube.com/@himrishtey-no.1matrimonial106',
    );
    await screen.press('HimRishtey on X');
    expect(openURL).toHaveBeenLastCalledWith('https://x.com/HimRishte');
  });

  test('says so when no app can open a link', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    const screen = await render(<HelpScreen />);
    await screen.press('Email support');
    expect(Alert.alert).toHaveBeenCalledWith(
      'Unable to open',
      'No app could open this. You can copy the details from this screen instead.',
    );
  });
});

describe('Information', () => {
  const open = page =>
    render(<InformationScreen route={{ params: { page } }} />);

  test('loads the page by its path and shows its text and date', async () => {
    const screen = await open('privacy');
    expect(getInformationPage).toHaveBeenCalledWith('privacy-policy');
    const text = screen.texts();
    expect(text).toContain('Privacy Policy | Last updated 5 Nov 2026.');
    expect(text).toContain('We keep your details safe.');
  });

  test('headings are bold, marked as headers', async () => {
    getInformationPage.mockResolvedValue({
      title: 'Child Safety Standards',
      content: 'Adults only\n\nNo minors.',
      blocks: [
        { text: 'Adults only', heading: true },
        { text: 'No minors.', heading: false },
      ],
      updatedAt: null,
    });
    const screen = await open('childSafety');
    expect(getInformationPage).toHaveBeenCalledWith('child-safety');
    const heading = screen.root.find(
      n => n.type === Text && n.props.children === 'Adults only',
    );
    const paragraph = screen.root.find(
      n => n.type === Text && n.props.children === 'No minors.',
    );
    const font = node => StyleSheet.flatten(node.props.style).fontFamily;
    expect(heading.props.accessibilityRole).toBe('header');
    expect(font(heading)).toBe(typography.heading.fontFamily);
    expect(font(paragraph)).toBe(typography.body.fontFamily);
  });

  test('an empty page says so', async () => {
    getInformationPage.mockResolvedValue({
      title: 'About Us',
      content: '',
      updatedAt: null,
    });
    const screen = await open('about');
    expect(screen.texts()).toContain('This page has no content yet.');
    expect(screen.texts()).not.toContain('Last updated');
  });

  test('a failed load shows the error and Retry', async () => {
    getInformationPage.mockRejectedValueOnce({ message: 'offline' });
    const screen = await open('terms');
    expect(screen.texts()).toContain('offline');

    await screen.press('Retry');
    expect(getInformationPage).toHaveBeenCalledTimes(2);
    expect(screen.texts()).toContain('We keep your details safe.');
    expect(screen.texts()).not.toContain('offline');
  });

  test('an unknown page loads nothing', async () => {
    const screen = await open('nope');
    expect(getInformationPage).not.toHaveBeenCalled();
    expect(screen.texts()).toContain('This page is not available.');
  });
});
