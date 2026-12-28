import { supabase } from '@/lib/supabase';
import type { AuthService } from '@/services/contracts';
import type { Profile, UserRole } from '@/types/domain';

interface ProfileRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role: UserRole;
  default_phone: string | null;
  default_whatsapp: string | null;
  created_at: string;
  updated_at: string;
}

function mapProfileRow(row: ProfileRow, email: string): Profile {
  return {
    id: row.id,
    fullName: row.full_name,
    email,
    avatarUrl: row.avatar_url ?? undefined,
    role: row.role,
    defaultPhone: row.default_phone ?? undefined,
    defaultWhatsapp: row.default_whatsapp ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isDemo: false,
  };
}

async function fetchProfileForUser(userId: string, email: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url, role, default_phone, default_whatsapp, created_at, updated_at')
    .eq('id', userId)
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'No se pudo cargar tu perfil.');
  }

  return mapProfileRow(data as ProfileRow, email);
}

export const supabaseAuthService: AuthService = {
  async getSessionProfile() {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error || !session?.user) {
      return null;
    }

    try {
      return await fetchProfileForUser(session.user.id, session.user.email ?? '');
    } catch {
      return null;
    }
  },

  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error || !data.user) {
      throw new Error(error?.message || 'Credenciales inválidas.');
    }

    return fetchProfileForUser(data.user.id, data.user.email ?? email);
  },

  async signUp(fullName: string, email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });

    if (error || !data.user) {
      throw new Error(error?.message || 'No pudimos crear la cuenta.');
    }

    if (!data.session) {
      throw new Error(
        '¡Cuenta creada! Revisá tu correo electrónico para confirmar tu dirección antes de iniciar sesión.',
      );
    }

    return fetchProfileForUser(data.user.id, data.user.email ?? email);
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
  },

  async requestPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (error) {
      throw new Error(error.message);
    }
  },

  async updateProfile(patch) {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      throw new Error('No hay sesión activa.');
    }

    const dbPatch: Record<string, string | null | undefined> = {};
    if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName.trim();
    if (patch.defaultPhone !== undefined) dbPatch.default_phone = patch.defaultPhone || null;
    if (patch.defaultWhatsapp !== undefined) {
      dbPatch.default_whatsapp = patch.defaultWhatsapp || null;
    }
    if (patch.avatarUrl !== undefined) dbPatch.avatar_url = patch.avatarUrl || null;

    const { data, error } = await supabase
      .from('profiles')
      .update(dbPatch)
      .eq('id', session.user.id)
      .select('id, full_name, avatar_url, role, default_phone, default_whatsapp, created_at, updated_at')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo actualizar el perfil.');
    }

    return mapProfileRow(data as ProfileRow, session.user.email ?? '');
  },
};
