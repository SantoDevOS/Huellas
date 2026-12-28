import { supabase } from '@/lib/supabase';
import type { ModerationService } from '@/services/contracts';
import type { ContentReport } from '@/types/domain';

export const supabaseModerationService: ModerationService = {
  async createContentReport(reporterId, targetType, targetId, reason, details) {
    const { data, error } = await supabase
      .from('content_reports')
      .insert({
        reporter_id: reporterId,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details?.trim() || null,
      })
      .select('id, reporter_id, target_type, target_id, reason, details, status, created_at')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No pudimos registrar la denuncia.');
    }

    return {
      id: data.id,
      reporterId: data.reporter_id,
      targetType: data.target_type,
      targetId: data.target_id,
      reason: data.reason,
      details: data.details ?? undefined,
      status: data.status,
      createdAt: data.created_at,
    } as ContentReport;
  },
};
