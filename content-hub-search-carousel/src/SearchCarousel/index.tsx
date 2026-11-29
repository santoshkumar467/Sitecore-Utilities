import { createRoot, type Root } from 'react-dom/client';
import { ContentHubClient } from '@sitecore/sc-contenthub-webclient-sdk/dist/clients/content-hub-client';
import type { IExtendedContentHubClient } from '@sitecore/sc-contenthub-webclient-sdk/dist/clients/extended-client';
import SearchCarousel from './SearchCarousel';

const HIDE_STYLE_ID = 'sc-hide-search';

/**
 * Inject a <style> tag synchronously, before React mounts and before first
 * paint, so the OOTB search grid never flashes on screen.
 *
 * opacity:0 is used instead of display:none on purpose: the OOTB component
 * must still lay out so its intersection observer fires and cards load.
 */
function injectHideStyle(searchIdentifier: string) {
    if (!searchIdentifier || document.getElementById(HIDE_STYLE_ID)) return;

    const style = document.createElement('style');
    style.id = HIDE_STYLE_ID;
    style.textContent = `
        [data-testid="search-component-${searchIdentifier}"],
        #search-scroll-wrapper-${searchIdentifier} {
            opacity: 0 !important;
            pointer-events: none !important;
        }
    `;
    document.head.prepend(style);
}

/** Content Hub passes config values as strings; normalise them. */
const toNumber = (value: unknown, fallback: number): number => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : fallback;
};

const toSlidesPerView = (value: unknown): number | 'auto' =>
    value === 'auto' ? 'auto' : toNumber(value, 6);

interface Config {
    searchIdentifier?: string;
    title?: string;
    viewAllUrl?: string;
    viewAllLabel?: string;
    slidesPerView?: number | string;
    maxItems?: number | string;
    cardWidth?: number | string;
    cardHeight?: number | string;
    definitionName?: string;
    emptyMessage?: string;
}

interface Context {
    config?: Config;
}

export default function createExternalRoot(
    container: HTMLElement,
    _clientBuilder: (constructor: typeof ContentHubClient) => IExtendedContentHubClient,
) {
    let root: Root | null = null;

    return {
        render(context: Context) {
            const c = context.config ?? {};
            const searchIdentifier = c.searchIdentifier ?? '';

            injectHideStyle(searchIdentifier);

            if (!root) root = createRoot(container);
            root.render(
                <SearchCarousel
                    searchIdentifier={searchIdentifier}
                    title={c.title}
                    viewAllUrl={c.viewAllUrl}
                    viewAllLabel={c.viewAllLabel}
                    slidesPerView={toSlidesPerView(c.slidesPerView)}
                    maxItems={toNumber(c.maxItems, 20)}
                    cardWidth={toNumber(c.cardWidth, 172)}
                    cardHeight={toNumber(c.cardHeight, 285)}
                    definitionName={c.definitionName}
                    emptyMessage={c.emptyMessage}
                />,
            );
        },
        unmount() {
            root?.unmount();
            root = null;
            container.innerHTML = '';
            document.getElementById(HIDE_STYLE_ID)?.remove();
        },
    };
}
