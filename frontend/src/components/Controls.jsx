import { createContext, useContext, useLayoutEffect, useRef } from 'react';

export function Dialog({ isOpen, onClose, onDismissStart, width = 'min(36rem, 100%)', variant = 'focused', children, ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.inert = false;
    dialog.showModal();
    dialog.scrollTop = 0;
    return () => {
      dialog.close();
      if (document.activeElement === document.body) trigger?.focus({ preventScroll: true });
      if (document.activeElement === document.body) document.getElementById('main-content')?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  async function dismiss() {
    const dialog = ref.current;
    if (dialog.inert) return;
    onDismissStart?.();
    dialog.inert = true;
    const exit = dialog.getAnimations().find(animation => animation.animationName === 'wire-dismiss');
    // Reduced motion has no exit. A preference change can also cancel one in progress.
    if (exit) await exit.finished.catch(() => {});
    if (dialog.open) onClose();
  }

  return (
    <dialog {...props} ref={ref} className="matchday-dialog" data-variant={variant} style={{ width }}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => {
        if (event.target.closest('[data-dismiss]')) return dismiss();
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) dismiss();
      }}>
      {children}
    </dialog>
  );
}

export function Loading({ split = false, label = 'Loading…' }) {
  const rows = <div className="loading-rows" aria-hidden="true">
    <span className="skeleton" />
    <span className="skeleton" />
    <span className="skeleton" />
    <span className="skeleton" />
    <span className="skeleton" />
    <span className="skeleton" />
  </div>;
  return <div role="status" className="loading-view">
    <span className="wire-slug">{label}</span>
    {split ? <div className="lineup-grid">{rows}{rows}</div> : rows}
    {rows}
  </div>;
}

const Selection = createContext(null);

export function ChoiceGroup({ value, onChange, label, role = 'radiogroup', className, children }) {
  const navigate = event => {
    const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
    const index = buttons.indexOf(event.target);
    const next = {
      ArrowRight: (index + 1) % buttons.length,
      ArrowLeft: (index + buttons.length - 1) % buttons.length,
      ArrowUp: (index + buttons.length - 1) % buttons.length,
      ArrowDown: (index + 1) % buttons.length,
      Home: 0, End: buttons.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons[next].focus();
    buttons[next].click();
  };

  return (
    <Selection.Provider value={{ value, onChange, tabs: role === 'tablist' }}>
      <div className={className} role={role} aria-label={label} onKeyDown={navigate}>
        {children}
      </div>
    </Selection.Provider>
  );
}

export function Choice({ value, panelId, icon, label, endContent, ...props }) {
  const group = useContext(Selection);
  const selected = group.value === value;
  return (
    <button {...props} type="button" role={group.tabs ? 'tab' : 'radio'}
      aria-controls={panelId} aria-selected={group.tabs ? selected : undefined}
      aria-checked={group.tabs ? undefined : selected} tabIndex={props.tabIndex ?? (selected ? 0 : -1)}
      onClick={() => group.onChange(value)}>
      {icon}{label}{endContent}
    </button>
  );
}
