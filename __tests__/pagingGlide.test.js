import { NativeModules } from 'react-native';

import { smoothPaging } from '../src/services/pagingGlide';

const mockFindNodeHandle = jest.fn();
jest.mock('react-native', () => ({
  NativeModules: {},
  findNodeHandle: (...args) => mockFindNodeHandle(...args),
}));

describe('smoothPaging', () => {
  const list = { getNativeScrollRef: () => 'scroll view' };

  beforeEach(() => {
    mockFindNodeHandle.mockReset().mockReturnValue(42);
    NativeModules.PagingGlide = { apply: jest.fn() };
  });

  it("applies to the list's own scroll view", () => {
    smoothPaging(list);
    expect(mockFindNodeHandle).toHaveBeenCalledWith('scroll view');
    expect(NativeModules.PagingGlide.apply).toHaveBeenCalledWith(42);
  });

  it('leaves the list as it is when it cannot be applied', () => {
    const { apply } = NativeModules.PagingGlide;
    smoothPaging(null);
    smoothPaging({});
    mockFindNodeHandle.mockReturnValue(null);
    smoothPaging(list);
    expect(apply).not.toHaveBeenCalled();
    delete NativeModules.PagingGlide;
    expect(() => smoothPaging(list)).not.toThrow();
  });
});
