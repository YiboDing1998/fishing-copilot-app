/** On web the session cookie is httpOnly: only the server's sign-out can remove it. */
export function clearSessionCookie(): Promise<void> {
  return Promise.resolve();
}
