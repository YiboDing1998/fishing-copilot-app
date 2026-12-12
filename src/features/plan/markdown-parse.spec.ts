import { parseInline, parseMarkdown } from './markdown-parse';

describe('chat answer formatting', () => {
  it('keeps links and bold text clickable and highlighted', () => {
    expect(parseInline('See **WDFW** at [rules](https://wdfw.wa.gov/x).')).toEqual([
      { text: 'See ' },
      { text: 'WDFW', bold: true },
      { text: ' at ' },
      { text: 'rules', url: 'https://wdfw.wa.gov/x' },
      { text: '.' },
    ]);
  });

  it('shows a table from the answer as a table', () => {
    const blocks = parseMarkdown('| Day | Wind |\n|---|---|\n| Sat | 5 mph |');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ type: 'table', rows: [[[{ text: 'Sat' }], [{ text: '5 mph' }]]] });
  });

  it('does not turn a javascript: link into a link', () => {
    expect(parseInline('[x](javascript:alert(1))').some((p) => p.url)).toBe(false);
  });
});
