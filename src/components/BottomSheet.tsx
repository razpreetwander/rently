import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  title?: string;
  onClose: () => void;
  children: ReactNode;
}

export function BottomSheet({ title, onClose, children }: BottomSheetProps) {
  return (
    <div
      className="ov"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pn">
        <div className="grab" />
        {title && (
          <h2>
            <span>{title}</span>
            <button className="x" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </h2>
        )}
        {children}
      </div>
    </div>
  );
}
