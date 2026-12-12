import { useEffect, useState } from 'react';

// Loads a list of places for a parent: states for a country id
// (getStates) or cities for a state id (getCities), from optionsApi.
// Returns {places, loading, failed}; places is null until there is a
// parent, and [] when the API has no list or the request failed.
export default function usePlaces(loader, parentId) {
  const [places, setPlaces] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!parentId) {
      setPlaces(null);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setFailed(false);
    loader(parentId)
      .then(list => active && setPlaces(list))
      .catch(() => active && (setPlaces([]), setFailed(true)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [loader, parentId]);

  return { places, loading, failed };
}
