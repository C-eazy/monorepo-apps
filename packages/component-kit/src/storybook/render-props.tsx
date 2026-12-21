import type { ComponentType } from "react";

export function renderProps<T extends { props: object }>(
  View: ComponentType<{ props: T["props"] }>,
  sample: T,
) {
  const schemaKeys = new Set(Object.keys(sample.props));

  return (args: T["props"] & Record<string, unknown>) => {
    const props = {} as Record<string, unknown>;
    const events: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(args)) {
      if (schemaKeys.has(key)) props[key] = value;
      else events[key] = value;
    }

    const EventView = View as ComponentType<
      { props: T["props"] } & Record<string, unknown>
    >;
    return <EventView props={props as T["props"]} {...events} />;
  };
}
