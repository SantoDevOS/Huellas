import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DemoBanner } from '@/components/ui/StateViews';
import { useAuth } from '@/features/auth/AuthContext';
import { useMyReports } from '@/features/reports/hooks';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const myReportsQuery = useMyReports();

  const stats = useMemo(() => {
    const list = myReportsQuery.data ?? [];
    return {
      total: list.length,
      active: list.filter((r) => r.status === 'active' || r.status === 'monitoring').length,
      reunited: list.filter((r) => r.status === 'reunited').length,
    };
  }, [myReportsQuery.data]);

  const initials = (user?.fullName ?? 'H')
    .split(' ')
    .filter((w) => !w.startsWith('('))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  if (!user) {
    return (
      <Screen scroll padded>
        <View style={styles.signedOut}>
          <View style={styles.logoWrap}>
            <Ionicons name="person-circle-outline" size={64} color={colors.primary} />
          </View>
          <Text style={styles.signedOutTitle}>Ingresá a tu cuenta</Text>
          <Text style={styles.signedOutDesc}>
            Para gestionar tus reportes, configurar alertas geolocalizadas y ver contactos protegidos necesitás iniciar sesión.
          </Text>
          <Button
            title="Iniciar sesión"
            size="lg"
            fullWidth
            onPress={() => router.push('/(auth)/login')}
          />
          <Button
            title="Crear cuenta"
            variant="outline"
            size="lg"
            fullWidth
            onPress={() => router.push('/(auth)/register')}
          />
        </View>
      </Screen>
    );
  }

  const handleSignOut = () => {
    Alert.alert(
      'Cerrar sesión',
      user.isDemo ? '¿Querés cerrar tu sesión DEMO actual?' : '¿Querés cerrar sesión en Huellas?',
      [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  };

  return (
    <Screen scroll padded>
      <View style={styles.container}>
        <Text style={styles.screenTitle}>Perfil</Text>

        <Card style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || 'H'}</Text>
          </View>
          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {user.fullName}
              </Text>
            </View>
            <Text style={styles.email} numberOfLines={1}>
              {user.email}
            </Text>
            {user.isDemo ? (
              <View style={{ marginTop: 4 }}>
                <Badge label="Sesión DEMO" tone="demo" />
              </View>
            ) : null}
          </View>
        </Card>

        <View style={styles.statsRow}>
          <StatBox label="Publicados" value={stats.total} />
          <StatBox label="Activos" value={stats.active} tone="emergency" />
          <StatBox label="Encontrados" value={stats.reunited} tone="primary" />
        </View>

        <DemoBanner />

        <View style={styles.menuSection}>
          <Text style={styles.sectionLabel}>Mis publicaciones</Text>
          <Card padded={false}>
            <MenuRow
              icon="documents-outline"
              title="Mis reportes"
              subtitle="Editá, marcá como encontrado o cerrá reportes"
              onPress={() => router.push('/settings/my-reports')}
            />
          </Card>
        </View>

        <View style={styles.menuSection}>
          <Text style={styles.sectionLabel}>Configuración y privacidad</Text>
          <Card padded={false}>
            <MenuRow
              icon="person-outline"
              title="Editar información personal"
              subtitle="Nombre y teléfonos de contacto predeterminados"
              onPress={() => router.push('/settings/edit-profile')}
            />
            <Divider />
            <MenuRow
              icon="notifications-outline"
              title="Preferencias de alertas"
              subtitle="Interruptor global, especies y avisos de avistamientos"
              onPress={() => router.push('/settings/notifications')}
            />
            <Divider />
            <MenuRow
              icon="location-outline"
              title="Zonas de interés y permisos"
              subtitle="Radio (1 / 3 / 5 / 10 km) y especies por cada zona"
              onPress={() => router.push('/settings/locations')}
            />
          </Card>
        </View>

        <Button
          title="Cerrar sesión"
          variant="outline"
          icon="log-out-outline"
          fullWidth
          onPress={handleSignOut}
        />
      </View>
    </Screen>
  );
}

function StatBox({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: number;
  tone?: 'default' | 'primary' | 'emergency';
}) {
  const numColor =
    tone === 'emergency'
      ? colors.emergency
      : tone === 'primary'
        ? colors.primary
        : colors.text;

  return (
    <View style={styles.statBox}>
      <Text style={[styles.statNum, { color: numColor }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.rowPressed]}
    >
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.menuText}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
    gap: spacing.md,
  },
  screenTitle: {
    ...typography.h1,
    color: colors.text,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.white,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.h3,
    color: colors.text,
    flexShrink: 1,
  },
  email: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  statNum: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    ...typography.small,
    color: colors.textMuted,
  },
  menuSection: {
    gap: spacing.xs,
  },
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    marginLeft: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  rowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    flex: 1,
    gap: 1,
  },
  menuTitle: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  menuSubtitle: {
    ...typography.small,
    fontWeight: '400',
    color: colors.textMuted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.surfaceMuted,
    marginLeft: spacing.md + 38 + spacing.sm,
  },
  signedOut: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
    gap: spacing.md,
  },
  logoWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signedOutTitle: {
    ...typography.h1,
    color: colors.text,
  },
  signedOutDesc: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
});
