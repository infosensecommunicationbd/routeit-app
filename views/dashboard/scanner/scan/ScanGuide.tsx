import React from 'react';
import { GuideCard, GuideNext, GuideNotes, GuideStep, GuideSteps, Ui, type GuideNextItem } from '../guide/GuideParts';
import type { PrintTab } from '../guide/printGuides';
import { SCAN_STAGES, SCAN_TONES } from './scanDisplay';

const NEXT: ReadonlyArray<GuideNextItem<PrintTab>> = [
  { text: 'No label on the parcel yet?', label: 'Print it from Labels', tab: 'labels' },
  { text: 'Want to see everything that was scanned?', label: 'Open the scan log', tab: 'log' },
];

const Answer: React.FC<{ tone: keyof typeof SCAN_TONES; children: React.ReactNode }> = ({ tone, children }) => (
  <li className="flex items-start gap-2">
    <span className={`mt-px shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${SCAN_TONES[tone].chip}`}>
      {SCAN_TONES[tone].label}
    </span>
    <span>{children}</span>
  </li>
);

/**
 * How to use the Scan tab, in the order somebody does it. Built from the same
 * parts as the other tabs' guides; its own file because the "read the answer"
 * step shows the coloured answers themselves.
 */
export const ScanGuide: React.FC<{ onGoTo?: (tab: PrintTab) => void }> = ({ onGoTo }) => (
  <GuideCard id="scan" title="How to scan a parcel">
    <GuideSteps>
      <GuideStep number={1} title="Get the parcel ready">
        Print the order's label and stick it on the parcel. A handheld scanner is optional: it plugs in and types the
        code for you. Without one, use this device's camera, or type the code yourself.
      </GuideStep>

      <GuideStep number={2} title="Choose where you are working">
        <ul className="space-y-0.5">
          {SCAN_STAGES.map((stage) => (
            <li key={stage.key}>
              <Ui>{stage.label}:</Ui> <span>{stage.hint}</span>
            </li>
          ))}
        </ul>
      </GuideStep>

      <GuideStep number={3} title="Scan the label, or type a code">
        With a scanner, point it at the QR code or the barcode on the label. With no scanner, select{' '}
        <Ui>Use camera</Ui>, allow the camera when your browser asks, and hold the label up to it. To type instead,
        enter any one of these and press the Enter key: the tracking code (it starts with{' '}
        <span className="font-mono text-gray-800" data-no-sentence-case="true">RT-</span>), the label number (it
        starts with <span className="font-mono text-gray-800" data-no-sentence-case="true">LBL-</span>), the order
        number, or the invoice number.
      </GuideStep>

      <GuideStep number={4} title="Read the answer and act on it">
        <ul className="space-y-1.5">
          <Answer tone="ok">The parcel belongs to an open order. Load it, pass it on or hand it over.</Answer>
          <Answer tone="warn">
            The parcel is yours, but something is off: the order is cancelled, archived, still a draft or already
            delivered, or the parcel was already scanned at this stage. The message says which. Select the order
            number in the answer to open the order before you decide.
          </Answer>
          <Answer tone="miss">
            Nothing on this account has that code. Put the parcel aside and check its label, or that the parcel is
            yours.
          </Answer>
        </ul>
      </GuideStep>

      <GuideStep number={5} title="Scan the next parcel">
        The code box clears and stays selected, so you can scan one parcel after another without touching the screen.
        Each answer also plays a short sound: one beep is fine, two beeps need a look, a low buzz is no match.
      </GuideStep>
    </GuideSteps>

    <GuideNotes>
      <li>Scanning only checks a parcel. It never changes an order, so update the order's status the way you do now.</li>
      <li>
        Every scan is saved with the time and who scanned, including the ones that did not match. An order's own scans
        are also listed on its page, under <Ui>Parcel scans</Ui>.
      </li>
      <li>
        The camera reads each parcel once while it is in view. Take the parcel away before you show the next one, and
        select <Ui>Stop camera</Ui> when you are done.
      </li>
      <li>
        At the delivery stage your browser may ask for your location. It is only used to warn you when you are far
        from the delivery address, and scanning works if you say no.
      </li>
    </GuideNotes>

    {onGoTo && <GuideNext items={NEXT} onGoTo={onGoTo} />}
  </GuideCard>
);

export default ScanGuide;
