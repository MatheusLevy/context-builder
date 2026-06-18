import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { CommandResult } from '../types/contextContracts';

export function registerCopyContextCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand(
    'contextBuilder.copyContext',
    async (): Promise<CommandResult> => {
      const context = store.getContextString();
      const tokenCount = store.getTokenCount();

      try {
        await vscode.env.clipboard.writeText(context);
        void vscode.window.showInformationMessage(`Context copied to clipboard (${tokenCount} tokens).`);
        return {
          success: true,
          message: `Copied ${tokenCount} token(s) to clipboard.`
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          success: false,
          message: `Failed to copy context: ${message}`
        };
      }
    }
  );
}
