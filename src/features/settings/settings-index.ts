import type { Href } from 'expo-router';
import type { TFunction } from 'i18next';

type Page = { route: Href; title: string; sub: string };

/** The pages behind the rows of the settings home. `title` and `sub` are i18n keys; the icons are in SettingsScreen. */
export const PAGES = {
  profile: { route: '/me/edit', title: 'settings.profile.title', sub: 'settings.profile.sub' },
  account: { route: '/settings/account', title: 'settings.account.title', sub: 'settings.account.sub' },
  notifications: { route: '/settings/notifications', title: 'settings.notifications.title', sub: 'settings.notifications.sub' },
  appearance: { route: '/settings/appearance', title: 'settings.appearance.title', sub: 'settings.appearance.sub' },
  privacy: { route: '/settings/privacy', title: 'settings.privacy.title', sub: 'settings.privacy.sub' },
  echo: { route: '/settings/echo', title: 'settings.echo.title', sub: 'settings.echo.sub' },
  sources: { route: '/sources', title: 'sources.title', sub: 'settings.sourcesSub' },
  permissions: { route: '/settings/permissions', title: 'settings.permissions.title', sub: 'settings.permissions.sub' },
  storage: { route: '/settings/storage', title: 'settings.storage.title', sub: 'settings.storage.sub' },
  about: { route: '/settings/about', title: 'settings.about.title', sub: 'settings.about.sub' },
} as const satisfies Record<string, Page>;
export type PageId = keyof typeof PAGES;

export const SECTIONS: { title: string; pages: PageId[] }[] = [
  { title: 'settings.sections.account', pages: ['profile', 'account'] },
  { title: 'settings.sections.general', pages: ['notifications', 'appearance', 'privacy', 'echo', 'sources', 'permissions', 'storage'] },
  { title: 'settings.sections.about', pages: ['about'] },
];

/** Things inside a page that people look for by name: the search opens the page they are on (or `route`). */
const INSIDE: { page: PageId; title: string; route?: Href }[] = [
  { page: 'account', title: 'settings.account.email' },
  { page: 'account', title: 'settings.account.password' },
  { page: 'account', title: 'settings.account.others' },
  { page: 'account', title: 'settings.account.delete' },
  { page: 'notifications', title: 'settings.notifications.spots.title' },
  { page: 'notifications', title: 'settings.notifications.licenses.title' },
  { page: 'notifications', title: 'settings.notifications.seasons.title' },
  { page: 'notifications', title: 'settings.notifications.trip.title' },
  { page: 'appearance', title: 'settings.appearance.theme' },
  { page: 'appearance', title: 'settings.appearance.language' },
  { page: 'appearance', title: 'settings.appearance.temperature' },
  { page: 'privacy', title: 'settings.privacy.dm' },
  { page: 'privacy', title: 'settings.blocked.title', route: '/settings/blocked' },
  { page: 'privacy', title: 'settings.privacy.personalize' },
  { page: 'privacy', title: 'settings.privacy.location' },
  { page: 'echo', title: 'settings.echo.learn' },
  { page: 'echo', title: 'settings.echo.forget' },
  { page: 'echo', title: 'settings.echo.may' },
  { page: 'permissions', title: 'settings.permissions.location.title' },
  { page: 'permissions', title: 'settings.permissions.camera.title' },
  { page: 'permissions', title: 'settings.permissions.photos.title' },
  { page: 'storage', title: 'settings.storage.clear' },
  { page: 'about', title: 'settings.about.version' },
  { page: 'about', title: 'settings.legal.terms.title', route: '/settings/legal/terms' },
  { page: 'about', title: 'settings.legal.privacy.title', route: '/settings/legal/privacy' },
  { page: 'about', title: 'settings.credits.title', route: '/settings/credits' },
];

export type SearchHit = { key: string; title: string; page: string; route: Href; pageId: PageId };

/** Settings whose name, page or description contains what was typed, in the language the app shows. */
export function searchSettings(query: string, t: TFunction): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const pages = (Object.keys(PAGES) as PageId[]).map((id) => {
    const p = PAGES[id];
    return { key: id, title: t(p.title), page: t(p.sub), route: p.route as Href, pageId: id };
  });
  const inside = INSIDE.map((item) => {
    const p = PAGES[item.page];
    return { key: item.title, title: t(item.title), page: t(p.title), route: (item.route ?? p.route) as Href, pageId: item.page };
  });
  return [...pages, ...inside].filter((hit) => `${hit.title} ${hit.page}`.toLowerCase().includes(q));
}
