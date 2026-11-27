-- ============================================================================
-- Student Connect (JECRC University) — Complete Database Schema & Security
-- ============================================================================
-- HOW TO RUN THIS FILE (Beginner Guide):
-- 1. Open your Supabase Dashboard -> SQL Editor (left sidebar).
-- 2. Click "New query".
-- 3. Paste the ENTIRE contents of this file and click "Run".
-- 4. It is safe to re-run this script if needed.
-- ============================================================================

-- Enable UUID helper extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. App Configuration Table (stores allowed college email domain & admin email)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  college_name TEXT NOT NULL DEFAULT 'JECRC University',
  allowed_email_domain TEXT NOT NULL DEFAULT 'jecrcu.edu.in',
  admin_email TEXT NOT NULL DEFAULT 'kunalgupta77418@gmail.com',
  logins_enabled BOOLEAN NOT NULL DEFAULT true,
  signups_enabled BOOLEAN NOT NULL DEFAULT true,
  showcase_admin_email BOOLEAN NOT NULL DEFAULT true,
  site_notice TEXT NOT NULL DEFAULT '',
  force_logout_all_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Safely add new columns when re-running schema.sql on an existing database
ALTER TABLE public.app_config ADD COLUMN IF NOT EXISTS logins_enabled BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.app_config ADD COLUMN IF NOT EXISTS signups_enabled BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.app_config ADD COLUMN IF NOT EXISTS showcase_admin_email BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.app_config ADD COLUMN IF NOT EXISTS site_notice TEXT NOT NULL DEFAULT '';
ALTER TABLE public.app_config ADD COLUMN IF NOT EXISTS force_logout_all_at TIMESTAMPTZ;

-- Insert default config for JECRC University (won't overwrite if already present)
INSERT INTO public.app_config (id, college_name, allowed_email_domain, admin_email)
VALUES (1, 'JECRC University', 'jecrcu.edu.in', 'kunalgupta77418@gmail.com')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

-- Block all direct browser reads/writes on app_config; triggers/RPCs read it safely
DROP POLICY IF EXISTS "No direct access to app_config" ON public.app_config;
CREATE POLICY "No direct access to app_config"
  ON public.app_config
  FOR ALL
  USING (false)
  WITH CHECK (false);

-- ----------------------------------------------------------------------------
-- 2. Profiles Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '' CHECK (char_length(name) <= 80),
  avatar_id TEXT NOT NULL DEFAULT 'avatar_01',
  year SMALLINT CHECK (year IS NULL OR year BETWEEN 1 AND 5),
  branch TEXT NOT NULL DEFAULT '' CHECK (char_length(branch) <= 80),
  interests TEXT[] NOT NULL DEFAULT '{}',
  hobbies TEXT[] NOT NULL DEFAULT '{}',
  skills_known TEXT[] NOT NULL DEFAULT '{}',
  skills_wanted TEXT[] NOT NULL DEFAULT '{}',
  looking_for TEXT[] NOT NULL DEFAULT '{}',
  free_slots TEXT[] NOT NULL DEFAULT '{}',
  gender TEXT NOT NULL DEFAULT '' CHECK (char_length(gender) <= 40),
  contact_handles JSONB NOT NULL DEFAULT '{}'::jsonb,
  visibility_settings JSONB NOT NULL DEFAULT '{
    "name": "everyone",
    "year": "everyone",
    "branch": "everyone",
    "interests": "everyone",
    "hobbies": "everyone",
    "skills_known": "everyone",
    "skills_wanted": "everyone",
    "looking_for": "everyone",
    "free_slots": "matches",
    "gender": "only_me",
    "contact_handles": "matches"
  }'::jsonb,
  onboarding_step SMALLINT NOT NULL DEFAULT 1 CHECK (onboarding_step BETWEEN 1 AND 11),
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  consent_accepted_at TIMESTAMPTZ,
  insights_opt_in BOOLEAN NOT NULL DEFAULT true,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  is_suspended BOOLEAN NOT NULL DEFAULT false,
  is_seed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Students can ONLY read their own raw profile row directly.
-- Other students' profiles are accessed strictly through visibility-filtered RPCs
-- so email, gender, and unaccepted contact handles can NEVER leak via API requests.
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own non-suspended profile" ON public.profiles;
CREATE POLICY "Users can update own non-suspended profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id AND is_suspended = false)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;
CREATE POLICY "Users can delete own profile"
  ON public.profiles
  FOR DELETE
  USING (auth.uid() = id);

-- Prevent non-admin users from altering system flags (is_admin, is_suspended, email, is_seed)
CREATE OR REPLACE FUNCTION public.protect_profile_system_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role or SQL Editor (auth.uid() IS NULL) to manage all columns
  IF auth.uid() IS NOT NULL THEN
    NEW.id := OLD.id;
    NEW.email := OLD.email;
    NEW.is_admin := OLD.is_admin;
    NEW.is_suspended := OLD.is_suspended;
    NEW.is_seed := OLD.is_seed;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_system_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_system_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_system_columns();

-- ----------------------------------------------------------------------------
-- 3. Backend Email Domain Enforcement & Auto-Profile Creation on Signup
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_college_email_domain()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allowed_domain TEXT;
  v_admin_email TEXT;
  v_email TEXT;
  v_domain TEXT;
BEGIN
  SELECT lower(trim(allowed_email_domain)), lower(trim(admin_email))
  INTO v_allowed_domain, v_admin_email
  FROM public.app_config
  WHERE id = 1;

  v_email := lower(trim(COALESCE(NEW.email, '')));
  v_domain := split_part(v_email, '@', 2);

  IF v_email = '' OR position('@' IN v_email) = 0 THEN
    RAISE EXCEPTION 'A valid email address is required.'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Allow official college domain (@jecrcu.edu.in) or configured admin email
  IF v_domain <> v_allowed_domain AND (v_admin_email = '' OR v_email <> v_admin_email) THEN
    RAISE EXCEPTION 'Only @% email addresses are allowed to register.', v_allowed_domain
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_college_email_domain ON auth.users;
CREATE TRIGGER trg_enforce_college_email_domain
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_college_email_domain();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_email TEXT;
  v_email TEXT;
  v_consent BOOLEAN;
  v_is_seed BOOLEAN;
BEGIN
  SELECT lower(trim(admin_email)) INTO v_admin_email FROM public.app_config WHERE id = 1;
  v_email := lower(trim(COALESCE(NEW.email, '')));
  v_consent := COALESCE((NEW.raw_user_meta_data ->> 'consent_accepted')::boolean, false);
  v_is_seed := COALESCE((NEW.raw_user_meta_data ->> 'is_seed')::boolean, false);

  INSERT INTO public.profiles (
    id,
    email,
    consent_accepted_at,
    is_admin,
    is_seed
  )
  VALUES (
    NEW.id,
    v_email,
    CASE WHEN v_consent THEN now() ELSE NULL END,
    (v_admin_email <> '' AND v_email = v_admin_email),
    v_is_seed
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_handle_new_user ON auth.users;
CREATE TRIGGER trg_handle_new_user
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. Connections, Blocks & Reports Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT connections_no_self CHECK (requester_id <> recipient_id),
  CONSTRAINT connections_unique_pair UNIQUE (requester_id, recipient_id)
);

ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own connections" ON public.connections;
CREATE POLICY "Users can view own connections"
  ON public.connections
  FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = recipient_id);

DROP POLICY IF EXISTS "Users can send connection requests" ON public.connections;
CREATE POLICY "Users can send connection requests"
  ON public.connections
  FOR INSERT
  WITH CHECK (
    auth.uid() = requester_id
    AND requester_id <> recipient_id
    AND NOT EXISTS (
      SELECT 1 FROM public.blocks b
      WHERE (b.blocker_id = auth.uid() AND b.blocked_id = recipient_id)
         OR (b.blocker_id = recipient_id AND b.blocked_id = auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = recipient_id
        AND p.is_suspended = false
        AND p.onboarding_completed = true
    )
  );

DROP POLICY IF EXISTS "Recipients can respond to connection requests" ON public.connections;
CREATE POLICY "Recipients can respond to connection requests"
  ON public.connections
  FOR UPDATE
  USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id AND status IN ('accepted', 'declined'));

DROP POLICY IF EXISTS "Requesters can cancel pending requests" ON public.connections;
CREATE POLICY "Requesters can cancel pending requests"
  ON public.connections
  FOR DELETE
  USING (auth.uid() = requester_id AND status = 'pending');

CREATE TABLE IF NOT EXISTS public.blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT blocks_no_self CHECK (blocker_id <> blocked_id),
  CONSTRAINT blocks_unique_pair UNIQUE (blocker_id, blocked_id)
);

ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own blocks" ON public.blocks;
CREATE POLICY "Users manage own blocks"
  ON public.blocks
  FOR ALL
  USING (auth.uid() = blocker_id)
  WITH CHECK (auth.uid() = blocker_id);

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 3 AND char_length(reason) <= 500),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reports_no_self CHECK (reporter_id <> reported_id)
);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can submit reports" ON public.reports;
CREATE POLICY "Users can submit reports"
  ON public.reports
  FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users can view own submitted reports" ON public.reports;
CREATE POLICY "Users can view own submitted reports"
  ON public.reports
  FOR SELECT
  USING (auth.uid() = reporter_id);

-- ----------------------------------------------------------------------------
-- 5. Weekly Meetup Roulette Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meetup_opt_ins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  week_key TEXT NOT NULL,
  free_slots TEXT[] NOT NULL DEFAULT '{}',
  opted_in BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT meetup_opt_ins_unique_week UNIQUE (user_id, week_key)
);

ALTER TABLE public.meetup_opt_ins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own meetup opt-ins" ON public.meetup_opt_ins;
CREATE POLICY "Users manage own meetup opt-ins"
  ON public.meetup_opt_ins
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.meetup_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_key TEXT NOT NULL,
  campus_spot TEXT NOT NULL,
  meeting_slot TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.meetup_groups ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.meetup_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.meetup_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT meetup_members_unique UNIQUE (group_id, user_id)
);

ALTER TABLE public.meetup_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own meetup memberships" ON public.meetup_members;
CREATE POLICY "Users view own meetup memberships"
  ON public.meetup_members
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.meetup_members m2
      WHERE m2.group_id = meetup_members.group_id
        AND m2.user_id = auth.uid()
        AND m2.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Users can leave own meetup group" ON public.meetup_members;
CREATE POLICY "Users can leave own meetup group"
  ON public.meetup_members
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND status = 'left');

DROP POLICY IF EXISTS "Members can view their assigned meetup group" ON public.meetup_groups;
CREATE POLICY "Members can view their assigned meetup group"
  ON public.meetup_groups
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.meetup_members m
      WHERE m.group_id = meetup_groups.id
        AND m.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Visibility-Safe Matching RPC (Never exposes email, gender, or contacts)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_match_candidates(p_limit INTEGER DEFAULT 10)
RETURNS TABLE (
  id UUID,
  name TEXT,
  avatar_id TEXT,
  year SMALLINT,
  branch TEXT,
  interests TEXT[],
  hobbies TEXT[],
  skills_known TEXT[],
  skills_wanted TEXT[],
  looking_for TEXT[],
  shared_tags TEXT[],
  match_score NUMERIC,
  match_percent INTEGER,
  match_reason TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_me FROM public.profiles WHERE profiles.id = auth.uid();
  IF NOT FOUND OR v_me.is_suspended THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH candidates AS (
    SELECT
      p.id,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'name', 'everyone') = 'everyone' THEN p.name
        ELSE 'JECRC Student'
      END AS visible_name,
      p.avatar_id,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'year', 'everyone') = 'everyone' THEN p.year
        ELSE NULL
      END AS visible_year,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'branch', 'everyone') = 'everyone' THEN p.branch
        ELSE ''
      END AS visible_branch,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'interests', 'everyone') = 'everyone' THEN p.interests
        ELSE '{}'::TEXT[]
      END AS visible_interests,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'hobbies', 'everyone') = 'everyone' THEN p.hobbies
        ELSE '{}'::TEXT[]
      END AS visible_hobbies,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'skills_known', 'everyone') = 'everyone' THEN p.skills_known
        ELSE '{}'::TEXT[]
      END AS visible_skills_known,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'skills_wanted', 'everyone') = 'everyone' THEN p.skills_wanted
        ELSE '{}'::TEXT[]
      END AS visible_skills_wanted,
      CASE
        WHEN COALESCE(p.visibility_settings ->> 'looking_for', 'everyone') = 'everyone' THEN p.looking_for
        ELSE '{}'::TEXT[]
      END AS visible_looking_for,
      -- Compute overlaps using candidate's profile only when allowed for matching
      ARRAY(
        SELECT unnest(v_me.interests)
        INTERSECT
        SELECT unnest(CASE WHEN COALESCE(p.visibility_settings ->> 'interests', 'everyone') <> 'only_me' THEN p.interests ELSE '{}'::TEXT[] END)
      ) AS shared_interests,
      ARRAY(
        SELECT unnest(v_me.hobbies)
        INTERSECT
        SELECT unnest(CASE WHEN COALESCE(p.visibility_settings ->> 'hobbies', 'everyone') <> 'only_me' THEN p.hobbies ELSE '{}'::TEXT[] END)
      ) AS shared_hobbies,
      ARRAY(
        SELECT unnest(v_me.skills_known)
        INTERSECT
        SELECT unnest(CASE WHEN COALESCE(p.visibility_settings ->> 'skills_wanted', 'everyone') <> 'only_me' THEN p.skills_wanted ELSE '{}'::TEXT[] END)
      ) AS i_teach_them,
      ARRAY(
        SELECT unnest(v_me.skills_wanted)
        INTERSECT
        SELECT unnest(CASE WHEN COALESCE(p.visibility_settings ->> 'skills_known', 'everyone') <> 'only_me' THEN p.skills_known ELSE '{}'::TEXT[] END)
      ) AS they_teach_me,
      ARRAY(
        SELECT unnest(v_me.looking_for)
        INTERSECT
        SELECT unnest(CASE WHEN COALESCE(p.visibility_settings ->> 'looking_for', 'everyone') <> 'only_me' THEN p.looking_for ELSE '{}'::TEXT[] END)
      ) AS shared_goals
    FROM public.profiles p
    WHERE p.id <> auth.uid()
      AND p.onboarding_completed = true
      AND p.is_suspended = false
      -- Exclude blocked users in either direction
      AND NOT EXISTS (
        SELECT 1 FROM public.blocks b
        WHERE (b.blocker_id = auth.uid() AND b.blocked_id = p.id)
           OR (b.blocker_id = p.id AND b.blocked_id = auth.uid())
      )
      -- Exclude users with an existing connection record (pending, accepted, or declined)
      AND NOT EXISTS (
        SELECT 1 FROM public.connections c
        WHERE (c.requester_id = auth.uid() AND c.recipient_id = p.id)
           OR (c.requester_id = p.id AND c.recipient_id = auth.uid())
      )
  ),
  scored AS (
    SELECT
      c.*,
      (
        (cardinality(c.i_teach_them) * 3.0) +
        (cardinality(c.they_teach_me) * 3.0) +
        (cardinality(c.shared_interests) * 2.0) +
        (cardinality(c.shared_hobbies) * 1.2) +
        (CASE WHEN cardinality(c.shared_goals) > 0 THEN 3.0 ELSE 0.0 END)
      ) AS raw_score,
      (
        c.they_teach_me || c.i_teach_them || c.shared_interests || c.shared_hobbies
      )[1:3] AS top_tags
    FROM candidates c
  )
  SELECT
    s.id,
    s.visible_name AS name,
    s.avatar_id,
    s.visible_year AS year,
    s.visible_branch AS branch,
    s.visible_interests AS interests,
    s.visible_hobbies AS hobbies,
    s.visible_skills_known AS skills_known,
    s.visible_skills_wanted AS skills_wanted,
    s.visible_looking_for AS looking_for,
    COALESCE(s.top_tags, '{}'::TEXT[]) AS shared_tags,
    s.raw_score AS match_score,
    LEAST(99, GREATEST(18, ROUND(20 + (s.raw_score / 18.0) * 79)::INTEGER)) AS match_percent,
    COALESCE(
      NULLIF(
        trim(both ' ·' FROM concat_ws(
          ' · ',
          CASE WHEN cardinality(s.shared_interests) > 0
            THEN cardinality(s.shared_interests)::TEXT || ' shared interest' || CASE WHEN cardinality(s.shared_interests) > 1 THEN 's' ELSE '' END
          END,
          CASE WHEN cardinality(s.i_teach_them) > 0
            THEN 'you know what they want to learn'
          END,
          CASE WHEN cardinality(s.they_teach_me) > 0
            THEN 'they know what you want to learn'
          END,
          CASE WHEN cardinality(s.shared_hobbies) > 0 AND cardinality(s.shared_interests) = 0
            THEN cardinality(s.shared_hobbies)::TEXT || ' shared hobb' || CASE WHEN cardinality(s.shared_hobbies) > 1 THEN 'ies' ELSE 'y' END
          END,
          CASE WHEN cardinality(s.shared_goals) > 0 AND cardinality(s.shared_interests) = 0 AND cardinality(s.i_teach_them) = 0 AND cardinality(s.they_teach_me) = 0
            THEN 'both looking for ' || lower(s.shared_goals[1])
          END
        )),
        ''
      ),
      'Fellow JECRC University student'
    ) AS match_reason
  FROM scored s
  WHERE s.raw_score > 0 OR cardinality(s.shared_goals) > 0 OR s.visible_name <> ''
  ORDER BY s.raw_score DESC, s.id
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 10), 25));
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Connections & Post-Acceptance Contact Reveal RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_connections()
RETURNS TABLE (
  connection_id UUID,
  peer_id UUID,
  direction TEXT,
  status TEXT,
  created_at TIMESTAMPTZ,
  name TEXT,
  avatar_id TEXT,
  year SMALLINT,
  branch TEXT,
  looking_for TEXT[],
  shared_tags TEXT[],
  free_slots TEXT[],
  contact_handles JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me public.profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_me FROM public.profiles WHERE profiles.id = auth.uid();
  IF NOT FOUND OR v_me.is_suspended THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    c.id AS connection_id,
    p.id AS peer_id,
    CASE WHEN c.requester_id = auth.uid() THEN 'outgoing' ELSE 'incoming' END AS direction,
    c.status,
    c.created_at,
    CASE
      WHEN COALESCE(p.visibility_settings ->> 'name', 'everyone') = 'everyone'
        OR (c.status = 'accepted' AND COALESCE(p.visibility_settings ->> 'name', 'everyone') = 'matches')
      THEN p.name
      ELSE 'JECRC Student'
    END AS name,
    p.avatar_id,
    CASE
      WHEN COALESCE(p.visibility_settings ->> 'year', 'everyone') = 'everyone'
        OR (c.status = 'accepted' AND COALESCE(p.visibility_settings ->> 'year', 'everyone') = 'matches')
      THEN p.year
      ELSE NULL
    END AS year,
    CASE
      WHEN COALESCE(p.visibility_settings ->> 'branch', 'everyone') = 'everyone'
        OR (c.status = 'accepted' AND COALESCE(p.visibility_settings ->> 'branch', 'everyone') = 'matches')
      THEN p.branch
      ELSE ''
    END AS branch,
    CASE
      WHEN COALESCE(p.visibility_settings ->> 'looking_for', 'everyone') = 'everyone'
        OR (c.status = 'accepted' AND COALESCE(p.visibility_settings ->> 'looking_for', 'everyone') = 'matches')
      THEN p.looking_for
      ELSE '{}'::TEXT[]
    END AS looking_for,
    (
      ARRAY(
        SELECT unnest(v_me.interests)
        INTERSECT
        SELECT unnest(CASE WHEN COALESCE(p.visibility_settings ->> 'interests', 'everyone') <> 'only_me' THEN p.interests ELSE '{}'::TEXT[] END)
      )
      ||
      ARRAY(
        SELECT unnest(v_me.skills_wanted)
        INTERSECT
        SELECT unnest(CASE WHEN COALESCE(p.visibility_settings ->> 'skills_known', 'everyone') <> 'only_me' THEN p.skills_known ELSE '{}'::TEXT[] END)
      )
    )[1:3] AS shared_tags,
    -- Free slots visible only after acceptance when allowed
    CASE
      WHEN c.status = 'accepted'
        AND COALESCE(p.visibility_settings ->> 'free_slots', 'matches') IN ('matches', 'everyone')
      THEN p.free_slots
      ELSE '{}'::TEXT[]
    END AS free_slots,
    -- Contact handles strictly hidden until accepted AND not set to only_me
    CASE
      WHEN c.status = 'accepted'
        AND COALESCE(p.visibility_settings ->> 'contact_handles', 'matches') <> 'only_me'
      THEN p.contact_handles
      ELSE '{}'::JSONB
    END AS contact_handles
  FROM public.connections c
  JOIN public.profiles p
    ON p.id = CASE WHEN c.requester_id = auth.uid() THEN c.recipient_id ELSE c.requester_id END
  WHERE (c.requester_id = auth.uid() OR c.recipient_id = auth.uid())
    AND p.is_suspended = false
    AND NOT EXISTS (
      SELECT 1 FROM public.blocks b
      WHERE (b.blocker_id = auth.uid() AND b.blocked_id = p.id)
         OR (b.blocker_id = p.id AND b.blocked_id = auth.uid())
    )
  ORDER BY c.created_at DESC;
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Atomic Block Helper (Blocks user and cleans up any active/pending connections)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.block_student(p_blocked_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_blocked_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot block yourself';
  END IF;

  INSERT INTO public.blocks (blocker_id, blocked_id)
  VALUES (auth.uid(), p_blocked_id)
  ON CONFLICT (blocker_id, blocked_id) DO NOTHING;

  DELETE FROM public.connections
  WHERE (requester_id = auth.uid() AND recipient_id = p_blocked_id)
     OR (requester_id = p_blocked_id AND recipient_id = auth.uid());
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. List My Blocked Users (Only returns display name & avatar, no private PII)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_blocked_users()
RETURNS TABLE (
  block_id UUID,
  blocked_id UUID,
  name TEXT,
  avatar_id TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    b.id AS block_id,
    b.blocked_id,
    CASE
      WHEN COALESCE(p.visibility_settings ->> 'name', 'everyone') = 'everyone' THEN p.name
      ELSE 'JECRC Student'
    END AS name,
    p.avatar_id,
    b.created_at
  FROM public.blocks b
  JOIN public.profiles p ON p.id = b.blocked_id
  WHERE b.blocker_id = auth.uid()
  ORDER BY b.created_at DESC;
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. Visibility-Safe Meetup Group Lookup RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_meetup_group(p_week_key TEXT)
RETURNS TABLE (
  group_id UUID,
  week_key TEXT,
  campus_spot TEXT,
  meeting_slot TEXT,
  my_status TEXT,
  member_id UUID,
  member_name TEXT,
  member_avatar_id TEXT,
  member_year SMALLINT,
  member_branch TEXT,
  member_status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id UUID;
  v_my_status TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT mm.group_id, mm.status
  INTO v_group_id, v_my_status
  FROM public.meetup_members mm
  JOIN public.meetup_groups mg ON mg.id = mm.group_id
  WHERE mm.user_id = auth.uid()
    AND mg.week_key = p_week_key
  ORDER BY mm.created_at DESC
  LIMIT 1;

  IF v_group_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    mg.id AS group_id,
    mg.week_key,
    mg.campus_spot,
    mg.meeting_slot,
    v_my_status AS my_status,
    p.id AS member_id,
    CASE
      WHEN p.id = auth.uid() THEN p.name
      WHEN COALESCE(p.visibility_settings ->> 'name', 'everyone') IN ('everyone', 'matches') THEN p.name
      ELSE 'JECRC Student'
    END AS member_name,
    p.avatar_id AS member_avatar_id,
    CASE
      WHEN p.id = auth.uid() THEN p.year
      WHEN COALESCE(p.visibility_settings ->> 'year', 'everyone') IN ('everyone', 'matches') THEN p.year
      ELSE NULL
    END AS member_year,
    CASE
      WHEN p.id = auth.uid() THEN p.branch
      WHEN COALESCE(p.visibility_settings ->> 'branch', 'everyone') IN ('everyone', 'matches') THEN p.branch
      ELSE ''
    END AS member_branch,
    mm.status AS member_status
  FROM public.meetup_groups mg
  JOIN public.meetup_members mm ON mm.group_id = mg.id
  JOIN public.profiles p ON p.id = mm.user_id
  WHERE mg.id = v_group_id
    AND p.is_suspended = false
  ORDER BY (p.id = auth.uid()) DESC, mm.created_at ASC;
END;
$$;

-- ----------------------------------------------------------------------------
-- 11. Privacy-Preserving Campus Insights RPC (Enforces minimum group size >= 5)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_campus_insights()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total INTEGER;
  v_years JSONB;
  v_branch_interests JSONB;
  v_skills JSONB;
  v_looking_for JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT COUNT(*)::INTEGER
  INTO v_total
  FROM public.profiles
  WHERE onboarding_completed = true
    AND is_suspended = false
    AND insights_opt_in = true;

  -- Never return breakdowns if fewer than 5 students have opted in
  IF v_total < 5 THEN
    RETURN jsonb_build_object(
      'has_enough_data', false,
      'total_participants', v_total,
      'students_by_year', '[]'::jsonb,
      'top_interests_by_branch', '[]'::jsonb,
      'skills_comparison', '[]'::jsonb,
      'looking_for', '[]'::jsonb
    );
  END IF;

  -- 1. Students by Year (groups < 5 merged into "Other years", omitted if merged < 5)
  WITH raw_years AS (
    SELECT
      CASE year
        WHEN 1 THEN '1st Year'
        WHEN 2 THEN '2nd Year'
        WHEN 3 THEN '3rd Year'
        WHEN 4 THEN '4th Year'
        WHEN 5 THEN 'PG / 5th Year'
        ELSE 'Other'
      END AS label,
      COUNT(*)::INTEGER AS cnt
    FROM public.profiles
    WHERE onboarding_completed = true
      AND is_suspended = false
      AND insights_opt_in = true
      AND year IS NOT NULL
    GROUP BY year
  ),
  bucketed_years AS (
    SELECT
      CASE WHEN cnt >= 5 THEN label ELSE 'Other years' END AS label,
      SUM(cnt)::INTEGER AS count
    FROM raw_years
    GROUP BY CASE WHEN cnt >= 5 THEN label ELSE 'Other years' END
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('label', label, 'count', count) ORDER BY count DESC), '[]'::jsonb)
  INTO v_years
  FROM bucketed_years
  WHERE count >= 5;

  -- 2. Top Interests by Branch (branches < 5 merged into "Other branches", interests >= 5 only)
  WITH branch_counts AS (
    SELECT
      COALESCE(NULLIF(trim(branch), ''), 'Other') AS raw_branch,
      COUNT(*)::INTEGER AS branch_total
    FROM public.profiles
    WHERE onboarding_completed = true
      AND is_suspended = false
      AND insights_opt_in = true
    GROUP BY COALESCE(NULLIF(trim(branch), ''), 'Other')
  ),
  mapped_profiles AS (
    SELECT
      CASE WHEN bc.branch_total >= 5 THEN bc.raw_branch ELSE 'Other branches' END AS branch_group,
      p.interests
    FROM public.profiles p
    JOIN branch_counts bc
      ON bc.raw_branch = COALESCE(NULLIF(trim(p.branch), ''), 'Other')
    WHERE p.onboarding_completed = true
      AND p.is_suspended = false
      AND p.insights_opt_in = true
  ),
  branch_group_totals AS (
    SELECT branch_group, COUNT(*)::INTEGER AS total_students
    FROM mapped_profiles
    GROUP BY branch_group
    HAVING COUNT(*) >= 5
  ),
  interest_counts AS (
    SELECT
      mp.branch_group,
      interest,
      COUNT(*)::INTEGER AS cnt
    FROM mapped_profiles mp
    JOIN branch_group_totals bgt ON bgt.branch_group = mp.branch_group
    CROSS JOIN LATERAL unnest(mp.interests) AS interest
    GROUP BY mp.branch_group, interest
    HAVING COUNT(*) >= 5
  ),
  ranked_interests AS (
    SELECT
      ic.branch_group,
      bgt.total_students,
      jsonb_agg(
        jsonb_build_object('interest', ic.interest, 'count', ic.cnt)
        ORDER BY ic.cnt DESC, ic.interest ASC
      ) AS top_list
    FROM interest_counts ic
    JOIN branch_group_totals bgt ON bgt.branch_group = ic.branch_group
    GROUP BY ic.branch_group, bgt.total_students
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'branch', branch_group,
        'student_count', total_students,
        'interests', top_list
      )
      ORDER BY total_students DESC
    ),
    '[]'::jsonb
  )
  INTO v_branch_interests
  FROM ranked_interests;

  -- 3. Most Wanted Skills vs Most Known Skills (each count < 5 masked to 0; row hidden if both < 5)
  WITH known AS (
    SELECT skill, COUNT(*)::INTEGER AS cnt
    FROM public.profiles, LATERAL unnest(skills_known) AS skill
    WHERE onboarding_completed = true AND is_suspended = false AND insights_opt_in = true
    GROUP BY skill
  ),
  wanted AS (
    SELECT skill, COUNT(*)::INTEGER AS cnt
    FROM public.profiles, LATERAL unnest(skills_wanted) AS skill
    WHERE onboarding_completed = true AND is_suspended = false AND insights_opt_in = true
    GROUP BY skill
  ),
  combined AS (
    SELECT
      COALESCE(k.skill, w.skill) AS skill,
      CASE WHEN COALESCE(k.cnt, 0) >= 5 THEN COALESCE(k.cnt, 0) ELSE 0 END AS known_count,
      CASE WHEN COALESCE(w.cnt, 0) >= 5 THEN COALESCE(w.cnt, 0) ELSE 0 END AS wanted_count
    FROM known k
    FULL OUTER JOIN wanted w ON k.skill = w.skill
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'skill', skill,
        'known_count', known_count,
        'wanted_count', wanted_count
      )
      ORDER BY (wanted_count + known_count) DESC, skill ASC
    ),
    '[]'::jsonb
  )
  INTO v_skills
  FROM (
    SELECT * FROM combined
    WHERE known_count >= 5 OR wanted_count >= 5
    ORDER BY (wanted_count + known_count) DESC, skill ASC
    LIMIT 8
  ) top_skills;

  -- 4. What Students Are Looking For (only categories >= 5)
  WITH goal_counts AS (
    SELECT goal, COUNT(*)::INTEGER AS cnt
    FROM public.profiles, LATERAL unnest(looking_for) AS goal
    WHERE onboarding_completed = true AND is_suspended = false AND insights_opt_in = true
    GROUP BY goal
    HAVING COUNT(*) >= 5
  )
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('label', goal, 'count', cnt) ORDER BY cnt DESC),
    '[]'::jsonb
  )
  INTO v_looking_for
  FROM goal_counts;

  RETURN jsonb_build_object(
    'has_enough_data', true,
    'total_participants', v_total,
    'students_by_year', v_years,
    'top_interests_by_branch', v_branch_interests,
    'skills_comparison', v_skills,
    'looking_for', v_looking_for
  );
END;
$$;
