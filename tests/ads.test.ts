import { describe, expect, it } from 'vitest';
import { FULFIL_DAYS, OFFER_VALID_DAYS, contractQualifies, generateOffer, refreshOffers, signContractOffer } from '../src/engine/ads';
import { CONTRACT_VISIBLE_SLOTS } from '../src/engine/config';
import { createGame } from '../src/engine/sim';
import type { AudienceSegmentResult } from '../src/engine/types';

describe('ads', () => {
  it('generates offers with consistent fields', () => {
    const state = createGame('ads-offer');
    const offer = generateOffer(state);
    expect(offer.id).toBeGreaterThan(0);
    expect(offer.advertiser.length).toBeGreaterThan(0);
    expect(offer.segments).toHaveLength(2);
    expect(new Set(offer.segments).size).toBe(2);
    expect(offer.requiredBroadcasts).toBeGreaterThanOrEqual(4);
    expect(offer.requiredBroadcasts).toBeLessThanOrEqual(12);
    expect(offer.amount).toBeGreaterThan(0);
    expect(offer.penalty).toBeGreaterThan(0);
    expect(offer.minSegmentViewers).toBeGreaterThan(0);
    expect(offer.deadlineDay).toBe(state.day + OFFER_VALID_DAYS);
    expect(offer.paymentKind === 'perBroadcast' || offer.paymentKind === 'lumpSum').toBe(true);
    expect(offer.stationId).toBeNull();
    expect(offer.signedDay).toBe(0);
  });

  it('refreshOffers waits for nextContractDay then tops up', () => {
    const state = createGame('ads-refresh');
    // Only the introductory campaign is available before the regular market.
    refreshOffers(state);
    expect(state.offers).toHaveLength(1);
    state.day = 3;
    state.nextContractDay = 3;
    refreshOffers(state);
    expect(state.offers).toHaveLength(CONTRACT_VISIBLE_SLOTS);
    expect(state.nextContractDay).toBe(3 + 4);
    const ids = new Set(state.offers.map((offer) => offer.id));
    expect(ids.size).toBe(CONTRACT_VISIBLE_SLOTS);
  });

  it('refreshOffers drops expired offers', () => {
    const state = createGame('ads-expire');
    state.day = 3;
    state.nextContractDay = 3;
    refreshOffers(state);
    const stale = state.offers[0]!;
    stale.deadlineDay = state.day - 1;
    refreshOffers(state);
    expect(state.offers.find((offer) => offer.id === stale.id)).toBeUndefined();
  });

  it('signing moves an offer into contracts with a fulfil deadline', () => {
    const state = createGame('ads-sign');
    state.day = 3;
    state.nextContractDay = 3;
    refreshOffers(state);
    const offer = state.offers[0]!;
    const contract = signContractOffer(state, 0, offer.id);
    expect(contract).not.toBeNull();
    expect(contract!.stationId).toBe(0);
    expect(contract!.signedDay).toBe(3);
    expect(contract!.deadlineDay).toBe(3 + FULFIL_DAYS);
    expect(state.offers.find((entry) => entry.id === offer.id)).toBeUndefined();
    expect(state.contracts).toHaveLength(1);
    expect(signContractOffer(state, 0, 9999)).toBeNull();
  });

  it('contractQualifies sums only contract segments', () => {
    const state = createGame('ads-qualify');
    const offer = generateOffer(state);
    const [first, second] = offer.segments;
    const qualifying: AudienceSegmentResult[] = [
      { segment: first!, viewers: offer.minSegmentViewers, share: 0.5 },
      { segment: second!, viewers: 0, share: 0 },
    ];
    expect(contractQualifies(offer, qualifying)).toBe(true);
    const failing: AudienceSegmentResult[] = [
      { segment: first!, viewers: offer.minSegmentViewers - 1, share: 0.5 },
      { segment: second!, viewers: 0, share: 0 },
    ];
    expect(contractQualifies(offer, failing)).toBe(false);
  });
});