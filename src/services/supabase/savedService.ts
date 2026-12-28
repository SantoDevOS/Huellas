import { supabase } from '@/lib/supabase';
import type { SavedReportsService } from '@/services/contracts';

export const supabaseSavedReportsService: SavedReportsService = {
  async listSavedIds(userId: string) {
    if (!userId || userId === 'anon') return [];

    const { data, error } = await supabase
      .from('saved_reports')
      .select('pet_report_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((row) => row.pet_report_id as string);
  },

  async toggleSaved(userId: string, reportId: string) {
    if (!userId || userId === 'anon') {
      throw new Error('Iniciá sesión para guardar publicaciones.');
    }

    const current = await supabaseSavedReportsService.listSavedIds(userId);
    if (current.includes(reportId)) {
      const { error } = await supabase
        .from('saved_reports')
        .delete()
        .eq('user_id', userId)
        .eq('pet_report_id', reportId);

      if (error) throw new Error(error.message);
      return current.filter((id) => id !== reportId);
    }

    const { error } = await supabase
      .from('saved_reports')
      .insert({ user_id: userId, pet_report_id: reportId });

    if (error) throw new Error(error.message);
    return [reportId, ...current];
  },
};
