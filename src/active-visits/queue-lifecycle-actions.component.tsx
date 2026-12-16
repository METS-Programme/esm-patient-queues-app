import React, { useCallback, useState } from 'react';
import {
  Button,
  ComposedModal,
  InlineLoading,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from '@carbon/react';
import { Close, Pause, Restart } from '@carbon/react/icons';
import { showSnackbar } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { type PatientQueue } from '../types/patient-queues';
import {
  performQueueLifecycleAction,
  type QueueLifecycleAction,
} from './patient-queues.resource';

interface QueueLifecycleActionsProps {
  queueEntry: PatientQueue;
}

type ActionPresentation = {
  icon: React.ReactNode;
  label: string;
  confirmTitle: string;
  confirmBody: string;
};

const actionPresentation: Record<QueueLifecycleAction, (patientName: string) => ActionPresentation> = {
  HOLD: (name) => ({
    icon: <Pause size={16} />,
    label: 'Hold',
    confirmTitle: 'Hold patient',
    confirmBody: `Put ${name} on hold? They will stay in the queue and can be recalled.`,
  }),
  NO_SHOW: (name) => ({
    icon: <Close size={16} />,
    label: 'No Show',
    confirmTitle: 'Mark as no-show',
    confirmBody: `Mark ${name} as a no-show? They can still be recalled later.`,
  }),
  RECALL: (name) => ({
    icon: <Restart size={16} />,
    label: 'Recall',
    confirmTitle: 'Recall patient',
    confirmBody: `Recall ${name} back to being called?`,
  }),
  REOPEN: (name) => ({
    icon: <Restart size={16} />,
    label: 'Reopen',
    confirmTitle: 'Reopen queue entry',
    confirmBody: `Put ${name} back to waiting?`,
  }),
};

const actionsByStatus: Record<string, QueueLifecycleAction[]> = {
  PENDING: ['HOLD', 'NO_SHOW'],
  ON_HOLD: ['RECALL', 'REOPEN'],
  NO_SHOW: ['RECALL'],
};

/**
 * Lifecycle actions that must go through the provider queue endpoint:
 * hold / no-show on waiting entries, recall / reopen on held or no-show ones.
 */
const QueueLifecycleActions: React.FC<QueueLifecycleActionsProps> = ({ queueEntry }) => {
  const { t } = useTranslation();
  const [pendingAction, setPendingAction] = useState<QueueLifecycleAction | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const actions = actionsByStatus[queueEntry?.status] ?? [];
  if (actions.length === 0) {
    return null;
  }

  const patientName = queueEntry?.patient?.person?.display ?? t('thisPatient', 'this patient');

  const performAction = useCallback(
    async (action: QueueLifecycleAction) => {
      setSubmitting(true);
      try {
        await performQueueLifecycleAction(queueEntry.uuid, action);
        showSnackbar({
          title: t('queueActionSuccess', 'Queue updated'),
          subtitle: t('queueActionSuccessDetail', `Entry is now ${action.toLowerCase().replace('_', ' ')}`),
          kind: 'success',
          autoClose: true,
        });
        setPendingAction(null);
      } catch (error) {
        showSnackbar({
          title: t('queueActionError', 'Could not update the queue'),
          subtitle: error instanceof Error ? error.message : String(error),
          kind: 'error',
          autoClose: true,
        });
      } finally {
        setSubmitting(false);
      }
    },
    [queueEntry.uuid, t],
  );

  return (
    <>
      {actions.map((action) => {
        const presentation = actionPresentation[action](patientName);
        return (
          <Button
            key={action}
            kind="ghost"
            onClick={() => setPendingAction(action)}
            iconDescription={t(`queueAction_${action}`, presentation.label)}
            renderIcon={() => presentation.icon}
          />
        );
      })}

      {pendingAction && (
        <ComposedModal open onClose={() => (submitting ? undefined : setPendingAction(null))} size="sm">
          <ModalHeader
            title={t(`queueActionConfirm_${pendingAction}`, actionPresentation[pendingAction](patientName).confirmTitle)}
          />
          <ModalBody>
            {t(
              `queueActionConfirmBody_${pendingAction}`,
              actionPresentation[pendingAction](patientName).confirmBody,
            )}
          </ModalBody>
          <ModalFooter>
            <Button kind="secondary" onClick={() => setPendingAction(null)} disabled={submitting}>
              {t('cancel', 'Cancel')}
            </Button>
            {submitting ? (
              <InlineLoading description={t('saving', 'Saving…')} />
            ) : (
              <Button kind="danger" onClick={() => void performAction(pendingAction)}>
                {t('confirm', 'Confirm')}
              </Button>
            )}
          </ModalFooter>
        </ComposedModal>
      )}
    </>
  );
};

export default QueueLifecycleActions;
