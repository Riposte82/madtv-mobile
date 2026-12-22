import { describe, expect, it } from 'vitest';
import { createCatalogue } from '../src/engine/catalog';
import {
  ADVERTISER_NAMES, RIVAL_NAMES, STATION_NAMES, TITLE_ADJECTIVES_DE, TITLE_NOUNS_DE,
} from '../src/engine/names';
import { formatDateShort, translate } from '../src/ui/i18n';
import { content, newsParams } from '../src/ui/i18n/content';

describe('localising the stored catalogue', () => {
  it('covers the generator word banks, including hybrid titles and sequels', () => {
    const shared = new Set(['Wild', 'Golden', 'Hotel', 'Pilot', 'Winter', 'Signal', 'Studio']);
    for (const word of [...TITLE_ADJECTIVES_DE, ...TITLE_NOUNS_DE]) {
      if (!shared.has(word)) expect(content.en.title(word), word).not.toBe(word);
    }
    expect(content.en.title('Freche Antenne: Der Anfang 2')).toBe('Cheeky Aerial — Origins 2');
    expect(content.en.title('Welle Silber 3')).toBe('Codename Silver Wave 3');
    expect(content.en.title('Ingas Relay')).toBe('Inga’s Relay');
    expect(content.en.title('Sturm am Nordsee')).toBe('Storm at the North Sea');
    expect(content.en.title('Projekt Bildschirm')).toBe('Project Screen');
    expect(content.en.title('Nacht der Static')).toBe('Night of the Static');
    expect(content.en.title('Kanal-Titel 701')).toBe('Channel Story 701');
    expect(formatDateShort(32, 'en')).toBe('1 Feb 91');
  });

  it('can switch a full generated library back without changing its stored content', () => {
    const { catalogue } = createCatalogue(7103);
    const saved = JSON.stringify(catalogue);
    const titles = catalogue.map(p => p.title);
    const english = titles.map(content.en.title);
    expect(english).not.toEqual(titles);
    expect(english.join(' ')).not.toMatch(/\b(Die|Der|Das|der|am|gegen|alle|Nacht|Anfang|Zeit|Projekt|Muenchen|Koeln)\b/);
    expect(titles.map(content.de.title)).toEqual(titles);
    expect(JSON.stringify(catalogue)).toBe(saved);
  });

  it('covers the opening campaign, stations, advertiser names and ledger references', () => {
    for (const name of [...STATION_NAMES, ...RIVAL_NAMES, ...ADVERTISER_NAMES, 'Kiosk Komet']) {
      expect(content.en.label(name), name).not.toBe(name);
      expect(content.de.label(name)).toBe(name);
    }
    expect(content.en.label('Werbung Kiosk Komet')).toBe('Advertising · Comet Corner');
    expect(content.en.label('Lizenz · Der Turm')).toBe('Licence · Enter the Tower');
    expect(content.en.label('Senderübernahme Kanal Fuenf')).toBe('Acquisition · Channel Five');
    expect(content.en.label('Unknown legacy label')).toBe('Unknown legacy label');
  });

  it('renders event and annual review parameters without mutating historic news', () => {
    const raw = Object.freeze({ topGenre: 'serie', bottomGenre: 'scifi', winnerTitle: 'Die Insel',
      loserTitle: 'Band gegen alle', station: 'Kabelamt', advertiser: 'Kiosk Komet', count: 6 });
    expect(newsParams('en', key => translate('en', key), raw)).toEqual({
      topGenre: 'Series', bottomGenre: 'Sci-Fi', winnerTitle: 'The Island',
      loserTitle: 'Tape Against the Odds', station: 'Cable House', advertiser: 'Comet Corner', count: 6 });
    expect(newsParams('de', key => translate('de', key), raw).winnerTitle).toBe('Die Insel');
  });
});
