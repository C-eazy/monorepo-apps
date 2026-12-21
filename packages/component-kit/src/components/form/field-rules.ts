export function requiredRules(label: string, required: boolean | undefined, verb = "请填写") {
  return required ? [{ required: true, message: `${verb}${label}` }] : undefined;
}
