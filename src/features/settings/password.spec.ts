import { newPasswordProblem } from './password';

describe('a new password is checked before it is sent', () => {
  it('refuses one shorter than the server accepts', () => {
    expect(newPasswordProblem('old-password', 'short', 'short')).toBe('tooShort');
  });

  it('refuses when the two entries differ, so a typo cannot lock the account', () => {
    expect(newPasswordProblem('old-password', 'new-password-1', 'new-password-2')).toBe('mismatch');
  });

  it('refuses the current password again', () => {
    expect(newPasswordProblem('same-password', 'same-password', 'same-password')).toBe('same');
  });

  it('lets a good one through', () => {
    expect(newPasswordProblem('old-password', 'new-password', 'new-password')).toBeNull();
  });
});
