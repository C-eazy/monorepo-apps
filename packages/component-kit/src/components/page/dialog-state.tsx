import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

type DialogApi = {
  isOpen: (id: string) => boolean;
  open: (id: string) => void;
  close: (id: string) => void;
};

const idleDialogs: DialogApi = {
  isOpen: () => false,
  open: () => undefined,
  close: () => undefined,
};

const DialogContext = createContext<DialogApi>(idleDialogs);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const api = useMemo<DialogApi>(
    () => ({
      isOpen: (id) => openIds.includes(id),
      open: (id) => setOpenIds((current) => (current.includes(id) ? current : [...current, id])),
      close: (id) => setOpenIds((current) => current.filter((item) => item !== id)),
    }),
    [openIds],
  );
  return <DialogContext.Provider value={api}>{children}</DialogContext.Provider>;
}

export function useDialogs() {
  return useContext(DialogContext);
}
