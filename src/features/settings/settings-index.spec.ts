import i18n from '@/i18n';
import { searchSettings } from './settings-index';

describe('settings search', () => {
  it('finds "change password", which is inside Account & security', () => {
    const hits = searchSettings('password', i18n.getFixedT('en'));
    expect(hits).toContainEqual(expect.objectContaining({ title: 'Change password', page: 'Account & security', route: '/settings/account' }));
  });

  it('finds it in Chinese too', () => {
    const hits = searchSettings('密码', i18n.getFixedT('zh'));
    expect(hits).toContainEqual(expect.objectContaining({ title: '修改密码', route: '/settings/account' }));
  });

  it('opens the page itself for something that has its own page', () => {
    expect(searchSettings('blocked', i18n.getFixedT('en'))).toContainEqual(expect.objectContaining({ route: '/settings/blocked' }));
  });

  it("offers nothing of Echo: its memory and the AI's settings open from Me, not from here", () => {
    expect(searchSettings('Echo', i18n.getFixedT('en'))).toEqual([]);
    expect(searchSettings('memory', i18n.getFixedT('en'))).toEqual([]);
    expect(searchSettings('记忆', i18n.getFixedT('zh'))).toEqual([]);
    expect(searchSettings('信息来源', i18n.getFixedT('zh'))).toEqual([]);
  });

  it('finds nothing for an empty search', () => {
    expect(searchSettings('  ', i18n.getFixedT('en'))).toEqual([]);
  });
});
