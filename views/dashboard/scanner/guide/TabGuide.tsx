import React from 'react';
import { GuideCard, GuideNext, GuideNotes, GuideStep, GuideSteps } from './GuideParts';
import type { PrintGuide, PrintTab } from './printGuides';

/** One tab's how-to: numbered steps, things worth knowing, and where to go next. */
export const TabGuide: React.FC<{ guide: PrintGuide; onGoTo: (tab: PrintTab) => void }> = ({ guide, onGoTo }) => (
  <GuideCard id={guide.id} title={guide.title}>
    <GuideSteps>
      {guide.steps.map((step, index) => (
        <GuideStep key={step.title} number={index + 1} title={step.title}>
          {step.body}
        </GuideStep>
      ))}
    </GuideSteps>

    {guide.notes.length > 0 && (
      <GuideNotes>
        {guide.notes.map((note, index) => (
          // A fixed list that never reorders, so its position is a stable key.
          <li key={index}>{note}</li>
        ))}
      </GuideNotes>
    )}

    <GuideNext items={guide.next} onGoTo={onGoTo} />
  </GuideCard>
);

export default TabGuide;
