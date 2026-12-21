// The types of the package (src/index.d.mts) against what the code makes, checked by `tsc -p tsconfig.json` (the
// package's typecheck): a member that the code adds and the types leave out fails here. The member lists are those
// that set.test.mjs, run.test.mjs and keyRun.test.mjs check on the code's own output, in the same order.
import type { Answers, FirstRun, KeyAnswers, KeyFirstRun, LoadedKeyAnswers } from '../src/index.mjs';
import receiptAnswers from '../example/run-1/answers.json' with { type: 'json' };
import keyAnswers from '../example/key/answers/answers.json' with { type: 'json' };

/** true when T has exactly the members K: none more, none fewer. */
type Exactly<T, K extends PropertyKey> = [Exclude<keyof T, K>, Exclude<K, keyof T>] extends [never, never] ? true : false;

export const keyAnswersMembers: Exactly<KeyAnswers, 'format' | 'issuer' | 'identifiers' | 'build' | 'test_authority' | 'seal_policies' | 'facts' | 'standby' | 'keys'> = true;
export const loadedKeyAnswersMembers: Exactly<LoadedKeyAnswers, 'format' | 'issuer' | 'identifiers' | 'build' | 'test_authority' | 'seal_policies' | 'facts' | 'standby' | 'keys' | 'authority'> = true;
export const keyFirstRunMembers: Exactly<KeyFirstRun, 'run' | 'kind' | 'time' | 'issuer' | 'type_metadata_sha256' | 'facts' | 'items' | 'named' | 'standby' | 'pass'> = true;
export const firstRunStandby: Exactly<FirstRun['standby'], 'pass' | 'checks'> = true;
export const keyFirstRunStandby: Exactly<KeyFirstRun['standby'], 'pass' | 'checks'> = true;

// The example answers that the runners read hold every member that the types ask for.
export const receiptExample: Answers = { ...receiptAnswers, format: 'obt-issuer-test-answers/v0' };
export const keyExample: KeyAnswers = { ...keyAnswers, format: 'obt-issuer-test-key-answers/v0', keys: [keyAnswers.keys[0] as string, keyAnswers.keys[1] as string] };
