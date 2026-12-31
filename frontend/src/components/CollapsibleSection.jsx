import React from 'react';
export default function CollapsibleSection({
  title,
  subtitle,
  badge,
  badgeVariant = 'neutral',
  defaultOpen = false,
  isOpen: controlledIsOpen,
  onToggle,
  headerAction,
  className = '',
  children
}) {
  const [expanded, setExpanded] = React.useState(defaultOpen);
  const contentId = React.useId();
  const open = controlledIsOpen ?? expanded;
  return (
    <div className={`nike-collapsible-section ${className}`}>
      <div className="nike-collapsible-header-row">
        <button type="button" className="nike-collapsible-header" aria-expanded={open} aria-controls={contentId}
          onClick={() => { setExpanded(!open); onToggle?.(!open); }}>
          <span aria-hidden="true">{open ? '▾' : '▸'}</span>
          <span className="nike-collapsible-title-wrap">
            <span className="nike-collapsible-title">{title}</span>
            {badge && (
              <span className={`nike-collapsible-badge badge-${badgeVariant} font-mono`}>
                {badge}
              </span>
            )}
            {subtitle && (
              <span className="nike-collapsible-subtitle">{subtitle}</span>
            )}
          </span>
        </button>
        {headerAction}
      </div>
      <div id={contentId} hidden={!open} className="nike-collapsible-inner">{children}</div>
    </div>
  );
}
