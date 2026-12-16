import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Image } from 'react-native';
import { memberPlaceholder } from '../src/config/images';
import brand from '../src/theme/brand';
import MemberPlaceholder from '../src/components/MemberPlaceholder';

describe('memberPlaceholder', () => {
  it('picks the boy or girl drawing from the gender, in any case', () => {
    expect(memberPlaceholder('Male')).toBe(brand.memberPlaceholders.male);
    expect(memberPlaceholder(' female ')).toBe(brand.memberPlaceholders.female);
    expect(memberPlaceholder('MALE')).toBe(brand.memberPlaceholders.male);
  });

  it('gives null for a missing or unknown gender', () => {
    expect(memberPlaceholder(undefined)).toBeNull();
    expect(memberPlaceholder('')).toBeNull();
    expect(memberPlaceholder('Other')).toBeNull();
    expect(memberPlaceholder('constructor')).toBeNull();
  });
});

describe('MemberPlaceholder', () => {
  it('draws the image for a known gender', () => {
    let tree;
    ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(<MemberPlaceholder gender="Female" />);
    });
    expect(tree.root.findByType(Image).props.source).toBe(
      brand.memberPlaceholders.female,
    );
  });

  it('falls back to the icon when the gender is unknown', () => {
    let tree;
    ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(<MemberPlaceholder gender={null} />);
    });
    expect(tree.root.findAllByType(Image)).toHaveLength(0);
  });
});
