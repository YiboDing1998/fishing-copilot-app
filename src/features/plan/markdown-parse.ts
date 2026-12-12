/**
 * The safe Markdown subset the chat answers use: headings, bullet / numbered lists, paragraphs, tables,
 * **bold** (which may hold a link), [text](https://link), in-app links like [plan](#/c/<id>) and bare https links.
 * Anything else stays plain text.
 */
export type Inline = { text: string; bold?: boolean; url?: string };
export type Block =
  | { type: 'heading'; level: number; inline: Inline[] }
  | { type: 'paragraph'; inline: Inline[] }
  | { type: 'list'; items: Inline[][] }
  | { type: 'table'; head: Inline[][]; rows: Inline[][][] };

const INLINE = /\[([^\]]+)\]\(((?:https?:\/\/|#\/)[^)\s]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s)]+)/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(INLINE); // its own position: bold text is parsed again inside this loop
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1]) out.push({ text: m[1], url: m[2] });
    else if (m[3]) out.push(...parseInline(m[3]).map((part) => ({ ...part, bold: true })));
    else out.push({ text: m[4], url: m[4] });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
const isRule = (row: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(row);

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let list: Inline[][] | null = null;
  let table: string[] = [];
  const flushTable = () => {
    if (!table.length) return;
    const rows = table;
    table = [];
    if (rows.length < 2 || !isRule(rows[1])) {
      rows.forEach((r) => blocks.push({ type: 'paragraph', inline: parseInline(r) }));
      return;
    }
    blocks.push({
      type: 'table',
      head: cells(rows[0]).map(parseInline),
      rows: rows.slice(2).map((r) => cells(r).map(parseInline)),
    });
  };
  String(source || '')
    .split('\n')
    .forEach((line) => {
      if (/^\s*\|.*\|\s*$/.test(line)) {
        list = null;
        table.push(line);
        return;
      }
      flushTable();
      const item = /^\s*(?:[-*]|\d+\.)\s+(.*)/.exec(line);
      if (item) {
        if (!list) {
          list = [];
          blocks.push({ type: 'list', items: list });
        }
        list.push(parseInline(item[1]));
        return;
      }
      list = null;
      const heading = /^(#{1,4})\s+(.*)/.exec(line);
      if (heading) {
        blocks.push({ type: 'heading', level: heading[1].length, inline: parseInline(heading[2]) });
        return;
      }
      if (line.trim()) blocks.push({ type: 'paragraph', inline: parseInline(line) });
    });
  flushTable();
  return blocks;
}
