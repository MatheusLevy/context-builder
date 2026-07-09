import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
export function registerClearAutoContextCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand('contextBuilder.clearAutoContext', async () => { await store.clearAutoContext(); void vscode.window.showInformationMessage('Auto-Context tracking cleared.'); });
}
