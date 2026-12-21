import type { PageSource } from "@ai-admin/page-schema";
import { createContext, useContext } from "react";

export const StudioSourceContext = createContext<PageSource | undefined>(undefined);

export function useStudioSource() {
  return useContext(StudioSourceContext);
}
