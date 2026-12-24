import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

import { HELP_TOPICS, type HelpTopicId } from '../help-topics';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedHelpTopic, moreInGuideLabel } from '../i18n/help-topics-i18n';

const MARGIN = 8;

// A "?" that shows a short note with a link into the guide page: on hover or
// focus, and pinned open by a click. The note is positioned against the
// viewport, so panels that clip their overflow cannot cut it off.
export function HelpTip({ topic }: { topic: HelpTopicId }) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({ visibility: 'hidden' });
  const wrapper = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const leaveTimer = useRef<number | undefined>(undefined);
  const { language } = useGameLanguage();
  const id = useId();
  const open = pinned || hovered;
  const baseTitle = HELP_TOPICS[topic].title;
  const { title, text, guide } = localizedHelpTopic(topic, language);

  // Below the button, shifted left as needed to stay inside the window;
  // above it when there is no room below.
  useLayoutEffect(() => {
    if (!open || !button.current || !note.current) return;
    const anchor = button.current.getBoundingClientRect();
    const { width, height } = note.current.getBoundingClientRect();
    const left = Math.max(MARGIN, Math.min(anchor.left, window.innerWidth - width - MARGIN));
    const below = anchor.bottom + 6;
    const top = below + height > window.innerHeight - MARGIN ? Math.max(MARGIN, anchor.top - height - 6) : below;
    setPosition({ left, top });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      const outside = !(event.target instanceof Node && wrapper.current?.contains(event.target));
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : outside) {
        setPinned(false);
        setHovered(false);
      }
    };
    // A fixed note would drift from its button while scrolling.
    const closeOnScroll = () => { setPinned(false); setHovered(false); };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [open]);

  const enter = () => {
    window.clearTimeout(leaveTimer.current);
    setHovered(true);
  };
  // A short grace period lets the pointer travel from the button to the note.
  const leave = () => {
    leaveTimer.current = window.setTimeout(() => setHovered(false), 150);
  };

  return (
    <span className="help-tip" ref={wrapper} onMouseEnter={enter} onMouseLeave={leave}>
      <button
        ref={button}
        type="button"
        className="help-tip__button"
        aria-label={`Help: ${baseTitle}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setPinned((current) => !current)}
        onFocus={enter}
        onBlur={leave}
      >?</button>
      {open && (
        <span id={id} ref={note} role="note" className="help-tip__note" style={position}>
          <strong>{title}</strong>
          <span>{text}</span>
          <a href={`/guide.html#${guide}`} target="_blank" rel="noopener">{moreInGuideLabel(language)}</a>
        </span>
      )}
    </span>
  );
}
