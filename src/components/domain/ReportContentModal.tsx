import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { MODERATION_REASONS } from '@/constants/config';
import { useAuth } from '@/features/auth/AuthContext';
import { contentReportSchema } from '@/lib/validation';
import { services } from '@/services';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { ModerationReason } from '@/types/domain';

interface ReportContentModalProps {
  visible: boolean;
  targetType: 'pet_report' | 'sighting';
  targetId: string;
  onClose: () => void;
}

export function ReportContentModal({
  visible,
  targetType,
  targetId,
  onClose,
}: ReportContentModalProps) {
  const { user } = useAuth();
  const [reason, setReason] = useState<ModerationReason>('spam');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const parsed = contentReportSchema.safeParse({ reason, details });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }

    setSubmitting(true);
    setError(undefined);
    try {
      await services.moderation.createContentReport(
        user?.id ?? 'anonymous',
        targetType,
        targetId,
        parsed.data.reason,
        parsed.data.details,
      );
      setDetails('');
      onClose();
      Alert.alert(
        'Denuncia enviada (DEMO)',
        'Gracias por cuidar a la comunidad. En Fase 3 este reporte se guardará en la tabla content_reports para moderación.',
      );
    } catch {
      setError('No pudimos enviar la denuncia. Intentá de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Denunciar publicación</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            Contanos cuál es el problema para que nuestro equipo pueda revisarlo.
          </Text>

          <View style={styles.reasons}>
            {MODERATION_REASONS.map((item) => {
              const selected = reason === item.value;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => setReason(item.value)}
                  style={[styles.reasonRow, selected && styles.reasonSelected]}
                >
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={19}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                  <Text style={[styles.reasonText, selected && styles.reasonTextSelected]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextField
            label="Detalles adicionales (opcional)"
            placeholder="Explicá brevemente qué detectaste..."
            multiline
            value={details}
            onChangeText={setDetails}
            error={error}
          />

          <View style={styles.actions}>
            <Button title="Cancelar" variant="outline" onPress={onClose} style={styles.flex} />
            <Button
              title="Enviar denuncia"
              variant="emergency"
              onPress={handleSubmit}
              loading={submitting}
              style={styles.flex}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  reasons: {
    gap: 6,
    marginVertical: spacing.xxs,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.white,
    paddingVertical: spacing.xs + 3,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reasonSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  reasonText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  reasonTextSelected: {
    color: colors.primaryDark,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  flex: {
    flex: 1,
  },
});
