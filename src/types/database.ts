export type VisibilityLevel = 'only_me' | 'matches' | 'everyone';

export type AppTab = 'matches' | 'meetups' | 'insights' | 'me' | 'admin';

export interface ContactHandles {
  whatsapp?: string;
  instagram?: string;
  linkedin?: string;
  discord?: string;
}

export interface VisibilitySettings {
  name: VisibilityLevel;
  year: VisibilityLevel;
  branch: VisibilityLevel;
  interests: VisibilityLevel;
  hobbies: VisibilityLevel;
  skills_known: VisibilityLevel;
  skills_wanted: VisibilityLevel;
  looking_for: VisibilityLevel;
  free_slots: VisibilityLevel;
  gender: VisibilityLevel;
  contact_handles: VisibilityLevel;
}

export interface Profile {
  id: string;
  email: string;
  name: string;
  avatar_id: string;
  year: number | null;
  branch: string;
  interests: string[];
  hobbies: string[];
  skills_known: string[];
  skills_wanted: string[];
  looking_for: string[];
  free_slots: string[];
  gender: string;
  contact_handles: ContactHandles;
  visibility_settings: VisibilitySettings;
  onboarding_step: number;
  onboarding_completed: boolean;
  consent_accepted_at: string | null;
  insights_opt_in: boolean;
  is_admin: boolean;
  is_suspended: boolean;
  is_seed: boolean;
  created_at: string;
  updated_at: string;
}

export interface MatchCandidate {
  id: string;
  name: string;
  avatar_id: string;
  year: number | null;
  branch: string;
  interests: string[];
  hobbies: string[];
  skills_known: string[];
  skills_wanted: string[];
  looking_for: string[];
  shared_tags: string[];
  match_score: number;
  match_percent: number;
  match_reason: string;
}

export type ConnectionStatus = 'pending' | 'accepted' | 'declined';

export interface ConnectionItem {
  connection_id: string;
  peer_id: string;
  direction: 'incoming' | 'outgoing';
  status: ConnectionStatus;
  created_at: string;
  name: string;
  avatar_id: string;
  year: number | null;
  branch: string;
  looking_for: string[];
  shared_tags: string[];
  free_slots: string[];
  contact_handles: ContactHandles;
}

export interface MeetupOptIn {
  id: string;
  user_id: string;
  week_key: string;
  free_slots: string[];
  opted_in: boolean;
  created_at: string;
  updated_at: string;
}

export interface MeetupGroupMember {
  group_id: string;
  week_key: string;
  campus_spot: string;
  meeting_slot: string;
  my_status: 'active' | 'left';
  member_id: string;
  member_name: string;
  member_avatar_id: string;
  member_year: number | null;
  member_branch: string;
  member_status: 'active' | 'left';
}

export interface AdminReportItem {
  id: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  created_at: string;
  reporter_name: string;
  reporter_email: string;
  reported_id: string;
  reported_name: string;
  reported_email: string;
  reported_suspended: boolean;
}

export interface AdminStudentSummary {
  id: string;
  name: string;
  email: string;
  year: number | null;
  branch: string;
  is_suspended: boolean;
  is_admin: boolean;
  is_seed: boolean;
  onboarding_completed: boolean;
  onboarding_step?: number;
  insights_opt_in?: boolean;
  email_confirmed_at?: string | null;
  last_sign_in_at?: string | null;
  force_logout_at?: string | null;
  created_at?: string;
}

export interface SiteSettings {
  adminEmail: string;
  loginsEnabled: boolean;
  signupsEnabled: boolean;
  showcaseAdminEmail: boolean;
  siteNotice: string;
  forceLogoutAllAt: string | null;
}

export interface AdminMeetupGroupDetail {
  id: string;
  week_key: string;
  campus_spot: string;
  meeting_slot: string;
  members: {
    user_id: string;
    name: string;
    email: string;
    status: 'active' | 'left';
  }[];
}

export interface AdminOverviewData {
  siteSettings: SiteSettings;
  reports: AdminReportItem[];
  students: AdminStudentSummary[];
  meetupStats: {
    weekKey: string;
    optedInCount: number;
    ungroupedCount: number;
    groupCount: number;
  };
  meetupGroups: AdminMeetupGroupDetail[];
  featureStats: {
    totalUsers: number;
    verifiedUsers: number;
    unverifiedUsers: number;
    onboardedUsers: number;
    realUsers: number;
    seedUsers: number;
    suspendedUsers: number;
    insightsOptInCount: number;
    connectionsTotal: number;
    connectionsPending: number;
    connectionsAccepted: number;
    blocksCount: number;
    openReportsCount: number;
  };
}

export interface CampusInsightsData {
  has_enough_data: boolean;
  total_participants: number;
  students_by_year: { label: string; count: number }[];
  top_interests_by_branch: {
    branch: string;
    student_count: number;
    interests: { interest: string; count: number }[];
  }[];
  skills_comparison: {
    skill: string;
    known_count: number;
    wanted_count: number;
  }[];
  looking_for: { label: string; count: number }[];
}
