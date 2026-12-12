import {
  INFORMATION_PAGES,
  contactLinks,
  htmlToBlocks,
  htmlToText,
  informationPage,
} from '../src/screens/account/information';

test('the About pages, in order, each with an API path', () => {
  expect(INFORMATION_PAGES.map(page => page.path)).toEqual([
    'about-us',
    'privacy-policy',
    'terms-and-conditions',
    'refund-cancellation',
    'child-safety',
  ]);
  expect(informationPage('terms').title).toBe('Terms & Conditions');
  expect(informationPage('nope')).toBeNull();
});

test('htmlToText keeps paragraphs, lists and links as plain text', () => {
  expect(
    htmlToText(
      '<p><span style="font-size: 32px">Marriage is a&nbsp;sacred\nbond</span></p>' +
        '<h2>Our services</h2><ul><li>Profiles</li><li>Kundli &amp; matching</li></ul>' +
        'Line one<br>Line two<br/>' +
        '<p>Write to <a href="mailto:help@example.com">help@example.com</a> or ' +
        '<a href="https://example.com/terms">our terms</a>.</p>',
    ),
  ).toBe(
    'Marriage is a sacred bond\n\nOur services\n\n• Profiles\n• Kundli & matching\n\n' +
      'Line one\nLine two\nWrite to help@example.com or our terms (https://example.com/terms).',
  );
});

test('htmlToText drops scripts, styles, comments and unknown entities safely', () => {
  expect(
    htmlToText(
      '<style>p{color:red}</style><script>alert(1)</script><!-- note -->' +
        '<p>Price &#8377;1,500 &#x2014; &bogus; &#0;</p><a href="javascript:x()">click</a>',
    ),
  ).toBe('Price ₹1,500 — &bogus;\n\nclick');
  expect(htmlToText('')).toBe('');
  expect(htmlToText(null)).toBe('');
});

test('htmlToBlocks marks headings and bold paragraphs', () => {
  expect(
    htmlToBlocks(
      '<p>HimRishtey is for adults.</p><section><h3><i data-lucide="ban"></i> Adults only</h3>\n<p>No minors.</p></section>' +
        '<p><strong>Refunds</strong></p><p>Fees are <b>not</b> refundable.</p>' +
        '<p><b>Contact</b><br>Call us.</p><ul><li><b>Fast</b></li></ul>',
    ),
  ).toEqual([
    { text: 'HimRishtey is for adults.', heading: false },
    { text: 'Adults only', heading: true },
    { text: 'No minors.', heading: false },
    { text: 'Refunds', heading: true },
    { text: 'Fees are not refundable.', heading: false },
    { text: 'Contact', heading: true },
    { text: 'Call us.', heading: false },
    { text: '• Fast', heading: false },
  ]);
});

test('htmlToBlocks: headings break paragraphs, markers in the page are dropped', () => {
  expect(htmlToBlocks('Intro<h2>Title</h2>Text \uE000x\uE001')).toEqual([
    { text: 'Intro', heading: false },
    { text: 'Title', heading: true },
    { text: 'Text x', heading: false },
  ]);
  expect(htmlToText('<h3>Title</h3><p>Text</p>')).toBe('Title\n\nText');
  expect(htmlToBlocks('')).toEqual([]);
  expect(htmlToBlocks(null)).toEqual([]);
});

test('contact links for maps, phone and email', () => {
  const links = contactLinks({
    address: '1st Floor, Main Road\nPalampur',
    phone: '+91 94591 70004',
    email: 'help@example.com',
  });
  expect(links.phone).toBe('tel:+919459170004');
  expect(links.email).toBe('mailto:help@example.com');
  expect(links.maps).toBe(
    'https://www.google.com/maps/search/?api=1&query=1st%20Floor%2C%20Main%20Road%2C%20Palampur',
  );
});
