// Original word banks for procedural title and station generation.
// Everything here is written from scratch for this project; no text is taken
// from Mad TV (1991), TVTower or any other existing game.
// German is the source language; ASCII-only so saves and logs stay stable.

export const TITLE_ADJECTIVES_DE: readonly string[] = [
  'Heiss', 'Kalt', 'Schnell', 'Laut', 'Wild', 'Still', 'Dunkel', 'Hell',
  'Golden', 'Silber', 'Eiserne', 'Gluehende', 'Verlorene', 'Verborgene',
  'Ewige', 'Letzte', 'Erste', 'Ferne', 'Nahe', 'Rohe', 'Feine', 'Fette',
  'Breite', 'Hohe', 'Tiefe', 'Kleine', 'Grosse', 'Neue', 'Alte', 'Freche',
  'Stolze', 'Traumende', 'Brennende', 'Schnittdicke', 'Glatte', 'Raue',
];

export const TITLE_NOUNS_DE: readonly string[] = [
  'Komet', 'Turm', 'Herz', 'Sturm', 'Schatten', 'Funke', 'Nachricht', 'Welle',
  'Kaserne', 'Werkstatt', 'Bruecke', 'Garten', 'Marktplatz', 'Bahnhof',
  'Hotel', 'Kapitaen', 'Kommissar', 'Arzt', 'Anwalt', 'Baumeister', 'Retter',
  'Zechenarbeiter', 'Feuerwehrmann', 'Pilot', 'Astronom', 'Detektiv',
  'Erfinder', 'Kaempferin', 'Koenigsfamilie', 'Fabrikant', 'Sendebude',
  'Nachtclub', 'Autobahn', 'Insel', 'Bergketten', 'Fluss', 'Mond', 'Stern',
  'Sommer', 'Winter', 'Regen', 'Gewitter', 'Merkur', 'Signal', 'Antenne',
  'Bildschirm', 'Band', 'Aufnahme', 'Studio', 'Buehne', 'Kulisse', 'Dachboden',
];

export const TITLE_SUFFIX_PATTERNS_DE: readonly string[] = [
  '{adj} {noun}',
  '{noun} {adj}',
  'Die {noun}',
  'Der {noun}',
  'Das {noun}',
  '{noun} der {noun2}',
  '{noun} am {place}',
  '{place} der {noun2}',
  '{adj} {noun}: Der Anfang',
  '{adj} {noun} II',
  '{noun} gegen alle',
  'Mission {noun}',
  'Projekt {noun}',
  '{name}s {noun}',
  '{noun} in {place}',
  'Nacht der {noun2}',
  'Land der {noun2}',
  'Zeit der {noun2}',
];

export const TITLE_PLACES_DE: readonly string[] = [
  'Hamburg', 'Berlin', 'Muenchen', 'Koeln', 'Frankfurt', 'Leipzig', 'Bremen',
  'Dresden', 'Stuttgart', 'Hannover', 'Nuerberg', 'Dortmund', 'Essen',
  'Konstanz', 'Bremen', 'Amberg', 'Wolfsburg', 'Stralsund', 'Greifswald',
  'Nordsee', 'Ostsee', 'Alpen', 'Harz', 'Ruhrpott', 'Lausitz', 'Mark',
];

export const FIRST_NAMES_DE: readonly string[] = [
  'Bodo', 'Klaas', 'Inga', 'Ute', 'Heike', 'Sven', 'Marcel', 'Nadine',
  'Torsten', 'Anke', 'Ruediger', 'Petra', 'Olaf', 'Signe', 'Malte',
  'Jette', 'Ekkehard', 'Ronny', 'Katrin', 'Hinnerk', 'Grit', 'Ulf',
  'Beate', 'Jens', 'Corinna', 'Sasso', 'Wiebke', 'Lars', 'Maren', 'Peer',
];

export const TITLE_NOUNS_EN: readonly string[] = [
  'Signal', 'Circuit', 'Harbor', 'Engine', 'Violet', 'Static', 'Orbit',
  'Canyon', 'Ledger', 'Anchor', 'Bureau', 'Foundry', 'Meridian', 'Quarry',
  'Relay', 'Sable', 'Trellis', 'Vector', 'Wharf', 'Yield', 'Cinder', 'Dapple',
];

export const TITLE_ADJECTIVES_EN: readonly string[] = [
  'Loud', 'Quiet', 'Bright', 'Heavy', 'Rust', 'Glass', 'Paper', 'Iron',
  'Slow', 'Fast', 'Deep', 'Thin', 'Late', 'Early', 'Blue', 'Red',
];

export const STATION_NAMES: readonly string[] = [
  'Nordsee TV', 'Kabelamt', 'Studio Sieben', 'Antenne Markt', 'Buergerkanal 3',
  'Lokalplus', 'Wellenreich', 'Senderhoff', 'Rund um HF', 'Kistenkopf TV',
  'Dachstein TV', 'Signalwerk', 'Fernsicht', 'Kleinstadt KV', 'Turmkante',
];

export const ADVERTISER_NAMES: readonly string[] = [
  'Bergmann Snacks', 'Autohaus Weber', 'Volksbank Nord', 'Spielwelt Klett',
  'TeleKom Simpl', 'Modekontor Falk', 'Sportfluester', 'Reisebuero Palm',
  'Kaffee Hofer', 'Getraenkewerk Sued', 'Elektra Baur', 'Möbel Riese',
  'Zahnpflege Brillant', 'Winterjacken Kotte', 'Fernwaerme Partner',
  'Kartenhaus Reisen', 'Nerdware GmbH', 'Kuechenteam Lenz',
];

export const RIVAL_NAMES: readonly string[] = [
  'HeiterSEEH TV', 'Der Abendsender', 'LustBuehne', 'Kanal Fuenf',
  'Bunte Welle', 'Volksfunke', 'Nachtstudio', 'Regionalsender Ost',
];

export const AD_CATEGORY_LABELS_DE: readonly string[] = [
  'Snacks', 'Automobil', 'Bank', 'Toys', 'Telecom', 'Mode', 'Sportwear', 'Reisen',
];