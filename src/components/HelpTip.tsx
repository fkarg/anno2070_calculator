import { useEffect, useId, useRef, useState } from 'react';

import { HELP_TOPICS, type HelpTopicId } from '../help-topics';

// A "?" that opens a short note with a link into the guide page.
export function HelpTip({ topic }: { topic: HelpTopicId }) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const id = useId();
  const { title, text, guide } = HELP_TOPICS[topic];

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !wrapper.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', close);
    };
  }, [open]);

  return (
    <span className="help-tip" ref={wrapper}>
      <button
        type="button"
        className="help-tip__button"
        aria-label={`Help: ${title}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((current) => !current)}
      >?</button>
      {open && (
        <span id={id} role="note" className="help-tip__note">
          <strong>{title}</strong>
          <span>{text}</span>
          <a href={`/guide.html#${guide}`} target="_blank" rel="noopener">More in the guide</a>
        </span>
      )}
    </span>
  );
}
