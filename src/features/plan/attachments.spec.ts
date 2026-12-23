import { splitAttachments, withAttachments } from './attachments';

const label = (k: string) => k.toUpperCase();

describe('attachments in a chat message', () => {
  it('come back as cards that open the plan or post, apart from what the angler typed', () => {
    const message = withAttachments(
      'Which one is better?\nSaturday',
      [
        { key: 'a', kind: 'plan', title: 'Lake Washington', detail: 'Dec 13', link: '#/c/ab12' },
        { key: 'b', kind: 'gear', title: 'Shimano Stradic' },
      ],
      label,
    );
    expect(splitAttachments(message)).toEqual({
      text: 'Which one is better?\nSaturday',
      items: [
        { label: 'PLAN: Lake Washington · Dec 13', link: '#/c/ab12' },
        { label: 'GEAR: Shimano Stradic', link: undefined },
      ],
    });
  });

  it('keeps a title with line breaks on one card instead of spilling into the message', () => {
    const message = withAttachments('', [{ key: 'a', kind: 'post', title: 'Green River\ncoho', link: '#/p/7' }], label);
    expect(splitAttachments(message)).toEqual({ text: '', items: [{ label: 'POST: Green River coho', link: '#/p/7' }] });
  });
});
