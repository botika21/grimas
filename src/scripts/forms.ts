import { write, KEYS, lang, BASE } from './store';
import { setQuote } from './lists';

/**
 * All forms post to ONE configurable endpoint (e.g. Formspree: https://formspree.io/f/xxxx),
 * read from <meta name="gc-form-endpoint"> which is filled from PUBLIC_FORM_ENDPOINT at build time.
 * Empty endpoint = demo mode: nothing leaves the browser, the summary is shown on the thank-you page.
 */
const endpoint = () => document.querySelector<HTMLMetaElement>('meta[name="gc-form-endpoint"]')?.content.trim() || '';

function serialize(form: HTMLFormElement): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  new FormData(form).forEach((v, k) => {
    if (k.startsWith('_') || typeof v !== 'string') return;
    const prev = out[k];
    if (prev === undefined) out[k] = v;
    else out[k] = Array.isArray(prev) ? [...prev, v] : [prev, v];
  });
  return out;
}

/** Human-readable labels for the summary (taken from the form's own <label>s). */
function labels(form: HTMLFormElement): Record<string, string> {
  const map: Record<string, string> = {};
  form.querySelectorAll<HTMLInputElement>('input[name], select[name], textarea[name]').forEach((el) => {
    const l = el.id ? form.querySelector(`label[for="${el.id}"]`) : null;
    if (l && !map[el.name]) map[el.name] = (l.textContent || '').replace('*', '').trim();
  });
  return map;
}

async function send(type: string, payload: Record<string, unknown>): Promise<{ ok: boolean; demo: boolean }> {
  const url = endpoint();
  if (!url) return { ok: true, demo: true };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: `[grimascontrol.ro] ${type}`, form_type: type, lang: lang(), page: location.href, ...payload }),
  });
  return { ok: res.ok, demo: false };
}

function markInvalid(form: HTMLFormElement) {
  form.querySelectorAll<HTMLInputElement>('input, select, textarea').forEach((el) => {
    el.setAttribute('aria-invalid', String(!el.checkValidity()));
  });
}

export function initForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = form.dataset.form!;
      const status = form.querySelector<HTMLElement>('[data-form-status]');
      markInvalid(form);
      if (!form.checkValidity()) {
        if (status) status.textContent = form.dataset.invalid || '';
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
        return;
      }
      const hp = form.querySelector<HTMLInputElement>('input[name="_gotcha"]');
      if (hp && hp.value) return; // spam honeypot

      const data = serialize(form);
      const extra: Record<string, unknown> = {};
      if (type === 'quote') {
        // Attach the quote list (names + qty) captured from the rendered list.
        extra.items = Array.from(document.querySelectorAll<HTMLElement>('[data-quote-row]')).map((row) => ({
          id: row.dataset.quoteRow,
          name: row.dataset.name,
          url: row.dataset.url,
          qty: Number(row.querySelector<HTMLInputElement>('input[type=number]')?.value || 1),
        }));
      }
      const btn = form.querySelector<HTMLButtonElement>('button[type=submit]');
      const btnText = btn?.innerHTML;
      if (btn) { btn.disabled = true; btn.textContent = form.dataset.sending || '…'; }
      try {
        const res = await send(type, { ...data, ...extra });
        if (!res.ok) throw new Error('send failed');
        const summary = { type, data, labels: labels(form), items: extra.items ?? null, demo: res.demo, ts: Date.now() };
        if (form.dataset.inline !== undefined) {
          // newsletter / gated download: stay on the page
          if (status) status.textContent = form.dataset.success || 'OK';
          form.reset();
          form.dispatchEvent(new CustomEvent('form:done', { detail: summary }));
        } else {
          write(KEYS.submission, summary, 'session');
          if (type === 'quote') setQuote([]);
          window.location.href = form.dataset.thanks || `${BASE}/${lang()}/`;
        }
      } catch {
        if (status) status.textContent = form.dataset.error || 'Error';
      } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = btnText!; }
      }
    });
  });
}

