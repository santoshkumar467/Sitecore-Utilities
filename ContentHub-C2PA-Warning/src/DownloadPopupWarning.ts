// Shows the asset page warning inside the Download dialogs.
//
// Content Hub gives no place to add content to these dialogs, so this works on the DOM:
//   1. a click on a download trigger starts a short wait for the dialog's <h2>,
//   2. when the <h2> appears, a copy of the warning that is already rendered on the
//      asset page is inserted right after it.
// The warning logic stays in Warning.tsx. If the page shows no warning, nothing is copied.
//
// NOTE: this depends on Content Hub's own markup (the trigger's data-testid and the dialog heading id).
// If Sitecore changes them after an upgrade, the dialogs stop showing the warning, so keep the dialog
// check in your regression tests. The selectors can be changed in the component config (downloadDialogs).

// ─── Settings ─────────────────────────────────────────────────────────────────

/** id of the element on the asset page that holds the rendered warning (set in index.tsx). */
const SOURCE_ID = 'c2pa-warning';

/** Class of the alert itself (see Warning.css). */
const ALERT_SELECTOR = '.aiWarning-banner';

export interface DialogTarget {
  /** Click target that opens the dialog. */
  triggerSelector: string;
  /** id of the dialog's <h2>; the warning is inserted right after it. */
  headingId: string;
}

/** The two single-asset download dialogs, as found in the Content Hub version this was built against. */
export const DEFAULT_DIALOGS: DialogTarget[] = [
  { triggerSelector: 'span[data-testid="all-download-options"]', headingId: 'Alldownloadoptions' },
  { triggerSelector: 'span[data-testid="custom-download"]', headingId: 'Customdownload' },
];

const SIDE_MARGIN = '25px';
/** How long to wait for the dialog to open after the click. */
const WAIT_FOR_DIALOG_MS = 3000;

const CLONE_ATTRIBUTE = 'data-ai-warning-copy';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** The alert currently shown on the asset page, or null when the page shows no warning. */
function findPageWarning(): HTMLElement | null {
  const source = document.querySelector<HTMLElement>(`[id="${SOURCE_ID}"]`);
  if (!source) return null;
  return source.matches(ALERT_SELECTOR) ? source : source.querySelector<HTMLElement>(ALERT_SELECTOR);
}

/** Copy of the alert for a dialog: unique ids, side margins, and a marker so it is only added once. */
function createDialogCopy(alert: HTMLElement): HTMLElement {
  const copy = alert.cloneNode(true) as HTMLElement;

  // The page and the dialog are in the same document, so ids must stay unique.
  [copy, ...Array.from(copy.querySelectorAll<HTMLElement>('[id]'))].forEach((element) => {
    if (element.id) element.id = `${element.id}-dialog`;
  });
  const labelledBy = copy.getAttribute('aria-labelledby');
  if (labelledBy) copy.setAttribute('aria-labelledby', `${labelledBy}-dialog`);

  copy.setAttribute('data-testid', 'ai-label-warning-dialog');
  copy.setAttribute(CLONE_ATTRIBUTE, 'true');

  // The alert is width: 100%, so use auto or the side margins would push it out of the dialog.
  copy.style.width = 'auto';
  copy.style.marginLeft = SIDE_MARGIN;
  copy.style.marginRight = SIDE_MARGIN;

  return copy;
}

function insertAfterHeading(heading: HTMLElement): void {
  if (heading.nextElementSibling?.hasAttribute(CLONE_ATTRIBUTE)) return; // already there

  const alert = findPageWarning();
  if (!alert) return; // no warning on the page, so none in the dialog

  heading.insertAdjacentElement('afterend', createDialogCopy(alert));
}

/** Calls back when an element with this id exists (now, or within WAIT_FOR_DIALOG_MS). Returns a cancel function. */
function whenHeadingAppears(headingId: string, callback: (heading: HTMLElement) => void): () => void {
  const existing = document.getElementById(headingId);
  if (existing) {
    callback(existing);
    return () => undefined;
  }

  let timer = 0;
  const observer = new MutationObserver(() => {
    const heading = document.getElementById(headingId);
    if (!heading) return;
    cancel();
    callback(heading);
  });
  const cancel = () => {
    observer.disconnect();
    window.clearTimeout(timer);
  };

  observer.observe(document.body, { childList: true, subtree: true });
  timer = window.setTimeout(cancel, WAIT_FOR_DIALOG_MS);
  return cancel;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Starts listening for clicks on the download triggers. Returns a function that stops it. */
export function initDownloadPopupWarning(dialogs: DialogTarget[] = DEFAULT_DIALOGS): () => void {
  let cancelWait = () => undefined as void;

  // One listener on the document (capture phase), so triggers rendered later are covered too.
  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const dialog = dialogs.find(({ triggerSelector }) => target.closest(triggerSelector));
    if (!dialog) return;

    cancelWait();
    cancelWait = whenHeadingAppears(dialog.headingId, insertAfterHeading);
  };

  document.addEventListener('click', onClick, true);
  return () => {
    document.removeEventListener('click', onClick, true);
    cancelWait();
  };
}
