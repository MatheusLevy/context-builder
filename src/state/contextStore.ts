import * as path from 'path';
import * as vscode from 'vscode';
import { buildContextXml } from '../core/contextXmlBuilder';
import { parseNotebook, buildNotebookXml } from '../core/notebookParser';
import { countApproximateTokens } from '../core/tokenCounter';
import {
  AddUrisToContextResult,
  ApplyAutoContextResult, TrackAutoContextResult, SerializableAutoContextFile,
  ContextStateSnapshot,
  RemoveFromContextResult,
  SerializableContextFile,
  SortMode
} from '../types/contextContracts';

export interface ContextFile {
  uri: string;
  relativePath: string;
  content: string;
  size: number;
  name: string;
}

type AddErrorCode =
  | 'NON_FILE_SCHEME'
  | 'ALREADY_IN_CONTEXT'
  | 'MAX_FILES_REACHED'
  | 'NOT_A_FILE'
  | 'MAX_FILE_SIZE_EXCEEDED'
  | 'BINARY_FILE'
  | 'READ_FAILED';

interface AddFileError {
  path: string;
  code: AddErrorCode;
  message: string;
}

interface StoredState {
  files: ContextFile[];
  sortMode: SortMode;
  autoContextUris?: string[];
}

const SORT_MODES: ReadonlySet<SortMode> = new Set([
  'added',
  'pathAsc',
  'pathDesc',
  'sizeAsc',
  'sizeDesc'
]);

export class ContextStore implements vscode.Disposable {
  private readonly storageKey = 'contextBuilder.files.v1';
  private readonly onDidChangeEmitter = new vscode.EventEmitter<void>();

  private files: ContextFile[] = [];
  private sortMode: SortMode = 'added';
  private autoContextUris: string[] = [];

  readonly onDidChangeState = this.onDidChangeEmitter.event;
  readonly onDidChangeContext = this.onDidChangeState;
  readonly onDidChange = this.onDidChangeState;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.restore();
  }

  dispose(): void {
    this.onDidChangeEmitter.dispose();
  }

  static resolveUri(input: string | vscode.Uri): vscode.Uri | null {
    if (input instanceof vscode.Uri) {
      return input;
    }

    if (typeof input !== 'string') {
      return null;
    }

    const value = input.trim();
    if (!value) {
      return null;
    }

    const looksLikeUri = /^[A-Za-z][A-Za-z0-9+.-]*:/.test(value);
    if (looksLikeUri && !path.isAbsolute(value)) {
      try {
        return vscode.Uri.parse(value, true);
      } catch {
        // Continue trying path-based resolution.
      }
    }

    if (path.isAbsolute(value)) {
      return vscode.Uri.file(value);
    }

    const folders = vscode.workspace.workspaceFolders;
    if (folders && folders.length > 0) {
      return vscode.Uri.joinPath(folders[0].uri, value);
    }

    return null;
  }

  getFiles(): ContextFile[] {
    return this.sortFiles(this.files);
  }

  getSerializableFiles(): SerializableContextFile[] {
    return this.getFiles().map(file => ({
      uri: file.uri,
      relativePath: file.relativePath,
      size: file.size,
      name: file.name
    }));
  }

  getSerializableState(): ContextStateSnapshot {
    return {
      files: this.getSerializableFiles(),
      autoContextFiles: this.getSerializableAutoContextFiles(),
      sortMode: this.sortMode,
      tokenCount: this.getTokenCount(),
      context: this.getContextString()
    };
  }
  getAutoContextUris(): vscode.Uri[] { return this.autoContextUris.map(value => this.parseUriOrFile(value)); }
  getAutoContextCount(): number { return this.autoContextUris.length; }
  getSerializableAutoContextFiles(): SerializableAutoContextFile[] { return this.getAutoContextUris().map(uri => ({ uri: uri.toString(), relativePath: this.toRelativePath(uri), name: this.extractName(this.toRelativePath(uri), uri) })); }
  async trackAutoContextUris(uris: readonly vscode.Uri[]): Promise<TrackAutoContextResult> {
    const result: TrackAutoContextResult = { success: true, tracked: [], duplicates: [], errors: [] };
    const existing = new Set(this.autoContextUris.map(value => this.toStoredComparisonKey(value)));
    for (const uri of uris) {
      if (uri.scheme !== 'file') { result.errors.push(`[NON_FILE_SCHEME] ${uri}: Resource is not a local file.`); continue; }
      const key = this.toComparisonKey(uri);
      if (existing.has(key)) { result.duplicates.push(uri.toString()); continue; }
      try { const stat = await vscode.workspace.fs.stat(uri); if ((stat.type & vscode.FileType.File) === 0) { result.errors.push(`[NOT_A_FILE] ${this.displayPath(uri)}: Resource is not a regular file.`); continue; } }
      catch (error) { result.errors.push(`[STAT_FAILED] ${this.displayPath(uri)}: ${error instanceof Error ? error.message : 'Could not inspect file.'}`); continue; }
      this.autoContextUris.push(uri.toString()); existing.add(key); result.tracked.push(uri.toString());
    }
    if (result.tracked.length) { await this.persist(); this.onDidChangeEmitter.fire(); }
    return result;
  }
  async clearAutoContext(): Promise<void> { if (!this.autoContextUris.length) return; this.autoContextUris = []; await this.persist(); this.onDidChangeEmitter.fire(); }
  async applyAutoContext(): Promise<ApplyAutoContextResult> { const trackedUris = this.getAutoContextUris(); this.files = []; const result = await this.addFromUrisInternal(trackedUris); await this.persist(); this.onDidChangeEmitter.fire(); return { ...result, trackedCount: trackedUris.length }; }

  getSortMode(): SortMode {
    return this.sortMode;
  }

  async setSortMode(sortMode: SortMode): Promise<void> {
    if (this.sortMode === sortMode) {
      return;
    }

    this.sortMode = sortMode;
    await this.persist();
    this.onDidChangeEmitter.fire();
  }

  getContextString(): string {
    return buildContextXml(this.getFiles());
  }

  getTokenCount(): number {
    return countApproximateTokens(this.getContextString());
  }

  async removeByUri(uri: string | vscode.Uri): Promise<RemoveFromContextResult> {
    const resolved = ContextStore.resolveUri(uri);
    if (!resolved) {
      return {
        success: false,
        message: `Could not resolve URI: ${String(uri)}`,
        removed: [],
        notFound: [String(uri)]
      };
    }

    return this.removeByUris([resolved]);
  }

  async removeByUris(uris: readonly vscode.Uri[]): Promise<RemoveFromContextResult> {
    const targetMap = new Map<string, string>();
    for (const uri of uris) {
      targetMap.set(this.toComparisonKey(uri), uri.toString());
    }

    if (targetMap.size === 0) {
      return {
        success: false,
        message: 'No URIs provided.',
        removed: [],
        notFound: []
      };
    }

    const removedKeys = new Set<string>();
    const nextFiles: ContextFile[] = [];

    for (const file of this.files) {
      const key = this.toStoredComparisonKey(file.uri);
      if (targetMap.has(key)) {
        removedKeys.add(key);
        continue;
      }

      nextFiles.push(file);
    }

    if (removedKeys.size > 0) {
      this.files = nextFiles;
      await this.persist();
      this.onDidChangeEmitter.fire();
    }

    const removed: string[] = [];
    const notFound: string[] = [];

    for (const [key, rawUri] of targetMap) {
      if (removedKeys.has(key)) {
        removed.push(rawUri);
      } else {
        notFound.push(rawUri);
      }
    }

    return {
      success: true,
      removed,
      notFound
    };
  }

  async clear(): Promise<void> {
    if (this.files.length === 0) {
      return;
    }

    this.files = [];
    await this.persist();
    this.onDidChangeEmitter.fire();
  }

  async addFromUris(uris: readonly vscode.Uri[]): Promise<AddUrisToContextResult> {
    const result = await this.addFromUrisInternal(uris);
    if (result.added.length > 0) { await this.persist(); this.onDidChangeEmitter.fire(); }
    return result;
  }

  private async addFromUrisInternal(uris: readonly vscode.Uri[]): Promise<AddUrisToContextResult> {
    const result: AddUrisToContextResult = {
      success: true,
      added: [],
      duplicates: [],
      errors: []
    };

    const existing = new Set(this.files.map(file => this.toStoredComparisonKey(file.uri)));
    const maxBytes = this.getMaxFileSizeBytes();
    const maxFiles = this.getMaxFilesInContext();

    for (const uri of uris) {
      if (uri.scheme !== 'file') {
        result.errors.push(this.formatAddError({
          path: uri.toString(),
          code: 'NON_FILE_SCHEME',
          message: 'Resource is not a local file.'
        }));
        continue;
      }

      const filePath = this.displayPath(uri);
      const key = this.toComparisonKey(uri);

      if (existing.has(key)) {
        result.duplicates.push(uri.toString());
        continue;
      }

      if (this.files.length >= maxFiles) {
        result.errors.push(this.formatAddError({
          path: filePath,
          code: 'MAX_FILES_REACHED',
          message: `Context reached the limit of ${maxFiles} files.`
        }));
        continue;
      }

      try {
        const stat = await vscode.workspace.fs.stat(uri);
        if ((stat.type & vscode.FileType.File) === 0) {
          result.errors.push(this.formatAddError({
            path: filePath,
            code: 'NOT_A_FILE',
            message: 'Resource is not a regular file.'
          }));
          continue;
        }

        if (stat.size > maxBytes) {
          result.errors.push(this.formatAddError({
            path: filePath,
            code: 'MAX_FILE_SIZE_EXCEEDED',
            message: `File exceeds max size of ${Math.floor(maxBytes / 1024)} KB.`
          }));
          continue;
        }

        const bytes = await vscode.workspace.fs.readFile(uri);
        if (this.isLikelyBinary(bytes)) {
          result.errors.push(this.formatAddError({
            path: filePath,
            code: 'BINARY_FILE',
            message: 'File looks binary and was skipped.'
          }));
          continue;
        }

        let content = new TextDecoder('utf-8').decode(bytes);
        let fileSize = stat.size;
        const relativePath = this.toRelativePath(uri);

        if (relativePath.endsWith('.ipynb')) {
          const parsed = parseNotebook(content);
          if (parsed) {
            const notebookXml = buildNotebookXml(relativePath, parsed);
            content = notebookXml;
            fileSize = notebookXml.length;
          }
        }

        this.files.push({
          uri: uri.toString(),
          relativePath,
          content,
          size: fileSize,
          name: this.extractName(relativePath, uri)
        });

        existing.add(key);
        result.added.push(uri.toString());
      } catch (error) {
        const fallbackMessage = 'File could not be read.';
        const detailedMessage =
          error instanceof Error && error.message ? error.message : fallbackMessage;

        result.errors.push(this.formatAddError({
          path: filePath,
          code: 'READ_FAILED',
          message: detailedMessage
        }));
      }
    }

    if (result.added.length === 0 && result.duplicates.length === 0 && result.errors.length > 0) {
      result.success = false;
    }

    return result;
  }

  private restore(): void {
    const raw = this.context.workspaceState.get<StoredState | ContextFile[] | undefined>(
      this.storageKey,
      undefined
    );

    this.sortMode = this.getDefaultSortMode();

    if (!raw) {
      this.files = [];
      return;
    }

    if (Array.isArray(raw)) {
      this.files = this.sanitizeFiles(raw);
      return;
    }

    this.files = this.sanitizeFiles(raw.files);
    this.autoContextUris = Array.isArray(raw.autoContextUris) ? raw.autoContextUris.filter(value => typeof value === 'string') : [];
    if (this.isSortMode(raw.sortMode)) {
      this.sortMode = raw.sortMode;
    }
  }

  private sanitizeFiles(files: unknown): ContextFile[] {
    if (!Array.isArray(files)) {
      return [];
    }

    const output: ContextFile[] = [];

    for (const item of files) {
      if (
        typeof item?.uri !== 'string' ||
        typeof item?.relativePath !== 'string' ||
        typeof item?.content !== 'string' ||
        typeof item?.size !== 'number'
      ) {
        continue;
      }

      output.push({
        uri: item.uri,
        relativePath: item.relativePath,
        content: item.content,
        size: item.size,
        name:
          typeof item?.name === 'string' && item.name.trim().length > 0
            ? item.name
            : this.extractName(item.relativePath, this.parseUriOrFile(item.uri))
      });
    }

    return output;
  }

  private isSortMode(value: unknown): value is SortMode {
    return typeof value === 'string' && SORT_MODES.has(value as SortMode);
  }

  private getDefaultSortMode(): SortMode {
    const configured = vscode.workspace
      .getConfiguration('contextBuilder')
      .get<string>('defaultSortMode', 'added');

    if (this.isSortMode(configured)) {
      return configured;
    }

    return 'added';
  }

  private sortFiles(files: readonly ContextFile[]): ContextFile[] {
    const ordered = [...files];

    switch (this.sortMode) {
      case 'pathAsc':
        return ordered.sort((left, right) =>
          left.relativePath.localeCompare(right.relativePath, undefined, { sensitivity: 'base' })
        );
      case 'pathDesc':
        return ordered.sort((left, right) =>
          right.relativePath.localeCompare(left.relativePath, undefined, { sensitivity: 'base' })
        );
      case 'sizeAsc':
        return ordered.sort((left, right) => {
          if (left.size !== right.size) {
            return left.size - right.size;
          }

          return left.relativePath.localeCompare(right.relativePath, undefined, {
            sensitivity: 'base'
          });
        });
      case 'sizeDesc':
        return ordered.sort((left, right) => {
          if (left.size !== right.size) {
            return right.size - left.size;
          }

          return left.relativePath.localeCompare(right.relativePath, undefined, {
            sensitivity: 'base'
          });
        });
      case 'added':
      default:
        return ordered;
    }
  }

  private async persist(): Promise<void> {
    const payload: StoredState = {
      files: this.files,
      sortMode: this.sortMode
      , autoContextUris: this.autoContextUris
    };

    await this.context.workspaceState.update(this.storageKey, payload);
  }

  private toComparisonKey(uri: vscode.Uri): string {
    if (uri.scheme === 'file') {
      return this.normalizeUriKey(uri);
    }

    return uri.toString();
  }

  private toStoredComparisonKey(uriAsString: string): string {
    try {
      return this.toComparisonKey(vscode.Uri.parse(uriAsString));
    } catch {
      return uriAsString;
    }
  }

  private normalizeUriKey(uri: vscode.Uri): string {
    let normalized = path.normalize(uri.fsPath);
    if (process.platform === 'win32') {
      normalized = normalized.toLowerCase();
    }

    return normalized;
  }

  private toRelativePath(uri: vscode.Uri): string {
    return vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');
  }

  private displayPath(uri: vscode.Uri): string {
    return this.toRelativePath(uri);
  }

  private extractName(relativePath: string, uri: vscode.Uri): string {
    const fromRelativePath = path.posix.basename(relativePath);
    if (fromRelativePath && fromRelativePath !== '.' && fromRelativePath !== '/') {
      return fromRelativePath;
    }

    const fromFsPath = path.basename(uri.fsPath);
    if (fromFsPath) {
      return fromFsPath;
    }

    return uri.toString();
  }

  private parseUriOrFile(value: string): vscode.Uri {
    try {
      return vscode.Uri.parse(value, true);
    } catch {
      return vscode.Uri.file(value);
    }
  }

  private formatAddError(error: AddFileError): string {
    return `[${error.code}] ${error.path}: ${error.message}`;
  }

  private getMaxFileSizeBytes(): number {
    const kb = vscode.workspace.getConfiguration('contextBuilder').get<number>('maxFileSizeKB', 0);

    if (typeof kb !== 'number' || isNaN(kb) || kb <= 0) {
      return Number.POSITIVE_INFINITY;
    }

    return Math.max(1, Math.floor(kb)) * 1024;
  }

  private getMaxFilesInContext(): number {
    const total = vscode.workspace
      .getConfiguration('contextBuilder')
      .get<number>('maxFilesInContext', 200);

    return Math.max(1, Math.floor(total));
  }

  private isLikelyBinary(content: Uint8Array): boolean {
    const sample = content.subarray(0, 8000);
    for (const value of sample) {
      if (value === 0) {
        return true;
      }
    }

    return false;
  }
}
