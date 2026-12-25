import { chatSteps } from './chat-steps';

const at = (stage: string, message = '') => ({ stage, message });
const START = [at('intake', 'Understanding your request'), at('intake', 'Thinking')];
const lines = (events: ReturnType<typeof at>[]) => chatSteps(events).map((s) => `${s.done ? '✓' : '…'} ${s.key} ${s.detail}`.trim());

describe('chatSteps', () => {
  it('shows only the thinking line while the server reports no steps', () => {
    expect(lines(START)).toEqual(['✓ understand', '… think']);
  });

  it('ticks a step only when that step ends, also when several run side by side', () => {
    const both = [...START, at('echo.rules', 'Green Lake'), at('echo.reports', 'Green Lake')];
    expect(lines([...both, at('echo.reports.done', 'Green Lake')])).toEqual(['✓ understand', '… rules Green Lake', '✓ reports Green Lake']);
    expect(lines([...both, at('echo.reports.done', 'Green Lake'), at('echo.rules.done', 'Green Lake')]).pop()).toBe('… think');
  });

  it('shows what a web search looked for once it has ended', () => {
    expect(lines([...START, at('echo.web_search')])).toEqual(['✓ understand', '… web_search']);
    expect(lines([...START, at('echo.web_search'), at('echo.web_search.done', 'coho report')])).toEqual([
      '✓ understand',
      '✓ web_search coho report',
      '… think',
    ]);
  });

  it('leaves out the plan stages and a step it does not know', () => {
    expect(lines([...START, at('regulation', 'Official source: x'), at('echo.new_thing', 'x')])).toEqual(['✓ understand', '… think']);
  });
});
