"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function Dialog({
  children,
  titleId,
  className,
  busy = false,
  onDismiss,
}: Readonly<{
  children: ReactNode;
  titleId: string;
  className: string;
  busy?: boolean;
  onDismiss: () => void;
}>) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={className}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={onDismiss}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onDismiss();
      }}
    >
      {children}
    </dialog>
  );
}
