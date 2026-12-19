import { uuid } from '@/lib/ids';

/** Injectable clock and id source, so repositories are deterministic in tests. */
export type RepoContext = {
  now: () => number;
  uuid: () => string;
};

export const defaultContext: RepoContext = { now: () => Date.now(), uuid };
