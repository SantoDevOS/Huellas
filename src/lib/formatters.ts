import type { PetReport, PetSex, PetSize, Species } from '@/types/domain';

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (Number.isNaN(diffMin)) return 'Fecha desconocida';
  if (diffMin < 1) return 'Hace instantes';
  if (diffMin < 60) return `Hace ${diffMin} min`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} días`;

  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function formatFullDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDistance(meters?: number): string | null {
  if (meters === undefined || meters === null) return null;
  if (meters < 1000) {
    const rounded = Math.max(50, Math.round(meters / 50) * 50);
    return `A ~${rounded} m`;
  }
  const km = meters / 1000;
  return `A ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
}

export function getSpeciesLabel(species: Species): string {
  switch (species) {
    case 'dog':
      return 'Perro';
    case 'cat':
      return 'Gato';
    default:
      return 'Otro animal';
  }
}

export function getSizeLabel(size: PetSize): string {
  switch (size) {
    case 'small':
      return 'Pequeño';
    case 'medium':
      return 'Mediano';
    case 'large':
      return 'Grande';
  }
}

export function getSexLabel(sex: PetSex): string {
  switch (sex) {
    case 'male':
      return 'Macho';
    case 'female':
      return 'Hembra';
    default:
      return 'No especificado';
  }
}

export function getReportTitle(report: PetReport): string {
  if (report.petName && report.petName.trim().length > 0) {
    return report.petName.trim();
  }
  const species = getSpeciesLabel(report.species);
  return report.reportType === 'found' ? `${species} encontrado` : `${species} perdido`;
}

export function getStatusDisplay(report: PetReport): {
  label: string;
  tone: 'lost' | 'found' | 'monitoring' | 'reunited' | 'closed';
} {
  if (report.status === 'reunited') {
    return { label: 'Encontrado', tone: 'reunited' };
  }
  if (report.status === 'closed') {
    return { label: 'Cerrado', tone: 'closed' };
  }
  if (report.status === 'monitoring') {
    return { label: 'En seguimiento', tone: 'monitoring' };
  }
  if (report.reportType === 'found') {
    return { label: 'Encontrado', tone: 'found' };
  }
  return { label: 'Perdido', tone: 'lost' };
}

export function getShareMessage(report: PetReport): string {
  const title = getReportTitle(report);
  const typeText =
    report.reportType === 'lost' ? 'MASCOTA PERDIDA' : 'MASCOTA ENCONTRADA';
  const details = [
    `${typeText} — ${title}`,
    `${getSpeciesLabel(report.species)}${report.breed ? ` · ${report.breed}` : ''} · ${report.color}`,
    `Zona aproximada: ${report.approxArea}`,
    report.description,
    `Ver en Huellas: huellas://report/${report.id}`,
  ];
  return details.join('\n');
}
