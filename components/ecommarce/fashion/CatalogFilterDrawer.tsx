"use client";

import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { SlidersHorizontal, X } from "lucide-react";

export const CatalogFilterClose = Dialog.Close;

export function CatalogFilterDrawer({ children }: { children: ReactNode }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="aabru-filter-trigger">
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="aabru-filter-overlay" />
        <Dialog.Content className="aabru-filter-panel">
          <div className="aabru-filter-heading">
            <div>
              <Dialog.Title>Filter products</Dialog.Title>
              <Dialog.Description>Narrow down to your perfect piece.</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button type="button" className="aabru-icon-btn" aria-label="Close filters">
                <X size={22} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <div className="aabru-filter-scroll">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
