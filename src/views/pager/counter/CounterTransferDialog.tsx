"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ahmedashrafgaber2018/ui";
import type { PagerQueue } from "@/types/pager";

export interface CounterTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAr: boolean;
  queues: PagerQueue[];
  transferQueueId: string;
  onTransferQueueChange: (value: string) => void;
  isPending: boolean;
  onConfirm: () => void;
}

export function CounterTransferDialog({
  open,
  onOpenChange,
  isAr,
  queues,
  transferQueueId,
  onTransferQueueChange,
  isPending,
  onConfirm,
}: CounterTransferDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="transfer-dialog">
        <DialogHeader>
          <DialogTitle>{t("pager.counter.transfer", "تحويل")}</DialogTitle>
        </DialogHeader>
        <div className="py-3">
          <Select value={transferQueueId} onValueChange={onTransferQueueChange}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {queues.map((q) => (
                <SelectItem key={q.id} value={String(q.id)}>
                  {isAr ? q.name_ar || q.name_en : q.name_en || q.name_ar}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel", "إلغاء")}
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={!transferQueueId || isPending}
            data-testid="confirm-transfer-btn"
          >
            {t("pager.counter.transfer", "تحويل")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
