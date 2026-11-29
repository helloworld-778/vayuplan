"use client";

import { useCallback, useEffect, useRef } from "react";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface UseDialogFocusTrapOptions {
  /** Whether the modal/drawer dialog is currently open. */
  isOpen: boolean;
  /** Callback invoked when the user presses Escape or closes the dialog. */
  onClose: () => void;
  /** Optional element inside the dialog to receive initial focus on open. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** Optional CSS selector inside the dialog to focus on open when `initialFocusRef` is omitted. */
  initialFocusSelector?: string;
  /** Fall back to focusing `dialogRef.current` itself when no initial target matches. */
  fallbackFocusDialog?: boolean;
  /** Explicit trigger element to restore focus to when closing. */
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
  /** Initial focus delay in ms (allows enter animation/portal mount to settle). */
  focusDelayMs?: number;
}

export interface UseDialogFocusTrapReturn {
  /** Ref to attach to the dialog panel element trapping Tab navigation. */
  dialogRef: React.RefObject<HTMLDivElement | null>;
  /** Closes the dialog and restores focus to the trigger or prior element. */
  handleClose: () => void;
}

/**
 * Manages modal dialog accessibility: body scroll lock, initial focus transfer,
 * Tab/Shift+Tab focus trapping, Escape dismissal, and deterministic focus restoration.
 */
export function useDialogFocusTrap({
  isOpen,
  onClose,
  initialFocusRef,
  initialFocusSelector,
  fallbackFocusDialog = false,
  restoreFocusRef,
  focusDelayMs = 50,
}: UseDialogFocusTrapOptions): UseDialogFocusTrapReturn {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  const handleClose = useCallback(() => {
    onClose();
    const explicitTarget = restoreFocusRef?.current;
    const target =
      explicitTarget && document.contains(explicitTarget)
        ? explicitTarget
        : previousActiveRef.current && document.contains(previousActiveRef.current)
          ? previousActiveRef.current
          : null;

    if (target) {
      setTimeout(() => {
        target.focus();
      }, 0);
    }
  }, [onClose, restoreFocusRef]);

  useEffect(() => {
    if (!isOpen) return;

    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      previousActiveRef.current = document.activeElement;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = setTimeout(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
      } else if (dialogRef.current) {
        const matched = initialFocusSelector
          ? dialogRef.current.querySelector<HTMLElement>(initialFocusSelector)
          : null;
        if (matched) {
          matched.focus();
        } else if (fallbackFocusDialog) {
          dialogRef.current.focus();
        } else {
          dialogRef.current.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
        }
      }
    }, focusDelayMs);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      clearTimeout(timer);
    };
  }, [
    isOpen,
    handleClose,
    initialFocusRef,
    initialFocusSelector,
    fallbackFocusDialog,
    focusDelayMs,
  ]);

  return { dialogRef, handleClose };
}
