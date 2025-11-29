"use client";

import React from "react";
import { Stickers } from "./Stickers";
import { PixelButton, PixelCard } from "./pixel";
import { createPortal } from "react-dom";

interface PixelModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const PixelModal: React.FC<PixelModalProps> = ({ isOpen, onClose, title, children }) => {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!mounted || !isOpen) return null;

  // Use createPortal to render the modal outside the current DOM hierarchy
  // Note: Ensure your layout has a <div id="pixel-modal-root"></div> or just document.body
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop with pixel dither effect */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        style={{
          backgroundImage: "radial-gradient(#000 1px, transparent 1px)",
          backgroundSize: "4px 4px",
        }}
      />

      {/* Modal Content */}
      <div className="relative z-10 w-full max-w-md animate-pixel-bounce">
        <PixelCard className="flex flex-col max-h-[90vh] shadow-[8px_8px_0px_var(--px-outline)] border-4 border-[var(--px-outline)]">
          <div className="flex items-center justify-between p-4 border-b-4 border-[var(--px-outline)] bg-[var(--px-black)] text-[var(--px-white)]">
            <h3 className="font-pixel text-sm uppercase tracking-wide flex items-center gap-2">
              <Stickers.Star size={16} /> {title}
            </h3>
            <button
              onClick={onClose}
              className="hover:bg-[var(--px-white)] hover:text-[var(--px-black)] p-1 transition-colors"
            >
              <Stickers.Cross size={20} />
            </button>
          </div>

          <div className="p-6 overflow-y-auto font-pixel text-sm leading-relaxed bg-[var(--px-white)] text-[var(--px-black)]">
            {children}
          </div>
        </PixelCard>
      </div>
    </div>,
    document.body,
  );
};
