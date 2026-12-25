import { dependencies } from '../../../package.json';
import licenses from './licenses.json';

describe('the open-source licenses page', () => {
  it('names every package the app ships (run `node scripts/licenses.mjs` after changing dependencies)', () => {
    expect(licenses.map((pkg) => pkg.name)).toEqual(Object.keys(dependencies).sort());
  });

  it('has a licence and a page for each', () => {
    for (const pkg of licenses) {
      expect(pkg.license).toBeTruthy();
      expect(pkg.url).toMatch(/^https:\/\//);
    }
  });
});
