import * as vscode from 'vscode';
import { registerAddUrisToContextCommand } from './commands/addUrisToContext';
import { registerAddToContextCommand } from './commands/addToContext';
import { registerClearContextCommand } from './commands/clearContext';
import { registerCopyContextCommand } from './commands/copyContext';
import { registerGetContextCommand } from './commands/getContext';
import { registerGetContextFilesCommand } from './commands/getContextFiles';
import { registerGetContextStateCommand } from './commands/getContextState';
import { registerRemoveFromContextCommand } from './commands/removeFromContext';
import { registerSetSortModeCommand } from './commands/setSortMode';
import { ContextStore } from './state/contextStore';
import { ContextSidebarProvider } from './ui/contextSidebarProvider';

export function activate(context: vscode.ExtensionContext): void {
  const store = new ContextStore(context);
  const sidebarProvider = new ContextSidebarProvider(store);

  context.subscriptions.push(
    store,
    sidebarProvider,
    vscode.window.registerWebviewViewProvider(ContextSidebarProvider.viewType, sidebarProvider, {
      webviewOptions: { retainContextWhenHidden: true }
    }),
    registerAddToContextCommand(store, sidebarProvider),
    registerClearContextCommand(store),
    registerCopyContextCommand(store),
    registerAddUrisToContextCommand(store),
    registerRemoveFromContextCommand(store),
    registerGetContextCommand(store),
    registerGetContextFilesCommand(store),
    registerGetContextStateCommand(store),
    registerSetSortModeCommand(store)
  );

  if (store.getFiles().length > 0) {
    void sidebarProvider.reveal();
  }
}

export function deactivate(): void {
  // No teardown needed.
}
