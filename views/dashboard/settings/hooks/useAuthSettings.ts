import { useEffect, useRef, useState } from 'react';
import {
  fetchAuthSettings,
  updateAuthSettings,
  updateMerchantVerificationCredentials,
  type AuthSettings,
  type MerchantVerificationCredentialsInput,
  type VerificationChannel,
} from '../../../../services/settings';

/**
 * Owns the tenant auth settings slice: the phone-login toggle, the "require a
 * phone number at customer sign-up" switch and a read-only view of the
 * platform verification channels (WhatsApp / Telegram) available to this
 * merchant. Credentials are platform-level now — merchants no longer enter
 * a provider or secrets here, they just toggle phone verification on. Shared by
 * the Authentication tab; each tab loads its own copy on mount, matching the
 * self-contained per-tab pattern.
 */
export function useAuthSettings() {
  const [authSettings, setAuthSettings] = useState<AuthSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // Brief "Saved" confirmation: every switch on this tab saves the moment it is
  // flipped, so without it nothing says the change took effect.
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<number | null>(null);
  const flashSaved = () => {
    setSaved(true);
    if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 2500);
  };
  useEffect(() => () => { if (savedTimer.current !== null) window.clearTimeout(savedTimer.current); }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchAuthSettings()
      .then((data) => {
        if (cancelled) return;
        setAuthSettings(data);
      })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const togglePhoneLogin = async () => {
    if (!authSettings) return;
    setSaving(true);
    // Clear any stale error so a later success doesn't leave a dead error banner.
    setError('');
    try {
      const updated = await updateAuthSettings(!authSettings.allow_phone_login);
      setAuthSettings(updated);
      flashSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  /**
   * Ask customers for a phone number at sign-up, or stop asking. Drivers
   * always give one; this only changes the customer form.
   */
  const toggleCustomerPhoneRequired = async () => {
    if (!authSettings) return;
    setSaving(true);
    setError('');
    try {
      const updated = await updateAuthSettings(
        authSettings.allow_phone_login,
        undefined,
        !authSettings.customer_phone_required,
      );
      setAuthSettings(updated);
      flashSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  /** Offer / stop offering a channel to this merchant's customers & drivers. */
  const setChannelOffered = async (channel: VerificationChannel, offered: boolean) => {
    if (!authSettings) return;
    const current = (['whatsapp', 'telegram'] as VerificationChannel[]).filter(
      (c) => authSettings.channels[c].offered,
    );
    const next = offered
      ? Array.from(new Set([...current, channel]))
      : current.filter((c) => c !== channel);
    setSaving(true);
    setError('');
    try {
      const updated = await updateAuthSettings(authSettings.allow_phone_login, next);
      setAuthSettings(updated);
      flashSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  /** Save the merchant's own (BYO) WhatsApp / Telegram credentials. */
  const saveOwnCredentials = async (input: MerchantVerificationCredentialsInput): Promise<boolean> => {
    setSaving(true);
    setError('');
    try {
      const updated = await updateMerchantVerificationCredentials(input);
      setAuthSettings(updated);
      flashSaved();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save credentials');
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    authSettings,
    loading,
    error,
    saving,
    saved,
    togglePhoneLogin,
    toggleCustomerPhoneRequired,
    setChannelOffered,
    saveOwnCredentials,
  };
}
