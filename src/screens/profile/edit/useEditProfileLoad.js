import { useEffect, useRef } from 'react';

import useCurrentMember from '../../../query/useCurrentMember';
import useRegistrationOptions from '../../../query/useRegistrationOptions';

// Loads what an Edit Profile form starts from: the member's profile (the
// shared useCurrentMember query) and, `withOptions`, the dropdown lists.
// Calls onLoad(member, lists) once, when both are there and the profile is
// not being read again: a copy read in the last 30 s (e.g. by the Edit
// Profile hub that opened the form) is used at once, an older one is read
// afresh first. Until then `loadError` is the failure (an empty message
// becomes `fallback`) and `retry` loads again.
export default function useEditProfileLoad(
  onLoad,
  { withOptions = false, fallback = 'Unable to load your details.' } = {},
) {
  const memberQuery = useCurrentMember();
  const optionsQuery = useRegistrationOptions({ enabled: withOptions });
  const done = useRef(false);
  const latest = useRef(onLoad);
  latest.current = onLoad;

  const memberReady = memberQuery.isSuccess && !memberQuery.isFetching;
  const optionsReady = !withOptions || optionsQuery.data !== undefined;
  useEffect(() => {
    if (!done.current && memberReady && optionsReady) {
      done.current = true;
      latest.current(memberQuery.data, optionsQuery.data || {});
    }
  }, [memberReady, optionsReady, memberQuery.data, optionsQuery.data]);

  const failed = [
    memberQuery.isError && !memberQuery.isFetching ? memberQuery : null,
    withOptions && optionsQuery.isError && optionsQuery.data === undefined
      ? optionsQuery
      : null,
  ].filter(Boolean);
  return {
    loadError: failed.length ? failed[0].error?.message || fallback : '',
    retry: () => failed.forEach(query => query.refetch()),
  };
}
