import { z } from 'zod';

export const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;

export const passwordSchema = z
  .string()
  .min(8, 'A senha deve ter no mínimo 8 caracteres.')
  .max(128, 'A senha deve ter no máximo 128 caracteres.')
  .refine((val) => /[a-z]/.test(val), 'A senha deve conter ao menos uma letra minúscula.')
  .refine((val) => /[A-Z]/.test(val), 'A senha deve conter ao menos uma letra maiúscula.')
  .refine((val) => /\d/.test(val), 'A senha deve conter ao menos um número.')
  .refine(
    (val) => /[^a-zA-Z0-9]/.test(val),
    'A senha deve conter ao menos um caractere especial.',
  );

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'O nome de usuário deve ter entre 3 e 30 caracteres.')
      .max(30, 'O nome de usuário deve ter entre 3 e 30 caracteres.')
      .regex(
        USERNAME_REGEX,
        'Use apenas letras, números, ponto (.), sublinhado (_) ou hífen (-).',
      ),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Informe um endereço de e-mail válido.')
      .max(254, 'O endereço de e-mail é muito longo.'),
    password: passwordSchema,
    recaptchaToken: z.string().min(1, 'Verificação de segurança obrigatória.').max(4096),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Informe um endereço de e-mail válido.')
      .max(254, 'O endereço de e-mail é muito longo.'),
    password: z
      .string()
      .min(1, 'Informe sua senha.')
      .max(128, 'A senha informada é inválida.'),
    recaptchaToken: z.string().min(1, 'Verificação de segurança obrigatória.').max(4096),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
