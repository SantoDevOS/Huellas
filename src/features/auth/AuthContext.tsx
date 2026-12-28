import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { deactivateCurrentPushToken } from '@/features/notifications/pushService';
import { services } from '@/services';
import type { Profile } from '@/types/domain';

interface AuthContextValue {
  user: Profile | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (
    patch: Partial<Pick<Profile, 'fullName' | 'defaultPhone' | 'defaultWhatsapp' | 'avatarUrl'>>,
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    services.auth
      .getSessionProfile()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const profile = await services.auth.signIn(email, password);
    setUser(profile);
  }, []);

  const signUp = useCallback(async (fullName: string, email: string, password: string) => {
    const profile = await services.auth.signUp(fullName, email, password);
    setUser(profile);
  }, []);

  const signOut = useCallback(async () => {
    await deactivateCurrentPushToken();
    await services.auth.signOut();
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (
      patch: Partial<
        Pick<Profile, 'fullName' | 'defaultPhone' | 'defaultWhatsapp' | 'avatarUrl'>
      >,
    ) => {
      const updated = await services.auth.updateProfile(patch);
      setUser(updated);
    },
    [],
  );

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signUp, signOut, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  }
  return ctx;
}
