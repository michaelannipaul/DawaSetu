'use client';

import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface MotionDrawerProps {
  children: React.ReactNode;
  direction?: 'left' | 'right';
  width?: number;
  backgroundColor?: string;
  clsBtnClassName?: string;
  contentClassName?: string;
  btnClassName?: string;
}

export const MotionDrawer: React.FC<MotionDrawerProps> = ({
  children,
  direction = 'left',
  width = 300,
  backgroundColor = '#ffffff',
  clsBtnClassName = 'bg-slate-900 text-white',
  contentClassName = 'bg-white border-r border-slate-200 text-slate-900',
  btnClassName = 'bg-white text-slate-900 p-2 rounded-full shadow-xs border border-slate-200',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={btnClassName}
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex bg-slate-900/45 backdrop-blur-xs">
          <div
            className={`relative h-full p-5 shadow-2xl ${contentClassName} ${
              direction === 'right' ? 'ml-auto' : ''
            }`}
            style={{ width, backgroundColor }}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={`mb-4 ml-auto flex h-8 w-8 items-center justify-center rounded-full ${clsBtnClassName}`}
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {children}
          </div>
          <div className="flex-1" onClick={() => setOpen(false)} />
        </div>
      )}
    </>
  );
};

export default MotionDrawer;
