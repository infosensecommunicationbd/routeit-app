import React from 'react';
import { Navigate } from 'react-router-dom';
import { useVerificationSteps } from '../DriverVerificationLayout';
import { firstOutstandingStep } from '../helpers';

/** `/driver/verify` itself: land on the first step the driver still owes, or
 *  on the review step once everything is in. */
const VerificationIndex: React.FC = () => {
  const { steps } = useVerificationSteps();
  return <Navigate to={firstOutstandingStep(steps).path} replace />;
};

export default VerificationIndex;
