import { useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';

// Calls `refetch` each time the screen is shown again (not on its first
// showing, when its queries load anyway). The data already loaded stays on
// screen meanwhile. `onFocus` (optional) runs on every showing, the first
// included, e.g. to replay an animation.
export default function useRefetchOnFocus(refetch, onFocus) {
  const first = useRef(true);
  const latest = useRef({ refetch, onFocus });
  latest.current = { refetch, onFocus };

  useFocusEffect(
    useCallback(() => {
      latest.current.onFocus?.();
      if (first.current) {
        first.current = false;
        return;
      }
      latest.current.refetch();
    }, []),
  );
}
