import type { LayoutElement } from '../layout/context.js';

/** Structural UI element shape. Hosts retain their own renderer model and types. */
export interface CompositionElement extends LayoutElement {
  readonly name?: string;
  readonly action?: string;
  readonly script?: unknown;
  readonly slot?: string;
  readonly elements?: readonly CompositionElement[];
}
