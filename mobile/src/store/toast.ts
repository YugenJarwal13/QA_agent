import { create } from 'zustand';

export type ToastTone = 'neutral' | 'success' | 'warning' | 'error';

export type Toast = {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
};

type ToastState = {
  current: Toast | null;
  show: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id?: number) => void;
};

let counter = 0;

export const useToast = create<ToastState>()((set, get) => ({
  current: null,
  show: (toast) => set({ current: { ...toast, id: ++counter } }),
  dismiss: (id) => {
    const cur = get().current;
    if (!cur || (id !== undefined && cur.id !== id)) return;
    set({ current: null });
  },
}));

export const toast = (t: Omit<Toast, 'id'>) => useToast.getState().show(t);

/** Job currently open in the live monitor; its completion banner would be redundant. */
let viewingJobId: string | null = null;
export const setViewingJob = (jobId: string | null) => {
  viewingJobId = jobId;
};
export const isViewingJob = (jobId: string) => viewingJobId === jobId;
