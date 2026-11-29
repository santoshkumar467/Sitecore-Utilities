import { FunctionComponent, useEffect, useRef, useState } from 'react';
// @ts-ignore
import 'swiper/css';
// @ts-ignore
import 'swiper/css/navigation';
// @ts-ignore
import 'swiper/css/pagination';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination } from 'swiper/modules';
import './SearchCarousel.css';

const POLL_MS = 100;
const STABLE_CYCLES_REQUIRED = 10; // 10 x 100ms = 1s without change
const TIMEOUT_MS = 30000;
const HIDE_STYLE_ID = 'sc-hide-search';

interface WaitOptions {
    searchIdentifier: string;
    definitionName: string;
    maxItems: number;
    isCancelled: () => boolean;
}

/**
 * Polls the (invisible) OOTB search component until its card count has been
 * stable for ~1s, then resolves with the card DOM nodes.
 * Resolves with [] when the OOTB component reports "no results".
 */
function waitForReadyCards({
    searchIdentifier,
    definitionName,
    maxItems,
    isCancelled,
}: WaitOptions): Promise<HTMLElement[]> {
    const scrollWrapperId = `search-scroll-wrapper-${searchIdentifier}`;
    const searchComponentId = `search-component-${searchIdentifier}`;
    const cardSelector = `[data-entity-id][data-definition-name="${definitionName}"]`;

    return new Promise((resolve) => {
        const start = Date.now();
        let lastCount = -1;
        let stableCycles = 0;

        const finish = (cards: HTMLElement[]) => {
            clearInterval(poll);
            resolve(cards);
        };

        const poll = setInterval(() => {
            if (isCancelled()) return finish([]);

            const component = document.querySelector<HTMLElement>(
                `[data-testid="${searchComponentId}"]`,
            );

            const noResults =
                component?.querySelector<HTMLElement>('[data-testid="no-results"]') ??
                document.querySelector<HTMLElement>('[data-testid="no-results"]');
            if (noResults) {
                noResults.style.display = 'none';
                return finish([]);
            }

            const scrollWrapper = document.getElementById(scrollWrapperId);
            if (!scrollWrapper) {
                if (Date.now() - start >= TIMEOUT_MS) finish([]);
                return;
            }

            const grid =
                scrollWrapper.querySelector<HTMLElement>('[data-testid="search-grid-wrapper"]') ??
                scrollWrapper;

            const cards = Array.from(grid.querySelectorAll<HTMLElement>(cardSelector));

            if (cards.length !== lastCount) {
                lastCount = cards.length;
                stableCycles = 0;
            } else {
                stableCycles++;
            }

            if (cards.length > 0 && stableCycles >= STABLE_CYCLES_REQUIRED) {
                clearInterval(poll);
                // Short delay so the last render can flush before nodes are moved.
                setTimeout(() => {
                    const finalCards = Array.from(
                        grid.querySelectorAll<HTMLElement>(cardSelector),
                    ).slice(0, maxItems);

                    if (component) component.style.display = 'none';
                    document.getElementById(HIDE_STYLE_ID)?.remove();
                    resolve(finalCards);
                }, 200);
                return;
            }

            if (Date.now() - start >= TIMEOUT_MS) {
                if (component) component.style.display = 'none';
                document.getElementById(HIDE_STYLE_ID)?.remove();
                finish(cards.slice(0, maxItems));
            }
        }, POLL_MS);
    });
}

export interface SearchCarouselProps {
    /** Identifier of the OOTB Search component (data-testid="search-component-{id}"). */
    searchIdentifier: string;
    title?: string;
    viewAllUrl?: string;
    viewAllLabel?: string;
    slidesPerView?: number | 'auto';
    maxItems?: number;
    cardWidth?: number;
    cardHeight?: number;
    /** Entity definition of the cards to collect, e.g. "M.Asset". */
    definitionName?: string;
    emptyMessage?: string;
}

const SearchCarousel: FunctionComponent<SearchCarouselProps> = ({
    searchIdentifier,
    title,
    viewAllUrl,
    viewAllLabel = 'View all',
    slidesPerView = 6,
    maxItems = 20,
    cardWidth = 172,
    cardHeight = 285,
    definitionName = 'M.Asset',
    emptyMessage = 'No results',
}) => {
    const swiperRef = useRef<HTMLDivElement>(null);
    const [status, setStatus] = useState<'loading' | 'ready' | 'empty'>('loading');

    useEffect(() => {
        let cancelled = false;

        waitForReadyCards({
            searchIdentifier,
            definitionName,
            maxItems,
            isCancelled: () => cancelled,
        }).then((cards) => {
            if (cancelled) return;

            const swiperWrapper =
                swiperRef.current?.querySelector<HTMLElement>('.swiper-wrapper');
            if (!swiperWrapper) return;

            if (cards.length === 0) {
                setStatus('empty');
                return;
            }

            swiperWrapper.innerHTML = '';
            cards.forEach((card) => {
                const slide = document.createElement('div');
                slide.className = 'swiper-slide sc-slide';
                // Move the node (do not clone) so OOTB event listeners survive.
                slide.appendChild(card);
                swiperWrapper.appendChild(slide);
            });

            setStatus('ready');
            const swiperEl = swiperRef.current?.querySelector<any>('.swiper');
            swiperEl?.swiper?.update();
        });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchIdentifier]);

    return (
        <div
            className="sc-container"
            style={
                {
                    '--sc-card-width': `${cardWidth}px`,
                    '--sc-card-height': `${cardHeight}px`,
                } as React.CSSProperties
            }
        >
            {(title || viewAllUrl) && (
                <div className="sc-header">
                    {title && <h2 className="sc-title">{title}</h2>}
                    {viewAllUrl && (
                        <a href={viewAllUrl} className="sc-view-all">
                            {viewAllLabel}
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <line x1="5" y1="12" x2="19" y2="12" />
                                <polyline points="12 5 19 12 12 19" />
                            </svg>
                        </a>
                    )}
                </div>
            )}

            <div ref={swiperRef} className="sc-swiper">
                <Swiper
                    spaceBetween={12}
                    slidesPerView={slidesPerView}
                    slidesPerGroup={slidesPerView === 'auto' ? 1 : slidesPerView}
                    pagination={{ clickable: true }}
                    navigation
                    modules={[Pagination, Navigation]}
                    style={{ width: '100%' }}
                    watchOverflow
                >
                    <SwiperSlide>
                        <div className="sc-status" role="status">
                            {status === 'empty' ? emptyMessage : 'Loading...'}
                        </div>
                    </SwiperSlide>
                </Swiper>
            </div>
        </div>
    );
};

export default SearchCarousel;
