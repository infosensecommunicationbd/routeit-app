import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchInvitation, acceptInvitation, type PublicInvitation } from '../../services/team';
import { persistTenantAuthSession } from '../../services/auth';
import InlineLoader from '../../components/common/InlineLoader';
import { AuthPasswordInput, AuthTextField, SubmitButton, ErrorAlert } from './components';
import InviteOutcomeCard from './components/InviteOutcomeCard';
import { humanizeRole } from './inviteHelpers';

/**
 * The page a team invitation link opens.
 *
 * Before this existed the invite email had nowhere to land: the router fell
 * through to the login screen, which is why the flow read as "only a login
 * option" and no invited user could ever join.
 *
 * Two shapes, decided by whether the invited address already has an account:
 * a brand-new invitee chooses a password, an existing account confirms its
 * own. Holding the token proves the invitee received the email; it never
 * proves ownership of an account that predates the invitation, so the
 * existing-account path always asks for the real password.
 */
const TeamInvitePage: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();

  const [invitation, setInvitation] = useState<PublicInvitation | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptedWithoutSession, setAcceptedWithoutSession] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchInvitation(token);
        if (cancelled) return;
        setInvitation(data);
        setName(data.name ?? '');
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'This invitation link is not valid.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const isNewAccount = invitation ? !invitation.account_exists : true;
  const loginHref = '/login';

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting || !invitation) return;

    setSubmitError('');
    setIsSubmitting(true);
    try {
      const session = await acceptInvitation(token, {
        name: isNewAccount ? name.trim() : undefined,
        password,
      });
      if (!session) {
        // Membership created, but sign-in needs its own step (2FA enrolled).
        setAcceptedWithoutSession(true);
        return;
      }
      persistTenantAuthSession(session);
      window.location.assign('/dashboard');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not accept this invitation.');
    } finally {
      setIsSubmitting(false);
    }
  }, [invitation, isNewAccount, isSubmitting, name, password, token]);

  if (isLoading) {
    return (
      <div className="min-h-screen mesh-gradient flex items-center justify-center px-4">
        <InlineLoader message="Loading your invitation…" />
      </div>
    );
  }

  if (loadError || !invitation) {
    return (
      <InviteOutcomeCard
        tone="error"
        title="This invitation isn't valid"
        message={loadError ?? 'We could not find this invitation.'}
        hint="Ask whoever invited you to send a new one."
        loginHref={loginHref}
      />
    );
  }

  if (!invitation.usable) {
    const reason = invitation.expired
      ? 'This invitation has expired.'
      : invitation.status === 'accepted'
        ? 'This invitation has already been used.'
        : 'This invitation is no longer available.';
    return (
      <InviteOutcomeCard
        tone="error"
        title="This invitation can't be used"
        message={reason}
        hint={
          invitation.status === 'accepted'
            ? 'If that was you, sign in with your password.'
            : `Ask ${invitation.tenant.name} to send a new invitation.`
        }
        loginHref={loginHref}
      />
    );
  }

  if (acceptedWithoutSession) {
    return (
      <InviteOutcomeCard
        tone="success"
        title={`You've joined ${invitation.tenant.name}`}
        message="Your account needs a verification code to sign in."
        hint="Sign in with your password to continue."
        loginHref={loginHref}
      />
    );
  }

  const roleLabel = humanizeRole(invitation.role);

  return (
    <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
        <h1 className="text-2xl font-bold text-slate-900 text-balance">
          Join {invitation.tenant.name}
        </h1>
        <p className="mt-3 text-sm font-medium text-slate-600">
          You've been invited as <strong className="text-slate-900">{roleLabel}</strong>.
        </p>
        <p className="mt-1 break-all text-sm font-bold text-slate-900">{invitation.email}</p>

        {submitError && <div className="mt-5"><ErrorAlert message={submitError} /></div>}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isNewAccount && (
            <AuthTextField
              label="Your name"
              fieldKey="invite-name"
              value={name}
              onChange={setName}
              autoComplete="name"
              required
            />
          )}

          <AuthPasswordInput
            id="invite-password"
            label={isNewAccount ? 'Choose a password' : 'Your existing password'}
            fieldKey="invite-password"
            value={password}
            onChange={setPassword}
            autoComplete={isNewAccount ? 'new-password' : 'current-password'}
            required
          />

          {!isNewAccount && (
            <p className="text-xs font-medium text-slate-500">
              This address already has a Routeit account. Confirm its password to add{' '}
              {invitation.tenant.name} to it.
            </p>
          )}

          <SubmitButton
            isLoading={isSubmitting}
            loadingLabel="Joining…"
            disabled={!password || (isNewAccount && !name.trim())}
          >
            Accept invitation
          </SubmitButton>
        </form>

        <p className="mt-6 text-center text-xs font-medium text-slate-500">
          Already have access?{' '}
          <Link to={loginHref} className="font-bold text-[#2548AB] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default TeamInvitePage;
