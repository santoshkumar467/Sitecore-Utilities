import { createRoot, type Root } from 'react-dom/client';
import { ThemeProvider, createTheme, type Theme } from '@mui/material/styles';
import Warning, { warningConfig } from './Warning';
import { ContentHubClient } from '@sitecore/sc-contenthub-webclient-sdk/dist/clients/content-hub-client';
import type { IExtendedContentHubClient } from '@sitecore/sc-contenthub-webclient-sdk/dist/clients/extended-client';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Context {
  options: {
    entityId: number;
  };
  client: ContentHubClient;
  config?: unknown;
  theme?: unknown;
}

// ─── Theme ────────────────────────────────────────────────────────────────────

const fallbackTheme = createTheme();

function resolveTheme(theme: unknown): Theme {
  return theme && typeof theme === 'object' ? (theme as Theme) : fallbackTheme;
}

// ─── Entry Point ──────────────────────────────────────────────────────────────

export default function createExternalRoot(
  container: HTMLElement,
  clientBuilder: (constructor: typeof ContentHubClient) => IExtendedContentHubClient,
) {
  clientBuilder(ContentHubClient);

  let root: Root | null = null;
  const host = document.createElement('div');
  host.setAttribute('id', 'c2pa-warning');
  host.setAttribute('data-c2pa-warning-host', '');

  container.innerHTML = '';
  container.appendChild(host);

  return {
    render(context: Context) {
      if (!root) {
        root = createRoot(host);
      }

      root.render(
        <ThemeProvider theme={resolveTheme(context.theme)}>
          <Warning
            entityId={context.options.entityId}
            client={context.client}
            config={warningConfig(context.config)}
          />
        </ThemeProvider>,
      );
    },

    unmount() {
      root?.unmount();
      root = null;
      host.remove();
      container.innerHTML = '';
    },
  };
}
