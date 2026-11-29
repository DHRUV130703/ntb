import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULTS, buildEmail } from './build.js';
import './mailkit.css';

// Internal tool at /mail-kit (not linked, not indexed): fill in a brand, preview the email,
// copy it and paste it into Gmail. Sends nothing by itself.
const STORE = 'ntb-mailkit';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    return saved ? { ...DEFAULTS, ...saved } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

function Field({ label, hint, value, onChange, multiline, placeholder, id }) {
  return (
    <label className="mk-field" htmlFor={id}>
      <span className="mk-field__label">{label}</span>
      {multiline ? (
        <textarea id={id} rows={3} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} type="text" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <span className="mk-field__hint">{hint}</span>}
    </label>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="mk-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="mk-toggle__track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

export default function MailKit() {
  const [f, setF] = useState(load);
  const [width, setWidth] = useState('desktop');
  const [toast, setToast] = useState('');
  const frame = useRef(null);
  const set = (k) => (v) => setF((prev) => ({ ...prev, [k]: v }));
  const email = useMemo(() => buildEmail(f), [f]);

  useEffect(() => {
    document.title = 'Email kit | NOT TO BRAG';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(f));
    } catch {
      /* private mode: nothing to keep */
    }
  }, [f]);

  // Grow the preview to the email's height so the whole email is visible.
  const fit = () => {
    const doc = frame.current?.contentDocument;
    if (doc?.body) frame.current.style.height = doc.documentElement.scrollHeight + 'px';
  };
  useEffect(() => {
    const t = setTimeout(fit, 120);
    return () => clearTimeout(t);
  }, [email.html, width]);

  const flash = (msg) => {
    setToast(msg);
    clearTimeout(flash.t);
    flash.t = setTimeout(() => setToast(''), 2600);
  };

  async function copyEmail() {
    // Same as selecting the rendered email and pressing ⌘C: Gmail keeps the design on paste.
    const doc = frame.current?.contentDocument;
    try {
      const sel = doc.getSelection();
      const range = doc.createRange();
      range.selectNodeContents(doc.body);
      sel.removeAllRanges();
      sel.addRange(range);
      const ok = doc.execCommand('copy');
      sel.removeAllRanges();
      if (ok) return flash('Email copied. Paste it into a new Gmail message.');
    } catch {
      /* fall through */
    }
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([email.html], { type: 'text/html' }),
          'text/plain': new Blob([email.text], { type: 'text/plain' }),
        }),
      ]);
      flash('Email copied. Paste it into a new Gmail message.');
    } catch {
      flash('Copy was blocked. Click into the preview, press ⌘A then ⌘C.');
    }
  }

  async function copySubject() {
    try {
      await navigator.clipboard.writeText(email.subject);
      flash('Subject copied.');
    } catch {
      flash('Copy was blocked. Select the subject and press ⌘C.');
    }
  }

  function download() {
    const slug = (f.brand || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([email.html], { type: 'text/html' }));
    a.download = `ntb-email-${slug || 'brand'}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const ready = email.missing.length === 0;

  return (
    <div className="mk">
      <header className="mk-top">
        <a href="/" className="mk-brand" aria-label="NOT TO BRAG home">
          <img src="/brand/ntb-mark-ink.png" alt="" width="44" />
          <span>Email kit</span>
        </a>
        <span className="mk-tag">Internal · not public</span>
      </header>

      <div className="mk-body">
        <form className="mk-form" onSubmit={(e) => e.preventDefault()}>
          <section>
            <h2>Who’s it for</h2>
            <div className="mk-row">
              <Field id="mk-name" label="First name" value={f.first_name} onChange={set('first_name')} placeholder="Ananya" />
              <Field id="mk-brand" label="Brand" value={f.brand} onChange={set('brand')} placeholder="Brand name" />
            </div>
          </section>

          <section>
            <h2>Subject</h2>
            <Field id="mk-subject" label="Subject line" value={f.subject} onChange={set('subject')} />
            <Field
              id="mk-pre"
              label="Preview text"
              hint="The grey line inboxes show next to the subject."
              value={f.preheader}
              onChange={set('preheader')}
            />
          </section>

          <section>
            <h2>Message</h2>
            <Field id="mk-hook" label="Opening line" value={f.hook} onChange={set('hook')} multiline />
            <Field id="mk-intro" label="Second paragraph" value={f.intro} onChange={set('intro')} multiline />
            <Toggle label="“See more on nottobrag.app” link" checked={f.show_site_link} onChange={set('show_site_link')} />
          </section>

          <section>
            <h2>Book a call</h2>
            <Field id="mk-ct" label="Heading" value={f.close_title} onChange={set('close_title')} />
            <Field id="mk-cx" label="Line under it" value={f.close_text} onChange={set('close_text')} multiline />
            <div className="mk-field">
              <span className="mk-field__label">Founder cards</span>
              <div className="mk-seg" role="radiogroup" aria-label="Founder cards">
                {[
                  ['both', 'Both'],
                  ['riddhi', 'Riddhi'],
                  ['dhruv', 'Dhruv'],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={f.cards === v}
                    className={f.cards === v ? 'is-on' : ''}
                    onClick={() => set('cards')(v)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <span className="mk-field__hint">Each card opens that founder’s booking calendar.</span>
            </div>
            <Toggle label="“Prefer to write?” line" checked={f.show_write} onChange={set('show_write')} />
          </section>

          <section>
            <h2>Sign-off</h2>
            <div className="mk-row">
              <Field id="mk-so" label="Sign-off" value={f.signoff} onChange={set('signoff')} />
              <Field id="mk-team" label="Signed by" value={f.team_name} onChange={set('team_name')} />
            </div>
          </section>

          <p className="mk-help">
            Use <b>{'{brand}'}</b> or <b>{'{first_name}'}</b> in any box to drop them in, and <b>**word**</b> for bold.
          </p>
          <button type="button" className="mk-reset" onClick={() => setF(DEFAULTS)}>
            Reset to the standard email
          </button>
        </form>

        <section className="mk-preview" aria-label="Email preview">
          <div className="mk-bar">
            <div className="mk-seg mk-seg--small" role="radiogroup" aria-label="Preview width">
              {[
                ['desktop', 'Desktop'],
                ['phone', 'Phone'],
              ].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={width === v} className={width === v ? 'is-on' : ''} onClick={() => setWidth(v)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="mk-actions">
              <button type="button" className="mk-btn mk-btn--light" onClick={copySubject}>
                <span className="mk-lg">Copy subject</span>
                <span className="mk-sm">Subject</span>
              </button>
              <button type="button" className="mk-btn mk-btn--light" onClick={download}>
                <span className="mk-lg">Download .html</span>
                <span className="mk-sm">.html</span>
              </button>
              <button type="button" className="mk-btn" onClick={copyEmail}>
                Copy email
              </button>
            </div>
          </div>

          <div className="mk-subject">
            <span>Subject</span>
            <b>{email.subject}</b>
          </div>
          {!ready && <p className="mk-warn">Still to fill in: {email.missing.join(', ')}.</p>}

          <div className={`mk-stage mk-stage--${width}`}>
            <iframe ref={frame} title="Email preview" srcDoc={email.html} onLoad={fit} />
          </div>

          <ol className="mk-steps">
            <li>
              Press <b>Copy email</b>, open Gmail from your own account and paste into a new message.
            </li>
            <li>
              Press <b>Copy subject</b> and paste it in. Turn off Gmail’s own signature for this email.
            </li>
            <li>Send it to yourself first, check it on your phone, then send it to the brand.</li>
          </ol>
        </section>
      </div>

      <div className={`mk-toast ${toast ? 'is-on' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
