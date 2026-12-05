import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { NotificationsTab } from './NotificationsTab';
import {
  fetchNotificationDestinations,
  fetchNotificationPreferences,
  type NotificationDestinations,
} from '../../../../services/settings';
import { defaultNotificationPreferences } from '../constants';

vi.mock('../../../../services/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/settings')>()),
  fetchNotificationPreferences: vi.fn(),
  updateNotificationPreferences: vi.fn(),
  fetchNotificationDestinations: vi.fn(),
}));

const destinations = (overrides: Partial<NotificationDestinations> = {}): NotificationDestinations => ({
  whatsapp_to: '',
  whatsapp_configured: false,
  telegram_connected: false,
  telegram_bot_username: '',
  ...overrides,
});

/** The column headers of the events table, in order. */
const columns = () => screen.getAllByRole('columnheader').map((th) => th.textContent?.trim());

beforeEach(() => {
  vi.mocked(fetchNotificationPreferences).mockReset().mockResolvedValue(defaultNotificationPreferences());
  vi.mocked(fetchNotificationDestinations).mockReset().mockResolvedValue(destinations());
});

describe('NotificationsTab — which channels can be switched', () => {
  it('offers only email and push until WhatsApp or Telegram is connected', async () => {
    render(<NotificationsTab />);

    expect(await screen.findByText('Connect WhatsApp or Telegram in the Integrations tab to add them as notification channels.')).toBeTruthy();
    expect(columns()).toEqual(['Event', 'Email', 'Push']);
  });

  it("shows the Telegram switches when the store's own bot has a linked chat", async () => {
    // No chat on Routeit's shared bot at all: the store's own bot is enough.
    vi.mocked(fetchNotificationDestinations).mockResolvedValue(destinations({ telegram_own_bot: true }));
    render(<NotificationsTab />);

    await waitFor(() => expect(columns()).toEqual(['Event', 'Email', 'Push', 'Telegram']));
    expect(screen.getByRole('switch', { name: 'Toggle Telegram Order created' })).toBeTruthy();
    expect(screen.getByText('Connect WhatsApp in the Integrations tab to add it as a notification channel.')).toBeTruthy();
  });

  it('still shows the Telegram switches for a chat linked to the shared bot', async () => {
    vi.mocked(fetchNotificationDestinations).mockResolvedValue(destinations({ telegram_connected: true }));
    render(<NotificationsTab />);

    await waitFor(() => expect(columns()).toEqual(['Event', 'Email', 'Push', 'Telegram']));
  });

  it("shows the WhatsApp switches once the store's WhatsApp account is connected, and says when no phone is saved", async () => {
    vi.mocked(fetchNotificationDestinations).mockResolvedValue(destinations({ whatsapp_configured: true, whatsapp_own_account: true }));
    render(<NotificationsTab />);

    await waitFor(() => expect(columns()).toEqual(['Event', 'Email', 'Push', 'WhatsApp']));
    expect(screen.getByText(/WhatsApp alerts have nowhere to go yet/)).toBeTruthy();
  });

  it('shows both, with nothing left to connect, when both are set up', async () => {
    vi.mocked(fetchNotificationDestinations).mockResolvedValue(destinations({
      whatsapp_configured: true,
      whatsapp_own_account: true,
      whatsapp_to: '+1 555 010 0199',
      telegram_own_bot: true,
    }));
    render(<NotificationsTab />);

    await waitFor(() => expect(columns()).toEqual(['Event', 'Email', 'Push', 'WhatsApp', 'Telegram']));
    expect(screen.queryByText(/WhatsApp alerts have nowhere to go yet/)).toBeNull();
    expect(screen.queryByText(/in the Integrations tab to add/)).toBeNull();
  });
});
