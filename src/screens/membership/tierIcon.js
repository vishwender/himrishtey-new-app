import { Award, Crown, Gem, Ticket } from 'lucide-react-native';

import { membershipTier } from './membershipFeed';

// Each tier's icon (its colour and pale tint come from the icon colour map):
// Free a ticket, Normal an award rosette, Premium a crown, Premium + a gem;
// any other name keeps the crown. `name` is a membership type's.
const TIER_ICONS = [Ticket, Award, Crown, Gem];

export function tierIcon(name) {
  return TIER_ICONS[membershipTier(name)] || Crown;
}

// The member's current plan's icon, from its membership type
// (`membership_type_name` on the profile), as plan names do not say it
// ("Gold" is a Normal plan). Without one (an API not yet updated, or a plan
// with no type) the plan's name is used.
export function planIcon(member) {
  return tierIcon(member?.membership_type_name || member?.plan_name);
}
