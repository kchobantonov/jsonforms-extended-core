import { registerBundledFonts, setFontRules } from './fontRegistry.js';
import { collectFonts } from './fontStylesheets.js';

export function createWebComponentFonts(namespace: string) {
  const baseId = `${namespace}-fonts`;
  const customId = `${baseId}-custom`;
  const owner = Symbol(customId);
  let document: Document | undefined;
  let custom = '';
  let revision = 0;

  function dispose() {
    revision++;
    if (document) setFontRules(document, customId, owner, []);
    document = undefined;
    custom = '';
  }

  return {
    update(nextDocument: Document, bundledCss: string, customCss: string) {
      if (document !== nextDocument) {
        dispose();
        document = nextDocument;
      }
      registerBundledFonts(nextDocument, baseId, customId, bundledCss);
      if (custom === customCss) return;
      custom = customCss;
      const current = ++revision;
      const { direct, imports } = collectFonts(nextDocument, customCss);
      setFontRules(nextDocument, customId, owner, direct);
      if (imports.length) {
        void Promise.all(imports).then((rules) => {
          if (current !== revision) return;
          setFontRules(nextDocument, customId, owner, [
            ...rules.flat(),
            ...direct,
          ]);
        });
      }
    },
    dispose,
  };
}
