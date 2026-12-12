import React from 'react';

import AppSelect from './AppSelect';

// Pick several from a list: AppSelect's bottom sheet with checkboxes.
// value is an array of option values and onChange receives the new array;
// `exclusive` names an option (e.g. 'Any') that clears the others when
// picked and is cleared when another is picked. The field shows the picked
// labels, comma-separated.
export default function AppMultiSelect(props) {
  return <AppSelect {...props} multiple />;
}
