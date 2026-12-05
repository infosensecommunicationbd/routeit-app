import React from 'react';
import SEO from '../../components/common/SEO';
import AppDownload from '../../components/landing/AppDownload';

const DownloadAppView: React.FC = () => {
  return (
    <div className="pt-24 pb-20 min-h-screen bg-white">
      <SEO
        title="Download app | Routeit mobile app"
        description="Download the Routeit customer and driver apps for Android."
        keywords="Routeit app, delivery app download, food delivery app, Android app"
      />
      <AppDownload />
    </div>
  );
};

export default DownloadAppView;
