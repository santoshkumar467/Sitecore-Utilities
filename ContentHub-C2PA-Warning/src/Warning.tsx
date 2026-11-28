import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import type { ContentHubClient } from '@sitecore/sc-contenthub-webclient-sdk/dist/clients/content-hub-client';
import { EntityLoadConfiguration } from '@sitecore/sc-contenthub-webclient-sdk/dist/contracts/querying/entity-load-configuration';
import {
  DEFAULT_AI_LABEL_START_DATE,
  getWarningState,
  hasSourceType,
  readCreatedWithAi,
  resolveStartTime,
  splitLoginTemplate,
  type WarningState,
} from './WarningRules';
import { DEFAULT_DIALOGS, initDownloadPopupWarning, type DialogTarget } from './DownloadPopupWarning';
import { WarningIcon, showFieldWarningIcon } from './FieldWarningIcon';
import './Warning.css';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface WarningProps {
  entityId: number;
  client: ContentHubClient;
  config?: WarningConfig;
}

export interface WarningConfig {
  /** Assets with no "Created With AI" value, created on or after this date, get the state 1 warning. */
  aiLabelStartDate: string;
  /** Name of the "Created With AI" property on the asset. */
  createdWithAiProperty: string;
  /** Exact option identifiers for Yes / No. Leave empty to match any identifier ending in ".Yes" / ".No". */
  yesIdentifier: string;
  noIdentifier: string;
  /** Download dialogs to copy the alert into: the click target that opens each one, and the id of its <h2>. */
  downloadDialogs: DialogTarget[];
  /**
   * Alert messages. state1 = "Created With AI" not set, state2 = Yes without Content Credentials.
   * In the "WithLogin" messages, {login} is replaced by the uploader's login, shown in bold.
   */
  state1Title: string;
  state1BodyWithLogin: string;
  state1BodyWithoutLogin: string;
  state2Title: string;
  state2BodyWithLogin: string;
  state2BodyWithoutLogin: string;
}

interface WarningResult {
  state: WarningState;
  login: string | null;
}

/** The parts of the entity REST JSON (/api/entities/{id}) that this component reads. */
interface EntityJson {
  created_on?: string;
  properties?: Record<string, unknown>;
}

// ─── Constants ────────────────────────────────────────────────────────────────

// Used when the component config does not set a value.
const DEFAULT_CONFIG: WarningConfig = {
  aiLabelStartDate: DEFAULT_AI_LABEL_START_DATE,
  createdWithAiProperty: 'CreatedWithAI',
  yesIdentifier: '',
  noIdentifier: '',
  downloadDialogs: DEFAULT_DIALOGS,
  state1Title: 'Created with AI not set',
  state1BodyWithLogin:
    'Ask the uploader, {login}, if this asset was made with AI. Assets made with AI may need an AI label or watermark.',
  state1BodyWithoutLogin:
    'Ask the uploader if this asset was made with AI. Assets made with AI may need an AI label or watermark.',
  state2Title: 'Made with AI, no Content Credentials',
  state2BodyWithLogin: 'Ask the uploader, {login}, if this asset has an AI label or watermark before you use it.',
  state2BodyWithoutLogin: 'Ask the uploader if this asset has an AI label or watermark before you use it.',
};

const NO_WARNING: WarningResult = { state: 'none', login: null };

// ─── Messages ─────────────────────────────────────────────────────────────────

/** Title and body for a warning state. The body shows the login in bold where {login} is. */
export function warningCopy(
  state: Exclude<WarningState, 'none'>,
  login: string | null,
  config: WarningConfig,
): { title: string; body: React.ReactNode } {
  const isState1 = state === 'state1';
  const title = isState1 ? config.state1Title : config.state2Title;

  if (!login) {
    const withoutLogin = isState1 ? config.state1BodyWithoutLogin : config.state2BodyWithoutLogin;
    return { title, body: splitLoginTemplate(withoutLogin).join('') }; // no login: drop a stray {login}
  }

  const parts = splitLoginTemplate(isState1 ? config.state1BodyWithLogin : config.state2BodyWithLogin);
  const body = parts.flatMap((part, index) =>
    index < parts.length - 1 ? [part, <strong key={index}>{login}</strong>] : [part],
  );
  return { title, body };
}

export function warningConfig(rawConfig: unknown): WarningConfig {
  const parsed = rawConfig && typeof rawConfig === 'object' ? (rawConfig as Record<string, unknown>) : {};
  const nestedConfig = parsed.config && typeof parsed.config === 'object'
    ? (parsed.config as Record<string, unknown>)
    : {};

  const source = { ...nestedConfig, ...parsed } as Partial<WarningConfig>;

  const text = (value: unknown, fallback: string): string =>
    typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback;

  const startDate = text(source.aiLabelStartDate, DEFAULT_CONFIG.aiLabelStartDate);

  const rawDialogs: unknown[] = Array.isArray(source.downloadDialogs) ? source.downloadDialogs : [];
  const dialogs = rawDialogs.filter((d): d is DialogTarget => {
    const x = d as Partial<DialogTarget> | null;
    return (
      !!x &&
      typeof x.triggerSelector === 'string' && x.triggerSelector.trim() !== '' &&
      typeof x.headingId === 'string' && x.headingId.trim() !== ''
    );
  });

  return {
    aiLabelStartDate: Number.isNaN(Date.parse(startDate)) ? DEFAULT_CONFIG.aiLabelStartDate : startDate,
    createdWithAiProperty: text(source.createdWithAiProperty, DEFAULT_CONFIG.createdWithAiProperty),
    yesIdentifier: text(source.yesIdentifier, DEFAULT_CONFIG.yesIdentifier),
    noIdentifier: text(source.noIdentifier, DEFAULT_CONFIG.noIdentifier),
    downloadDialogs: dialogs.length > 0 ? dialogs : DEFAULT_CONFIG.downloadDialogs,
    state1Title: text(source.state1Title, DEFAULT_CONFIG.state1Title),
    state1BodyWithLogin: text(source.state1BodyWithLogin, DEFAULT_CONFIG.state1BodyWithLogin),
    state1BodyWithoutLogin: text(source.state1BodyWithoutLogin, DEFAULT_CONFIG.state1BodyWithoutLogin),
    state2Title: text(source.state2Title, DEFAULT_CONFIG.state2Title),
    state2BodyWithLogin: text(source.state2BodyWithLogin, DEFAULT_CONFIG.state2BodyWithLogin),
    state2BodyWithoutLogin: text(source.state2BodyWithoutLogin, DEFAULT_CONFIG.state2BodyWithoutLogin),
  };
}

// ─── Data access ──────────────────────────────────────────────────────────────

// The component runs inside the Content Hub page, so relative URLs reach the same Content Hub host.
async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json() as Promise<T>;
}

/** The uploader's login, from the SDK: the entity's createdBy (user id) -> users.getUsernameAsync(id). */
async function fetchUploaderLogin(client: ContentHubClient, entityId: number): Promise<string | null> {
  try {
    // Minimal = no properties, no relations: only createdBy is needed here.
    const entity = await client.entities.getAsync(entityId, EntityLoadConfiguration.Minimal);
    if (!entity?.createdBy) return null;
    const login = await client.users.getUsernameAsync(entity.createdBy);
    return login && login.trim() !== '' ? login : null;
  } catch {
    return null;
  }
}

export async function loadWarning(
  client: ContentHubClient,
  entityId: number,
  aiLabelStartDate: string,
  options: { createdWithAiProperty?: string; yesIdentifier?: string; noIdentifier?: string } = {},
): Promise<WarningResult> {
  const entity = await getJson<EntityJson>(`/api/entities/${entityId}`);
  const createdWithAi = readCreatedWithAi(entity.properties?.[options.createdWithAiProperty || 'CreatedWithAI'], options);

  // The source type only matters when "Created With AI" is Yes.
  let sourceTypeStored = false;
  if (createdWithAi === 'yes') {
    try {
      const metadata = await getJson<unknown>(`/api/gateway/${entityId}/metadata`);
      sourceTypeStored = hasSourceType(metadata);
    } catch {
      return NO_WARNING; // unknown: show no warning rather than a false one
    }
  }

  const state = getWarningState({
    createdWithAi,
    hasSourceType: sourceTypeStored,
    dateCreated: entity.created_on,
    startTime: resolveStartTime(aiLabelStartDate),
  });

  if (state === 'none') return NO_WARNING;
  return { state, login: await fetchUploaderLogin(client, entityId) };
}

function useWarning(client: ContentHubClient, entityId: number, config: WarningConfig): WarningResult | null {
  const [result, setResult] = useState<WarningResult | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const clientRef = useRef(client); // not a dependency: a new client object must not trigger a reload
  clientRef.current = client;

  // Reload after the user saves a change, so an edited "Created With AI" updates the warning.
  useEffect(() => {
    const onSaved = () => setReloadCount((count) => count + 1);
    window.addEventListener('ENTITY_SAVED', onSaved);
    return () => window.removeEventListener('ENTITY_SAVED', onSaved);
  }, []);

  useEffect(() => {
    if (!entityId) return undefined;
    let cancelled = false;
    loadWarning(clientRef.current, entityId, config.aiLabelStartDate, config)
      .then((next) => {
        if (!cancelled) setResult(next);
      })
      .catch(() => {
        if (!cancelled) setResult(NO_WARNING); // never block the page
      });
    return () => {
      cancelled = true;
    };
  }, [entityId, reloadCount, config.aiLabelStartDate, config.createdWithAiProperty, config.yesIdentifier, config.noIdentifier]);

  return result;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Warning({ entityId, client, config }: WarningProps): React.JSX.Element | null {
  const resolvedConfig = warningConfig(config);
  const result = useWarning(client, entityId, resolvedConfig);

  // Copies the warning into the Download dialogs (see DownloadPopupWarning.ts).
  const dialogsKey = JSON.stringify(resolvedConfig.downloadDialogs);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => initDownloadPopupWarning(resolvedConfig.downloadDialogs), [dialogsKey]);

  // Warning icon next to the "Created With AI" value; the warning title is its accessible name.
  const fieldIconTitle =
    result && result.state !== 'none' ? warningCopy(result.state, result.login, resolvedConfig).title : null;
  useEffect(
    () => showFieldWarningIcon(entityId, fieldIconTitle, resolvedConfig.createdWithAiProperty),
    [entityId, fieldIconTitle, resolvedConfig.createdWithAiProperty],
  );

  if (!result || result.state === 'none') return null;

  const copy = warningCopy(result.state, result.login, resolvedConfig);
  const titleId = `aiWarning-title-${entityId}`;

  return (
    <Box className="aiWarning-banner" role="note" aria-labelledby={titleId} data-testid="ai-label-warning">
      <WarningIcon />
      <Box className="aiWarning-textContent">
        <Typography id={titleId} className="aiWarning-title">
          {copy.title}
        </Typography>
        <Typography className="aiWarning-body">{copy.body}</Typography>
      </Box>
    </Box>
  );
}
