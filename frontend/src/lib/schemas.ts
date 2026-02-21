import { z } from 'zod';

export const verifySchema = z.object({
  input: z.string().min(5, 'Please enter at least 5 characters').max(2000),
  inputType: z.enum(['HEADLINE', 'CLAIM', 'URL']),
  category: z.string().optional(),
});

export const submitSchema = z.object({
  claim: z.string().min(10, 'Please describe the claim in at least 10 characters').max(2000),
  sourceUrl: z.string().url('Please enter a valid URL').optional().or(z.literal('')),
  category: z.string().optional(),
  submitterEmail: z.string().email('Please enter a valid email').optional().or(z.literal('')),
  submitterName: z.string().max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export type VerifyFormData = z.infer<typeof verifySchema>;
export type SubmitFormData = z.infer<typeof submitSchema>;
export type LoginFormData = z.infer<typeof loginSchema>;
