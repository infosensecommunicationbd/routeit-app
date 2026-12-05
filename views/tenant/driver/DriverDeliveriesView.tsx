import React from 'react';
import DriverDeliveriesPane from './deliveries/components/DriverDeliveriesPane';

const DriverDeliveriesView: React.FC = () => {
  return (
    <div className="dashboard-page flex flex-col h-full" style={{ height: 'calc(100vh - 120px)' }}>
      <DriverDeliveriesPane />
    </div>
  );
};

export default DriverDeliveriesView;
