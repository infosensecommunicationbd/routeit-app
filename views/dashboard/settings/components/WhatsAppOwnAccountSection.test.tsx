import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import WhatsAppOwnAccountSection from './WhatsAppOwnAccountSection';
import {
  checkWhatsAppAccount,
  connectWhatsAppAccount,
  createWhatsAppTemplates,
  fetchWhatsAppAccount,
  type WhatsAppAccountStatus,
} from '../../../../services/whatsappAccount';
import { can } from '../../../../services/team';

vi.mock('../../../../services/whatsappAccount', () => ({
  fetchWhatsAppAccount: vi.fn(),
  connectWhatsAppAccount: vi.fn(),
  checkWhatsAppAccount: vi.fn(),
  saveWhatsAppTemplates: vi.fn(),
  createWhatsAppTemplates: vi.fn(),
  sendWhatsAppTest: vi.fn(),
  disconnectWhatsAppAccount: vi.fn(),
}));
vi.mock('../../../../services/team', () => ({ can: vi.fn() }));

const ALERTS: Array<[string, string, string]> = [
  ['order_created', 'Order created', 'routeit_order_created'],
  ['order_status_changed', 'Order status changed', 'routeit_order_status'],
];

const status = (overrides: Partial<WhatsAppAccountStatus> = {}): WhatsAppAccountStatus => ({
  connected: false,
  display_phone_number: null,
  verified_name: null,
  phone_number_id: null,
  language: 'en',
  templates: ALERTS.map(([event, label, template]) => ({ event, label, template })),
  ...overrides,
});

const connected = (overrides: Partial<WhatsAppAccountStatus> = {}) =>
  status({ connected: true, display_phone_number: '+1 555-010-0100', verified_name: 'Corner Store', phone_number_id: '700800900', ...overrides });

const report = (states: Record<string, string>, canSend = 'available', problems: string[] = []) => ({
  can_send: canSend,
  problems,
  templates: ALERTS.map(([event, label, template]) => ({ event, label, template, state: states[event] as never, detail: null })),
});

const answer = (next: WhatsAppAccountStatus, message = '') => ({ status: next, message });

beforeEach(() => {
  vi.mocked(can).mockReset().mockReturnValue(true);
  vi.mocked(fetchWhatsAppAccount).mockReset().mockResolvedValue(answer(status()));
  vi.mocked(checkWhatsAppAccount).mockReset();
  vi.mocked(connectWhatsAppAccount).mockReset();
  vi.mocked(createWhatsAppTemplates).mockReset();
});

describe('WhatsAppOwnAccountSection — not connected', () => {
  it('writes out the steps to take with Meta, and asks for the token and the phone number ID', async () => {
    render(<WhatsAppOwnAccountSection />);

    expect(await screen.findByText('Your WhatsApp Business number')).toBeTruthy();
    expect(screen.getByText('Before you start, have these ready')).toBeTruthy();
    expect(screen.getByText(/create a Meta Business/)).toBeTruthy();
    expect(screen.getByText(/Press Create missing templates/)).toBeTruthy();
    expect(screen.getByLabelText(/Access token/)).toBeTruthy();
    expect(screen.getByLabelText(/Phone number ID/)).toBeTruthy();
    // Nothing is asked of Meta until an account is connected.
    expect(checkWhatsAppAccount).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Hide the steps' }));
    expect(screen.queryByText(/create a Meta Business/)).toBeNull();
    expect(screen.queryByText('Before you start, have these ready')).toBeNull();
  });

  it('connects, tells the parent, and asks Meta how the account stands', async () => {
    const onChange = vi.fn();
    vi.mocked(connectWhatsAppAccount).mockResolvedValue(answer(connected(), 'WhatsApp account connected'));
    vi.mocked(checkWhatsAppAccount).mockResolvedValue(answer(connected({ report: report({ order_created: 'missing', order_status_changed: 'missing' }) })));
    render(<WhatsAppOwnAccountSection onChange={onChange} />);

    fireEvent.change(await screen.findByLabelText(/Access token/), { target: { value: 'EAAtoken' } });
    // Only digits are a phone number ID.
    fireEvent.change(screen.getByLabelText(/Phone number ID/), { target: { value: '700-800-900' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));

    await waitFor(() => expect(connectWhatsAppAccount).toHaveBeenCalledWith('EAAtoken', '700800900'));
    expect(await screen.findByText(/Connected as \+1 555-010-0100 \(Corner Store\)/)).toBeTruthy();
    expect(onChange).toHaveBeenCalled();
    // Missing templates: the button that writes them is offered.
    expect(await screen.findByRole('button', { name: 'Create missing templates' })).toBeTruthy();
    expect(screen.getAllByText('Not on your account')).toHaveLength(2);
  });

  it('only tells a team member without the permission to ask the owner', async () => {
    vi.mocked(can).mockReturnValue(false);
    render(<WhatsAppOwnAccountSection />);

    expect(await screen.findByText('Ask the account owner to connect it.')).toBeTruthy();
    expect(screen.queryByLabelText(/Access token/)).toBeNull();
  });
});

describe('WhatsAppOwnAccountSection — connected', () => {
  it('shows what Meta says is wrong and where each template stands as soon as it opens', async () => {
    vi.mocked(fetchWhatsAppAccount).mockResolvedValue(answer(connected()));
    vi.mocked(checkWhatsAppAccount).mockResolvedValue(answer(connected({
      report: report(
        { order_created: 'approved', order_status_changed: 'pending' },
        'blocked',
        ['There is an error with the payment method. Please add a new payment method to the account.'],
      ),
    })));
    render(<WhatsAppOwnAccountSection />);

    expect(await screen.findByText('Meta is not letting this account send messages right now.')).toBeTruthy();
    expect(screen.getByText(/error with the payment method/)).toBeTruthy();
    expect(screen.getByText('Approved')).toBeTruthy();
    expect(screen.getByText('Waiting for Meta')).toBeTruthy();
    // Nothing is missing, so nothing is offered to be created.
    expect(screen.queryByRole('button', { name: 'Create missing templates' })).toBeNull();
  });

  it('says why straight away when Meta no longer accepts the account', async () => {
    vi.mocked(fetchWhatsAppAccount).mockResolvedValue(answer(connected()));
    vi.mocked(checkWhatsAppAccount).mockRejectedValue(new Error('Meta did not accept the access token. Create a permanent one for a system user and paste it again'));
    render(<WhatsAppOwnAccountSection />);

    expect(await screen.findByText(/Meta did not accept the access token/)).toBeTruthy();
    // The account is still shown, so it can be disconnected and connected again.
    expect(screen.getByText(/Connected as/)).toBeTruthy();
  });

  it("shows what it costs with a link to Meta's own prices, whether or not an account is connected", async () => {
    render(<WhatsAppOwnAccountSection />);

    expect(await screen.findByText('What it costs')).toBeTruthy();
    const link = screen.getByRole('link', { name: "See Meta's current prices" }) as HTMLAnchorElement;
    expect(link.href).toBe('https://business.whatsapp.com/products/platform-pricing');
    expect(link.target).toBe('_blank');
  });

  it('treats a renamed template as not checked until it is saved', async () => {
    vi.mocked(fetchWhatsAppAccount).mockResolvedValue(answer(connected()));
    vi.mocked(checkWhatsAppAccount).mockResolvedValue(answer(connected({
      report: report({ order_created: 'approved', order_status_changed: 'approved' }),
    })));
    render(<WhatsAppOwnAccountSection />);
    await screen.findAllByText('Approved');

    // Meta's names are lowercase letters, digits and underscores.
    fireEvent.change(screen.getByLabelText('Order created'), { target: { value: 'Routeit Order-Created V2' } });

    expect((screen.getByLabelText('Order created') as HTMLInputElement).value).toBe('routeitordercreatedv2');
    expect(screen.getByText('Not checked')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save names' })).toBeTruthy();
  });
});
