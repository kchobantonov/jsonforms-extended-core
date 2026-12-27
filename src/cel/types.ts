export type CelTextTranslator = (
  key: string,
  defaultMessage?: string,
) => string | undefined;

/** Operations required from the adapter's CEL runtime. */
export interface CelTextEnvironment<Environment> {
  clone(): Environment;
  hasVariable(name: string): boolean;
  registerVariable(name: string, type: 'dyn'): Environment;
  registerFunction(
    signature: string,
    callable: (...values: unknown[]) => unknown,
  ): Environment;
  evaluate(source: string, bindings: Record<string, unknown>): unknown;
}
