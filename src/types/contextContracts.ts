export type SortMode = 'added' | 'pathAsc' | 'pathDesc' | 'sizeAsc' | 'sizeDesc';

export interface SerializableContextFile {
  uri: string;
  relativePath: string;
  size: number;
  name: string;
}
export interface SerializableAutoContextFile { uri: string; relativePath: string; name: string; }

export interface ContextStateSnapshot {
  files: SerializableContextFile[];
  autoContextFiles: SerializableAutoContextFile[];
  sortMode: SortMode;
  tokenCount: number;
  context: string;
}

export interface CommandResult {
  success: boolean;
  message?: string;
  data?: unknown;
}

export interface AddUrisToContextResult extends CommandResult {
  added: string[];
  duplicates: string[];
  errors: string[];
}
export interface TrackAutoContextResult extends CommandResult { tracked: string[]; duplicates: string[]; errors: string[]; }
export interface ApplyAutoContextResult extends AddUrisToContextResult { trackedCount: number; }

export interface RemoveFromContextResult extends CommandResult {
  removed: string[];
  notFound: string[];
}

export interface GetContextResult extends CommandResult {
  context: string;
  tokenCount: number;
}

export interface GetContextFilesResult extends CommandResult {
  files: SerializableContextFile[];
}

export interface GetContextStateResult extends CommandResult {
  state: ContextStateSnapshot;
}
