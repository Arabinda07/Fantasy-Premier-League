import { Dialog } from './Controls';
import { TeamForm } from './LiveTeamSyncModal';

export default function OnboardingModal({ isOpen, onClose, onDismissStart, onSyncSuccess, onExploreDemo }) {
  if (!isOpen) return null;
  function explore() {
    try {
      localStorage.setItem('fpl_has_onboarded', 'true');
    } catch { /* The demo works without storage. */ }
    onExploreDemo();
    onClose();
  }

  return <Dialog isOpen onClose={onClose} onDismissStart={onDismissStart} aria-labelledby="onboarding-title">
    <div className="modal-content team-settings">
      <div className="modal-header">
        <h2 id="onboarding-title" className="modal-title">Connect your FPL squad</h2>
        <button type="button" className="modal-close-btn" data-dismiss>Close</button>
      </div>
      <p>This browser remembers your public ID. Access is read-only. Make squad changes on official FPL.</p>
      <TeamForm onExploreDemo={explore} onSyncSuccess={async (...ids) => {
        if (await onSyncSuccess(...ids)) onClose();
      }} />
    </div>
  </Dialog>;
}
