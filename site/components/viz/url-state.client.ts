// URL state: every view keeps its parameters in the address, so a configured view is a link.
// A writer merges its own keys into the current query and never rebuilds it, so the keys of
// other views (and ?max=) survive. Values equal to their default are left out.
import { readState, writeState } from '../../src/lib/model.mjs';

export type State = Record<string, string | string[]>;

export function getState<T extends State>(defaults: T): T {
  return readState(location.search, defaults) as T;
}

export function setState(state: State, defaults: State) {
  const search = writeState(location.search, state, defaults);
  history.replaceState(history.state, '', `${location.pathname}${search}${location.hash}`);
}
