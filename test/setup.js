// Native modules the tests touch, replaced by in-memory versions. No real network or clock tricks here:
// each spec mocks fetch itself.
jest.mock('expo-sqlite/kv-store', () => {
  const mockStore = new Map();
  return {
    __esModule: true,
    default: {
      getItemSync: (k) => (mockStore.has(k) ? mockStore.get(k) : null),
      setItemSync: (k, v) => mockStore.set(k, v),
      removeItemSync: (k) => mockStore.delete(k),
    },
  };
});
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));
