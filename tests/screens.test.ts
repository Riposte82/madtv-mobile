import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GameStore } from '../src/app/gameStore';
import { translate } from '../src/ui/i18n';
import type { Lang, TranslateParams } from '../src/ui/i18n';
import { MarketScreen } from '../src/ui/screens/MarketScreen';
import { AdsScreen } from '../src/ui/screens/AdsScreen';
import { FinanceScreen } from '../src/ui/screens/FinanceScreen';
import { ScheduleScreen } from '../src/ui/screens/ScheduleScreen';
import { RoomView } from '../src/ui/tower/RoomView';
import { buildTowerModel } from '../src/ui/tower/towerModel';

let store: GameStore;
let lang: Lang;
vi.mock('../src/app/GameProvider', () => ({
  useGame: () => ({
    store, state: store.state, lang,
    t: (key: string, params?: TranslateParams) => translate(lang, key, params),
  }),
}));

describe.each(['de', 'en'] as const)('rendered screens in %s', (locale) => {
  it('renders actual bookings, forecast, settlement and the ledger', () => {
    lang = locale;
    store = new GameStore('screen');
    const station = store.state.stations[0]!;
    const market = renderToStaticMarkup(createElement(MarketScreen, { station, target: null, onPlan: vi.fn() }));
    expect(market).toContain(translate(lang, 'market.filter.films'));
    expect(market.match(/data-testid="market-title"/g)).toHaveLength(12);
    expect(market).not.toContain(translate(lang, 'licence.flat'));
    store.dispatch({ type: 'fillSchedule', stationId: 0 });
    const offers = renderToStaticMarkup(createElement(AdsScreen));
    expect(offers).toContain(locale === 'en' ? 'Comet Corner' : 'Kiosk Komet');
    expect(offers).toContain('950');
    store.dispatch({ type: 'signContract', offerId: 1 });
    const schedule = () => renderToStaticMarkup(createElement(ScheduleScreen, {
      station, placing: null, navigate: vi.fn(), onPick: vi.fn(), onStation: vi.fn(), onPlaced: vi.fn(),
    }));
    expect(schedule()).toContain('data-ads="1"');
    store.finishDay();
    expect(schedule()).toContain('data-testid="last-result"');
    const ledger = renderToStaticMarkup(createElement(FinanceScreen));
    expect(ledger).toContain(locale === 'en' ? 'Comet Corner' : 'Kiosk Komet');
    expect(ledger).toContain(translate(lang, 'finance.revenue'));
  });

  it('connects each accessible interior to an actual department with inline art', () => {
    lang = locale;
    store = new GameStore('rooms');
    const station = store.state.stations[0]!;
    for (const floor of buildTowerModel(station).floors.filter((f) => f.owned && f.walkable)) {
      const room = renderToStaticMarkup(createElement(RoomView, { floor, onExit: vi.fn(), navigate: vi.fn() }));
      expect(room).toContain('room-go-');
      expect(room).toContain('<svg');
      expect(room).not.toContain('<img');
    }
  });
});
