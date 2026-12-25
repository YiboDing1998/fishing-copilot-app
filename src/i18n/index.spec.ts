import { currentLanguage, languagePreference, setLanguage } from './index';

// The test phone is set to English (test/setup.js).
describe('the app language', () => {
  it('follows the phone until one is chosen', () => {
    expect(languagePreference()).toBe('system');
    expect(currentLanguage()).toBe('en');
  });

  it('keeps a chosen language', () => {
    setLanguage('zh');
    expect(languagePreference()).toBe('zh');
    expect(currentLanguage()).toBe('zh');
  });

  it('goes back to the phone’s language when "follow the phone" is chosen again', () => {
    setLanguage('zh');
    setLanguage('system');
    expect(languagePreference()).toBe('system');
    expect(currentLanguage()).toBe('en');
  });
});
