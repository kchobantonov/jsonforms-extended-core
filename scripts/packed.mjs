import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  readdirSync,
  readFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

// Keep the consumer under the project so it can resolve the host peer.
const temp = mkdtempSync(resolve('.consumer-'));
try {
  execFileSync('pnpm', ['pack', '--pack-destination', temp]);
  const pkg = join(temp, 'node_modules/@chobantonov/jsonforms-extended-core');
  mkdirSync(pkg, { recursive: true });
  const archive = readdirSync(temp).find((path) => path.endsWith('.tgz'));
  execFileSync('tar', [
    '-xf',
    join(temp, archive),
    '-C',
    pkg,
    '--strip-components=1',
  ]);
  writeFileSync(join(temp, 'package.json'), '{"type":"module"}');
  writeFileSync(
    join(temp, 'consumer.ts'),
    `
 import { parseColor, serializeColor, projectValidationError, createLayoutContext, resolveBooleanOption, resolveClearable, resolveRestrict, canClearCheckboxGroup, choiceValueText } from '@chobantonov/jsonforms-extended-core';
 import {resolveGap} from '@chobantonov/jsonforms-extended-core/layout';
 import {compileIcuMessage} from '@chobantonov/jsonforms-extended-core/icu';
 if(compileIcuMessage('{count, plural, one {# item} other {# items}}').format({count:2},'en')!=='2 items') throw Error('unexpected packed ICU result');
 export const local = projectValidationError({ keyword: 'required', instancePath: '', params: { missingProperty: 'a/b' }, origin: 'host' }, '/a~1b', 'field');
 if (local?.instancePath !== '' || local.params.missingProperty !== '' || local.origin !== 'host') throw Error('unexpected packed diagnostic');
 const color = parseColor('rgba(255, 0, 0, 50%)');
 if (!color || serializeColor(color, 'hex') !== '#ff000080' || serializeColor(color, 'hex3') !== undefined) throw Error('unexpected packed color profile');
 const group = {type:'Group',elements:[{type:'Label',slot:'header'}]};
 if(createLayoutContext().groupRegions(group).header.length!==1 || resolveGap({gap:0},undefined,'row')!==0) throw Error('unexpected packed result');
 if (resolveBooleanOption('false', true, false) !== true) throw Error('unexpected packed boolean precedence');
 if(resolveClearable(undefined,undefined,false) || !resolveRestrict(undefined,undefined) || !canClearCheckboxGroup(['a'],false,1) || choiceValueText(false)!=='false') throw Error('unexpected packed choice result');
 `,
  );
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/typescript/bin/tsc'),
      '--ignoreConfig',
      '--module',
      'NodeNext',
      '--strict',
      '--declaration',
      '--target',
      'ES2022',
      'consumer.ts',
    ],
    { cwd: temp, stdio: 'inherit' },
  );
  writeFileSync(
    join(temp, 'consumer.cts'),
    readFileSync(join(temp, 'consumer.ts'), 'utf8'),
  );
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/typescript/bin/tsc'),
      '--ignoreConfig',
      '--module',
      'NodeNext',
      '--strict',
      '--declaration',
      '--target',
      'ES2022',
      'consumer.cts',
    ],
    { cwd: temp, stdio: 'inherit' },
  );
  execFileSync(process.execPath, ['consumer.cjs'], {
    cwd: temp,
    stdio: 'inherit',
  });
  execFileSync(process.execPath, ['consumer.js'], {
    cwd: temp,
    stdio: 'inherit',
  });
} finally {
  rmSync(temp, { recursive: true, force: true });
}
