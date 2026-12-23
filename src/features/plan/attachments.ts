/**
 * Things the angler attaches to a chat message. The research endpoint takes text only, so each one travels as a line
 * at the end of the message that Echo can read ("📎 Plan: Lake Washington · yellow perch #/c/ab12") and the chat shows
 * as a card. Once the server takes attachments as fields, send those and keep splitAttachments for old messages.
 */
export type Attachment = {
  key: string;
  kind: 'photo' | 'plan' | 'gear' | 'post' | 'place';
  title: string;
  detail?: string;
  /** The app link of a plan or a post ("#/c/<id>", "#/p/<id>"). */
  link?: string;
  /** A picture for the composer, on the phone or the server; it is not part of the message. */
  image?: string;
  /** Still being read (a photo). */
  busy?: boolean;
};

const MARK = '📎 ';
// One line each: a title with a line break would otherwise end the attachment early.
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

export function withAttachments(text: string, items: Attachment[], label: (kind: Attachment['kind']) => string): string {
  const lines = items.map((a) => MARK + flat([`${label(a.kind)}: ${[a.title, a.detail].filter(Boolean).join(' · ')}`, a.link].filter(Boolean).join(' ')));
  return [text.trim(), lines.join('\n')].filter(Boolean).join('\n\n');
}

export function splitAttachments(message: string): { text: string; items: { label: string; link?: string }[] } {
  const lines = message.split('\n');
  return {
    text: lines
      .filter((l) => !l.startsWith(MARK))
      .join('\n')
      .trim(),
    items: lines
      .filter((l) => l.startsWith(MARK))
      .map((l) => {
        const [, label, link] = l.slice(MARK.length).match(/^(.*?)(?: (#\/[cp]\/[^\s/]+))?$/) ?? [];
        return { label: label ?? '', link };
      }),
  };
}
