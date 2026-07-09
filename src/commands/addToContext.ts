import * as vscode from 'vscode';
import { AddUrisToContextResult } from '../types/contextContracts';
import { ContextStore } from '../state/contextStore';
import { ContextSidebarProvider } from '../ui/contextSidebarProvider';
import { collectTargetUris, expandTargetUrisToFiles } from '../utils/contextTargetCollector';

export function registerAddToContextCommand(
  store: ContextStore,
  sidebarProvider: ContextSidebarProvider
): vscode.Disposable {
  const output = vscode.window.createOutputChannel('Context Builder');

  const command = vscode.commands.registerCommand(
    'contextBuilder.addToContext',
    async (resource?: vscode.Uri, resources?: vscode.Uri[]): Promise<AddUrisToContextResult> => {
      const selected = collectTargetUris(resource, resources);
      if (selected.length === 0) {
        void vscode.window.showWarningMessage('No file or folder selected to add to context.');
        return {
          success: false,
          message: 'No file or folder selected to add to context.',
          added: [],
          duplicates: [],
          errors: []
        };
      }

      const uris = await expandTargetUrisToFiles(selected);
      if (uris.length === 0) {
        void vscode.window.showWarningMessage('No files found in the selected folder.');
        return {
          success: false,
          message: 'No files found in the selected folder.',
          added: [],
          duplicates: [],
          errors: []
        };
      }

      await sidebarProvider.reveal();

      const result = await store.addFromUris(uris);
      const skipped = result.duplicates.length + result.errors.length;

      if (result.errors.length > 0) {
        output.appendLine('Context Builder - Add to Context result:');
        for (const error of result.errors) {
          output.appendLine(`- ${error}`);
        }
        output.appendLine('');
      }

      if (result.added.length > 0) {
        if (skipped > 0) {
          void vscode.window.showWarningMessage(
            `Added ${result.added.length} file(s). ${skipped} skipped (${result.duplicates.length} duplicate(s), ${result.errors.length} error(s)).`
          );
        } else {
          void vscode.window.showInformationMessage(
            `Added ${result.added.length} file(s) to context.`
          );
        }

        return result;
      }

      if (result.errors.length > 0) {
        output.show(true);
        void vscode.window.showWarningMessage(
          `No files were added. ${result.errors.length} issue(s) detected. See 'Context Builder' output.`
        );
        return result;
      }

      if (result.duplicates.length > 0) {
        void vscode.window.showInformationMessage(
          `No new files were added. ${result.duplicates.length} file(s) already in context.`
        );
      }

      return result;
    }
  );

  return vscode.Disposable.from(output, command);
}
