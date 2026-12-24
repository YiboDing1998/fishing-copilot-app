import { serverText } from './server-text';

jest.mock('./index', () => ({ currentLanguage: () => 'zh' }));

describe('serverText', () => {
  // The web app shows the server's English gaps and statuses in Chinese; the app showed them in English.
  it('translates known server sentences the way the web app does', () => {
    expect(serverText('No source confirmed that Coho Salmon live in this water.')).toBe('没有来源确认这片水域有 Coho Salmon。');
    expect(serverText('Closed')).toBe('禁钓');
  });
  // Entries whose Chinese is written by a function that translates the rest of the sentence too.
  it('translates sentences with a part of their own', () => {
    expect(serverText('Research failed: Sign in first.')).toBe('研究失败：请先登录。');
  });
  it('leaves other text as it is', () => {
    expect(serverText('Park in the day-use lot.')).toBe('Park in the day-use lot.');
  });
});
