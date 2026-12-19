// About screen content and the open-source licence list. Pure, unit-tested.

// The About screen's policy rows: each opens an Information page. `icon`
// names a lucide icon (see AboutScreen).
export const ABOUT_PAGES = [
  { key: 'about', icon: 'about', title: 'About Application', page: 'about' },
  { key: 'terms', icon: 'file', title: 'Terms & Conditions', page: 'terms' },
  { key: 'privacy', icon: 'shield', title: 'Privacy Policy', page: 'privacy' },
  {
    key: 'refund',
    icon: 'refund',
    title: 'Refund & Cancellation Policy',
    page: 'refund',
  },
  {
    key: 'childSafety',
    icon: 'child',
    title: 'Child Safety Standards',
    page: 'childSafety',
  },
];

// The Licences screen's entries from licences.json (written by
// scripts/make-licences.js: `packages`, each naming its licence text by its
// index in `texts`, or null). Each gets a unique `key`, `details` ("1.22.0 ·
// MIT", or just the licence for a font) and its `text`, or null.
export function licenceEntries(data) {
  const texts = Array.isArray(data?.texts) ? data.texts : [];
  const packages = Array.isArray(data?.packages) ? data.packages : [];
  return packages.map(item => ({
    key: `${item.name}@${item.version || ''}`,
    name: item.name,
    details: [item.version, item.licence].filter(Boolean).join(' · '),
    text:
      Number.isInteger(item.text) && typeof texts[item.text] === 'string'
        ? texts[item.text]
        : null,
    licence: item.licence || 'Unknown',
  }));
}

// What the Licences screen says for a package that ships no licence text.
export function missingLicenceText(licence) {
  return `This package does not include its licence text. It is published under the ${licence} licence.`;
}
