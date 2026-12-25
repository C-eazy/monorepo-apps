import type { BindingTrigger, EventFlow, Spec } from "@ai-admin/page-schema";
import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";
import { DialogProvider, useDialogs } from "./dialog-state";
import { FormProvider, useForms } from "./form-state";
import { TableProvider, useTables } from "./table-state";
import { PageStateProvider, SourceRegistry, usePageStateStore, useSourceRegistry } from "./page-data";
import { ParentLinkProvider } from "./parent-link-state";
import { executeFlow, flowIsRunnable, type FlowRegistry } from "./run-flow";

type EventRunner = {
  has: (elementId: string, trigger: BindingTrigger) => boolean;
  run: (elementId: string, trigger: BindingTrigger, payload: unknown, currentSourceId: string, row?: unknown) => Promise<void>;
};

const idleRunner: EventRunner = {
  has: () => false,
  run: async () => undefined,
};

const EventRunnerContext = createContext<EventRunner>(idleRunner);

function resolveFlow(spec: Spec, elementId: string, trigger: BindingTrigger): EventFlow | undefined {
  const binding = spec.bindings?.find((item) => item.elementId === elementId && item.trigger === trigger);
  if (!binding) {
    return undefined;
  }
  if (binding.flow) {
    return binding.flow;
  }
  if (binding.eventId) {
    return spec.events?.[binding.eventId];
  }
  return undefined;
}

function EventRunnerBridge({ spec, children }: { spec: Spec; children: ReactNode }) {
  const specRef = useRef(spec);
  specRef.current = spec;
  const registry = useSourceRegistry();
  const state = usePageStateStore();
  const dialogs = useDialogs();
  const forms = useForms();
  const tables = useTables();
  const runner = useMemo<EventRunner>(() => {
    const flowRegistry = (): FlowRegistry => ({
      list: () => registry?.list() ?? [],
      get: (id) => registry?.get(id),
    });
    return {
      has(elementId, trigger) {
        const flow = resolveFlow(specRef.current, elementId, trigger);
        return Boolean(flow && flowIsRunnable(flow));
      },
      async run(elementId, trigger, payload, currentSourceId, row) {
        const flow = resolveFlow(specRef.current, elementId, trigger);
        if (!flow || !flowIsRunnable(flow)) {
          return;
        }
        try {
          await executeFlow({
            flow,
            payload,
            row,
            currentSourceId,
            registry: flowRegistry(),
            getState: () => state.get(),
            writeState: (path, value) => state.write(path, value),
            getFlow: (id) => specRef.current.events?.[id],
            dialogs,
            forms: forms ?? undefined,
            tables: tables ?? undefined,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "事件执行失败";
          registry?.get(currentSourceId)?.setError(message);
          console.error(message);
        }
      },
    };
  }, [dialogs, forms, registry, state, tables]);
  return <EventRunnerContext.Provider value={runner}>{children}</EventRunnerContext.Provider>;
}

export function PageRuntime({
  spec,
  children,
  design = false,
}: {
  spec: Spec;
  children: ReactNode;
  design?: boolean;
}) {
  return (
    <SourceRegistry>
      <PageStateProvider state={spec.state}>
        <DialogProvider>
          <FormProvider>
            <TableProvider>
              <ParentLinkProvider spec={spec} design={design}>
                <EventRunnerBridge spec={spec}>{children}</EventRunnerBridge>
              </ParentLinkProvider>
            </TableProvider>
          </FormProvider>
        </DialogProvider>
      </PageStateProvider>
    </SourceRegistry>
  );
}

export function useEventRunner() {
  return useContext(EventRunnerContext);
}
