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

  it("keeps Echo's link to a plan it made tappable, also inside bold text", () => {
    expect(parseInline('打开：[Lake Cunningham 方案](#/c/d11e96a6be9c4a22)。')).toEqual([
      { text: '打开：' },
      { text: 'Lake Cunningham 方案', url: '#/c/d11e96a6be9c4a22' },
      { text: '。' },
    ]);
    expect(parseInline('**[Lake Cunningham | 12月13日](#/c/d11e)**')).toEqual([{ text: 'Lake Cunningham | 12月13日', url: '#/c/d11e', bold: true }]);
  });

  it('does not turn a javascript: link into a link', () => {
    expect(parseInline('[x](javascript:alert(1))').some((p) => p.url)).toBe(false);
  });
});
