import { Button } from '@/components/Button/Button';
import { Text } from '@/components/Text/Text';
import type { DeletionBlocker, DeletionCheck } from './lifecycleApi';

const FALLBACK: Record<DeletionBlocker, string> = {
  needs_deactivation: 'Deactivate this machine first.',
  sold: 'This machine was sold, so it can’t be deleted.',
  open_cases: 'Close this machine’s open cases first.',
  pending_transfer: 'A transfer of this machine is pending.',
  awaiting_final_invoice: 'This machine can’t be deleted yet. Try again later.',
  unpaid_invoices: 'This machine can’t be deleted in the app. Contact QuipTech support.',
  final_charge_due: 'This machine can’t be deleted in the app. Contact QuipTech support.',
};

/** Why the machine can't be deleted yet, and the step that unblocks it when there is one. */
export function DeletionBlocked({
  check,
  onDeactivate,
}: {
  check: DeletionCheck;
  onDeactivate: () => void;
}) {
  const blocker = check.blocker;
  // The app's own words, never `check.message`: the API's text can talk about payment, and the app
  // has no purchase flow (App Store guideline 3.1).
  const message = (blocker && FALLBACK[blocker]) || 'This machine can’t be deleted.';

  return (
    <>
      <Text variant="section">Can’t delete yet</Text>
      <Text color="muted">{message}</Text>
      {blocker === 'needs_deactivation' && (
        <Button label="Deactivate machine" variant="danger" onPress={onDeactivate} />
      )}
    </>
  );
}
