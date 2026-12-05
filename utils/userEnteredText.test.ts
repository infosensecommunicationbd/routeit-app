import { describe, expect, it } from 'vitest';
import { rememberUserEnteredText, splitUserEnteredText } from './userEnteredText';

/** The text as the sentence-case pass would leave it: remembered spans kept, the rest lowercased. */
const kept = (text: string): string[] =>
  (splitUserEnteredText(text) ?? []).filter((span) => span.userEntered).map((span) => span.text);

describe('rememberUserEnteredText', () => {
  it('remembers names by their field', () => {
    rememberUserEnteredText({ data: { customer: { first_name: 'Priya', name: 'Priya Nair' } } });
    expect(kept('Order for Priya Nair')).toEqual(['Priya Nair']);
  });

  it('remembers what a person wrote in chats and tickets, and who wrote it', () => {
    rememberUserEnteredText({
      data: {
        ticket: { subject: 'CQ driver was late', messages: [{ author: 'Olivia Owner', content: 'CQ owner reply' }] },
      },
    });
    expect(kept('CQ driver was late')).toEqual(['CQ driver was late']);
    expect(kept('Olivia Owner')).toEqual(['Olivia Owner']);
    expect(kept('CQ owner reply')).toEqual(['CQ owner reply']);
  });

  it('remembers the label of a saved address, but not any other label', () => {
    rememberUserEnteredText({ data: [{ label: 'CQ Home', street: '1 Times Square', city: 'New York' }] });
    rememberUserEnteredText({ data: { status: { label: 'In Transit Today' } } });
    expect(kept('CQ Home (default)')).toEqual(['CQ Home']);
    expect(splitUserEnteredText('In Transit Today')).toBeNull();
  });

  it('keeps notification and activity sentences as the server wrote them', () => {
    rememberUserEnteredText({
      data: [
        { title: 'New order #mdd-0001', body: 'Placed by M2 Import Three.', read_at: null },
        { type: 'delivery', title: 'Delivery to Casey Nguyen', description: 'Order #mdd-0003' },
      ],
    });
    expect(kept('Placed by M2 Import Three.')).toEqual(['Placed by M2 Import Three.']);
    expect(kept('Delivery to Casey Nguyen')).toEqual(['Delivery to Casey Nguyen']);
  });

  it('leaves ordinary titles to the pass', () => {
    rememberUserEnteredText({ data: { title: 'Route Optimization Suite', price: 10 } });
    expect(splitUserEnteredText('Route Optimization Suite')).toBeNull();
  });
});
