import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import SectionTitle, {
  SECTION_ICONS,
} from '../src/components/profile/SectionTitle';
import { myProfileSections } from '../src/screens/profile/myProfile';

const { act } = ReactTestRenderer;

function render(title, icon) {
  let renderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <SectionTitle title={title} icon={icon} />,
    );
  });
  return renderer.root;
}

test('every profile card title has an icon', () => {
  const titles = myProfileSections({}, null).map(s => s.title);
  expect(titles).toHaveLength(10);
  titles.forEach(title => expect(SECTION_ICONS[title]).toBeDefined());
});

test('draws the icon and the title as a header', () => {
  const root = render('Personal Details');
  expect(
    root.findAll(
      n => typeof n.type === 'string' && n.props.testID === 'section-icon',
    ),
  ).toHaveLength(1);
  const header = root.find(
    n => n.type === 'Text' && n.props.accessibilityRole === 'header',
  );
  expect(header.props.children).toBe('Personal Details');
});

test('a title without an icon is drawn alone', () => {
  const root = render('Something Else');
  expect(
    root.findAll(
      n => typeof n.type === 'string' && n.props.testID === 'section-icon',
    ),
  ).toHaveLength(0);
});

test('an icon passed in replaces the default', () => {
  const Lock = () => null;
  const root = render('Contact Details', Lock);
  expect(root.findAll(n => n.type === Lock)).toHaveLength(1);
  expect(
    root.findAll(n => n.type === SECTION_ICONS['Contact Details']),
  ).toHaveLength(0);
});
