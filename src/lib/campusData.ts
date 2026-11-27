import type { VisibilitySettings } from '../types/database';

export const YEAR_OPTIONS = [
  { value: 1, label: '1st Year' },
  { value: 2, label: '2nd Year' },
  { value: 3, label: '3rd Year' },
  { value: 4, label: '4th Year' },
  { value: 5, label: 'PG / 5th Year' },
];

export const BRANCH_OPTIONS = [
  'B.Tech CSE',
  'B.Tech AI & DS',
  'B.Tech IT',
  'B.Tech ECE',
  'B.Tech Mechanical',
  'B.Tech Civil',
  'BCA / MCA',
  'BBA / MBA',
  'B.Des / Design',
  'Law',
  'Sciences',
  'Other',
];

export const INTEREST_CHIPS = [
  'AI & ML',
  'Web Development',
  'App Development',
  'UI/UX Design',
  'Startups & Business',
  'Cybersecurity',
  'Data Science',
  'Robotics & IoT',
  'Competitive Coding',
  'Open Source',
  'Finance & Investing',
  'Cloud & DevOps',
  'Product Management',
  'Research & Papers',
  'Public Speaking',
  'Content Creation',
];

export const HOBBY_CHIPS = [
  'Photography',
  'Cricket',
  'Badminton',
  'Football',
  'Guitar & Music',
  'Sketching & Art',
  'Chess',
  'Gaming',
  'Reading',
  'Films & Anime',
  'Gym & Fitness',
  'Running',
  'Cooking',
  'Dance',
  'Travel',
  'Podcasts',
];

export const SKILL_CHIPS = [
  'Python',
  'JavaScript / TypeScript',
  'React',
  'C / C++',
  'Java',
  'SQL & Databases',
  'Machine Learning',
  'Figma',
  'Node.js',
  'Flutter',
  'DSA',
  'Video Editing',
  'Canva',
  'Excel & Analytics',
  'Public Speaking',
  'Arduino / Embedded',
];

export const LOOKING_FOR_OPTIONS = [
  {
    value: 'Friends',
    title: 'Friends',
    subtitle: 'Meet chill people outside your branch or hostel',
  },
  {
    value: 'Study partner',
    title: 'Study partner',
    subtitle: 'Prep for exams, DSA, or coursework together',
  },
  {
    value: 'Project team',
    title: 'Project team',
    subtitle: 'Build hackathon projects, startups, or research',
  },
];

export const FREE_SLOT_CHIPS = [
  'Mon Afternoon',
  'Tue Morning',
  'Tue Afternoon',
  'Wed Afternoon',
  'Thu Morning',
  'Thu Afternoon',
  'Fri Afternoon',
  'Sat Morning',
  'Sat Afternoon',
  'Weekdays After 5 PM',
];

export const GENDER_OPTIONS = [
  'Woman',
  'Man',
  'Non-binary',
  'Prefer not to say',
];

export const CAMPUS_MEETUP_SPOTS = [
  'Central Library Reading Lawn',
  'Main Campus Canteen',
  'Innovation & Design Hub',
  'Amphitheatre Steps',
  'Academic Block A Courtyard',
];

export const DEFAULT_VISIBILITY_SETTINGS: VisibilitySettings = {
  name: 'everyone',
  year: 'everyone',
  branch: 'everyone',
  interests: 'everyone',
  hobbies: 'everyone',
  skills_known: 'everyone',
  skills_wanted: 'everyone',
  looking_for: 'everyone',
  free_slots: 'matches',
  gender: 'only_me',
  contact_handles: 'matches',
};

export function formatYearLabel(year: number | null | undefined): string {
  if (!year) return '';
  const match = YEAR_OPTIONS.find((item) => item.value === year);
  return match ? match.label : `Year ${year}`;
}
