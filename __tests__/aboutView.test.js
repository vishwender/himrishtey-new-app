import {
  ABOUT_PAGES,
  licenceEntries,
  missingLicenceText,
} from '../src/screens/account/aboutView';
import { INFORMATION_PAGES } from '../src/screens/account/information';
import licences from '../src/screens/account/licences.json';

test('every About page is an Information page, in the About order', () => {
  expect(ABOUT_PAGES.map(page => page.page)).toEqual([
    'about',
    'terms',
    'privacy',
    'refund',
    'childSafety',
  ]);
  const keys = INFORMATION_PAGES.map(page => page.key);
  for (const page of ABOUT_PAGES) {
    expect(keys).toContain(page.page);
  }
});

test('licence entries resolve their text and describe version and licence', () => {
  const entries = licenceEntries({
    texts: ['MIT text', 'OFL text'],
    packages: [
      { name: 'axios', version: '1.22.0', licence: 'MIT', text: 0 },
      { name: 'Inter (font)', version: '', licence: 'OFL-1.1', text: 1 },
      { name: 'bare', version: '2.0.0', licence: 'MIT', text: null },
      { name: 'odd', version: '1.0.0', text: 7 },
    ],
  });
  expect(entries).toEqual([
    {
      key: 'axios@1.22.0',
      name: 'axios',
      details: '1.22.0 · MIT',
      text: 'MIT text',
      licence: 'MIT',
    },
    {
      key: 'Inter (font)@',
      name: 'Inter (font)',
      details: 'OFL-1.1',
      text: 'OFL text',
      licence: 'OFL-1.1',
    },
    {
      key: 'bare@2.0.0',
      name: 'bare',
      details: '2.0.0 · MIT',
      text: null,
      licence: 'MIT',
    },
    {
      key: 'odd@1.0.0',
      name: 'odd',
      details: '1.0.0',
      text: null,
      licence: 'Unknown',
    },
  ]);
  expect(licenceEntries(null)).toEqual([]);
  expect(missingLicenceText('MIT')).toBe(
    'This package does not include its licence text. It is published under the MIT licence.',
  );
});

test('the generated list covers the app, its fonts, with unique keys', () => {
  const entries = licenceEntries(licences);
  const names = entries.map(entry => entry.name);
  for (const name of [
    'react',
    'react-native',
    'axios',
    'lucide-react-native',
    'Inter (font)',
    'Playfair Display (font)',
  ]) {
    expect(names).toContain(name);
  }
  const keys = entries.map(entry => entry.key);
  expect(new Set(keys).size).toBe(keys.length);
});
