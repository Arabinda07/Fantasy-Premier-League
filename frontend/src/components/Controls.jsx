import { createContext, useContext, useLayoutEffect, useRef } from 'react';

export function Dialog({ isOpen, onClose, width, children, ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  return (
    <dialog {...props} ref={ref} className="matchday-dialog" style={{ width }}
      onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      {children}
    </dialog>
  );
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
      aria-checked={group.tabs ? undefined : selected} tabIndex={selected ? 0 : -1}
      onClick={() => group.onChange(value)}>
      {icon}{label}{endContent}
    </button>
  );
}
