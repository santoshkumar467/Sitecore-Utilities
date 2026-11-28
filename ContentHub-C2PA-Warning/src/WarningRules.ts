// Pure rules for the "Created With AI" warning. No Content Hub or React imports,
// so they can be unit tested on their own.

export type CreatedWithAi = 'yes' | 'no' | 'none';
export type WarningState = 'state1' | 'state2' | 'none';

/** Default for the config value `aiLabelStartDate`. Date-only ISO strings are read as UTC midnight. */
export const DEFAULT_AI_LABEL_START_DATE = '2023-01-01';

/** Key in the metadata rendition (/api/gateway/{id}/metadata). Value is a string or an array of strings. */
export const SOURCE_TYPE_KEY = 'JUMBF:ActionsDigitalSourceType';

/** Config value -> epoch ms. Falls back to the default when missing or not a valid date. */
export function resolveStartTime(raw?: unknown): number {
  const parsed = typeof raw === 'string' ? Date.parse(raw.trim()) : Number.NaN;
  return Number.isNaN(parsed) ? Date.parse(DEFAULT_AI_LABEL_START_DATE) : parsed;
}

export interface CreatedWithAiOptions {
  /** Exact option identifier for "Yes", for example "MyOrg.CreatedWithAI.Yes". Optional. */
  yesIdentifier?: string;
  /** Exact option identifier for "No". Optional. */
  noIdentifier?: string;
}

/**
 * "Created With AI" is an option list: Yes, No, or not set (null).
 * The entity JSON gives { identifier, labels } and the SDK may give the identifier string. Both are accepted.
 * An option counts as Yes/No when its identifier equals the configured one, or when the part after the last
 * dot is "Yes" / "No" (so "MyOrg.CreatedWithAI.Yes" works without any configuration).
 */
export function readCreatedWithAi(raw: unknown, options: CreatedWithAiOptions = {}): CreatedWithAi {
  const identifier = typeof raw === 'string' ? raw : (raw as { identifier?: unknown } | null)?.identifier;
  if (typeof identifier !== 'string' || identifier.trim() === '') return 'none'; // null / not set

  if (options.yesIdentifier && identifier === options.yesIdentifier) return 'yes';
  if (options.noIdentifier && identifier === options.noIdentifier) return 'no';

  const lastPart = identifier.slice(identifier.lastIndexOf('.') + 1).trim().toLowerCase();
  if (lastPart === 'yes') return 'yes';
  if (lastPart === 'no') return 'no';
  return 'none';
}

/** True when the metadata holds at least one non-empty digital source type (duplicates are fine). */
export function hasSourceType(metadata: unknown): boolean {
  const raw = (metadata as Record<string, unknown> | null | undefined)?.[SOURCE_TYPE_KEY];
  const values = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return values.some((v) => typeof v === 'string' && v.trim() !== '');
}

/** In the "with login" messages, this token is replaced by the uploader's login. */
export const LOGIN_PLACEHOLDER = '{login}';

/** Splits a message around the login placeholder: "Ask {login}, now" -> ["Ask ", ", now"]. */
export function splitLoginTemplate(template: string): string[] {
  return template.split(LOGIN_PLACEHOLDER);
}

export interface WarningInput {
  createdWithAi: CreatedWithAi;
  hasSourceType: boolean;
  dateCreated?: string | Date | null;
  /** Epoch ms from resolveStartTime(config.aiLabelStartDate). */
  startTime?: number;
}

export function getWarningState({
  createdWithAi,
  hasSourceType: sourceTypeStored,
  dateCreated,
  startTime = resolveStartTime(),
}: WarningInput): WarningState {
  if (createdWithAi === 'no') return 'none';
  if (createdWithAi === 'yes') return sourceTypeStored ? 'none' : 'state2';

  // Not set: warn only for assets created on or after the start date.
  const created = dateCreated ? new Date(dateCreated).getTime() : Number.NaN;
  if (Number.isNaN(created)) return 'none'; // TODO: the story doesn't cover a missing date, confirm with the PO
  return created >= startTime ? 'state1' : 'none';
}
