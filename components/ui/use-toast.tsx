"use client";

import { toast as sonnerToast } from "sonner";

export const toast = sonnerToast;

export type ToastProps = {
  title?: string;
  description?: string;
  variant?: "default" | "destructive";
};

export function useToast() {
  return {
    toast: ({ title, description, variant }: ToastProps) => {
      if (variant === "destructive") {
        return sonnerToast.error(title, {
          description,
        });
      }
      
      return sonnerToast(title, {
        description,
      });
    },
  };
}
