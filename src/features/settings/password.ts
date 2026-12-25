export const PASSWORD_MIN = 8; // the server's rule at sign-up and for a new password (copilot/web.py)

/** What is wrong with a new password before it is sent, as a key under settings.account, or null when it can go. */
export function newPasswordProblem(current: string, next: string, again: string): 'tooShort' | 'mismatch' | 'same' | null {
  if (next.length < PASSWORD_MIN) return 'tooShort';
  if (next !== again) return 'mismatch';
  if (next === current) return 'same';
  return null;
}
