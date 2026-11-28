# Content Hub: "Created With AI" / C2PA warning

A reusable **Sitecore Content Hub external component** that warns people before they download an asset whose AI label cannot be trusted:

| Situation | Warning |
|---|---|
| "Created With AI" is **not set** on an asset created on or after a start date (default 2023-01-01) | **State 1**: *Created with AI not set* |
| "Created With AI" is **Yes**, but the file carries **no C2PA digital source type** (no Content Credentials) | **State 2**: *Made with AI, no Content Credentials* |
| **No**, **Yes with Content Credentials**, or not set on an older asset | Nothing |

The warning is **informational**: no download option is ever disabled or blocked.

![The alert on the asset details page, the small icon next to the field value, and the copy in the download dialog](docs/c2pa-warning-example.png)

It shows up in three places, from **one** component instance on the asset details page:

1. **An alert** on the asset details page.
2. **A copy of the same alert** in the *All download options* and *Custom download* dialogs.
3. **A small icon** next to the *Created With AI* value. Screen readers read the warning title as its name.

Background and the reasoning behind the design: [the article](https://learning-sitecore.blogspot.com/2026/11/sitecore-content-hub-dam-c2pa-ai-label-warning.html).

---

## Quick start (about 15 minutes)

You need three things: copy the folder, register the bundle, put the component on the asset details page.

### 1. Check your Content Hub

- **C2PA detection is on**, so that Content Hub reads the manifest from uploaded files. See Sitecore's docs: [Detecting AI-generated content](https://doc.sitecore.com/ch/en/users/content-hub/detecting-ai-generated-content.html) and [Configure C2PA support](https://doc.sitecore.com/ch/en/users/content-hub/configure-c2pa-support.html).
- Your assets have a **single-select option list property** for the label, with the options *Yes* and *No* (and empty meaning "not set"). The default property name is `CreatedWithAI`. Another name works through config.
- The asset's **metadata rendition** (`/api/gateway/{assetId}/metadata`) is available and contains `JUMBF:ActionsDigitalSourceType` for files that carry Content Credentials.

Open `/api/entities/{assetId}` for one test asset and look at `properties.CreatedWithAI`. It should look like `{ "identifier": "YourNamespace.CreatedWithAI.Yes", "labels": { ... } }`, or `null`.

### 2. Add the files to your external-component project

Copy the contents of [`src/`](src) into your project, for example to `src/components/C2PAWarning/`. The entry point is `index.tsx` (default export `createExternalRoot`), as in Sitecore's [external component contract](https://doc.sitecore.com/ch/en/users/content-hub/configure-the-external-component.html).

Dependencies your project needs:

| Package | Why |
|---|---|
| `react`, `react-dom` (18+) | `createRoot` |
| `@mui/material`, `@emotion/react`, `@emotion/styled` | `Box`, `Typography`, `ThemeProvider` |
| `@sitecore/sc-contenthub-webclient-sdk` | the pre-authenticated client passed in the context |
| `typescript` | the sources are `.ts` / `.tsx` |

### 3. Build and register the bundle

Build it the way you build your other Content Hub external components, with `index.tsx` as the entry, then register it as described in Sitecore's documentation (linked above).

### 4. Put it on the asset details page

In the page configuration of the **asset details page**, add an *External component* and select this one. Place it at the **top of the right panel, above the tabs**. Paste your settings into its JSON config (start from [`config.example.json`](config.example.json); every key is optional).

**That is all.** You do **not** add the component to the download dialogs. The same instance copies its alert into them (see [How the dialogs work](#how-the-download-dialogs-work)).

### 5. Check it

| Test asset | Expect |
|---|---|
| Label empty, created after the start date | Alert + icon next to *None* |
| Label **Yes**, file without Content Credentials | Alert + icon next to *Yes* |
| Label **Yes**, file with Content Credentials | No alert, no icon |
| Label **No** | No alert, no icon |

Then open **Download → All download options** and **Custom download**: the alert should appear under the title.

---

## How it works

1. Reads the asset from `/api/entities/{id}`: the label (`properties.<createdWithAiProperty>`) and `created_on`.
2. **Only if the label is Yes**: reads `/api/gateway/{id}/metadata` and looks for `JUMBF:ActionsDigitalSourceType` (a string, or an array, often with duplicates).
3. Applies the rules (table at the top). They live in one pure file, [`WarningRules.ts`](src/WarningRules.ts), with unit tests.
4. **Only if there is a warning**: looks up the uploader with the SDK (`entities.getAsync(id, Minimal).createdBy` then `users.getUsernameAsync`) and shows the login in bold.
5. Renders the alert, adds the field icon, and keeps both in step when Content Hub redraws the page or the user saves a change.

**Fail-safe by design.** Unknown never becomes a warning:

| What goes wrong | Result |
|---|---|
| The entity or metadata request fails | No warning (not a false one) |
| The uploader cannot be found | The warning still shows, with the "without login" wording |
| The file has no manifest | Normal. Label *Yes* gives state 2, as intended |
| The asset has no creation date and the label is empty | No warning |

---

## Configuration

All keys are optional. Anything missing, blank or invalid falls back to the default.

| Key | Default | What it does |
|---|---|---|
| `aiLabelStartDate` | `"2023-01-01"` | Assets with no label, created on or after this date, get state 1. Use a date such as `2023-01-01` (read as UTC midnight). |
| `createdWithAiProperty` | `"CreatedWithAI"` | Name of the label property on your assets. |
| `yesIdentifier`, `noIdentifier` | `""` | Exact option identifiers for Yes / No. Leave empty and any identifier ending in `.Yes` / `.No` is accepted, whatever its namespace. |
| `state1Title`, `state1BodyWithLogin`, `state1BodyWithoutLogin` | see [`config.example.json`](config.example.json) | Wording for state 1. |
| `state2Title`, `state2BodyWithLogin`, `state2BodyWithoutLogin` | see [`config.example.json`](config.example.json) | Wording for state 2. |
| `downloadDialogs` | the two dialogs below | Which dialogs get a copy of the alert (see below). |

In the `...WithLogin` messages, `{login}` is replaced by the uploader's login, shown in **bold**. Messages are rendered as plain text, never as HTML.

---

## How the download dialogs work

Content Hub gives no place to add content to its download dialogs, so the component works on the page:

1. One click listener on the page waits for a click on a download trigger.
2. When the dialog's `<h2>` appears (up to 3 seconds), a **copy** of the alert already on the page is inserted right after it, with 25px side margins.
3. If the page shows no warning, the dialogs show none.

Because the dialogs copy the page's alert, they can never disagree with the page.

**This relies on Content Hub's own markup**, which can change between versions. The defaults were taken from the version this was built against:

```json
"downloadDialogs": [
  { "triggerSelector": "span[data-testid=\"all-download-options\"]", "headingId": "Alldownloadoptions" },
  { "triggerSelector": "span[data-testid=\"custom-download\"]", "headingId": "Customdownload" }
]
```

If your version differs, open the dialog, inspect the `<h2>` (copy its `id`) and the element you click to open it (copy a selector, usually its `data-testid`), and put them in the config. Add "warning shows in both dialogs" to your regression checks, since a markup change would remove the copy without any error.

---

## Styling

The look is controlled by CSS custom properties. Set any of them on the page, or map them to your design system's tokens:

```css
:root {
  --c2pa-warning-surface: var(--my-alert-surface);
  --c2pa-warning-border:  var(--my-alert-border);
}
```

| Property | Default | Controls |
|---|---|---|
| `--c2pa-warning-surface` | `#fff6db` | Alert background |
| `--c2pa-warning-border` | `#fabb00` | Alert border colour (1px) |
| `--c2pa-warning-text` | `#523d00` | Title and body text |
| `--c2pa-warning-icon` | `#997300` | Icon colour (alert and field icon) |
| `--c2pa-warning-radius` | `8px` | Corner radius |
| `--c2pa-warning-padding-x`, `--c2pa-warning-padding-y` | `16px`, `12px` | Inner padding |
| `--c2pa-warning-gap` | `12px` | Space between icon and text |
| `--c2pa-warning-margin-bottom` | `16px` | Space below the alert |
| `--c2pa-warning-font-size` | `14px` | Title and body size |
| `--c2pa-warning-font-weight-bold` | `700` | Title and login weight |
| `--c2pa-warning-icon-gap` | `8px` | Space between the field value and its small icon |

The layout rules in [`Warning.css`](src/Warning.css) use `!important` on purpose. The alert is copied into Content Hub's dialogs, whose own styles otherwise win and break the layout.

### Using your design system's icon

The triangle is defined once, in [`FieldWarningIcon.tsx`](src/FieldWarningIcon.tsx), and used for both the 24px alert icon and the 16px field icon. To use your own icon, change that one file.

---

## Accessibility

- The alert is a `role="note"` region named by its title (`aria-labelledby`).
- The field icon is `role="img"` with `aria-label` set to the **warning title**. The svg inside is hidden from assistive technology, so the title is not read twice.
- The icon is not interactive, so it does not take keyboard focus.

---

## Troubleshooting

Paste this in the browser console on the asset details page:

```js
const alert = document.querySelector('.aiWarning-banner:not([data-ai-warning-copy])');
console.log('alert for asset:', alert ? alert.getAttribute('aria-labelledby') : 'none (no warning for this asset)');
console.log('field containers:', [...document.querySelectorAll('[data-testid$=".Content.CreatedWithAI"], [id$=".Content.CreatedWithAI"]')]
  .map((e) => e.getAttribute('data-testid') || e.id));
console.log('field icons:', document.querySelectorAll('[data-ai-warning-field-icon]').length);
```

| Symptom | Likely cause |
|---|---|
| No alert at all | The asset has no warning by the rules (see the table at the top), or the property name differs. Check `/api/entities/{id}` and set `createdWithAiProperty`. |
| Alert shows, no small icon | The number in the field container's marker differs from the asset id, or the container is not on the page yet. The marker looks like `<componentId>.<assetId>.Content.<property>`. |
| No alert in a dialog | The dialog's trigger or heading id differs. Set `downloadDialogs`. |
| Label *Yes* gives state 2 for files that have Content Credentials | The metadata rendition does not contain `JUMBF:ActionsDigitalSourceType` for them. Check `/api/gateway/{id}/metadata`. |

---

## Tests

The rules are plain functions with no Content Hub or React imports, so they test without a browser:

```bash
npm i -D vitest
npx vitest run
```

[`tests/WarningRules.test.ts`](tests/WarningRules.test.ts) covers the label values, the source-type check, the start-date boundary (2022-12-31 vs 2023-01-01), a custom start date and a missing date.

---

## Files

| File | Purpose |
|---|---|
| `src/index.tsx` | External component entry (`createExternalRoot`) |
| `src/Warning.tsx` | The component: config, data loading, the alert |
| `src/WarningRules.ts` | Pure rules (what warns, and when) |
| `src/DownloadPopupWarning.ts` | Copies the alert into the download dialogs |
| `src/FieldWarningIcon.tsx` | The icon, in the alert and next to the field value |
| `src/Warning.css` | Styles and CSS custom properties |
| `config.example.json` | Every config key with its default |
| `tests/WarningRules.test.ts` | Unit tests for the rules |

## Limitations

## License

MIT. See [LICENSE](LICENSE).
- It checks that a digital source type **exists**. It does not verify the signature or the signer's trust. Content Hub stores validation details too, so treating an untrusted manifest as "unverified" is a natural extension.
- It works on the **asset details page**, because that is where the asset id comes from.
- One instance per page (the host element has a fixed id, `c2pa-warning`).
- Built against a Sitecore Content Hub SaaS tenant in November 2026. Markup-dependent parts (dialogs, field icon) may need adjusting on other versions.
