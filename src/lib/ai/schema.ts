import { z } from 'zod';

import { UNITS } from '@/db/enums';

/** Contract shared by the app and the serverless function. */
export const ACTIONS = ['added', 'consumed', 'frozen', 'thrown'] as const;

export const MAX_TEXT_LENGTH = 500;
export const MAX_KNOWN_NAMES = 150;

export const parseRequestSchema = z.object({
  /** Anonymous per-install id; only used to apply the daily limit. */
  deviceId: z.string().min(8).max(64),
  text: z.string().trim().min(1).max(MAX_TEXT_LENGTH),
  /** Normalized product names the user already has, so the model can reuse them. */
  knownNames: z.array(z.string().max(60)).max(MAX_KNOWN_NAMES).default([]),
});
export type ParseRequest = z.infer<typeof parseRequestSchema>;

export const aiItemSchema = z.object({
  action: z.enum(ACTIONS),
  name: z.string().trim().min(1).max(60),
  quantity: z.number().positive().max(100000),
  unit: z.enum(UNITS),
});

export const parseResponseSchema = z.object({
  items: z.array(aiItemSchema).max(20),
});
export type ParseResponse = z.infer<typeof parseResponseSchema>;

export type ApiErrorCode =
  'invalid_request' | 'rate_limited' | 'busy' | 'bad_model_output' | 'unavailable';
export const apiErrorSchema = z.object({
  error: z.enum(['invalid_request', 'rate_limited', 'busy', 'bad_model_output', 'unavailable']),
});
