import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingCardSkeleton } from '@/components/ui/StateViews';
import { TextField } from '@/components/ui/TextField';
import { useReportDetail, useUpdateReport } from '@/features/reports/hooks';
import { colors, spacing, typography } from '@/theme/tokens';
import type { PetReport } from '@/types/domain';

export default function EditReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const reportQuery = useReportDetail(id ?? '');

  if (reportQuery.isLoading) {
    return (
      <Screen scroll padded edges={['bottom']}>
        <LoadingCardSkeleton />
      </Screen>
    );
  }

  if (!reportQuery.data) {
    return (
      <Screen edges={['bottom']}>
        <ErrorState title="Reporte no encontrado" onRetry={() => router.back()} />
      </Screen>
    );
  }

  return <EditReportForm key={reportQuery.data.id} report={reportQuery.data} />;
}

function EditReportForm({ report }: { report: PetReport }) {
  const router = useRouter();
  const updateReport = useUpdateReport();

  const [petName, setPetName] = useState(report.petName ?? '');
  const [color, setColor] = useState(report.color);
  const [approxArea, setApproxArea] = useState(report.approxArea);
  const [description, setDescription] = useState(report.description);
  const [additionalInfo, setAdditionalInfo] = useState(report.additionalInfo ?? '');

  const handleSave = async () => {
    if (!color.trim() || !approxArea.trim() || !description.trim()) {
      Alert.alert('Campos requeridos', 'Color, zona y descripción no pueden quedar vacíos.');
      return;
    }

    await updateReport.mutateAsync({
      id: report.id,
      patch: {
        petName: petName.trim() || undefined,
        color: color.trim(),
        approxArea: approxArea.trim(),
        description: description.trim(),
        additionalInfo: additionalInfo.trim() || undefined,
      },
    });
    Alert.alert('Cambios guardados', 'Tu reporte fue actualizado correctamente.');
    router.back();
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        <Text style={styles.note}>
          La ubicación aproximada fija no cambia al editar el texto para proteger tu privacidad.
        </Text>

        <TextField label="Nombre" value={petName} onChangeText={setPetName} />
        <TextField label="Color" required value={color} onChangeText={setColor} />
        <TextField
          label="Zona aproximada"
          required
          value={approxArea}
          onChangeText={setApproxArea}
        />
        <TextField
          label="Descripción"
          required
          multiline
          value={description}
          onChangeText={setDescription}
        />
        <TextField
          label="Información adicional"
          multiline
          value={additionalInfo}
          onChangeText={setAdditionalInfo}
        />

        <Button
          title="Guardar cambios"
          size="lg"
          fullWidth
          loading={updateReport.isPending}
          onPress={handleSave}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  note: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
