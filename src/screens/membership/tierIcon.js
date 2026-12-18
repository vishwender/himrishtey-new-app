import { Award, Crown, Gem, Ticket } from 'lucide-react-native';

import { membershipTier } from './membershipFeed';

// Each tier's icon (its colour and pale tint come from the icon colour map):
// Free a ticket, Normal an award rosette, Premium a crown, Premium + a gem;
// any other name keeps the crown. Used by the Membership Plans tiles and
// details card and by Your Membership's current plan.
const TIER_ICONS = [Ticket, Award, Crown, Gem];

export function tierIcon(name) {
  return TIER_ICONS[membershipTier(name)] || Crown;
}
