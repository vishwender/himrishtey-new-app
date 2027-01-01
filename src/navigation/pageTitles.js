// The title each detail screen shows in its top bar (BandHeader), by route
// name: the name of the row or tile that opens it. Pure, unit-tested. Login,
// Sign up and Forgot password have none (their headings are greetings and
// steps, inside the page), nor have the two profile screens (no bar).
import { brand } from '../theme';
import { informationPage } from '../screens/account/information';
import { SECTIONS } from '../screens/activities/activityFeed';

const TITLES = {
  Wallet: 'My Wallet',
  Membership: 'My Membership',
  MembershipPlans: 'Membership Plans',
  MembershipCompare: 'Compare Plans',
  Settings: 'Settings',
  About: `About ${brand.name}`,
  Licences: 'Open Source Licences',
  ProfileVerification: 'Profile Verification',
  ChangePassword: 'Change Password',
  ProfileVisibility: 'Profile Visibility',
  DeleteAccount: 'Delete Account',
  MyPhotos: 'My Photos',
  Help: 'Help & Support',
  EditProfile: 'Edit Profile',
  EditBasic: 'Basic Details',
  EditPersonal: 'Personal Details',
  EditReligion: 'Religion & Community',
  EditEducationCareer: 'Education & Career',
  EditLocation: 'Location',
  EditFamily: 'Family Details',
  EditLifestyle: 'Lifestyle & About Me',
  EditPartnerPreferences: 'Partner Preferences',
};

export default function pageTitle(route) {
  const params = route?.params;
  switch (route?.name) {
    case 'ActivityProfiles':
      return SECTIONS[params?.section]?.title || 'Profiles';
    case 'ActivityInterests':
      return params?.direction === 'sent'
        ? 'Interests Sent'
        : 'Interests Received';
    case 'Information':
      return informationPage(params?.page)?.title || 'Information';
    default:
      return TITLES[route?.name];
  }
}
