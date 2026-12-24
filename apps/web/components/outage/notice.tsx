"use client";

import type { Notice } from "@outage/shared";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog";

/** Модальное предупреждение: только когда графики не действуют. */
export function EmergencyDialog({
  text,
  open,
  onOpenChange,
}: {
  text: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogBackdrop className="eu-dialog-backdrop" />
      <AlertDialogContent className="eu-dialog" data-variant="emergency">
        <div className="eu-dialog-hazard" aria-hidden="true" />
        <div className="eu-dialog-inner">
          <span className="eu-dialog-jp" aria-hidden="true">
            非常事態
          </span>
          <AlertDialogTitle className="eu-dialog-title">
            Графіки зараз не діють
          </AlertDialogTitle>
          <AlertDialogDescription className="eu-dialog-desc ot-dialog-desc">
            {text}
          </AlertDialogDescription>
          <div className="eu-dialog-actions">
            <AlertDialogClose className="eu-btn" data-variant="emergency">
              Зрозуміло
            </AlertDialogClose>
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Объявление на странице: остаётся и после закрытия диалога. */
export function NoticeBanner({ notice }: { notice: Notice }) {
  return (
    <section
      className="ot-notice"
      data-emergency={notice.isEmergency ? "" : undefined}
      aria-label="Оголошення ДТЕК"
    >
      <span className="ot-notice-k">
        {notice.isEmergency ? "Графіки не діють" : "Оголошення ДТЕК"}
      </span>
      <p className="ot-notice-text">{notice.text}</p>
    </section>
  );
}
