import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate } from 'react-router-dom';
import { z } from 'zod';
import { PlainPage } from '../../components/layout/PlainPage';
import { LanguageSwitch } from '../../components/settings/language-switch';
import { Button, Field, Input, Message } from '../../components/ui';
import { useAuth } from '../../hooks/use-auth';
import { enterDemo } from '../../lib/demo/mode';
import { t } from '../../lib/i18n';
import { loginError } from './login-error';

const schema = z.object({
  email: z.string().trim().email('Write your full email, for example awa@gmail.com'),
  password: z.string().min(1, 'Write your password'),
});
type Values = z.infer<typeof schema>;

export default function Login() {
  const { user, signIn, signInWithGoogle } = useAuth();
  const [problem, setProblem] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  // The next person to sign in on this computer must not see the last one's shop.
  const queryClient = useQueryClient();
  useEffect(() => queryClient.clear(), [queryClient]);

  if (user) return <Navigate to="/dashboard" replace />;

  const attempt = async (signingIn: () => Promise<unknown>) => {
    setProblem(null);
    await signingIn().catch((error) => setProblem(loginError(error)));
  };

  return (
    <PlainPage title={t('Sign in to your workspace')}>
      <form noValidate onSubmit={handleSubmit(({ email, password }) => attempt(() => signIn(email, password)))} className="flex flex-col gap-5">
        <Field label={t('Email')} error={errors.email?.message && t(errors.email.message)}>
          <Input type="email" autoComplete="username" {...register('email')} />
        </Field>
        <Field label={t('Password')} error={errors.password?.message && t(errors.password.message)}>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </Field>
        {problem && <Message tone="error">{t(problem)}</Message>}
        <Button type="submit" size="lg" isLoading={isSubmitting}>
          {isSubmitting ? t('Signing in…') : t('Sign in')}
        </Button>
        <Button variant="secondary" onClick={() => attempt(signInWithGoogle)}>
          {t('Continue with Google')}
        </Button>
      </form>
      <div className="flex flex-col gap-3 border-t pt-6">
        <p>{t('Not a user yet? Look around with sample data.')}</p>
        <Button variant="secondary" onClick={enterDemo}>
          {t('Try the demo, no account needed')}
        </Button>
      </div>
      <LanguageSwitch />
    </PlainPage>
  );
}
