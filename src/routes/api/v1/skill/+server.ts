import { apiOptions } from '#lib/server/public-api.ts';
import { handleSkill } from '#lib/server/public-work.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => handleSkill(event);
export const OPTIONS: RequestHandler = () => apiOptions();
