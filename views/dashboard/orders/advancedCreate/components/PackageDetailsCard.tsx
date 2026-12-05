import React from 'react';
import SharedPackageDetailsCard from '../../../../../components/common/orderWizard/PackageDetailsCard';
import { WEIGHT_UNIT_OPTIONS } from '../constants';
import type { WeightUnit } from '../types';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Package details — thin merchant adapter over the shared presentational
// `PackageDetailsCard`. Maps the `items` hook group onto the shared card's
// plain props and re-adds the merchant-only "auto from items" affordances
// (the auto-fill hint + "Reset to auto"), which the customer wizard omits.
export const PackageDetailsCard: React.FC<{
  items: WizardGroups['items'];
}> = ({ items }) => {
  const {
    measurementMode, changeMeasurementMode,
    packageWeightInput, setPackageWeightInput,
    weightUnit, handleWeightUnitChange,
    weightManuallyEdited, setWeightManuallyEdited,
    packageLengthCm, setPackageLengthCm,
    packageWidthCm, setPackageWidthCm,
    packageHeightCm, setPackageHeightCm,
    dimensionsManuallyEdited, setDimensionsManuallyEdited,
    packageType, setPackageType,
    itemsWeightKg,
    itemsDimensionsCm,
  } = items;
  // Editing any dimension by hand flips the manual-override flag so the items
  // bounding-box auto-fill stands down — the same contract the weight field
  // uses. `Reset to auto` re-enables it and lets the effect repopulate.
  const editDimension = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setDimensionsManuallyEdited(true);
  };
  const hasItemDimensions = !!itemsDimensionsCm;
  return (
    <SharedPackageDetailsCard
      measurementMode={measurementMode}
      onMeasurementModeChange={changeMeasurementMode}
      weightInput={packageWeightInput}
      onWeightInputChange={(v) => {
        // Typing a weight flips the manual-override flag (and back off when
        // cleared) so the items auto-fill effect knows to stand down / resume.
        setPackageWeightInput(v);
        setWeightManuallyEdited(v.trim() !== '');
      }}
      weightUnit={weightUnit}
      onWeightUnitChange={(u) => handleWeightUnitChange(u as WeightUnit)}
      weightUnitOptions={WEIGHT_UNIT_OPTIONS}
      lengthCm={packageLengthCm}
      onLengthCmChange={editDimension(setPackageLengthCm)}
      widthCm={packageWidthCm}
      onWidthCmChange={editDimension(setPackageWidthCm)}
      heightCm={packageHeightCm}
      onHeightCmChange={editDimension(setPackageHeightCm)}
      packageType={packageType}
      onPackageTypeChange={setPackageType}
      autoFromItems={!weightManuallyEdited && itemsWeightKg > 0}
      onResetWeightToAuto={
        weightManuallyEdited && itemsWeightKg > 0
          ? () => { setPackageWeightInput(''); setWeightManuallyEdited(false); }
          : undefined
      }
      autoDimensionsFromItems={!dimensionsManuallyEdited && hasItemDimensions}
      onResetDimensionsToAuto={
        dimensionsManuallyEdited && hasItemDimensions
          ? () => {
              // Clear the flag first; the auto-fill effect repopulates the
              // three fields from the bounding box on the next render.
              setDimensionsManuallyEdited(false);
            }
          : undefined
      }
    />
  );
};

export default PackageDetailsCard;
