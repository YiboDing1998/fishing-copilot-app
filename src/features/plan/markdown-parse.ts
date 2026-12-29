/**
 * The safe Markdown subset the chat answers use: headings, bullet / numbered lists, paragraphs, tables, **bold** (which
 * may hold a link or italics), *italics*, [text](https://link), in-app links like [plan](#/c/<id>) and bare https links.
 * Anything else stays plain text, without its marks: no asterisk, backtick, > or --- is ever shown (owner 2026-12-27).
 */
export type Inline = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  url?: string;
  /** Where a sentence is from: a link after a finished sentence, or alone in brackets. Only a small mark is shown. */
  cite?: boolean;
};
export type Item = { inline: Inline[]; number?: string; nested?: boolean };
export type Block =
  | { type: 'heading'; level: number; inline: Inline[] }
  | { type: 'paragraph'; inline: Inline[] }
  | { type: 'list'; items: Item[] }
  | { type: 'table'; head: Inline[][]; rows: Inline[][][] };

// An address may hold brackets in pairs (WDFW: …/Soos%20Creek%20(Green%20River)/…pdf); one without a partner ends it.
const INLINE =
  /\[([^\]]+)\]\(((?:https?:\/\/|#\/)(?:[^\s()]|\([^\s()]*\))+)\)|\*\*(.+?)\*\*(?!\*)|(?<!\d)\*([^*\s](?:[^*]*[^*\s])?)\*|(https?:\/\/(?:[^\s()）]|\([^\s()）]*\))+)/g;

/** Marks without a partner are dropped (5*3 keeps its meaning), and a Chinese dash reads as a comma. */
const plain = (text: string) =>
  text
    .replace(/(\d)\s*\*\s*(?=\d)/g, '$1×')
    .replace(/\\?[*`]|__/g, '')
    .replace(/([\d日月年点时号])\s*——\s*(?=\d)/g, '$1–') // a range stays one
    .replace(/\s*——\s*/g, '，');

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const say = (part: string) => plain(part) && out.push({ text: plain(part) });
  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(INLINE); // its own position: bold text is parsed again inside this loop
  while ((m = re.exec(text))) {
    say(text.slice(last, m.index));
    if (m[1]) out.push({ text: plain(m[1]), url: m[2] });
    else if (m[3]) out.push(...parseInline(m[3]).map((part) => ({ ...part, bold: true })));
    else if (m[4]) out.push(...parseInline(m[4]).map((part) => ({ ...part, italic: true })));
    else out.push({ text: m[5].replace(/^https?:\/\/(?:www\.)?([^/?#]+).*$/, '$1'), url: m[5] });
    last = re.lastIndex;
  }
  say(text.slice(last));
  return out;
}

const LABEL = 30;
const SENTENCE_END = /[。！？.!?][”’」』）)"']*\s*$/;
const isWeb = (p?: Inline) => !!p?.url && !p.url.startsWith('#');

/**
 * A line's words as they are shown. Bold stays on a short label the line starts with; other short bold parts go into `mid`
 * (parseMarkdown keeps them only when there are few), long ones are plain. Web links after a sentence are sources.
 */
function line(text: string, mid: Inline[]): Inline[] {
  const parts = parseInline(text.trim());
  const end = parts.findIndex((p) => !p.bold);
  const lead = parts.slice(0, end < 0 ? parts.length : end);
  const label = lead.reduce((n, p) => n + p.text.length, 0) <= LABEL ? lead.length : 0;
  const out: Inline[] = parts.map(({ bold, ...p }, i) => {
    if (!bold || (i < lead.length && !label) || p.text.length > LABEL) return p;
    const kept = { ...p, bold };
    if (i >= label) mid.push(kept);
    return kept;
  });
  for (let i = 0; i < out.length; i++) {
    if (!isWeb(out[i])) continue;
    let last = i; // links with only a space between them are the sources of one sentence
    while (isWeb(out[last + 1]) || (/^\s+$/.test(out[last + 1]?.text) && isWeb(out[last + 2]))) last += isWeb(out[last + 1]) ? 1 : 2;
    const before = out[i - 1];
    const after = out[last + 1];
    const bracketed = !!before && !!after && /[（(]\s*$/.test(before.text) && /^\s*[）)]/.test(after.text);
    // A link that the words go on from ("[Freedom](…) sails daily", "[A](…)、[B](…)") is part of a sentence: its name stays.
    if (bracketed || (before && !before.url && SENTENCE_END.test(before.text) && !/^\s*[^\s。.！!？?；;）)"”]/.test(after?.text ?? ''))) {
      before.text = before.text.replace(bracketed ? /\s*[（(]\s*$/ : /\s+$/, '');
      if (bracketed) after.text = after.text.replace(/^\s*[）)]/, '');
      for (const p of out.slice(i, last + 1)) {
        if (p.url) p.cite = true;
        else p.text = '';
      }
    }
    i = last;
  }
  return out.filter((p) => p.url || p.text);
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
  const mid: Inline[] = [];
  let list: Item[] | null = null;
  let table: string[] = [];
  const flushTable = () => {
    if (!table.length) return;
    const rows = table;
    table = [];
    if (rows.length < 2 || !isRule(rows[1])) {
      rows.forEach((r) => blocks.push({ type: 'paragraph', inline: line(cells(r).join(' '), mid) }));
      return;
    }
    blocks.push({
      type: 'table',
      head: cells(rows[0]).map((c) => line(c, mid)),
      rows: rows.slice(2).map((r) => cells(r).map((c) => line(c, mid))),
    });
  };
  String(source || '')
    .split('\n')
    // a quotation, but not "> 25 mph"
    .map((row) => row.replace(/^\s*>\s?(?![\s$\d])/, ''))
    .forEach((row) => {
      if (/^\s*\|.*\|\s*$/.test(row)) {
        list = null;
        table.push(row);
        return;
      }
      flushTable();
      if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(row)) return; // a line across the page: the spacing already parts the blocks
      const item = /^(\s*)(?:[-*•·]|(\d+)[.)])\s+(.*)/.exec(row);
      if (item) {
        if (!list) {
          list = [];
          blocks.push({ type: 'list', items: list });
        }
        list.push({ inline: line(item[3], mid), ...(item[2] ? { number: item[2] } : {}), ...(item[1].length > 1 ? { nested: true } : {}) });
        return;
      }
      if (!row.trim()) return; // an empty line between two points keeps them one list
      list = null;
      const heading = /^\s*(#{1,6})\s+(.*)/.exec(row);
      const inline = line(heading ? heading[2] : row, mid);
      if (heading) blocks.push({ type: 'heading', level: heading[1].length, inline });
      else if (inline.every((p) => p.bold && !p.url)) blocks.push({ type: 'heading', level: 4, inline });
      else blocks.push({ type: 'paragraph', inline });
    });
  flushTable();
  if (mid.length > 2) mid.forEach((p) => delete p.bold); // bold everywhere points at nothing
  return blocks;
}
