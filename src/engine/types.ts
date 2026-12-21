export type Genre =
  | 'serie'
  | 'comedy'
  | 'action'
  | 'drama'
  | 'thriller'
  | 'scifi'
  | 'horror'
  | 'documentary'
  | 'news'
  | 'sports'
  | 'kids'
  | 'cartoon'
  | 'music'
  | 'talk'
  | 'game'
  | 'soap'
  | 'show';

export type SegmentId =
  | 'children'
  | 'teens'
  | 'youngAdults'
  | 'families'
  | 'workers'
  | 'seniors'
  | 'sportsFans'
  | 'cultureFans';

export type DaypartId = 'morning' | 'daytime' | 'primetime' | 'lateNight';

export type AgeRating = 'all' | '6plus' | '12plus' | '16plus';

export type LicenceType = 'free' | 'flat' | 'perBroadcast' | 'revenueShare';

export type LicenceScope = 'once' | 'year' | 'open';

export type RivalStyle = 'aggressor' | 'specialist' | 'builder';

export type ProductionTier = 'low' | 'mid' | 'high';

export interface RngBox {
  state: number;
}

export interface SegmentDef {
  id: SegmentId;
  labelDe: string;
  weight: number;
}

export interface DaypartDef {
  id: DaypartId;
  labelDe: string;
  firstCell: number;
  cellCount: number;
  audienceFactor: number;
}

export interface GenreAffinity {
  genre: Genre;
  affinity: Record<SegmentId, number>;
}

export interface Programme {
  id: number;
  title: string;
  genre: Genre;
  productionYear: number;
  country: string;
  quality: number;
  popularity: number;
  targetSegments: SegmentId[];
  ageRating: AgeRating;
  durationMin: number;
  licenceType: LicenceType;
  licenceCost: number;
  perBroadcastCost: number;
  licenceScope: LicenceScope;
  licenceExpiryDay: number | null;
  broadcastCount: number;
  fatigue: number;
  heldBy: number | null;
  // Marks titles made in an own studio (MASTER_SPEC §11). Optional so saves
  // and market programmes from before the flag stay decodable unchanged.
  inHouse?: boolean;
}

export interface Contract {
  id: number;
  advertiser: string;
  category: string;
  genre: Genre | null;
  segments: SegmentId[];
  // Absolute viewer threshold summed over `segments` for a single broadcast to qualify.
  minSegmentViewers: number;
  requiredBroadcasts: number;
  broadcastsDone: number;
  paymentKind: 'perBroadcast' | 'lumpSum';
  amount: number;
  deadlineDay: number;
  penalty: number;
  signedDay: number;
  stationId: number | null;
}

export interface Loan {
  id: number;
  stationId: number;
  principal: number;
  remaining: number;
  annualRate: number;
  weeklyPayment: number;
}

export interface Station {
  id: number;
  name: string;
  isPlayer: boolean;
  style: RivalStyle | null;
  channels: number;
  towerLevel: number;
  satellite: boolean;
  coverage: number;
  schedule: number[][];
  cash: number;
  reputation: number;
  negativeDays: number;
  alive: boolean;
}

export interface LedgerEntry {
  day: number;
  label: string;
  amount: number;
  stationId: number;
}

// Coarse editorial topics for the news feed (MASTER_SPEC §16); every news key
// maps to exactly one topic via topicForKey in engine/news.ts.
export type NewsTopic = 'contracts' | 'market' | 'rivals' | 'finance' | 'production' | 'world';

export interface NewsItem {
  day: number;
  key: string;
  // Optional on the wire so saves from before the topic feature stay decodable;
  // decodeSave backfills every item.
  topic?: NewsTopic;
  params: Record<string, string | number>;
}

// Market-wide modifiers carried by active world events; ad offer amounts
// scale by the product of all active adFactor modifiers.
export interface MarketModifier {
  kind: 'adFactor';
  factor: number;
}

export interface ActiveWorldEvent {
  defId: string;
  startedDay: number;
  // Exclusive end: the event is active while day < endsDay.
  endsDay: number;
  params: Record<string, string | number>;
  modifier: MarketModifier | null;
}

export interface ActiveProduction {
  id: number;
  stationId: number;
  tier: ProductionTier;
  genre: Genre;
  startedDay: number;
  // Inclusive: the title is produced during the resolution of this day.
  endsDay: number;
  // Set for sequels (MASTER_SPEC §11): id of the hit parent title whose
  // audience and setup the production reuses. Optional for pre-sequel saves.
  parentId?: number | null;
}

export type Effect =
  | { kind: 'modifyGenrePopularity'; genre: Genre; delta: number }
  | { kind: 'applyFatigue'; programmeId: number; delta?: number }
  | { kind: 'emitNews'; key: string; params: Record<string, string | number> }
  | { kind: 'adjustProgrammePopularity'; programmeId: number; delta: number }
  | { kind: 'adjustReputation'; stationId: number; delta: number }
  | { kind: 'adjustCash'; stationId: number; delta: number }
  | { kind: 'adjustCoverage'; stationId: number; delta: number };

export type GameEvent =
  | { type: 'broadcastCompleted'; stationId: number; programmeId: number; day: number; viewers: number; share: number }
  | { type: 'contractFulfilled'; stationId: number; contractId: number; day: number }
  | { type: 'contractFailed'; stationId: number; contractId: number; day: number }
  | { type: 'licenceExpired'; programmeId: number; day: number }
  | { type: 'cashChanged'; stationId: number; delta: number; reason: string; day: number }
  | { type: 'dayResolved'; day: number }
  | { type: 'stationBankrupt'; stationId: number; day: number }
  | { type: 'worldEvent'; defId: string; day: number; params: Record<string, string | number> }
  | { type: 'productionCompleted'; stationId: number; programmeId: number; day: number }
  | { type: 'marketingPush'; stationId: number; programmeId: number; day: number };

export interface BusEvent {
  event: GameEvent;
  effects: Effect[];
}

export interface AudienceSegmentResult {
  segment: SegmentId;
  viewers: number;
  share: number;
}

export interface Forecast {
  day: number;
  daypart: DaypartId;
  stationId: number;
  channelId: number;
  programmeId: number | null;
  totalViewers: number;
  segments: AudienceSegmentResult[];
  factors: {
    quality: number;
    popularity: number;
    fatigue: number;
    repetition: number;
    competition: number;
    daypartAudience: number;
  };
}

export interface DayReport {
  day: number;
  viewers: number;
  marketShare: number;
  adRevenue: number;
  costs: number;
  profit: number;
  cash: number;
}

export interface GameState {
  version: number;
  seed: number;
  rng: RngBox;
  day: number;
  cell: number;
  /** Elapsed in-game minutes inside the current 30-minute schedule cell (0–29). */
  minuteInCell: number;
  year: number;
  catalogue: Programme[];
  catalogueByTitleId: Map<number, number>;
  stations: Station[];
  contracts: Contract[];
  offers: Contract[];
  loans: Loan[];
  nextLoanId: number;
  ledger: LedgerEntry[];
  news: NewsItem[];
  events: BusEvent[];
  reports: DayReport[];
  genrePopularity: Record<Genre, number>;
  nextContractDay: number;
  activeEvents: ActiveWorldEvent[];
  nextWorldEventDay: number;
  productions: ActiveProduction[];
  nextProductionId: number;
  // Historical progression (MASTER_SPEC §15): last year whose genre shift has
  // been applied, and the current era id. Required on new games; decodeSave
  // backfills all three for older saves.
  lastHistoryYear: number;
  currentEraId: string;
  // Classic mode (MASTER_SPEC §15): permanently stays in the 1990s analog era.
  classic: boolean;
  commandLog: string[];
}

export interface SaveDocument {
  version: number;
  createdAt?: string;
  seed: number;
  state: Record<string, unknown>;
}

export type Command =
  | { type: 'fillSchedule'; stationId: number }
  | { type: 'placeProgramme'; programmeId: number; channel: number; cell: number; stationId?: number }
  | { type: 'clearSlot'; channel: number; cell: number; stationId?: number }
  | { type: 'acquireLicence'; programmeId: number }
  | { type: 'signContract'; offerId: number }
  | { type: 'takeLoan'; amount: number }
  | { type: 'buyChannel' }
  | { type: 'upgradeTransmission' }
  | { type: 'buySatellite' }
  | { type: 'acquireStation'; stationId: number }
  | { type: 'startProduction'; tier: ProductionTier; genre: Genre }
  | { type: 'startSequel'; programmeId: number }
  | { type: 'marketingPush'; programmeId: number };

export type CommandError =
  | 'gameOver'
  | 'unknownProgramme'
  | 'licenceNotAllowed'
  | 'unknownChannel'
  | 'cellOutOfRange'
  | 'slotOccupied'
  | 'slotEmpty'
  | 'emptyCell'
  | 'unknownOffer'
  | 'offerExpired'
  | 'insufficientFunds'
  | 'loanLimitReached'
  | 'channelLimitReached'
  | 'towerLimitReached'
  | 'alreadyHasSatellite'
  | 'stationNotForSale'
  | 'stationNotOwned'
  | 'productionInProgress'
  | 'notInHouse'
  | 'notHit';

export type CommandResult =
  | { ok: true; events: BusEvent[] }
  | { ok: false; reason: CommandError };