// The warning triangle, used in two places:
//   - inside the alert (24px) as a React component: <WarningIcon />
//   - next to the "Created With AI" value on the asset page (16px), added to Content Hub's own markup
//
// To use your design system's icon instead, change this one file: both places read WARNING_TRIANGLE_PATH
// below (WarningIcon for the alert, createFieldIcon for the value).

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Rounded warning triangle with the exclamation cut out, on a 24 x 24 grid. Use with fill-rule evenodd. */
const WARNING_TRIANGLE_PATH =
  'M10.95 4.42Q12 2.6 13.05 4.42L21.35 18.78Q22.4 20.6 20.3 20.6L3.7 20.6Q1.6 20.6 2.65 18.78ZM11 9.3a1 1 0 0 1 2 0v4.6a1 1 0 0 1-2 0ZM12 15.9a1.15 1.15 0 1 1 0 2.3a1.15 1.15 0 0 1 0-2.3Z';

const FIELD_ICON_ATTRIBUTE = 'data-ai-warning-field-icon';

// ─── In the alert (React) ─────────────────────────────────────────────────────

export function WarningIcon({ size = 24 }: { size?: 16 | 24 }): React.JSX.Element {
  return (
    <svg
      className={size === 16 ? 'aiWarning-icon aiWarning-icon--small' : 'aiWarning-icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path fill="currentColor" fillRule="evenodd" d={WARNING_TRIANGLE_PATH} />
    </svg>
  );
}

// ─── Next to the "Created With AI" value (plain DOM) ─────────────────────────
// Plain DOM on purpose: this markup is added to a part of the page that Content Hub renders,
// so it is not part of this component's React tree.

function createFieldIcon(title: string): HTMLElement {
  const wrapper = document.createElement('span');
  wrapper.className = 'aiWarning-fieldIcon';
  wrapper.setAttribute(FIELD_ICON_ATTRIBUTE, 'true');
  wrapper.setAttribute('role', 'img');
  wrapper.setAttribute('aria-label', title); // the warning title is the accessible name

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'aiWarning-icon aiWarning-icon--small');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  path.setAttribute('d', WARNING_TRIANGLE_PATH);

  svg.appendChild(path);
  wrapper.appendChild(svg);
  return wrapper;
}

/** Puts the icon right after the value: inside the "None" text, or after the "Yes" chip. */
function placeIcon(field: HTMLElement, icon: HTMLElement): void {
  const noValue = field.querySelector<HTMLElement>('[data-testid="no-value"]'); // "None" is a <p>
  if (noValue) {
    noValue.appendChild(icon);
    return;
  }

  const chips = field.querySelectorAll<HTMLElement>('.MuiChip-root'); // "Yes" is an option-list chip
  const lastChip = chips[chips.length - 1];
  if (lastChip) {
    lastChip.insertAdjacentElement('afterend', icon);
    return;
  }

  field.appendChild(icon);
}

/**
 * Shows (title given) or removes (title null) the icon next to the "Created With AI" value of this asset.
 * The field's container is marked "<component id>.<asset id>.Content.<property name>" as a data-testid
 * (an id is accepted too), for example "...1234567.Content.CreatedWithAI". Inside it, the value is a <p data-testid="no-value"> ("None") or a chip ("Yes").
 * Returns a function that stops watching and removes the icon.
 */
export function showFieldWarningIcon(
  entityId: number,
  title: string | null,
  propertyName = 'CreatedWithAI',
): () => void {
  if (!entityId) return () => undefined;

  const marker = `.${entityId}.Content.${propertyName}`;
  const selector = `[data-testid$="${marker}"], [id$="${marker}"]`;
  const iconSelector = `[${FIELD_ICON_ATTRIBUTE}]`;
  const forEachField = (callback: (field: HTMLElement) => void) =>
    document.querySelectorAll<HTMLElement>(selector).forEach(callback);

  const apply = () => {
    forEachField((field) => {
      const existing = field.querySelector<HTMLElement>(iconSelector);
      if (!title) {
        existing?.remove();
        return;
      }
      if (!existing) {
        placeIcon(field, createFieldIcon(title));
      } else if (existing.getAttribute('aria-label') !== title) {
        existing.setAttribute('aria-label', title);
      }
    });
  };

  apply();
  if (!title) return () => undefined;

  // Content Hub may draw the field after this runs, or draw it again later: put the icon back.
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      apply();
    });
  };
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    if (frame) window.cancelAnimationFrame(frame);
    forEachField((field) => field.querySelectorAll(iconSelector).forEach((icon) => icon.remove()));
  };
}
