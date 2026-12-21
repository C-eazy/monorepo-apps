import type { FormProps } from "@ai-admin/page-schema";
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { FormView, type FormViewHandle } from "../form/FormView";

export type FormApi = {
  fill: (id: string, data?: Record<string, unknown>) => void;
  validate: (id: string) => Promise<Record<string, unknown>>;
  attach: (id: string, handle: FormViewHandle) => () => void;
};

function createForms(): FormApi {
  const pending = new Map<string, Record<string, unknown> | undefined>();
  const mounted = new Map<string, FormViewHandle>();
  return {
    fill(id, data) {
      pending.set(id, data);
      mounted.get(id)?.fill(data);
    },
    async validate(id) {
      const handle = mounted.get(id);
      if (!handle) {
        throw new Error("表单没有显示，不能校验");
      }
      try {
        return await handle.validate();
      } catch {
        throw new Error("表单还有没填好的项");
      }
    },
    attach(id, handle) {
      mounted.set(id, handle);
      if (pending.has(id)) {
        handle.fill(pending.get(id));
      }
      return () => {
        if (mounted.get(id) === handle) {
          mounted.delete(id);
        }
      };
    },
  };
}

const FormContext = createContext<FormApi | null>(null);

export function FormProvider({ children }: { children: ReactNode }) {
  const api = useMemo(createForms, []);
  return <FormContext.Provider value={api}>{children}</FormContext.Provider>;
}

export function useForms() {
  return useContext(FormContext);
}

export function PageForm({ id, props }: { id: string; props: FormProps }) {
  const forms = useForms();
  const ref = useRef<FormViewHandle>(null);
  useEffect(() => {
    if (!forms || !ref.current) {
      return;
    }
    return forms.attach(id, ref.current);
  }, [forms, id]);
  return <FormView ref={ref} props={props} />;
}
