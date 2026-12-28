import { DEFAULT_MAP_CENTER } from '@/constants/config';
import { DEMO_CONTACTS, DEMO_REPORTS } from '@/data/demo/demoData';
import { calculateDistanceMeters, generateOncePublicLocation } from '@/lib/geo';
import type { ReportsService } from '@/services/contracts';
import type { PetReport, ReportContact } from '@/types/domain';

import { demoDelay } from './delay';

// Estado mutable en memoria durante la sesión DEMO (se reinicia al recargar completamente).
let reportsStore: PetReport[] = DEMO_REPORTS.map((r) => ({ ...r, photos: [...r.photos] }));
const contactsStore: Record<string, ReportContact> = { ...DEMO_CONTACTS };

export function incrementDemoSightingsCount(reportId: string): void {
  reportsStore = reportsStore.map((r) =>
    r.id === reportId
      ? { ...r, sightingsCount: r.sightingsCount + 1, updatedAt: new Date().toISOString() }
      : r,
  );
}

export const demoReportsService: ReportsService = {
  async listReports(options) {
    await demoDelay(280);
    const active = reportsStore.filter(
      (r) => !r.deletedAt && r.moderationStatus === 'visible',
    );

    const byOwner = options?.ownerId
      ? active.filter((r) => r.ownerId === options.ownerId)
      : active;

    const filter = options?.filter ?? 'all';
    const filtered = byOwner.filter((r) => {
      if (filter === 'all') return true;
      if (filter === 'lost') return r.reportType === 'lost' && r.status !== 'reunited';
      if (filter === 'found')
        return r.reportType === 'found' || r.status === 'reunited';
      if (filter === 'dog' || filter === 'cat' || filter === 'other') {
        return r.species === filter;
      }
      return true;
    });

    return filtered.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async listNearbyReports(options) {
    const base = await demoReportsService.listReports({ filter: options.filter });
    return base
      .filter((r) => r.status !== 'closed')
      .map((r) => {
        const rawMeters = calculateDistanceMeters(options.center, r.publicLocation);
        const rounded = Math.round(rawMeters / 50) * 50;
        return { ...r, distanceMeters: rounded };
      })
      .filter((r) => (r.distanceMeters ?? 0) <= options.radiusKm * 1000)
      .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
  },

  async getReportById(id: string) {
    await demoDelay(180);
    const report = reportsStore.find((r) => r.id === id && !r.deletedAt);
    return report ? { ...report, photos: [...report.photos] } : null;
  },

  async getReportContact(reportId: string) {
    await demoDelay(220);
    const contact = contactsStore[reportId];
    return contact ? { ...contact } : null;
  },

  async createReport(ownerId, input) {
    await demoDelay(450);
    const now = new Date().toISOString();
    const id = `demo-rep-${Date.now()}`;

    // Generación ÚNICA de ubicación aproximada al crear el reporte (anti-triangulación).
    const publicLocation = generateOncePublicLocation(input.exactLocation);
    const distanceMeters = Math.round(
      calculateDistanceMeters(DEFAULT_MAP_CENTER, publicLocation),
    );

    const newReport: PetReport = {
      id,
      ownerId,
      reportType: input.reportType,
      status: 'active',
      moderationStatus: 'visible',
      petName: input.petName?.trim() || undefined,
      species: input.species,
      breed: input.breed?.trim() || undefined,
      ageApprox: input.ageApprox?.trim() || undefined,
      size: input.size,
      sex: input.sex,
      color: input.color.trim(),
      distinctiveMarks: input.distinctiveMarks?.trim() || undefined,
      hasCollar: input.hasCollar,
      collarDescription: input.collarDescription?.trim() || undefined,
      hasIdTag: input.hasIdTag,
      respondsTo: input.respondsTo?.trim() || undefined,
      description: input.description.trim(),
      circumstances: input.circumstances?.trim() || undefined,
      additionalInfo: input.additionalInfo?.trim() || undefined,
      publicLocation,
      exactLocation: input.exactLocation,
      approxArea: input.approxArea.trim(),
      distanceMeters,
      eventAt: input.eventAt,
      photos: input.photoUris.map((uri, idx) => ({
        id: `${id}-photo-${idx}`,
        reportId: id,
        uri,
        isPrimary: idx === 0,
        sortOrder: idx,
      })),
      sightingsCount: 0,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    };

    reportsStore = [newReport, ...reportsStore];
    contactsStore[id] = {
      reportId: id,
      ...input.contact,
    };

    return newReport;
  },

  async updateReport(id, patch) {
    await demoDelay(300);
    const idx = reportsStore.findIndex((r) => r.id === id && !r.deletedAt);
    if (idx === -1) throw new Error('No encontramos el reporte.');

    const updated: PetReport = {
      ...reportsStore[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    reportsStore = [
      ...reportsStore.slice(0, idx),
      updated,
      ...reportsStore.slice(idx + 1),
    ];
    return updated;
  },

  async updateStatus(id, status) {
    await demoDelay(250);
    const idx = reportsStore.findIndex((r) => r.id === id && !r.deletedAt);
    if (idx === -1) throw new Error('No encontramos el reporte.');

    const updated: PetReport = {
      ...reportsStore[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    reportsStore = [
      ...reportsStore.slice(0, idx),
      updated,
      ...reportsStore.slice(idx + 1),
    ];
    return updated;
  },

  async softDeleteReport(id) {
    await demoDelay(250);
    const now = new Date().toISOString();
    reportsStore = reportsStore.map((r) =>
      r.id === id ? { ...r, deletedAt: now, updatedAt: now } : r,
    );
  },
};
