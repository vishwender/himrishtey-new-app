import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import App from '../App';

jest.mock('../src/api/authApi', () => ({
  login: jest.fn(),
  getCurrentMember: jest.fn(),
}));

test('renders the login screen when there is no saved session', async () => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  const texts = renderer.root
    .findAll(node => node.type === 'Text')
    .map(node => node.props.children);
  expect(texts).toContain('Welcome back');
});
