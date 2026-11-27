import { APP_CONFIG } from '../lib/config';
import { CheckCircle2, Database, KeyRound, ShieldCheck } from 'lucide-react';

export function SetupGuide() {
  const steps = [
    {
      number: '01',
      title: 'Create a free Supabase project',
      description:
        'Go to supabase.com, sign in, and create a new project. Wait about 1–2 minutes for the database to finish starting.',
      icon: Database,
    },
    {
      number: '02',
      title: 'Run the database schema script',
      description:
        'Open SQL Editor in your Supabase sidebar, click New Query, paste the contents of supabase/schema.sql from this project, and click Run.',
      icon: ShieldCheck,
    },
    {
      number: '03',
      title: 'Copy your API keys into Secrets / .env',
      description:
        'In Supabase Project Settings -> API Keys, copy Project URL into VITE_SUPABASE_URL, the anon public key into VITE_SUPABASE_ANON_KEY, and the service_role secret into SUPABASE_SERVICE_ROLE_KEY.',
      icon: KeyRound,
    },
    {
      number: '04',
      title: 'Confirm Email Auth is turned on',
      description:
        'In Supabase Authentication -> Providers -> Email, make sure "Confirm email" is enabled so students must verify their @jecrcu.edu.in address.',
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink px-4 py-8 md:py-14">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8">
          <p className="text-sm font-medium text-accent mb-2">
            {APP_CONFIG.collegeName} · First-Time Setup
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-teal text-balance">
            Connect Student Connect to your Supabase project
          </h1>
          <p className="mt-3 text-base text-ink-muted leading-relaxed">
            Your app is ready to run, and it just needs your Supabase URL and Anon Key so student
            signups, email verification, and privacy rules work against your own database.
          </p>
        </header>

        <div className="bg-surface border border-border-warm rounded-2xl divide-y divide-border-warm">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.number} className="p-5 md:p-6 flex gap-4 items-start">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-teal-soft text-teal flex items-center justify-center font-display font-bold text-sm tabular-nums">
                  {step.number}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-ink">{step.title}</h2>
                  </div>
                  <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 bg-surface-muted border border-border-warm rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-ink">
            Environment variables to add in AI Studio Secrets or .env
          </h3>
          <pre className="mt-3 text-xs bg-surface border border-border-warm rounded-xl p-4 overflow-x-auto text-ink leading-relaxed font-mono">
{`VITE_SUPABASE_URL="https://YOUR-PROJECT.supabase.co"
VITE_SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-secret"
VITE_COLLEGE_NAME="${APP_CONFIG.collegeName}"
VITE_ALLOWED_EMAIL_DOMAIN="${APP_CONFIG.allowedEmailDomain}"
VITE_ADMIN_EMAIL="${APP_CONFIG.adminEmail || 'kunalgupta77418@gmail.com'}"
ADMIN_EMAIL="${APP_CONFIG.adminEmail || 'kunalgupta77418@gmail.com'}"`}
          </pre>
          <p className="mt-3 text-xs text-ink-muted">
            After saving your environment variables, refresh this page and the Student Connect
            signup screen will appear automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
