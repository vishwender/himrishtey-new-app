// The About screen's pages and the Contact screen's links. Pure,
// unit-tested.
import { brand } from '../../theme';

// Each brand's own texts, served by the API: the first four are edited in
// the admin panel (pages table); Child Safety Standards is the website
// page's fixed text (required by Google Play), with no update date.
export const INFORMATION_PAGES = [
  {
    key: 'about',
    path: 'about-us',
    title: 'About Application',
    subtitle: `About ${brand.name} and this app`,
  },
  {
    key: 'privacy',
    path: 'privacy-policy',
    title: 'Privacy Policy',
    subtitle: 'How your information is handled',
  },
  {
    key: 'terms',
    path: 'terms-and-conditions',
    title: 'Terms & Conditions',
    subtitle: `The terms for using ${brand.name}`,
  },
  {
    key: 'refund',
    path: 'refund-cancellation',
    title: 'Refund & Cancellation Policy',
    subtitle: 'Refunds and cancelling a purchase',
  },
  {
    key: 'childSafety',
    path: 'child-safety',
    title: 'Child Safety Standards',
    subtitle: 'Our adults-only policy and how to report concerns',
  },
];

export function informationPage(key) {
  return INFORMATION_PAGES.find(page => page.key === key) || null;
}

const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
  hellip: '…',
  copy: '©',
  reg: '®',
  rupee: '₹',
};

function decodeEntity(match, name) {
  if (name[0] !== '#') {
    return ENTITIES[name.toLowerCase()] ?? match;
  }
  const code =
    name[1] === 'x' || name[1] === 'X'
      ? parseInt(name.slice(2), 16)
      : Number(name.slice(1));
  const valid =
    Number.isInteger(code) &&
    code > 0 &&
    code <= 0x10ffff &&
    !(code >= 0xd800 && code <= 0xdfff);
  return valid ? String.fromCodePoint(code) : '';
}

// Private-use characters marking where a heading or bold text starts and
// ends, between parsing and the final text. Any in the page are removed.
const BOLD_START = '';
const BOLD_END = '';
const MARKERS = /[]/g;

// The pages are stored as HTML from the admin editor. This turns them into
// plain text for a Text component: line breaks in the source are spaces,
// as in a browser; paragraphs, headings and line breaks
// become new lines, list items "• " lines, a link keeps its address in
// brackets, entities are decoded, and every other tag (and anything inside
// script or style) is dropped, so nothing in the page is ever run.
// Headings and bold text (h1–h6, strong, b) are kept as markers here.
function markedText(html) {
  if (typeof html !== 'string') {
    return '';
  }
  return (
    html
      .replace(MARKERS, '')
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      // As in a browser, line breaks in the source are spaces; only tags
      // below start new lines.
      .replace(/\s+/g, ' ')
      .replace(
        /<a\b[^>]*\bhref\s*=\s*["']((?:https?:|mailto:|tel:)[^"']*)["'][^>]*>([\s\S]*?)<\/a\s*>/gi,
        (match, href, label) => {
          const text = label.replace(/<[^>]*>/g, '').trim();
          const address = href.replace(/^(mailto|tel):/i, '');
          return text && text !== address ? `${text} (${address})` : address;
        },
      )
      .replace(/<li\b[^>]*>/gi, '\n• ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<h[1-6](\s[^>]*)?>/gi, `\n\n${BOLD_START}`)
      .replace(/<(strong|b)(\s[^>]*)?>/gi, BOLD_START)
      .replace(/<\/h[1-6]\s*>/gi, `${BOLD_END}\n\n`)
      .replace(/<\/(strong|b)\s*>/gi, BOLD_END)
      .replace(
        /<\/(p|div|h[1-6]|ul|ol|tr|table|section|blockquote)\s*>/gi,
        '\n\n',
      )
      .replace(/<[^>]*>/g, '')
      .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, decodeEntity)
      .replace(/[ \t ]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

export function htmlToText(html) {
  return markedText(html).replace(MARKERS, '').trim();
}

// True when every visible character of a marked line is inside bold
// markers. Each paragraph starts outside them.
function allBold(marked) {
  let depth = 0;
  let seen = false;
  for (const char of marked) {
    if (char === BOLD_START) {
      depth += 1;
    } else if (char === BOLD_END) {
      depth = Math.max(0, depth - 1);
    } else if (char.trim()) {
      if (depth === 0) {
        return false;
      }
      seen = true;
    }
  }
  return seen;
}

function block(marked, heading) {
  return { text: marked.replace(MARKERS, '').trim(), heading };
}

// The page as paragraphs for the Information screen, [{text, heading}]:
// heading is true for a paragraph that is all heading or bold text. When
// only a paragraph's first line is (a bold title, a line break, then text),
// that line becomes its own heading. Bold words inside a sentence stay
// normal text.
export function htmlToBlocks(html) {
  const blocks = [];
  for (const paragraph of markedText(html).split(/\n{2,}/)) {
    const lines = paragraph.split('\n');
    if (allBold(paragraph)) {
      blocks.push(block(paragraph, true));
    } else if (lines.length > 1 && allBold(lines[0])) {
      blocks.push(block(lines[0], true));
      blocks.push(block(lines.slice(1).join('\n'), false));
    } else {
      blocks.push(block(paragraph, false));
    }
  }
  return blocks.filter(item => item.text);
}

// Links for the Contact screen's buttons, from brand.support.
export function contactLinks(support = brand.support) {
  const address = String(support?.address || '').replace(/\n+/g, ', ');
  const phone = String(support?.phone || '').replace(/[^\d+]/g, '');
  return {
    maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      address,
    )}`,
    phone: `tel:${phone}`,
    email: `mailto:${support?.email || ''}`,
  };
}
