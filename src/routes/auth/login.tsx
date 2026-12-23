import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../hooks/use-auth';
import { enterDemo } from '../../lib/demo/mode';
import { cn } from '../../lib/utils';
import { t } from '../../lib/i18n';

// ─── Schemas ─────────────────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginValues = z.infer<typeof loginSchema>;

// ─── Sub-components ──────────────────────────────────────────────────────────

interface FieldProps {
  label: string;
  type?: string;
  error?: string;
  placeholder?: string;
  registration: React.InputHTMLAttributes<HTMLInputElement>;
}

function Field({ label, type = 'text', error, placeholder, registration }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-[510] text-text-secondary">{label}</label>
      <input
        type={type}
        placeholder={placeholder}
        className={cn(
          'w-full px-3 py-2.5 bg-bg-surface text-text-primary placeholder:text-text-quaternary',
          'border rounded-radius-md text-sm transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent',
          error ? 'border-error' : 'border-border-default hover:border-border-hover',
        )}
        {...registration}
      />
      {error && <p className="text-xs text-error">{t(error)}</p>}
    </div>
  );
}

// ─── Login Form ──────────────────────────────────────────────────────────────

function LoginForm() {
  const { signIn, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await signIn(values.email, values.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('Invalid credentials');
      if (msg.toLowerCase().includes('failed to fetch')) {
        setServerError(
          t("Couldn't reach the CRM's database. Check your connection, or try the demo below."),
        );
      } else {
        setServerError(msg);
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <Field
        label={t('Email')}
        type="email"
        placeholder="you@company.com"
        error={errors.email?.message}
        registration={register('email')}
      />
      <Field
        label={t('Password')}
        type="password"
        placeholder="••••••••"
        error={errors.password?.message}
        registration={register('password')}
      />

      {serverError && (
        <div className="rounded-radius-md bg-error/10 border border-error/20 px-3 py-2.5 text-sm text-error">
          {serverError}
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className={cn(
          'mt-1 w-full py-2.5 rounded-radius-md font-[510] text-sm transition-colors',
          'bg-bg-surface-2 text-text-primary hover:bg-bg-active',
          'disabled:opacity-50 disabled:cursor-not-allowed',
        )}
      >
        {isSubmitting ? t('Signing in…') : t('Sign in')}
      </button>

      <button
        type="button"
        onClick={() =>
          signInWithGoogle().catch((err) =>
            setServerError(err instanceof Error ? err.message : t('Google sign-in failed')),
          )
        }
        className="w-full py-2.5 rounded-radius-md font-[510] text-sm text-text-primary bg-bg-surface border border-border-default hover:bg-bg-surface-2 transition-colors"
      >
        {t('Continue with Google')}
      </button>
    </form>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Login() {
  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center p-4">
      {/* Background grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(var(--color-border-default) 1px, transparent 1px),
            linear-gradient(90deg, var(--color-border-default) 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative w-full max-w-sm">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-radius-xl bg-accent mb-4">
            <span className="text-xl font-[590] text-bg-primary">T</span>
          </div>
          <h1 className="text-2xl font-[590] text-text-primary">{t('CRM Tecaa')}</h1>
          <p className="text-sm text-text-tertiary mt-1">
            {t('See how it works, or sign in to your workspace')}
          </p>
        </div>

        <button
          type="button"
          onClick={enterDemo}
          className="w-full mb-3 py-3 rounded-radius-lg font-[590] text-sm text-text-primary bg-accent hover:bg-accent-hover transition-colors"
        >
          {t('Try the demo, no account needed')}
        </button>

        {/* Card */}
        <div className="bg-bg-panel border border-border-default rounded-radius-xl p-6 shadow-lg">
          <LoginForm />
        </div>

        <p className="text-center text-xs text-text-quaternary mt-6">
          © {new Date().getFullYear()}{' '}{t('Tecaa. All rights reserved.')}
        </p>
      </div>
    </div>
  );
}
