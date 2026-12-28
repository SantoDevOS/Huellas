import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Ingresá un correo electrónico válido.'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.'),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Ingresá tu nombre completo.'),
    email: z.string().trim().email('Ingresá un correo electrónico válido.'),
    password: z.string().min(8, 'Usá al menos 8 caracteres para mayor seguridad.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Ingresá un correo electrónico válido.'),
});

export const editProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.'),
  defaultPhone: z.string().trim().max(25, 'Teléfono demasiado largo.').optional().or(z.literal('')),
  defaultWhatsapp: z
    .string()
    .trim()
    .max(25, 'WhatsApp demasiado largo.')
    .optional()
    .or(z.literal('')),
});

export const lostPetStep1Schema = z.object({
  species: z.enum(['dog', 'cat', 'other']),
  color: z.string().trim().min(2, 'Indicá el color principal del animal.'),
  petName: z.string().trim().max(40).optional(),
  breed: z.string().trim().max(50).optional(),
  ageApprox: z.string().trim().max(30).optional(),
  size: z.enum(['small', 'medium', 'large']),
  sex: z.enum(['male', 'female', 'unknown']),
  distinctiveMarks: z.string().trim().max(240).optional(),
  hasCollar: z.boolean(),
  collarDescription: z.string().trim().max(120).optional(),
  hasIdTag: z.boolean(),
  respondsTo: z.string().trim().max(40).optional(),
});

export const lostPetStep2Schema = z.object({
  approxArea: z.string().trim().min(3, 'Indicá una zona o referencia aproximada.'),
  eventDate: z.string().trim().min(4, 'Indicá la fecha aproximada.'),
  eventTime: z.string().trim().min(2, 'Indicá la hora aproximada.'),
  circumstances: z.string().trim().max(500).optional(),
  lastSeenNote: z.string().trim().max(160).optional(),
  additionalInfo: z.string().trim().max(400).optional(),
});

export const lostPetStep3Schema = z.object({
  contactName: z.string().trim().min(2, 'Indicá un nombre de contacto.'),
  phone: z.string().trim().max(25).optional(),
  whatsapp: z.string().trim().max(25).optional(),
  email: z
    .string()
    .trim()
    .email('Correo electrónico inválido.')
    .optional()
    .or(z.literal('')),
});

export const sightingSchema = z.object({
  approxArea: z.string().trim().min(3, 'Indicá dónde viste al animal.'),
  description: z
    .string()
    .trim()
    .min(10, 'Contanos brevemente cómo estaba y hacia dónde iba.'),
  observations: z.string().trim().max(400).optional(),
});

export const contentReportSchema = z.object({
  reason: z.enum(['spam', 'scam', 'inappropriate', 'false_info', 'privacy', 'other']),
  details: z.string().trim().max(400).optional(),
});
