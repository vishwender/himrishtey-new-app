import { NativeModules, findNodeHandle } from 'react-native';

// Makes a `pagingEnabled` FlatList glide to the next page from the finger's
// movement, only slowing down, instead of React Native's glide, which starts
// from a standstill (PagingGlidePackage.kt; Android only). Call it once the
// list is on screen (its onLayout); again for a new list. Without the native
// module, or if the list cannot be found, the list glides as React Native does.
export function smoothPaging(list) {
  const glide = NativeModules.PagingGlide;
  if (!glide || !list) {
    return;
  }
  try {
    // The scroll view itself: a list with pull to refresh is wrapped in another.
    const tag = findNodeHandle(list.getNativeScrollRef());
    if (tag != null) {
      glide.apply(tag);
    }
  } catch {
    // Only the feel of the scroll is lost.
  }
}
