import React, { useId, useState } from 'react';
import { Info } from '@phosphor-icons/react';

export default function TelemetryPopover({
  title,
  children,
  triggerLabel = 'Notes',
  triggerTitle,
  triggerIcon: TriggerIcon = Info,
  triggerClassName = 'telemetry-notes-btn font-mono',
  groupClassName = 'telemetry-notes-group',
  popoverClassName = 'telemetry-popover-card font-mono'
}) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);

  const popoverContent = (
    <div className="telemetry-popover-inner">
      {title && (
        <h3 className="telemetry-popover-title">
          {title}
        </h3>
      )}
      <div className="telemetry-popover-body">
        {children}
      </div>
    </div>
  );

  return (
    <div className={groupClassName}>
      <button
          popoverTarget={id}
          aria-controls={id}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          type="button"
          className={`${triggerClassName} ${isOpen ? 'active' : ''}`}
          title={triggerTitle || `Click to view ${triggerLabel}`}
        >
          {TriggerIcon && <TriggerIcon size={13} weight="bold" />}
          <span>{triggerLabel}</span>
        </button>
      <div id={id} popover="auto" role="dialog" tabIndex={-1} aria-label={typeof title === 'string' ? title : triggerLabel}
        className={`telemetry-popup ${popoverClassName}`}
        onToggle={event => {
          const open = event.newState === 'open';
          setIsOpen(open);
          if (open) event.currentTarget.focus();
        }}>
        <button type="button" popoverTarget={id} popoverTargetAction="hide">Close</button>
        {popoverContent}
      </div>
    </div>
  );
}
