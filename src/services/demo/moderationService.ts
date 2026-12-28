import type { ModerationService } from '@/services/contracts';
import type { ContentReport } from '@/types/domain';

import { demoDelay } from './delay';

const contentReportsStore: ContentReport[] = [];

export const demoModerationService: ModerationService = {
  async createContentReport(reporterId, targetType, targetId, reason, details) {
    await demoDelay(320);
    const entry: ContentReport = {
      id: `demo-flag-${Date.now()}`,
      reporterId,
      targetType,
      targetId,
      reason,
      details: details?.trim() || undefined,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    contentReportsStore.push(entry);
    return entry;
  },
};
