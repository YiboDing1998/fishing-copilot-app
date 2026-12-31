import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import type { Reminder } from '@/services/api/echo';
import type { Watch } from '@/services/api/watches';
import { ThemeProvider } from '@/theme';
import { logFromPlan, lookBackOn } from '../log/from-plan';
import { ReminderCard, TripChoices } from './EchoCards';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('./EchoAvatar', () => ({ EchoAvatar: () => null }));
jest.mock('../log/from-plan', () => ({ logFromPlan: jest.fn(), lookBackOn: jest.fn() }));

const card = (spot: string): Reminder => ({
  id: 'r1',
  key: `trip:${spot}:2026-12-27:d1:after`,
  url: '/#/today/c1',
  created: 0,
  text: { en: { title: 'How did it go?', body: '' } },
});
const watch = (id: string, waterbody: string) => ({ id, conversation_id: 'c1', job_id: `job-${id}`, trip: { waterbody, state: 'Washington' } }) as Watch;
const show = (item: Reminder) =>
  render(<ReminderCard item={item} watches={[watch('w1', 'Green Lake'), watch('w2', 'White River')]} onDone={jest.fn()} onLookBack={jest.fn()} onOpenLink={jest.fn()} />, {
    wrapper: ThemeProvider,
  });

// The fault: the card passed on only its day, so with two waters fished that day both cards opened the newest plan's.
it.each([
  ['w1', 'Green Lake'],
  ['w2', 'White River'],
])('the after-trip card of %s logs and goes over its own water', async (spot, water) => {
  await show(card(spot));
  const outing = { date: '2026-12-27', water, state: 'Washington', job_id: `job-${spot}` };
  await fireEvent.press(screen.getByText('Log the catch'));
  expect(logFromPlan).toHaveBeenLastCalledWith('c1', outing);
  await fireEvent.press(screen.getByText('Go over the trip'));
  expect(lookBackOn).toHaveBeenLastCalledWith('c1', outing, expect.any(Function));
});

it('a card of a spot no longer followed passes on its day alone, so the angler is asked', async () => {
  await show(card('gone'));
  await fireEvent.press(screen.getByText('Log the catch'));
  expect(logFromPlan).toHaveBeenLastCalledWith('c1', { date: '2026-12-27', water: undefined, state: undefined, job_id: undefined });
});

it('uses the trip saved on the card even after the followed spot moved to another plan', async () => {
  const item = card('w1');
  const trip = { conversation_id: 'c1', plan_job_id: 'original', water: 'West River', date: '2026-12-27' };
  item.text.trip = trip;
  await show(item);
  await fireEvent.press(screen.getByText('Log the catch'));
  expect(logFromPlan).toHaveBeenLastCalledWith('c1', trip);
  await fireEvent.press(screen.getByText('Go over the trip'));
  expect(lookBackOn).toHaveBeenLastCalledWith('c1', trip, expect.any(Function));
});

it('offers both trips by water and date, sending only the selected reminder ID or a cancellation', async () => {
  const pick = jest.fn();
  const trip = { conversation_id: 'c1', date: '2026-12-27' };
  const choices = [
    { ...trip, plan_job_id: 'first', reminder_id: 'r1', water: 'Green Lake' },
    { ...trip, plan_job_id: 'second', reminder_id: 'r2', water: 'White River' },
  ];
  await render(<TripChoices choices={choices} onPick={pick} />, { wrapper: ThemeProvider });
  expect(pick).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('White River · 2026-12-27'));
  await fireEvent.press(screen.getByText('Green Lake · 2026-12-27'));
  await fireEvent.press(screen.getByText('Cancel'));
  expect(pick.mock.calls).toEqual([['r2'], ['r1'], [null]]);
});
