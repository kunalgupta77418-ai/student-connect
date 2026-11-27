import express, { type Express } from 'express';
import dotenv from 'dotenv';
import { getSupabaseAdmin, verifyBearerUser } from '../lib/supabaseAdmin';

dotenv.config();

const COLLEGE_NAME = process.env.VITE_COLLEGE_NAME || 'JECRC University';
const ALLOWED_EMAIL_DOMAIN = (process.env.VITE_ALLOWED_EMAIL_DOMAIN || 'jecrcu.edu.in')
  .toLowerCase()
  .trim();
const ENV_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL || '')
  .toLowerCase()
  .trim();

interface SiteSettingsState {
  adminEmail: string;
  loginsEnabled: boolean;
  signupsEnabled: boolean;
  showcaseAdminEmail: boolean;
  siteNotice: string;
  forceLogoutAllAt: string | null;
}

const runtimeSiteOverlay: SiteSettingsState = {
  adminEmail: ENV_ADMIN_EMAIL,
  loginsEnabled: true,
  signupsEnabled: true,
  showcaseAdminEmail: true,
  siteNotice: '',
  forceLogoutAllAt: null,
};

function isBasicValidEmail(rawEmail: string): boolean {
  const email = rawEmail.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function getSiteSettings(): Promise<SiteSettingsState> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return { ...runtimeSiteOverlay };
  }

  // Try extended columns first; fall back cleanly if user hasn't re-run schema.sql yet
  const extRes = await admin
    .from('app_config')
    .select(
      'admin_email, logins_enabled, signups_enabled, showcase_admin_email, site_notice, force_logout_all_at'
    )
    .eq('id', 1)
    .maybeSingle();

  if (!extRes.error && extRes.data) {
    const row = extRes.data as {
      admin_email?: string | null;
      logins_enabled?: boolean | null;
      signups_enabled?: boolean | null;
      showcase_admin_email?: boolean | null;
      site_notice?: string | null;
      force_logout_all_at?: string | null;
    };
    const resolvedAdmin = (
      row.admin_email ||
      ENV_ADMIN_EMAIL ||
      runtimeSiteOverlay.adminEmail ||
      ''
    )
      .toLowerCase()
      .trim();
    runtimeSiteOverlay.adminEmail = resolvedAdmin;
    runtimeSiteOverlay.loginsEnabled = row.logins_enabled ?? true;
    runtimeSiteOverlay.signupsEnabled = row.signups_enabled ?? true;
    runtimeSiteOverlay.showcaseAdminEmail = row.showcase_admin_email ?? true;
    runtimeSiteOverlay.siteNotice = row.site_notice ?? '';
    runtimeSiteOverlay.forceLogoutAllAt = row.force_logout_all_at ?? null;
    return { ...runtimeSiteOverlay };
  }

  // Fallback query for base app_config schema
  const baseRes = await admin
    .from('app_config')
    .select('admin_email')
    .eq('id', 1)
    .maybeSingle();

  if (!baseRes.error && baseRes.data) {
    const resolvedAdmin = (
      baseRes.data.admin_email ||
      ENV_ADMIN_EMAIL ||
      runtimeSiteOverlay.adminEmail ||
      ''
    )
      .toLowerCase()
      .trim();
    runtimeSiteOverlay.adminEmail = resolvedAdmin;
  }

  return { ...runtimeSiteOverlay };
}

async function saveSiteSettings(next: Partial<SiteSettingsState>): Promise<SiteSettingsState> {
  const current = await getSiteSettings();
  const merged: SiteSettingsState = {
    adminEmail:
      typeof next.adminEmail === 'string'
        ? next.adminEmail.toLowerCase().trim()
        : current.adminEmail,
    loginsEnabled:
      typeof next.loginsEnabled === 'boolean' ? next.loginsEnabled : current.loginsEnabled,
    signupsEnabled:
      typeof next.signupsEnabled === 'boolean' ? next.signupsEnabled : current.signupsEnabled,
    showcaseAdminEmail:
      typeof next.showcaseAdminEmail === 'boolean'
        ? next.showcaseAdminEmail
        : current.showcaseAdminEmail,
    siteNotice:
      typeof next.siteNotice === 'string'
        ? next.siteNotice.trim().slice(0, 240)
        : current.siteNotice,
    forceLogoutAllAt:
      next.forceLogoutAllAt !== undefined ? next.forceLogoutAllAt : current.forceLogoutAllAt,
  };

  Object.assign(runtimeSiteOverlay, merged);

  const admin = getSupabaseAdmin();
  if (admin) {
    const extUpdate = await admin
      .from('app_config')
      .update({
        admin_email: merged.adminEmail,
        logins_enabled: merged.loginsEnabled,
        signups_enabled: merged.signupsEnabled,
        showcase_admin_email: merged.showcaseAdminEmail,
        site_notice: merged.siteNotice,
        force_logout_all_at: merged.forceLogoutAllAt,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);

    if (extUpdate.error) {
      await admin
        .from('app_config')
        .update({
          admin_email: merged.adminEmail,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);
    }
  }

  return merged;
}

function isAllowedCampusEmail(rawEmail: string, activeAdminEmail: string): boolean {
  const email = rawEmail.toLowerCase().trim();
  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }
  const domain = parts[1];
  if (domain === ALLOWED_EMAIL_DOMAIN) {
    return true;
  }
  if (activeAdminEmail && email === activeAdminEmail.toLowerCase().trim()) {
    return true;
  }
  return false;
}

export function createApiApp(): Express {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public non-secret configuration for the client
  app.get('/api/config', async (_req, res) => {
    const rawUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const supabaseConfigured = Boolean(
      rawUrl && process.env.VITE_SUPABASE_ANON_KEY && !rawUrl.includes('your-project-id')
    );

    const settings = await getSiteSettings();

    res.json({
      collegeName: COLLEGE_NAME,
      allowedEmailDomain: ALLOWED_EMAIL_DOMAIN,
      adminEmailConfigured: Boolean(settings.adminEmail),
      publicAdminEmail: settings.showcaseAdminEmail ? settings.adminEmail : '',
      showcaseAdminEmail: settings.showcaseAdminEmail,
      loginsEnabled: settings.loginsEnabled,
      signupsEnabled: settings.signupsEnabled,
      siteNotice: settings.siteNotice,
      supabaseConfigured,
    });
  });

  // Pre-flight login validation (supports personal admin email + student login pause enforcement)
  app.post('/api/auth/validate-login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';
    if (!email || !isBasicValidEmail(email)) {
      res.status(400).json({ valid: false, error: 'Please enter a valid email address.' });
      return;
    }

    const settings = await getSiteSettings();
    const isAdminEmail = Boolean(settings.adminEmail && email === settings.adminEmail);

    if (!isAdminEmail && !isAllowedCampusEmail(email, settings.adminEmail)) {
      res.status(403).json({
        valid: false,
        error: `Only @${ALLOWED_EMAIL_DOMAIN} students or the designated campus admin can sign in.`,
      });
      return;
    }

    if (!isAdminEmail && !settings.loginsEnabled) {
      res.status(403).json({
        valid: false,
        error:
          'Student logins are currently paused by the campus administrator. Please try again later.',
      });
      return;
    }

    res.json({ valid: true, isAdminEmail });
  });

  // Backend pre-flight validation for signup domain, signup toggle, and consent
  app.post('/api/auth/validate-signup', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';
    const consentAccepted = req.body?.consentAccepted === true;

    if (!consentAccepted) {
      res.status(400).json({
        valid: false,
        error: 'Please review and accept the data transparency consent box before signing up.',
      });
      return;
    }

    const settings = await getSiteSettings();
    const isAdminEmail = Boolean(settings.adminEmail && email === settings.adminEmail);

    if (!isAllowedCampusEmail(email, settings.adminEmail)) {
      res.status(403).json({
        valid: false,
        error: `Only @${ALLOWED_EMAIL_DOMAIN} student email addresses can register for ${COLLEGE_NAME}.`,
      });
      return;
    }

    if (!isAdminEmail && !settings.signupsEnabled) {
      res.status(403).json({
        valid: false,
        error: 'New student registrations are currently paused by the campus administrator.',
      });
      return;
    }

    res.json({ valid: true, isAdminEmail });
  });

  // Authenticated session enforcement check (detects admin force-logout, pause, or suspension)
  app.get('/api/session/status', async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      res.json({ ok: true, forceLogout: false, isAdmin: false });
      return;
    }

    const caller = await verifyBearerUser(req.headers.authorization);
    if (!caller) {
      res.status(401).json({ ok: false, forceLogout: false, error: 'Authentication required.' });
      return;
    }

    const settings = await getSiteSettings();
    const isAdmin = Boolean(settings.adminEmail && caller.email === settings.adminEmail);

    const { data: prof } = await admin
      .from('profiles')
      .select('id, is_admin, is_suspended')
      .eq('id', caller.id)
      .maybeSingle();

    if (isAdmin && prof && !prof.is_admin) {
      await admin.from('profiles').update({ is_admin: true }).eq('id', caller.id);
    }

    if (prof?.is_suspended) {
      res.json({
        ok: true,
        forceLogout: true,
        isAdmin,
        reason: 'Your account has been suspended by the campus administrator.',
      });
      return;
    }

    if (!isAdmin && !settings.loginsEnabled) {
      res.json({
        ok: true,
        forceLogout: true,
        isAdmin: false,
        reason: 'Student logins have been temporarily paused by the campus administrator.',
      });
      return;
    }

    const lastSignInMs = caller.lastSignInAt ? Date.parse(caller.lastSignInAt) : 0;
    const userForcedIso =
      typeof caller.appMetadata?.force_logout_at === 'string'
        ? caller.appMetadata.force_logout_at
        : null;
    const userForcedMs = userForcedIso ? Date.parse(userForcedIso) : 0;
    const globalForcedMs =
      !isAdmin && settings.forceLogoutAllAt ? Date.parse(settings.forceLogoutAllAt) : 0;
    const effectiveForceMs = Math.max(userForcedMs || 0, globalForcedMs || 0);

    if (effectiveForceMs > 0 && lastSignInMs > 0 && lastSignInMs + 2000 < effectiveForceMs) {
      res.json({
        ok: true,
        forceLogout: true,
        isAdmin,
        reason: 'Your session was signed out by the campus administrator.',
      });
      return;
    }

    res.json({ ok: true, forceLogout: false, isAdmin });
  });

  // Permanently delete the authenticated student's data and Supabase Auth record
  app.post('/api/account/delete', async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      res.status(503).json({
        error:
          'Server key (SUPABASE_SERVICE_ROLE_KEY) is not configured yet. Add it in Environment Variables to enable permanent account deletion.',
      });
      return;
    }

    const caller = await verifyBearerUser(req.headers.authorization);
    if (!caller) {
      res.status(401).json({ error: 'You must be signed in to delete your account.' });
      return;
    }

    try {
      await admin.from('meetup_members').delete().eq('user_id', caller.id);
      await admin.from('meetup_opt_ins').delete().eq('user_id', caller.id);
      await admin.from('blocks').delete().or(`blocker_id.eq.${caller.id},blocked_id.eq.${caller.id}`);
      await admin.from('reports').delete().or(`reporter_id.eq.${caller.id},reported_id.eq.${caller.id}`);
      await admin
        .from('connections')
        .delete()
        .or(`requester_id.eq.${caller.id},recipient_id.eq.${caller.id}`);
      await admin.from('profiles').delete().eq('id', caller.id);

      const { error: authDeleteError } = await admin.auth.admin.deleteUser(caller.id);
      if (authDeleteError) {
        res.status(500).json({ error: authDeleteError.message });
        return;
      }

      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete account.',
      });
    }
  });

  // --------------------------------------------------------------------------
  // Admin Verification Helper (Single Designated Admin Email + Confirmed JWT)
  // --------------------------------------------------------------------------
  async function verifyAdminRequest(req: express.Request, res: express.Response) {
    const admin = getSupabaseAdmin();
    if (!admin) {
      res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server for admin actions.',
      });
      return null;
    }

    const caller = await verifyBearerUser(req.headers.authorization);
    if (!caller || !caller.emailConfirmedAt) {
      res.status(401).json({ error: 'Verified authentication required.' });
      return null;
    }

    const settings = await getSiteSettings();
    if (settings.adminEmail && caller.email !== settings.adminEmail) {
      res
        .status(403)
        .json({ error: 'Admin access is restricted to the single designated admin email.' });
      return null;
    }

    const { data: callerProfile } = await admin
      .from('profiles')
      .select('id, is_admin, is_suspended')
      .eq('id', caller.id)
      .maybeSingle();

    if (!callerProfile || callerProfile.is_suspended) {
      res.status(403).json({ error: 'Admin permissions required.' });
      return null;
    }

    if (settings.adminEmail && caller.email === settings.adminEmail && !callerProfile.is_admin) {
      await admin.from('profiles').update({ is_admin: true }).eq('id', caller.id);
    } else if (!callerProfile.is_admin) {
      res.status(403).json({ error: 'Admin permissions required.' });
      return null;
    }

    return { admin, callerId: caller.id, callerEmail: caller.email, settings };
  }

  // Admin Overview: Full User/Email Directory + Auth Metadata + Feature Stats + Meetups + Reports
  app.get('/api/admin/overview', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const weekKey =
      typeof req.query.weekKey === 'string' && req.query.weekKey.trim()
        ? req.query.weekKey.trim()
        : '';

    const [
      reportsRes,
      profilesRes,
      authUsersRes,
      connectionsRes,
      blocksRes,
      optInsRes,
      groupsRes,
    ] = await Promise.all([
      ctx.admin.from('reports').select('*').order('created_at', { ascending: false }),
      ctx.admin
        .from('profiles')
        .select(
          'id, name, email, year, branch, is_suspended, is_admin, is_seed, onboarding_completed, onboarding_step, insights_opt_in, created_at'
        )
        .order('created_at', { ascending: false }),
      ctx.admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ctx.admin.from('connections').select('id, status'),
      ctx.admin.from('blocks').select('id'),
      weekKey
        ? ctx.admin
            .from('meetup_opt_ins')
            .select('user_id, free_slots, opted_in')
            .eq('week_key', weekKey)
            .eq('opted_in', true)
        : Promise.resolve({ data: [], error: null }),
      weekKey
        ? ctx.admin
            .from('meetup_groups')
            .select('id, week_key, campus_spot, meeting_slot, meetup_members(user_id, status)')
            .eq('week_key', weekKey)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const authUserMap = new Map((authUsersRes.data?.users || []).map((u) => [u.id, u]));

    const rawProfiles = profilesRes.data || [];
    const profileMap = new Map(rawProfiles.map((p) => [p.id, p]));

    const mergedStudents = rawProfiles.map((p) => {
      const authUser = authUserMap.get(p.id);
      const appMeta = (authUser?.app_metadata as Record<string, unknown> | undefined) || {};
      return {
        ...p,
        email_confirmed_at: authUser?.email_confirmed_at ?? null,
        last_sign_in_at: authUser?.last_sign_in_at ?? null,
        force_logout_at:
          typeof appMeta.force_logout_at === 'string' ? appMeta.force_logout_at : null,
      };
    });

    for (const authUser of authUsersRes.data?.users || []) {
      if (!profileMap.has(authUser.id) && authUser.email) {
        const appMeta = (authUser.app_metadata as Record<string, unknown> | undefined) || {};
        mergedStudents.push({
          id: authUser.id,
          name: '',
          email: authUser.email.toLowerCase(),
          year: null,
          branch: '',
          is_suspended: Boolean(authUser.banned_until),
          is_admin: Boolean(
            ctx.settings.adminEmail && authUser.email.toLowerCase() === ctx.settings.adminEmail
          ),
          is_seed: false,
          onboarding_completed: false,
          onboarding_step: 1,
          insights_opt_in: false,
          created_at: authUser.created_at,
          email_confirmed_at: authUser.email_confirmed_at ?? null,
          last_sign_in_at: authUser.last_sign_in_at ?? null,
          force_logout_at:
            typeof appMeta.force_logout_at === 'string' ? appMeta.force_logout_at : null,
        });
      }
    }

    const reports = (reportsRes.data || []).map((r) => {
      const reporter = profileMap.get(r.reporter_id);
      const reported = profileMap.get(r.reported_id);
      return {
        id: r.id,
        reason: r.reason,
        status: r.status,
        created_at: r.created_at,
        reporter_name: reporter?.name || 'Unknown',
        reporter_email: reporter?.email || '',
        reported_id: r.reported_id,
        reported_name: reported?.name || 'Deleted User',
        reported_email: reported?.email || '',
        reported_suspended: Boolean(reported?.is_suspended),
      };
    });

    const groupedUserIds = new Set<string>();
    const meetupGroups = (groupsRes.data || []).map((g) => {
      const rawMembers = Array.isArray(
        (g as { meetup_members?: { user_id: string; status: 'active' | 'left' }[] }).meetup_members
      )
        ? (g as { meetup_members: { user_id: string; status: 'active' | 'left' }[] }).meetup_members
        : [];

      const members = rawMembers.map((m) => {
        groupedUserIds.add(m.user_id);
        const p = profileMap.get(m.user_id);
        return {
          user_id: m.user_id,
          name: p?.name || 'Student',
          email: p?.email || '',
          status: m.status,
        };
      });

      return {
        id: (g as { id: string }).id,
        week_key: (g as { week_key: string }).week_key,
        campus_spot: (g as { campus_spot: string }).campus_spot,
        meeting_slot: (g as { meeting_slot: string }).meeting_slot,
        members,
      };
    });

    const optIns = optInsRes.data || [];
    const ungroupedCount = optIns.filter((o) => !groupedUserIds.has(o.user_id)).length;

    const connections = connectionsRes.data || [];
    const verifiedUsers = mergedStudents.filter((s) => Boolean(s.email_confirmed_at)).length;

    res.json({
      siteSettings: ctx.settings,
      reports,
      students: mergedStudents,
      meetupStats: {
        weekKey,
        optedInCount: optIns.length,
        ungroupedCount,
        groupCount: meetupGroups.length,
      },
      meetupGroups,
      featureStats: {
        totalUsers: mergedStudents.length,
        verifiedUsers,
        unverifiedUsers: mergedStudents.length - verifiedUsers,
        onboardedUsers: mergedStudents.filter((s) => s.onboarding_completed).length,
        realUsers: mergedStudents.filter((s) => !s.is_seed).length,
        seedUsers: mergedStudents.filter((s) => s.is_seed).length,
        suspendedUsers: mergedStudents.filter((s) => s.is_suspended).length,
        insightsOptInCount: mergedStudents.filter((s) => s.insights_opt_in).length,
        connectionsTotal: connections.length,
        connectionsPending: connections.filter((c) => c.status === 'pending').length,
        connectionsAccepted: connections.filter((c) => c.status === 'accepted').length,
        blocksCount: (blocksRes.data || []).length,
        openReportsCount: reports.filter((r) => r.status === 'open').length,
      },
    });
  });

  // Admin: Update Website Settings & Single Designated Admin Email
  app.post('/api/admin/settings', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const rawAdminEmail =
      typeof req.body?.adminEmail === 'string'
        ? req.body.adminEmail.toLowerCase().trim()
        : ctx.settings.adminEmail;

    if (!rawAdminEmail || !isBasicValidEmail(rawAdminEmail)) {
      res.status(400).json({ error: 'Please provide a valid personal email ID for the admin.' });
      return;
    }

    const updated = await saveSiteSettings({
      adminEmail: rawAdminEmail,
      loginsEnabled:
        typeof req.body?.loginsEnabled === 'boolean'
          ? req.body.loginsEnabled
          : ctx.settings.loginsEnabled,
      signupsEnabled:
        typeof req.body?.signupsEnabled === 'boolean'
          ? req.body.signupsEnabled
          : ctx.settings.signupsEnabled,
      showcaseAdminEmail:
        typeof req.body?.showcaseAdminEmail === 'boolean'
          ? req.body.showcaseAdminEmail
          : ctx.settings.showcaseAdminEmail,
      siteNotice:
        typeof req.body?.siteNotice === 'string' ? req.body.siteNotice : ctx.settings.siteNotice,
    });

    if (updated.adminEmail !== ctx.settings.adminEmail) {
      await ctx.admin.from('profiles').update({ is_admin: false }).neq('email', updated.adminEmail);
      await ctx.admin.from('profiles').update({ is_admin: true }).eq('email', updated.adminEmail);
    }

    res.json({ ok: true, siteSettings: updated });
  });

  // Admin: Force Logout a Single User Session
  app.post('/api/admin/user/force-logout', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const targetUserId =
      typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    if (!targetUserId) {
      res.status(400).json({ error: 'targetUserId is required.' });
      return;
    }

    if (targetUserId === ctx.callerId) {
      res.status(400).json({ error: 'Use Sign out in the header to log out of your own session.' });
      return;
    }

    const { data: userRes, error: fetchErr } = await ctx.admin.auth.admin.getUserById(targetUserId);
    if (fetchErr || !userRes.user) {
      res.status(404).json({ error: fetchErr?.message || 'User not found.' });
      return;
    }

    const existingMeta = (userRes.user.app_metadata as Record<string, unknown> | undefined) || {};
    const { error } = await ctx.admin.auth.admin.updateUserById(targetUserId, {
      app_metadata: { ...existingMeta, force_logout_at: new Date().toISOString() },
    });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ ok: true });
  });

  // Admin: Force Logout All Student Accounts (excludes active admin)
  app.post('/api/admin/force-logout-all', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const nowIso = new Date().toISOString();
    const updated = await saveSiteSettings({ forceLogoutAllAt: nowIso });

    const { data: listData } = await ctx.admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    let count = 0;
    for (const u of listData?.users || []) {
      if (u.id === ctx.callerId) continue;
      const existingMeta = (u.app_metadata as Record<string, unknown> | undefined) || {};
      await ctx.admin.auth.admin.updateUserById(u.id, {
        app_metadata: { ...existingMeta, force_logout_at: nowIso },
      });
      count += 1;
    }

    res.json({ ok: true, count, forceLogoutAllAt: updated.forceLogoutAllAt });
  });

  // Admin: Manually Confirm User Email
  app.post('/api/admin/user/confirm-email', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const targetUserId =
      typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    if (!targetUserId) {
      res.status(400).json({ error: 'targetUserId is required.' });
      return;
    }

    const { error } = await ctx.admin.auth.admin.updateUserById(targetUserId, {
      email_confirm: true,
    });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ ok: true });
  });

  // Admin: Permanently Delete a User Account
  app.post('/api/admin/user/delete', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const targetUserId =
      typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    if (!targetUserId) {
      res.status(400).json({ error: 'targetUserId is required.' });
      return;
    }

    if (targetUserId === ctx.callerId) {
      res.status(400).json({ error: 'You cannot delete the active admin account here.' });
      return;
    }

    try {
      await ctx.admin.from('meetup_members').delete().eq('user_id', targetUserId);
      await ctx.admin.from('meetup_opt_ins').delete().eq('user_id', targetUserId);
      await ctx.admin
        .from('blocks')
        .delete()
        .or(`blocker_id.eq.${targetUserId},blocked_id.eq.${targetUserId}`);
      await ctx.admin
        .from('reports')
        .delete()
        .or(`reporter_id.eq.${targetUserId},reported_id.eq.${targetUserId}`);
      await ctx.admin
        .from('connections')
        .delete()
        .or(`requester_id.eq.${targetUserId},recipient_id.eq.${targetUserId}`);
      await ctx.admin.from('profiles').delete().eq('id', targetUserId);

      const { error: authDelError } = await ctx.admin.auth.admin.deleteUser(targetUserId);
      if (authDelError) {
        res.status(500).json({ error: authDelError.message });
        return;
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete user account.',
      });
    }
  });

  // Admin: Update report status
  app.post('/api/admin/reports/update', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const reportId = typeof req.body?.reportId === 'string' ? req.body.reportId : '';
    const status = typeof req.body?.status === 'string' ? req.body.status : '';
    if (!reportId || !['open', 'resolved', 'dismissed'].includes(status)) {
      res.status(400).json({ error: 'Invalid reportId or status.' });
      return;
    }

    const { error } = await ctx.admin.from('reports').update({ status }).eq('id', reportId);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ ok: true });
  });

  // Admin: Suspend or unsuspend a student account
  app.post('/api/admin/suspend', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : '';
    const suspend = req.body?.suspend === true;

    if (!targetUserId) {
      res.status(400).json({ error: 'targetUserId is required.' });
      return;
    }

    if (targetUserId === ctx.callerId) {
      res.status(400).json({ error: 'You cannot suspend your own admin account.' });
      return;
    }

    const { error } = await ctx.admin
      .from('profiles')
      .update({ is_suspended: suspend })
      .eq('id', targetUserId);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    await ctx.admin.auth.admin.updateUserById(targetUserId, {
      ban_duration: suspend ? '876000h' : 'none',
    });

    res.json({ ok: true, is_suspended: suspend });
  });

  // Admin: Manual Weekly Meetup Roulette Grouping
  app.post('/api/admin/run-meetups', async (req, res) => {
    const ctx = await verifyAdminRequest(req, res);
    if (!ctx) return;

    const weekKey = typeof req.body?.weekKey === 'string' ? req.body.weekKey.trim() : '';
    if (!weekKey) {
      res.status(400).json({ error: 'weekKey is required.' });
      return;
    }

    const CAMPUS_SPOTS = [
      'Central Library Reading Lawn',
      'Main Campus Canteen',
      'Innovation & Design Hub',
      'Amphitheatre Steps',
      'Academic Block A Courtyard',
    ];

    const [optInsRes, existingGroupsRes, profilesRes, blocksRes] = await Promise.all([
      ctx.admin
        .from('meetup_opt_ins')
        .select('user_id, free_slots')
        .eq('week_key', weekKey)
        .eq('opted_in', true),
      ctx.admin
        .from('meetup_groups')
        .select('id, meetup_members(user_id)')
        .eq('week_key', weekKey),
      ctx.admin
        .from('profiles')
        .select('id, interests, hobbies, skills_known, skills_wanted, looking_for, is_suspended')
        .eq('is_suspended', false)
        .eq('onboarding_completed', true),
      ctx.admin.from('blocks').select('blocker_id, blocked_id'),
    ]);

    const alreadyGrouped = new Set<string>();
    for (const g of existingGroupsRes.data || []) {
      const members = Array.isArray((g as { meetup_members?: { user_id: string }[] }).meetup_members)
        ? (g as { meetup_members: { user_id: string }[] }).meetup_members
        : [];
      for (const m of members) {
        alreadyGrouped.add(m.user_id);
      }
    }

    const profileMap = new Map((profilesRes.data || []).map((p) => [p.id, p]));
    const blockPairs = new Set<string>();
    for (const b of blocksRes.data || []) {
      blockPairs.add(`${b.blocker_id}:${b.blocked_id}`);
      blockPairs.add(`${b.blocked_id}:${b.blocker_id}`);
    }

    interface PoolMember {
      id: string;
      slots: string[];
      interests: string[];
      hobbies: string[];
      skills_known: string[];
      skills_wanted: string[];
      looking_for: string[];
    }

    const pool: PoolMember[] = (optInsRes.data || [])
      .filter(
        (o) => !alreadyGrouped.has(o.user_id) && profileMap.has(o.user_id) && o.free_slots?.length > 0
      )
      .map((o) => {
        const p = profileMap.get(o.user_id)!;
        return {
          id: o.user_id,
          slots: o.free_slots || [],
          interests: p.interests || [],
          hobbies: p.hobbies || [],
          skills_known: p.skills_known || [],
          skills_wanted: p.skills_wanted || [],
          looking_for: p.looking_for || [],
        };
      });

    if (pool.length < 3) {
      res.json({
        groupsCreated: 0,
        studentsGrouped: 0,
        ungroupedCount: pool.length,
        message: `Need at least 3 ungrouped opted-in students with time slots (currently ${pool.length}).`,
      });
      return;
    }

    function pairScore(a: PoolMember, b: PoolMember): number {
      const overlap = (x: string[], y: string[]) => x.filter((v) => y.includes(v)).length;
      return (
        overlap(a.skills_known, b.skills_wanted) * 3 +
        overlap(a.skills_wanted, b.skills_known) * 3 +
        overlap(a.interests, b.interests) * 2 +
        overlap(a.hobbies, b.hobbies) * 1.2 +
        (overlap(a.looking_for, b.looking_for) > 0 ? 3 : 0)
      );
    }

    function isBlocked(aId: string, bId: string): boolean {
      return blockPairs.has(`${aId}:${bId}`);
    }

    const remaining = [...pool];
    const formedGroups: { slot: string; members: PoolMember[] }[] = [];

    while (remaining.length >= 3) {
      const slotMap = new Map<string, PoolMember[]>();
      for (const m of remaining) {
        for (const s of m.slots) {
          const list = slotMap.get(s) || [];
          list.push(m);
          slotMap.set(s, list);
        }
      }

      const viableSlots = Array.from(slotMap.entries())
        .filter(([, members]) => members.length >= 3)
        .sort((a, b) => b[1].length - a[1].length);

      if (viableSlots.length === 0) {
        break;
      }

      const [bestSlot, slotCandidates] = viableSlots[0];
      const targetSize = slotCandidates.length === 4 || slotCandidates.length >= 7 ? 4 : 3;
      const seed = slotCandidates[0];
      const chosen: PoolMember[] = [seed];

      const eligibleOthers = slotCandidates
        .slice(1)
        .filter((c) => !isBlocked(seed.id, c.id))
        .sort((a, b) => pairScore(seed, b) - pairScore(seed, a));

      for (const candidate of eligibleOthers) {
        if (chosen.length >= targetSize) break;
        if (chosen.every((existing) => !isBlocked(existing.id, candidate.id))) {
          chosen.push(candidate);
        }
      }

      if (chosen.length < 3) {
        const idx = remaining.findIndex((r) => r.id === seed.id);
        if (idx >= 0) remaining.splice(idx, 1);
        continue;
      }

      formedGroups.push({ slot: bestSlot, members: chosen });
      const chosenIds = new Set(chosen.map((m) => m.id));
      for (let i = remaining.length - 1; i >= 0; i--) {
        if (chosenIds.has(remaining[i].id)) {
          remaining.splice(i, 1);
        }
      }
    }

    let groupsCreated = 0;
    let studentsGrouped = 0;
    const baseSpotIndex = (existingGroupsRes.data || []).length;

    for (let i = 0; i < formedGroups.length; i++) {
      const grp = formedGroups[i];
      const spot = CAMPUS_SPOTS[(baseSpotIndex + i) % CAMPUS_SPOTS.length];

      const { data: insertedGroup, error: grpErr } = await ctx.admin
        .from('meetup_groups')
        .insert({
          week_key: weekKey,
          campus_spot: spot,
          meeting_slot: grp.slot,
        })
        .select('id')
        .single();

      if (grpErr || !insertedGroup) continue;

      const memberRows = grp.members.map((m) => ({
        group_id: insertedGroup.id,
        user_id: m.id,
        status: 'active',
      }));

      const { error: memErr } = await ctx.admin.from('meetup_members').insert(memberRows);
      if (!memErr) {
        groupsCreated += 1;
        studentsGrouped += grp.members.length;
      }
    }

    res.json({
      groupsCreated,
      studentsGrouped,
      ungroupedCount: remaining.length,
      message:
        groupsCreated > 0
          ? `Created ${groupsCreated} meetup group${groupsCreated > 1 ? 's' : ''} (${studentsGrouped} students).`
          : 'No groups of 3–4 could be formed from overlapping free slots yet.',
    });
  });

  return app;
}
