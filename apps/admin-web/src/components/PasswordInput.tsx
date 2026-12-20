'use client';

import { InputHTMLAttributes, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  compact?: boolean;
}

export function PasswordInput({
  className = '',
  compact = false,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`${className} ${compact ? 'pr-8' : 'pr-10'}`.trim()}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className={`absolute inset-y-0 right-0 flex items-center text-slate-400 transition hover:text-slate-700 ${
          compact ? 'px-2' : 'px-3'
        }`}
      >
        {visible ? (
          <EyeOff className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        ) : (
          <Eye className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        )}
      </button>
    </div>
  );
}
