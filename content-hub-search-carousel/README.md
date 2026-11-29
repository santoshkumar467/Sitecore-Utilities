# Content Hub Search Carousel

A generic Sitecore Content Hub **External Component** (React + TypeScript) that
turns the out-of-the-box Search component into a horizontal Swiper carousel while
keeping all native behaviour (Download, Quick View, permissions, lifecycle status).

## How it works

1. `index.tsx` injects a style that sets the OOTB search to `opacity: 0`
   (not `display: none`, so its intersection observer still fires and cards load).
2. `SearchCarousel` renders a header and an empty Swiper.
3. `waitForReadyCards()` polls every 100 ms until the card count is unchanged
   for 1 s (or "no results" appears, or a 30 s timeout).
4. The real card DOM nodes are **moved** (not cloned) into Swiper slides, so event
   listeners are preserved.
5. The original search component is hidden and the hide style removed.

## Setup

1. Add an OOTB **Search** component to the page and note its identifier from
   DevTools: `data-testid="search-component-{identifier}"`.
2. Build the component and upload the script to Content Hub.
3. Fill in `configuration.json` with your identifiers and settings.

Requires: `react`, `react-dom`, `swiper` (v10+), `@sitecore/sc-contenthub-webclient-sdk`.

## Configuration

| Key | Default | Description |
| --- | --- | --- |
| `searchIdentifier` | required | Identifier of the OOTB Search component |
| `title` | none | Heading (header hidden if no title and no link) |
| `viewAllUrl` | none | "View all" link target |
| `viewAllLabel` | `View all` | Link text |
| `slidesPerView` | `6` | Number, or `auto` |
| `maxItems` | `20` | Max cards moved into the carousel |
| `cardWidth` / `cardHeight` | `172` / `285` | Card size in px |
| `definitionName` | `M.Asset` | Entity definition of cards to collect |
| `emptyMessage` | `No results` | Shown when the search returns nothing |

## Theming

Override CSS custom properties on `.sc-container`: `--sc-accent`,
`--sc-title-color`, `--sc-link-color`, `--sc-muted`, `--sc-bullet-border`,
`--sc-nav-color`.

## Caveats

This relies on OOTB DOM attributes (`data-testid`, `data-entity-id`,
`data-definition-name`). Re-test after every Content Hub upgrade.
