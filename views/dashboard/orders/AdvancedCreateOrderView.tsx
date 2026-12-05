import React from 'react';
import { createPortal } from 'react-dom';
import { AddCustomerModal } from '../customers/dialogs/AddCustomerModal';
import OrderWizardShell from '../../../components/common/orderWizard/OrderWizardShell';

// Refactored helpers / constants / leaf components live under ./advancedCreate
// per Development Rule #18 (component-based React code). The main wizard
// component below is the composition root that wires them together; pure
// data, types, and view-only widgets are imported from those modules.
import type {
  StepKey,
  AdvancedCreateOrderViewProps,
} from './advancedCreate/types';
import { ScheduleModal } from './advancedCreate/dialogs/ScheduleModal';
import { useAdvancedCreateOrder } from './advancedCreate/hooks/useAdvancedCreateOrder';
import { EditModeGate } from './advancedCreate/components/EditModeGate';
import { FulfillmentChooserScreen } from './advancedCreate/components/FulfillmentChooserScreen';
import { WizardHeaderBar } from './advancedCreate/components/WizardHeaderBar';
import { WizardFooterBar } from './advancedCreate/components/WizardFooterBar';
import { apiCustomerToUi } from './advancedCreate/helpers';
import { OrderMapPane } from './advancedCreate/components/OrderMapPane';
import { CustomerStep } from './advancedCreate/components/CustomerStep';
import { RouteSection } from './advancedCreate/components/RouteSection';
import { ItemsStep } from './advancedCreate/components/ItemsStep';
import { OptionsStep } from './advancedCreate/components/OptionsStep';
import { ReviewStep } from './advancedCreate/components/ReviewStep';

const AdvancedCreateOrderView: React.FC<AdvancedCreateOrderViewProps> = ({ mode = 'merchant' }) => {
  // All wizard state, effects, and handlers live under
  // ./advancedCreate/hooks — composed in dependency order by
  // useAdvancedCreateOrder and returned as grouped objects. The view passes
  // those groups whole into the step components under
  // ./advancedCreate/components and keeps only the shell it renders itself
  // (portals, error banners, step gates, and the exit confirm).
  const {
    modeGates, wizard, reference, options, route, customer, items, drivers, map, fee, coupon, edit, submit,
  } = useAdvancedCreateOrder(mode);
  const { isEditMode, isDraft, isCustomerMode, isDashboardDark, showFulfillmentChooser } = modeGates;
  const {
    currentStep, stepError,
    showExitConfirm, setShowExitConfirm, confirmExit,
    showNewCustomer, setShowNewCustomer,
    mapSelectionTarget, customerChosen,
  } = wizard;
  const {
    scheduledDate, setScheduledDate,
    scheduledTime, setScheduledTime,
    scheduleViewMonth, setScheduleViewMonth,
    showScheduleModal, setShowScheduleModal,
  } = options;
  const { showMap, mapFullscreen } = map;
  const { editLoading, editError } = edit;
  const { submitError, saveDraft, canSaveDraft } = submit;

  // "Save draft & leave" is the third exit choice — offered on a new merchant
  // create OR while editing a draft, and only once enough was entered to save
  // (canSaveDraft). Mirrors the footer's Save-draft gate. saveDraft navigates
  // to the orders list itself on success (with the "Draft saved." toast), so it
  // reuses the SAME destination the discard path (confirmExit) would.
  const showExitSaveDraft = !isCustomerMode && (!isEditMode || isDraft) && canSaveDraft;

  /* ── Render ── */
  // Mirror the side-pane MapShell gate (see render below): wizard widens
  // only while the heavy map is actually mounted. Other steps recentre the
  // sidebar so the form has room to breathe.
  // Side-pane map is available on Route (pickup/dropoff entry), Options
  // (driver assignment — useful to see the route while picking a driver),
  // and Review (final double-check before placing the order). Customer +
  // items steps stay map-free for cleaner data entry.
  const mapPaneStepKeys: StepKey[] = ['customer', 'options', 'review'];
  const mapPaneEligibleStep = mapPaneStepKeys.includes(currentStep.key);
  const mapPaneVisible = mapSelectionTarget !== null || (showMap && mapPaneEligibleStep);
  const contentWidthClass = mapPaneVisible ? '' : 'mx-auto w-full max-w-4xl';

  // Edit mode: hold the wizard behind a loader/error until the order is
  // fetched and prefilled, so the empty create form never flashes first.
  if (isEditMode && (editLoading || editError)) {
    return <EditModeGate modeGates={modeGates} edit={edit} />;
  }

  // First step of the merchant create flow: choose how the order is fulfilled
  // before the wizard renders. Store pickup then hides customer location and
  // driver assignment.
  if (showFulfillmentChooser) {
    return <FulfillmentChooserScreen modeGates={modeGates} route={route} drivers={drivers} />;
  }

  return (
    <>
      {/* AddCustomerModal self-portals to document.body and self-scopes dark
          mode, so it renders at the same viewport-anchored width here as on the
          Customers page. No manual portal/dark wrapper needed. */}
      <AddCustomerModal
        showAddModal={showNewCustomer}
        setShowAddModal={setShowNewCustomer}
        // Auto-select the just-created customer into the order (mode →
        // saved) so the merchant doesn't have to re-find them, and so the
        // order links by customer_id instead of risking a duplicate at
        // submit. Closing here mirrors picking a saved card.
        onCustomerCreated={(c) => {
          customer.pickCustomer(apiCustomerToUi(c));
          setShowNewCustomer(false);
        }}
      />
      {showScheduleModal && createPortal(
        <div className={isDashboardDark ? 'dark-mode' : ''}>
          <ScheduleModal
            scheduleViewMonth={scheduleViewMonth}
            setScheduleViewMonth={setScheduleViewMonth}
            scheduledDate={scheduledDate}
            setScheduledDate={setScheduledDate}
            scheduledTime={scheduledTime}
            setScheduledTime={setScheduledTime}
            onClose={() => setShowScheduleModal(false)}
          />
        </div>,
        document.body
      )}
      <OrderWizardShell
        dark={isDashboardDark}
        contentWidthClass={contentWidthClass}
        mapFullscreen={mapFullscreen}
        mapPaneVisible={mapPaneVisible}
        errors={{ submitError, stepError }}
        header={
          // ── Top bar: back · doc icon · title · step/status · centered stepper · actions ──
          // One line, three columns. The left cluster (title + step counter + status)
          // and the right action cluster both flex-grow equally, so the step indicator
          // stays centered in the bar regardless of their content widths. The stepper
          // shows from xl and hides while the side-pane map is open (panel narrows to
          // 560px); the step counter then carries progress.
          <WizardHeaderBar
            modeGates={modeGates}
            wizard={wizard}
            reference={reference}
            submit={submit}
            mapPaneVisible={mapPaneVisible}
          />
        }
        mapPane={<OrderMapPane wizard={wizard} route={route} drivers={drivers} map={map} />}
        footer={<WizardFooterBar modeGates={modeGates} wizard={wizard} submit={submit} map={map} mapPaneEligibleStep={mapPaneEligibleStep} />}
        exitConfirm={{
          open: showExitConfirm,
          title: isEditMode ? 'Discard your changes?' : 'Discard this order?',
          message: isEditMode
            ? 'Your unsaved changes will be lost.'
            : 'Your progress will be lost and nothing will be saved.',
          onConfirm: confirmExit,
          onCancel: () => setShowExitConfirm(false),
          // Third choice: save the draft, then leave. saveDraft handles the
          // navigation to the orders list on success (and keeps the merchant
          // here with an error banner if the save fails).
          saveDraft: showExitSaveDraft ? {
            label: 'Save draft',
            onAction: () => { setShowExitConfirm(false); void saveDraft(); },
          } : undefined,
        }}
      >
        {/* Per-step title + description block intentionally removed:
         *   the stepper at the top already names the step, section
         *   cards label themselves, and required fields are marked
         *   with `*`, so the orientation copy was just noise. */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {/*  STEP 2 — Customer                                             */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {currentStep.key === 'customer' && (
          <CustomerStep wizard={wizard} customer={customer} mapPaneVisible={mapPaneVisible} />
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/*  Route (pickup + dropoffs) — shown on the Customer step once   */}
        {/*  a customer is chosen.                                         */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {currentStep.key === 'customer' && customerChosen && (
          <RouteSection modeGates={modeGates} wizard={wizard} route={route} customer={customer} map={map} />
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/*  STEP 1 — Items                                                */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {currentStep.key === 'items' && (
          <ItemsStep modeGates={modeGates} reference={reference} items={items} fee={fee} coupon={coupon} edit={edit} />
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/*  STEP 4 — Options                                              */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {currentStep.key === 'options' && (
          <OptionsStep modeGates={modeGates} wizard={wizard} options={options} drivers={drivers} fee={fee} coupon={coupon} />
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/*  STEP 5 — Review (driver + tags + summary)                     */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {currentStep.key === 'review' && (
          <ReviewStep
            modeGates={modeGates}
            wizard={wizard}
            reference={reference}
            options={options}
            route={route}
            customer={customer}
            items={items}
            drivers={drivers}
            map={map}
            fee={fee}
            coupon={coupon}
            submit={submit}
          />
        )}
      </OrderWizardShell>
    </>
  );
};

export default AdvancedCreateOrderView;
