import { FIRST_NAMES_DE, TITLE_ADJECTIVES_DE, TITLE_ADJECTIVES_EN } from '../../engine/names';
import type { Lang, Translate, TranslateParams } from './index';

// Version 1 stores generated names verbatim. Keep the simulation's strings as
// keys, including for old saves, sequels, historic news and ledger references.
const words = new Map(Object.entries({
  Heiss: 'Scorching', Kalt: 'Frozen', Schnell: 'Fleet', Laut: 'Rowdy', Wild: 'Wild',
  Still: 'Silent', Dunkel: 'Dark', Hell: 'Radiant', Golden: 'Golden', Silber: 'Silver',
  Eiserne: 'Steel', Gluehende: 'Glowing', Verlorene: 'Lost', Verborgene: 'Hidden',
  Ewige: 'Eternal', Letzte: 'Final', Erste: 'First', Ferne: 'Distant', Nahe: 'Nearby',
  Rohe: 'Raw', Feine: 'Fine', Fette: 'Bold', Breite: 'Wide', Hohe: 'High', Tiefe: 'Sunken',
  Kleine: 'Little', Grosse: 'Giant', Neue: 'New', Alte: 'Old', Freche: 'Cheeky',
  Stolze: 'Proud', Traumende: 'Dreaming', Brennende: 'Burning', Schnittdicke: 'Uncut',
  Glatte: 'Sleek', Raue: 'Rough',
  Komet: 'Comet', Turm: 'Tower', Herz: 'Heart', Sturm: 'Storm', Schatten: 'Shadow',
  Funke: 'Spark', Nachricht: 'Message', Welle: 'Wave', Kaserne: 'Barracks',
  Werkstatt: 'Workshop', Bruecke: 'Bridge', Garten: 'Garden', Marktplatz: 'Market',
  Bahnhof: 'Station', Hotel: 'Hotel', Kapitaen: 'Captain', Kommissar: 'Inspector',
  Arzt: 'Doctor', Anwalt: 'Lawyer', Baumeister: 'Builder', Retter: 'Rescuer',
  Zechenarbeiter: 'Miner', Feuerwehrmann: 'Firefighter', Pilot: 'Pilot', Astronom: 'Astronomer',
  Detektiv: 'Detective', Erfinder: 'Inventor', Kaempferin: 'Fighter', Koenigsfamilie: 'Royal Family',
  Fabrikant: 'Industrialist', Sendebude: 'Broadcast Booth', Nachtclub: 'Nightclub',
  Autobahn: 'Motorway', Insel: 'Island', Bergketten: 'Highlands', Fluss: 'River',
  Mond: 'Moon', Stern: 'Star', Sommer: 'Summer', Winter: 'Winter', Regen: 'Rain',
  Gewitter: 'Thunderstorm', Merkur: 'Mercury', Signal: 'Signal', Antenne: 'Aerial',
  Bildschirm: 'Screen', Band: 'Tape', Aufnahme: 'Recording', Studio: 'Studio',
  Buehne: 'Stage', Kulisse: 'Backdrop', Dachboden: 'Attic',
  Muenchen: 'Munich', Koeln: 'Cologne', Hannover: 'Hanover', Nuerberg: 'Nuremberg',
  Konstanz: 'Constance', Nordsee: 'the North Sea', Ostsee: 'the Baltic', Alpen: 'the Alps',
  Harz: 'the Harz', Ruhrpott: 'the Ruhr', Lausitz: 'Lusatia', Mark: 'the March',
  Nacht: 'Night', Land: 'Land', Zeit: 'Time', Projekt: 'Project', der: 'of the', am: 'at',
  'Kanal-Titel': 'Channel Story',
}));

const adjectives = new Set([...TITLE_ADJECTIVES_DE, ...TITLE_ADJECTIVES_EN]);

export function englishTitle(source: string): string {
  // Give the reversed noun/adjective template its own natural English title.
  return source
    .replace(/^(\w+) (\w+)(?= [0-9]+$|$)/, (pair, noun, adjective) =>
      adjectives.has(adjective) ? `Codename ${adjective} ${noun}` : pair)
    .replace(/^Die /, 'The ').replace(/^Der /, 'Enter the ').replace(/^Das /, 'Inside the ')
    .replace(': Der Anfang', ' — Origins').replace(' gegen alle', ' Against the Odds')
    .replace(/^(\w+)s /, (match, name) => firstNames.has(name) ? name + '’s ' : match)
    .split(' ').map(word => words.get(word) ?? word).join(' ');
}

const firstNames = new Set(FIRST_NAMES_DE);
const labels = new Map(Object.entries({
  'Nordsee TV': 'North Sea TV', Kabelamt: 'Cable House', 'Studio Sieben': 'Studio Seven',
  'Antenne Markt': 'Market Square TV', 'Buergerkanal 3': 'Civic Channel 3', Lokalplus: 'Local Plus',
  Wellenreich: 'Wave County', Senderhoff: 'Signal Yard', 'Rund um HF': 'Radio Roundup',
  'Kistenkopf TV': 'Box Top TV', 'Dachstein TV': 'Rooftop TV', Signalwerk: 'Signal Works',
  Fernsicht: 'Far View', 'Kleinstadt KV': 'Small Town TV', Turmkante: 'Tower Edge',
  'HeiterSEEH TV': 'Sunny Strait TV', 'Der Abendsender': 'Evening Relay', LustBuehne: 'Jolly Stage',
  'Kanal Fuenf': 'Channel Five', 'Bunte Welle': 'Colour Wave', Volksfunke: 'Public Spark',
  Nachtstudio: 'Night Studio', 'Regionalsender Ost': 'Eastern Airwaves',
  'Kiosk Komet': 'Comet Corner', 'Bergmann Snacks': 'Pit Lane Snacks', 'Autohaus Weber': 'Weaver Motors',
  'Volksbank Nord': 'Northern Jetty Bank', 'Spielwelt Klett': 'Buttonboat Toys',
  'TeleKom Simpl': 'Sparrow Switchboards', 'Modekontor Falk': 'Falcon Outfitters',
  Sportfluester: 'Whistle Kit', 'Reisebuero Palm': 'Palm Passage Travel', 'Kaffee Hofer': 'Courtyard Coffee',
  'Getraenkewerk Sued': 'South Pier Soda', 'Elektra Baur': 'Spark Shed', 'Möbel Riese': 'Tall Tree Furniture',
  'Zahnpflege Brillant': 'Bright Bite Dental', 'Winterjacken Kotte': 'Flurry Coats',
  'Fernwaerme Partner': 'Neighbourhood Heat', 'Kartenhaus Reisen': 'Map Room Travel',
  'Nerdware GmbH': 'Circuit Cottage', 'Kuechenteam Lenz': 'Spring Kitchen Crew',
  Einzelhandel: 'Retail', Automobil: 'Automotive', Bank: 'Banking', Mode: 'Fashion',
  Sportwear: 'Sportswear', Reisen: 'Travel',
  Sonderbuchung: 'Adjustment', Personal: 'Staff', Senderbetrieb: 'Broadcast operations',
  Sendeausfaelle: 'Dead air', Kreditrate: 'Loan payment', Eigenproduktion: 'Production',
  Lizenzen: 'Licences', Kanalausbau: 'Channel expansion', 'Sendemast-Ausbau': 'Transmitter upgrade',
  'Satelliten-Ausrüstung': 'Satellite equipment',
}));

function englishLabel(value: string): string {
  if (value.startsWith('Lizenz · ')) return 'Licence · ' + englishTitle(value.slice(9));
  for (const [prefix, label] of Object.entries({
    Werbung: 'Advertising', Kontraktstrafe: 'Contract penalty', Senderübernahme: 'Acquisition', Kredit: 'Loan',
  })) {
    if (value.startsWith(prefix + ' ')) {
      const suffix = value.slice(prefix.length + 1);
      return label + ' · ' + (labels.get(suffix) ?? suffix);
    }
  }
  return labels.get(value) ?? value;
}

export function newsParams(lang: Lang, t: Translate, values: TranslateParams): TranslateParams {
  const params = { ...values };
  for (const [key, value] of Object.entries(values)) {
    if (typeof value !== 'string') continue;
    if (['genre', 'genreUp', 'genreDown', 'topGenre', 'bottomGenre'].includes(key)) params[key] = t('genre.' + value);
    else if (lang === 'en') params[key] = /title$/i.test(key) ? englishTitle(value) : englishLabel(value);
  }
  return params;
}

const unchanged = (value: string) => value;
export const content = {
  en: { title: englishTitle, label: englishLabel },
  de: { title: unchanged, label: unchanged },
};
