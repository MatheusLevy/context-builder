import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { ContextSidebarProvider } from '../ui/contextSidebarProvider';
import { collectTargetUris, expandTargetUrisToFiles } from '../utils/contextTargetCollector';

export function registerAddToAutoContextCommand(store: ContextStore, sidebar: ContextSidebarProvider): vscode.Disposable {
  return vscode.commands.registerCommand('contextBuilder.addToAutoContext', async (resource?: vscode.Uri, resources?: vscode.Uri[]) => {
    const selected = collectTargetUris(resource, resources);
    if (!selected.length) { void vscode.window.showWarningMessage('No file or folder selected for Auto-Context.'); return; }
    const result = await store.trackAutoContextUris(await expandTargetUrisToFiles(selected));
    if (result.tracked.length) { await sidebar.reveal(); void vscode.window.showInformationMessage(`Tracked ${result.tracked.length} file(s) for Auto-Context.`); }
    if (result.errors.length) void vscode.window.showWarningMessage(`${result.errors.length} Auto-Context item(s) could not be tracked.`);
  });
}
