export const colors = {
  // Paleta principal definida para Huellas
  background: '#F7F5EF',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE3',
  primary: '#426B55',
  primaryDark: '#335443',
  primarySoft: '#E7EFEA',
  secondary: '#83A58A',
  emergency: '#D93636',
  emergencyDark: '#B92929',
  emergencySoft: '#FDECEC',
  sighting: '#E7B84B',
  sightingDark: '#9A7213',
  sightingSoft: '#FCF4DE',
  text: '#26332C',
  textSecondary: '#586860',
  textMuted: '#7F8F86',
  border: '#E5DFD2',
  borderStrong: '#D3CBBB',
  found: '#426B55',
  foundSoft: '#E7EFEA',
  info: '#3B6E8C',
  infoSoft: '#E8F1F6',
  overlay: 'rgba(38, 51, 44, 0.45)',
  white: '#FFFFFF',
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export const typography = {
  hero: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  h1: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800' as const,
    letterSpacing: -0.4,
  },
  h2: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  h3: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  small: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
  },
  badge: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700' as const,
    letterSpacing: 0.4,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#26332C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#26332C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 6,
  },
  emergency: {
    shadowColor: '#D93636',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
} as const;

export const theme = {
  colors,
  spacing,
  radii,
  typography,
  shadows,
};
