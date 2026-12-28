import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { InteractiveMap } from '@/components/domain/InteractiveMap';
import { ReportContentModal } from '@/components/domain/ReportContentModal';
import { SightingCard } from '@/components/domain/SightingCard';
import { Screen } from '@/components/layout/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  DemoBanner,
  EmptyState,
  ErrorState,
  LoadingCardSkeleton,
} from '@/components/ui/StateViews';
import { resolveReportImage } from '@/data/demo/demoImages';
import { useAuth } from '@/features/auth/AuthContext';
import {
  useReportDetail,
  useReportSightings,
  useSavedIds,
  useSoftDeleteReport,
  useToggleSaved,
  useUpdateReportStatus,
} from '@/features/reports/hooks';
import {
  formatDistance,
  formatFullDateTime,
  getReportTitle,
  getSexLabel,
  getShareMessage,
  getSizeLabel,
  getSpeciesLabel,
  getStatusDisplay,
} from '@/lib/formatters';
import { services } from '@/services';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { ReportContact } from '@/types/domain';

export default function ReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const reportQuery = useReportDetail(id ?? '');
  const sightingsQuery = useReportSightings(id ?? '');
  const savedQuery = useSavedIds();
  const toggleSaved = useToggleSaved();
  const updateStatus = useUpdateReportStatus();
  const softDelete = useSoftDeleteReport();

  const [contact, setContact] = useState<ReportContact | null>(null);
  const [loadingContact, setLoadingContact] = useState(false);
  const [flagModalOpen, setFlagModalOpen] = useState(false);

  const report = reportQuery.data;
  const isOwner = Boolean(user && report && user.id === report.ownerId);
  const isSaved = Boolean(report && (savedQuery.data ?? []).includes(report.id));

  const mapMarkers = useMemo(() => {
    if (!report) return [];
    const base = [
      {
        id: report.id,
        coordinate: report.publicLocation,
        kind:
          report.reportType === 'found' || report.status === 'reunited'
            ? ('found' as const)
            : ('lost' as const),
        title: getReportTitle(report),
        subtitle: report.approxArea,
      },
    ];
    const sightingPins = (sightingsQuery.data ?? []).map((s) => ({
      id: s.id,
      coordinate: s.location,
      kind: 'sighting' as const,
      title: 'Avistamiento',
      subtitle: s.approxArea,
    }));
    return [...base, ...sightingPins];
  }, [report, sightingsQuery.data]);

  const handleRevealContact = async () => {
    if (!report) return;
    if (!user) {
      Alert.alert(
        'Iniciá sesión para ver el contacto',
        'Protegemos los teléfonos y correos de quienes publican para evitar spam y estafas.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Iniciar sesión', onPress: () => router.push('/(auth)/login') },
        ],
      );
      return;
    }

    setLoadingContact(true);
    try {
      const data = await services.reports.getReportContact(report.id);
      setContact(data);
    } finally {
      setLoadingContact(false);
    }
  };

  const handleShare = async () => {
    if (!report) return;
    await Share.share({ message: getShareMessage(report) });
  };

  const handleMarkReunited = () => {
    if (!report) return;
    Alert.alert(
      'Marcar como encontrada',
      'Este reporte dejará de generar nuevas alertas cercanas y se actualizará en el muro y el mapa.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: () => updateStatus.mutate({ id: report.id, status: 'reunited' }),
        },
      ],
    );
  };

  const handleSoftDelete = () => {
    if (!report) return;
    Alert.alert(
      'Eliminar reporte',
      'El reporte dejará de verse públicamente (borrado lógico con deleted_at).',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await softDelete.mutateAsync(report.id);
            router.back();
          },
        },
      ],
    );
  };

  if (reportQuery.isLoading) {
    return (
      <Screen scroll padded edges={['bottom']}>
        <LoadingCardSkeleton />
      </Screen>
    );
  }

  if (reportQuery.isError || !report) {
    return (
      <Screen edges={['bottom']}>
        <ErrorState
          title="No encontramos este reporte"
          message="Puede haber sido eliminado o el enlace no es válido."
          onRetry={() => router.back()}
        />
      </Screen>
    );
  }

  const status = getStatusDisplay(report);
  const title = getReportTitle(report);
  const heroImage = resolveReportImage(report.photos[0]?.uri);
  const sightings = sightingsQuery.data ?? [];

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.heroWrap}>
        {heroImage ? (
          <Image source={heroImage} style={styles.heroImage} contentFit="cover" />
        ) : (
          <View style={styles.heroFallback}>
            <Ionicons name="paw" size={56} color={colors.secondary} />
          </View>
        )}

        <View style={styles.heroBadges}>
          <Badge label={status.label} tone={status.tone} />
          {report.isDemo ? <Badge label="DEMO" tone="demo" /> : null}
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.iconActions}>
            <Pressable
              onPress={() => toggleSaved.mutate(report.id)}
              style={styles.iconBtn}
              hitSlop={8}
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={colors.primary}
              />
            </Pressable>
            <Pressable onPress={handleShare} style={styles.iconBtn} hitSlop={8}>
              <Ionicons name="share-outline" size={20} color={colors.text} />
            </Pressable>
          </View>
        </View>

        <Text style={styles.meta}>
          {getSpeciesLabel(report.species)}
          {report.breed ? ` · ${report.breed}` : ''} · {report.color}
        </Text>

        <View style={styles.chipsInfo}>
          <InfoPill icon="resize-outline" text={getSizeLabel(report.size)} />
          <InfoPill icon="male-female-outline" text={getSexLabel(report.sex)} />
          {report.ageApprox ? <InfoPill icon="time-outline" text={report.ageApprox} /> : null}
          {report.hasCollar ? (
            <InfoPill icon="ribbon-outline" text={report.collarDescription || 'Con collar'} />
          ) : null}
          {report.hasIdTag ? <InfoPill icon="pricetag-outline" text="Con chapita" /> : null}
        </View>

        <Card style={styles.detailCard}>
          <Text style={styles.cardTitle}>Descripción</Text>
          <Text style={styles.cardText}>{report.description}</Text>
          {report.circumstances ? (
            <>
              <Text style={styles.subLabel}>Circunstancias</Text>
              <Text style={styles.cardText}>{report.circumstances}</Text>
            </>
          ) : null}
          {report.distinctiveMarks ? (
            <>
              <Text style={styles.subLabel}>Características particulares</Text>
              <Text style={styles.cardText}>{report.distinctiveMarks}</Text>
            </>
          ) : null}
          {report.respondsTo ? (
            <>
              <Text style={styles.subLabel}>Responde al nombre</Text>
              <Text style={styles.cardText}>{report.respondsTo}</Text>
            </>
          ) : null}
          <View style={styles.dateRow}>
            <Ionicons name="calendar-outline" size={15} color={colors.textMuted} />
            <Text style={styles.dateText}>{formatFullDateTime(report.eventAt)}</Text>
          </View>
        </Card>

        <Card padded={false} style={styles.mapCard}>
          <View style={styles.mapCardHeader}>
            <Ionicons name="location" size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{report.approxArea}</Text>
              <Text style={styles.mapPrivacy}>
                Ubicación aproximada fija por privacidad
                {report.distanceMeters ? ` · ${formatDistance(report.distanceMeters)}` : ''}
              </Text>
            </View>
          </View>
          <InteractiveMap
            center={report.publicLocation}
            markers={mapMarkers}
            height={190}
          />
        </Card>

        {/* Contacto protegido */}
        <Card style={styles.contactCard}>
          <View style={styles.contactHeader}>
            <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
            <Text style={styles.cardTitle}>Contacto del responsable</Text>
          </View>

          {contact ? (
            <View style={styles.contactRevealed}>
              <Text style={styles.contactName}>{contact.contactName}</Text>
              {contact.whatsapp ? (
                <Button
                  title={`WhatsApp: ${contact.whatsapp}`}
                  icon="logo-whatsapp"
                  size="sm"
                  onPress={() =>
                    Linking.openURL(`https://wa.me/${contact.whatsapp?.replace(/[^\d]/g, '')}`)
                  }
                />
              ) : null}
              {contact.phone ? (
                <Button
                  title={`Llamar: ${contact.phone}`}
                  icon="call-outline"
                  variant="outline"
                  size="sm"
                  onPress={() => Linking.openURL(`tel:${contact.phone}`)}
                />
              ) : null}
              {contact.email ? (
                <Text style={styles.contactEmail}>{contact.email}</Text>
              ) : null}
              <DemoBanner compact />
            </View>
          ) : (
            <>
              <Text style={styles.contactHint}>
                Para prevenir spam y estafas, el teléfono y correo no están publicados abiertamente.
              </Text>
              <Button
                title="Ver datos de contacto"
                icon="call-outline"
                loading={loadingContact}
                onPress={handleRevealContact}
                fullWidth
              />
            </>
          )}
        </Card>

        {/* Acción principal para comunidad */}
        {report.reportType === 'lost' && report.status !== 'reunited' && report.status !== 'closed' ? (
          <Button
            title="¿Lo viste? Informar avistamiento"
            icon="eye-outline"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => router.push(`/report/${report.id}/sighting`)}
          />
        ) : null}

        {/* Gestión para el dueño */}
        {isOwner ? (
          <Card muted style={styles.ownerCard}>
            <Text style={styles.cardTitle}>Gestionar mi reporte</Text>
            <View style={styles.ownerButtons}>
              <Button
                title="Editar"
                variant="outline"
                size="sm"
                icon="create-outline"
                onPress={() => router.push(`/report/${report.id}/edit`)}
                style={styles.flex}
              />
              {report.status !== 'reunited' ? (
                <Button
                  title="¡Encontrado!"
                  size="sm"
                  icon="checkmark-circle-outline"
                  onPress={handleMarkReunited}
                  style={styles.flex}
                />
              ) : null}
            </View>
            <Button
              title="Eliminar publicación"
              variant="ghost"
              size="sm"
              icon="trash-outline"
              onPress={handleSoftDelete}
            />
          </Card>
        ) : null}

        {/* Avistamientos asociados */}
        <View style={styles.sightingsSection}>
          <Text style={styles.sectionTitle}>Avistamientos ({sightings.length})</Text>
          {sightings.length === 0 ? (
            <EmptyState
              icon="eye-outline"
              title="Sin avistamientos todavía"
              description="Si alguien ve al animal, su aviso aparecerá aquí y también en el mapa."
            />
          ) : (
            sightings.map((s) => <SightingCard key={s.id} sighting={s} />)
          )}
        </View>

        <Pressable onPress={() => setFlagModalOpen(true)} style={styles.flagLink}>
          <Ionicons name="flag-outline" size={15} color={colors.textMuted} />
          <Text style={styles.flagText}>Denunciar esta publicación</Text>
        </Pressable>
      </View>

      <ReportContentModal
        visible={flagModalOpen}
        targetType="pet_report"
        targetId={report.id}
        onClose={() => setFlagModalOpen(false)}
      />
    </Screen>
  );
}

function InfoPill({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.infoPill}>
      <Ionicons name={icon} size={13} color={colors.primaryDark} />
      <Text style={styles.infoPillText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroWrap: {
    width: '100%',
    height: 270,
    backgroundColor: colors.surfaceMuted,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  heroBadges: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    gap: 6,
  },
  body: {
    padding: spacing.md,
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    ...typography.hero,
    color: colors.text,
  },
  iconActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    ...typography.bodyMedium,
    color: colors.primaryDark,
    marginTop: -spacing.xs,
  },
  chipsInfo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.xs + 3,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  infoPillText: {
    ...typography.small,
    color: colors.textSecondary,
  },
  detailCard: {
    gap: spacing.xs,
  },
  cardTitle: {
    ...typography.h3,
    color: colors.text,
  },
  subLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text,
    marginTop: 6,
  },
  cardText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  dateText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  mapCard: {
    overflow: 'hidden',
  },
  mapCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.md,
  },
  mapPrivacy: {
    ...typography.small,
    fontWeight: '400',
    color: colors.textMuted,
  },
  contactCard: {
    gap: spacing.sm,
  },
  contactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  contactHint: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '400',
  },
  contactRevealed: {
    gap: spacing.xs,
  },
  contactName: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  contactEmail: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  ownerCard: {
    gap: spacing.sm,
  },
  ownerButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  sightingsSection: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
  },
  flagLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  flagText: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
