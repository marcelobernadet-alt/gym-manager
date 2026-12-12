import React from 'react';

export const Spinner: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <div className={`${className} border-2 border-outline-variant border-t-primary rounded-full animate-spin`} />
);

export const FullScreenSpinner: React.FC = () => (
  <div className="min-h-screen bg-background flex items-center justify-center">
    <Spinner className="w-8 h-8" />
  </div>
);
