import { appRoute, reminderOf } from './echo';

describe('links from the server', () => {
  // A tapped reminder notification opened an empty spot page: its id was read as a conversation's.
  it('a reminder notification is about a card in Echo, not a page', () => {
    expect(reminderOf('/#/today/r1f2e3d')).toBe('1f2e3d');
    expect(appRoute('/#/today/r1f2e3d')).toBeNull();
  });
  it('a conversation link still opens its page', () => {
    expect(reminderOf('/#/today/9a8b7c')).toBeNull();
    expect(appRoute('/#/today/9a8b7c')).toEqual({ pathname: '/spot/[id]', id: '9a8b7c' });
    expect(appRoute('/#/c/9a8b7c')).toEqual({ pathname: '/spot/[id]', id: '9a8b7c' });
    expect(reminderOf('/#/today')).toBeNull();
  });
});
