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

  it('never shows an asterisk: italics inside bold, and marks without a partner', () => {
    expect(parseInline('**White seabass（*Atractoscion nobilis*）是石首鱼**')).toEqual([
      { text: 'White seabass（', bold: true },
      { text: 'Atractoscion nobilis', italic: true, bold: true },
      { text: '）是石首鱼', bold: true },
    ]);
    const shown = JSON.stringify(parseMarkdown('**开头没有结尾\n\n---\n\n***\n\n- 一条 **没配对\n\n5*3 磅，*半个'));
    expect(shown).not.toMatch(/\*|---/);
    expect(shown).toContain('5×3 磅');
  });

  it('shows a source after a sentence as a mark, and keeps the words of a link inside one', () => {
    const [cited] = parseMarkdown('超过 60 磅的很少见到。[CDFW](https://wildlife.ca.gov/a)');
    expect(cited).toMatchObject({ inline: [{ text: '超过 60 磅的很少见到。' }, { text: 'CDFW', cite: true }] });
    const [two] = parseMarkdown('下巴没有须。[CDFW](https://a.gov) [ADW](https://b.org)');
    expect(two).toMatchObject({ inline: [{ text: '下巴没有须。' }, { cite: true }, { cite: true }] });
    const [inside] = parseMarkdown('出发前看 [CDFW 官网](https://wildlife.ca.gov)，会写临时关闭。');
    expect(inside).toMatchObject({ inline: [{ text: '出发前看 ' }, { text: 'CDFW 官网' }, { text: '，会写临时关闭。' }] });
    expect(JSON.stringify(inside)).not.toContain('cite');
  });

  it('keeps the names of boats and pages that are part of the words', () => {
    const names = (text: string) => JSON.stringify(parseMarkdown(text));
    expect(names('坐船去。[Redondo Special](https://a.com)、[Monte Carlo](https://b.com) 都有半日班')).not.toContain('cite');
    expect(names('坐船去。[Freedom](https://a.com) 每天开船。')).not.toContain('cite');
    expect(names('CDFW：[法规](https://a.gov) · [执照](https://b.gov) · [紧急规则](https://c.gov)')).not.toContain('cite');
  });

  it('keeps the meaning of ranges and of "more than"', () => {
    expect(parseMarkdown('6月1日——6月30日开放')).toMatchObject([{ inline: [{ text: '6月1日–6月30日开放' }] }]);
    expect(parseMarkdown('> 25 mph 不要出海')).toMatchObject([{ inline: [{ text: '> 25 mph 不要出海' }] }]);
  });

  it('keeps one or two bold warnings, and none when bold is everywhere', () => {
    expect(JSON.stringify(parseMarkdown('这条今天**不能留**，要放回去。[1](https://a.gov)'))).toContain('"text":"不能留","bold":true');
    expect(JSON.stringify(parseMarkdown('有**一**，有**二**，有**三**。'))).not.toContain('bold');
  });

  it('keeps the numbers of steps, also with empty lines between them', () => {
    expect(parseMarkdown('1. 量尺寸\n\n2. 拍照')).toMatchObject([{ type: 'list', items: [{ number: '1' }, { number: '2' }] }]);
  });

  it('takes an address with brackets in it whole, and shows none of it', () => {
    const url = 'https://wdfw.wa.gov/ESA%20Requirements/Soos%20Creek%20(Green%20River)/Green%20River%20NOAA%20Biological%20Opinion.pdf';
    const shown = [{ type: 'list', items: [{ inline: [{ text: 'It is unclear if they spawn.' }, { url, cite: true }] }] }];
    expect(parseMarkdown(`- It is unclear if they spawn. (${url})`)).toMatchObject(shown);
    expect(parseMarkdown(`- It is unclear if they spawn. [NOAA](${url})`)).toMatchObject(shown);
    const [creek] = parseMarkdown(`- Crisp Creek (Keta Creek)（${url}）`);
    expect(creek).toMatchObject({ items: [{ inline: [{ text: 'Crisp Creek (Keta Creek)' }, { url, cite: true }] }] });
    expect(JSON.stringify(creek).match(/Biological/g)).toHaveLength(1); // only in the address, never in the words
  });
});
