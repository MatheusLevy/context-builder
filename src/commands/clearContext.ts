import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { CommandResult } from '../types/contextContracts';

export function registerClearContextCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand(
    'contextBuilder.clearContext',
    async (): Promise<CommandResult> => {
      const before = store.getFiles().length;
      await store.clear();

      if (before > 0) {
        void vscode.window.showInformationMessage('Context cleared.');
      }

      return {
        success: true,
        message: `Cleared ${before} file(s).`
      };
    }
  );
}
