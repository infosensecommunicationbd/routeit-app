import React from 'react';
import { STEPS } from '../constants';
import OrderWizardHeaderBar from '../../../../../components/common/orderWizard/OrderWizardHeaderBar';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Thin adapter — maps the merchant wizard's hook groups into the shared,
// prop-driven <OrderWizardHeaderBar />. The header keeps the back arrow, title,
// centered stepper, and close; the Previous / Continue / submit cluster AND the
// map toggle now render in the pinned footer bar (WizardFooterBar).
export const WizardHeaderBar: React.FC<{
  modeGates: WizardGroups['modeGates'];
  wizard: WizardGroups['wizard'];
  reference: WizardGroups['reference'];
  submit: WizardGroups['submit'];
  mapPaneVisible: boolean;
}> = ({ modeGates, wizard, reference, submit, mapPaneVisible }) => {
  const { isEditMode } = modeGates;
  const { requestExit, stepIndex, jumpToStep, goPrev, goNext, isLastStep } = wizard;
  const { originalRefId, refId } = reference;
  const { isSubmitting, validationIssues, handleSubmit } = submit;
  return (
    <OrderWizardHeaderBar
      title={isEditMode ? <>Edit order <span data-no-sentence-case="true">{originalRefId || refId}</span></> : 'Add new order'}
      steps={STEPS}
      stepIndex={stepIndex}
      onJumpToStep={jumpToStep}
      canJumpTo={(idx) => idx <= stepIndex || idx === stepIndex + 1}
      onBack={requestExit}
      onClose={requestExit}
      showPrevious={stepIndex > 0}
      onPrevious={goPrev}
      isLastStep={isLastStep}
      onContinue={goNext}
      submit={{
        label: isEditMode ? 'Save changes' : 'Add order',
        onSubmit: handleSubmit,
        isSubmitting,
        disabled: isSubmitting || validationIssues.length > 0,
      }}
      hideStepper={mapPaneVisible}
      // Previous / Continue / submit + the map toggle moved to the pinned footer
      // bar (WizardFooterBar via OrderWizardShell `footer`); the header keeps
      // only the back arrow, title, stepper, and close.
      showActions={false}
    />
  );
};

export default WizardHeaderBar;
