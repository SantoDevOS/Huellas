import { DEMO_SIGHTINGS } from '@/data/demo/demoData';
import { calculateDistanceMeters } from '@/lib/geo';
import type { SightingsService } from '@/services/contracts';
import type { Sighting } from '@/types/domain';

import { demoDelay } from './delay';
import { incrementDemoSightingsCount } from './reportsService';

let sightingsStore: Sighting[] = DEMO_SIGHTINGS.map((s) => ({ ...s }));

export const demoSightingsService: SightingsService = {
  async listAllSightings() {
    await demoDelay(200);
    return [...sightingsStore]
      .filter((s) => s.moderationStatus === 'visible')
      .sort((a, b) => new Date(b.sightedAt).getTime() - new Date(a.sightedAt).getTime());
  },

  async listNearbySightings(center, radiusKm) {
    await demoDelay(180);
    return [...sightingsStore]
      .filter(
        (s) =>
          s.moderationStatus === 'visible' &&
          calculateDistanceMeters(center, s.location) <= radiusKm * 1000,
      )
      .sort((a, b) => new Date(b.sightedAt).getTime() - new Date(a.sightedAt).getTime());
  },

  async listByReportId(reportId: string) {
    await demoDelay(180);
    return sightingsStore
      .filter((s) => s.petReportId === reportId && s.moderationStatus === 'visible')
      .sort((a, b) => new Date(b.sightedAt).getTime() - new Date(a.sightedAt).getTime());
  },

  async createSighting(reporter, input) {
    await demoDelay(380);
    const now = new Date().toISOString();
    const newSighting: Sighting = {
      id: `demo-sight-${Date.now()}`,
      petReportId: input.petReportId,
      reporterId: reporter.id,
      reporterName: reporter.fullName,
      location: input.location,
      approxArea: input.approxArea.trim(),
      sightedAt: input.sightedAt,
      description: input.description.trim(),
      observations: input.observations?.trim() || undefined,
      photoUri: input.photoUri,
      moderationStatus: 'visible',
      createdAt: now,
      isDemo: true,
    };
    sightingsStore = [newSighting, ...sightingsStore];
    incrementDemoSightingsCount(input.petReportId);
    return newSighting;
  },
};
