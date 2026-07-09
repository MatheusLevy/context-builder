import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { SortMode } from '../types/contextContracts';

type IncomingMessage =
  | { type: 'requestState' }
  | { type: 'removeFile'; uri: string }
  | { type: 'copyContext' }
  | { type: 'clearContext' }
  | { type: 'applyAutoContext' }
  | { type: 'clearAutoContext' }
  | { type: 'setSortMode'; sortMode: string };

const SORT_MODES: ReadonlySet<SortMode> = new Set([
  'added',
  'pathAsc',
  'pathDesc',
  'sizeAsc',
  'sizeDesc'
]);

export class ContextSidebarProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  static readonly viewType = 'contextBuilderView';

  private view: vscode.WebviewView | undefined;
  private readonly storeListener: vscode.Disposable;

  constructor(private readonly store: ContextStore) {
    this.storeListener = this.store.onDidChangeState(() => {
      void this.postState();
    });
  }

  dispose(): void {
    this.storeListener.dispose();
  }

  async reveal(): Promise<void> {
    // Opens the contributed container in secondary sidebar.
    await vscode.commands.executeCommand('workbench.view.extension.contextBuilderContainer');

    try {
      await vscode.commands.executeCommand(`${ContextSidebarProvider.viewType}.focus`);
    } catch {
      // Some VS Code builds may not expose this generated command yet.
    }

    this.view?.show?.(false);
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true
    };

    webviewView.webview.html = this.getHtml(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (message: IncomingMessage) => {
      await this.handleMessage(message);
    });

    webviewView.onDidDispose(() => {
      this.view = undefined;
    });

    void this.postState();
  }

  private async handleMessage(message: IncomingMessage): Promise<void> {
    if (message.type === 'requestState') {
      await this.postState();
      return;
    }

    if (message.type === 'removeFile') {
      await this.store.removeByUri(message.uri);
      return;
    }

    if (message.type === 'copyContext') {
      await vscode.commands.executeCommand('contextBuilder.copyContext');
      return;
    }

    if (message.type === 'clearContext') {
      await vscode.commands.executeCommand('contextBuilder.clearContext');
      return;
    }
    if (message.type === 'applyAutoContext' || message.type === 'clearAutoContext') { await vscode.commands.executeCommand(`contextBuilder.${message.type}`); return; }

    if (message.type === 'setSortMode' && this.isSortMode(message.sortMode)) {
      await this.store.setSortMode(message.sortMode);
    }
  }

  private isSortMode(value: string): value is SortMode {
    return SORT_MODES.has(value as SortMode);
  }

  private async postState(): Promise<void> {
    if (!this.view) {
      return;
    }

    const state = this.store.getSerializableState();

    await this.view.webview.postMessage({
      type: 'state',
      files: state.files,
      sortMode: state.sortMode,
      tokenCount: state.tokenCount,
      context: state.context
      , autoContextFiles: state.autoContextFiles
    });
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = createNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Context Builder</title>
  <style>
    :root {
      color-scheme: light dark;
    }

    body {
      font-family: var(--vscode-font-family);
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      margin: 0;
      padding: 12px;
      box-sizing: border-box;
    }

    .header {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 10px;
    }

    .title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.2px;
    }

    .meta {
      font-size: 12px;
      opacity: 0.85;
    }

    .actions {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .sort-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
    }

    .sort-select {
      border: 1px solid var(--vscode-dropdown-border, var(--vscode-widget-border));
      background: var(--vscode-dropdown-background, var(--vscode-editorWidget-background));
      color: var(--vscode-dropdown-foreground, var(--vscode-foreground));
      border-radius: 6px;
      padding: 5px 8px;
      font-size: 12px;
    }

    button {
      border: 1px solid var(--vscode-button-border, transparent);
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 12px;
      cursor: pointer;
    }

    button.secondary {
      background: var(--vscode-inputOption-activeBackground);
      color: var(--vscode-foreground);
    }

    .cloud {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
      min-height: 28px;
    }

    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--vscode-widget-border, var(--vscode-sideBar-border));
      background: var(--vscode-editorWidget-background);
      border-radius: 999px;
      padding: 5px 9px;
      max-width: 100%;
    }

    .chip-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 12px;
      max-width: 180px;
    }

    .chip-remove {
      border: none;
      background: transparent;
      color: var(--vscode-foreground);
      font-size: 12px;
      line-height: 1;
      padding: 0;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      cursor: pointer;
    }

    .chip-remove:hover {
      background: var(--vscode-toolbar-hoverBackground);
    }

    .empty {
      font-size: 12px;
      opacity: 0.8;
      font-style: italic;
      margin-top: 4px;
    }

    .context-box {
      border: 1px solid var(--vscode-widget-border, var(--vscode-sideBar-border));
      border-radius: 8px;
      background: var(--vscode-editorWidget-background);
      padding: 8px;
      font-size: 11px;
      line-height: 1.4;
      white-space: pre-wrap;
      max-height: 180px;
      overflow: auto;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="title">Context Builder</div>
    <div class="meta" id="meta">0 files | 0 tokens | 0 auto-context tracked</div>
  </div>

  <div class="actions">
    <button id="copyBtn">Copy Context</button>
    <button id="clearBtn" class="secondary">Clear Context</button>
    <button id="autoContextBtn">Auto-Context</button>
    <button id="clearAutoContextBtn" class="secondary">Clear Auto-Context</button>
    <label class="sort-wrap" for="sortSelect">
      Sort
      <select id="sortSelect" class="sort-select">
        <option value="added">Added order</option>
        <option value="pathAsc">Path (A-Z)</option>
        <option value="pathDesc">Path (Z-A)</option>
        <option value="sizeAsc">Size (small-big)</option>
        <option value="sizeDesc">Size (big-small)</option>
      </select>
    </label>
  </div>

  <div id="cloud" class="cloud"></div>
  <div id="empty" class="empty">No files in context.</div>

  <div id="contextBox" class="context-box"></div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();

    const cloud = document.getElementById('cloud');
    const empty = document.getElementById('empty');
    const meta = document.getElementById('meta');
    const contextBox = document.getElementById('contextBox');
    const copyBtn = document.getElementById('copyBtn');
    const clearBtn = document.getElementById('clearBtn');
    const autoContextBtn = document.getElementById('autoContextBtn');
    const clearAutoContextBtn = document.getElementById('clearAutoContextBtn');
    const sortSelect = document.getElementById('sortSelect');

    copyBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'copyContext' });
    });

    clearBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'clearContext' });
    });
    autoContextBtn.addEventListener('click', () => vscode.postMessage({ type: 'applyAutoContext' }));
    clearAutoContextBtn.addEventListener('click', () => vscode.postMessage({ type: 'clearAutoContext' }));

    sortSelect.addEventListener('change', () => {
      vscode.postMessage({ type: 'setSortMode', sortMode: sortSelect.value });
    });

    function createChip(file) {
      const chip = document.createElement('div');
      chip.className = 'chip';

      const label = document.createElement('span');
      label.className = 'chip-label';
      label.textContent = file.relativePath;
      label.title = file.relativePath;

      const remove = document.createElement('button');
      remove.className = 'chip-remove';
      remove.textContent = 'x';
      remove.title = 'Remove from context';
      remove.addEventListener('click', () => {
        vscode.postMessage({ type: 'removeFile', uri: file.uri });
      });

      chip.appendChild(label);
      chip.appendChild(remove);
      return chip;
    }

    function render(state) {
      const files = Array.isArray(state.files) ? state.files : [];

      cloud.innerHTML = '';
      for (const file of files) {
        cloud.appendChild(createChip(file));
      }

      empty.style.display = files.length === 0 ? 'block' : 'none';
      meta.textContent = files.length + ' files | ' + (state.tokenCount ?? 0) + ' tokens | ' + (Array.isArray(state.autoContextFiles) ? state.autoContextFiles.length : 0) + ' auto-context tracked';
      contextBox.textContent = state.context ?? 'Context Files: ';

      const nextSortMode = state.sortMode ?? 'added';
      if (sortSelect.value !== nextSortMode) {
        sortSelect.value = nextSortMode;
      }
    }

    window.addEventListener('message', event => {
      const message = event.data;
      if (message?.type === 'state') {
        render(message);
      }
    });

    vscode.postMessage({ type: 'requestState' });
  </script>
</body>
</html>`;
  }
}

function createNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let value = '';

  for (let index = 0; index < 32; index += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return value;
}
