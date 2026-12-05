import React, { useState } from 'react';
import { sanitizePhone } from '../../utils/phoneValidation';

interface PhoneInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  disabled?: boolean;
}

const PhoneInput: React.FC<PhoneInputProps> = ({
  value,
  onChange,
  placeholder = 'e.g. +1234567890',
  required = false,
  className = '',
  disabled = false,
}) => {
  const [showError, setShowError] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const sanitized = sanitizePhone(raw);

    if (raw !== sanitized && raw.length > value.length) {
      setShowError(true);
      setTimeout(() => setShowError(false), 2000);
    } else {
      setShowError(false);
    }

    onChange(sanitized);
  };

  return (
    <div className="w-full">
      <input
        type="tel"
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        maxLength={17}
        className={className}
      />
      {showError && (
        <p className="mt-1 text-[10px] font-medium text-red-500">Maximum 16 digits allowed</p>
      )}
    </div>
  );
};

export default PhoneInput;
