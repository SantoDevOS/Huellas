import type { Coordinates } from '@/types/domain';

export interface MapMarkerItem {
  id: string;
  coordinate: Coordinates;
  kind: 'lost' | 'found' | 'sighting';
  title: string;
  subtitle?: string;
}

export interface InteractiveMapProps {
  center: Coordinates;
  markers?: MapMarkerItem[];
  selectedMarkerId?: string | null;
  onSelectMarker?: (id: string) => void;
  pickerMode?: boolean;
  pickedCoordinate?: Coordinates | null;
  onPickCoordinate?: (coord: Coordinates) => void;
  radiusKm?: number;
  height?: number;
}
