import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ResetPasswordCard from './ResetPasswordCard';

// Temporary-password completion: the driver edit page's Reset password
// card gains a re-issue action for drivers who never activated. The card
// is controlled — the page owns the API call — so these tests pin the
// card's contract: the action fires the callback, a successful re-issue
// renders the show-once panel (password + copy + the one-time warning),
// and the API's claimed-account refusal renders as an error.
const baseProps = {
  newPassword: '',
  newPasswordConfirm: '',
  isSendingResetEmail: false,
  resetEmailFeedback: null,
  driverHasEmail: true,
  onNewPasswordChange: () => {},
  onNewPasswordConfirmChange: () => {},
  onSendResetEmail: () => {},
};

describe('ResetPasswordCard — temporary password re-issue', () => {
  it('fires the re-issue callback from the Re-issue button', () => {
    const onReissue = vi.fn();
    render(
      <ResetPasswordCard
        {...baseProps}
        isTempPassword
        tempPasswordExpiresAt="2026-11-27T12:00:00.000Z"
        onReissueTemporaryPassword={onReissue}
      />,
    );

    expect(screen.getByText(/still using a temporary password/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /re-issue temporary password/i }));
    expect(onReissue).toHaveBeenCalledTimes(1);
  });

  it('hides the re-issue section entirely when no handler is wired', () => {
    render(<ResetPasswordCard {...baseProps} />);
    expect(screen.queryByRole('button', { name: /re-issue temporary password/i })).toBeNull();
  });

  it('shows the issued password once, with copy and the handover warning', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <ResetPasswordCard
        {...baseProps}
        isTempPassword
        onReissueTemporaryPassword={() => {}}
        reissuedTemporaryPassword={{ password: 'Temp1234', expiresAt: '2026-11-27T12:00:00.000Z' }}
      />,
    );

    expect(screen.getByTestId('temporary-password-panel')).toBeTruthy();
    expect(screen.getByText('Temp1234')).toBeTruthy();
    expect(screen.getByText(/Expires in 72 hours/)).toBeTruthy();
    expect(screen.getByText(/won't be shown again — give it to the driver now/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith('Temp1234');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy());
  });

  it("renders the API's claimed-account refusal as an error", () => {
    render(
      <ResetPasswordCard
        {...baseProps}
        onReissueTemporaryPassword={() => {}}
        reissueError={'This driver already has their own Routeit password, so it can only be changed by them. Use "Send reset email" instead.'}
      />,
    );

    expect(screen.getByText(/already has their own Routeit password/)).toBeTruthy();
    expect(screen.queryByTestId('temporary-password-panel')).toBeNull();
  });

  it('disables the button while a re-issue is in flight', () => {
    render(
      <ResetPasswordCard
        {...baseProps}
        isTempPassword
        isReissuingTemporaryPassword
        onReissueTemporaryPassword={() => {}}
      />,
    );

    const button = screen.getByRole('button', { name: /re-issuing/i });
    expect(button.hasAttribute('disabled')).toBe(true);
  });
});
