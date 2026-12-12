import api from './client';

// The member's own profile, saved one section at a time. Each endpoint
// takes only the fields sent ("sometimes" rules), recomputes
// profile_completed and answers with the updated profile.
export const PROFILE_SECTION_PATHS = {
  basic: 'profile/basic',
  personal: 'profile/personal',
  religion: 'profile/religion',
  educationCareer: 'profile/education-career',
  location: 'profile/location',
  family: 'profile/family',
  lifestyle: 'profile/lifestyle',
  partnerPreferences: 'profile/partner-preferences',
};

// Saves one section: {message, member}.
export async function saveProfileSection(section, fields) {
  const path = PROFILE_SECTION_PATHS[section];
  if (!path) {
    throw new Error(`Unknown profile section: ${section}`);
  }
  const response = await api.put(path, fields);
  return {
    message: response.data?.message || 'Your profile has been updated.',
    member: response.data?.data?.member ?? null,
  };
}

export const updateBasicProfile = fields => saveProfileSection('basic', fields);
export const updatePersonalProfile = fields =>
  saveProfileSection('personal', fields);
export const updateReligionProfile = fields =>
  saveProfileSection('religion', fields);
export const updateEducationCareerProfile = fields =>
  saveProfileSection('educationCareer', fields);
export const updateLocationProfile = fields =>
  saveProfileSection('location', fields);
export const updateFamilyProfile = fields =>
  saveProfileSection('family', fields);
export const updateLifestyleProfile = fields =>
  saveProfileSection('lifestyle', fields);
export const updatePartnerPreferencesProfile = fields =>
  saveProfileSection('partnerPreferences', fields);
