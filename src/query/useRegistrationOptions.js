import { useQuery } from '@tanstack/react-query';

import { getRegistrationOptions } from '../api/optionsApi';
import { useAuth } from '../context/AuthContext';
import { queryKeys } from './keys';

// The dropdown lists (options/registration), loaded once a session and
// shared by Search and the Edit Profile forms.
export default function useRegistrationOptions(options) {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.registrationOptions(user?.id),
    queryFn: getRegistrationOptions,
    staleTime: Infinity,
    ...options,
  });
}
