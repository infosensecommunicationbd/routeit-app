import React from 'react';
import OrderWizardFooterBar from '../../../../../components/common/orderWizard/OrderWizardFooterBar';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Thin adapter — maps the merchant wizard's hook groups into the shared,
// prop-driven <OrderWizardFooterBar />. These Previous / Continue / submit
// actions used to live in the top header; they now render in a pinned footer
// bar at the bottom of the form column (see OrderWizardShell `footer`).
export const WizardFooterBar: React.FC<{
  modeGates: WizardGroups['modeGates'];
  wizard: WizardGroups['wizard'];
  submit: WizardGroups['submit'];
  map: WizardGroups['map'];
  mapPaneEligibleStep: boolean;
}> = ({ modeGates, wizard, submit, map, mapPaneEligibleStep }) => {
  const { isEditMode, isDraft, isCustomerMode } = modeGates;
  const { stepIndex, goPrev, goNext, isLastStep } = wizard;
  const { isSubmitting, validationIssues, handleSubmit, saveDraft, publishDraftAction, canSaveDraft } = submit;
  const { showMap, setShowMap } = map;
  // "Save draft" is offered on a new merchant create OR while editing a draft —
  // never when editing a live order (nothing to draft) and never for customers.
  const showSaveDraft = !isCustomerMode && (!isEditMode || isDraft);
  return (
    <OrderWizardFooterBar
      showPrevious={stepIndex > 0}
      onPrevious={goPrev}
      isLastStep={isLastStep}
      onContinue={goNext}
      // Map toggle now lives in the footer (left of Previous) so toggling it no
      // longer shifts the Previous / Continue cluster in the top bar.
      mapToggle={{
        eligible: mapPaneEligibleStep,
        active: showMap,
        onToggle: () => setShowMap((prev) => !prev),
      }}
      submit={{
        // Editing a draft flips the primary to Publish (which persists the
        // latest edits, then flips the order live).
        label: isDraft ? 'Publish order' : isEditMode ? 'Save changes' : 'Add order',
        onSubmit: isDraft ? publishDraftAction : handleSubmit,
        isSubmitting,
        disabled: isSubmitting || validationIssues.length > 0,
      }}
      secondaryAction={showSaveDraft ? {
        label: 'Save draft',
        onSubmit: saveDraft,
        isSubmitting,
        disabled: isSubmitting || !canSaveDraft,
      } : undefined}
    />
  );
};

export default WizardFooterBar;
