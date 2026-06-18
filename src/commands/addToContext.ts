import * as vscode from 'vscode';
import { AddUrisToContextResult } from '../types/contextContracts';
import { ContextStore } from '../state/contextStore';
import { ContextSidebarProvider } from '../ui/contextSidebarProvider';
import { collectFolderUris } from '../utils/folderCollector';

function dedupeUris(uris: readonly vscode.Uri[]): vscode.Uri[] {
  const seen = new Set<string>();
  const output: vscode.Uri[] = [];

  for (const uri of uris) {
    const key = uri.toString();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    output.push(uri);
  }

  return output;
}

function collectTargetUris(
  resource: vscode.Uri | undefined,
  resources: vscode.Uri[] | undefined
): vscode.Uri[] {
  if (Array.isArray(resources) && resources.length > 0) {
    return dedupeUris(resources);
  }

  if (resource) {
    return [resource];
  }

  const activeUri = vscode.window.activeTextEditor?.document.uri;
  if (activeUri) {
    return [activeUri];
  }

  return [];
}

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

      let uris: vscode.Uri[] = [];
      for (const selectedUri of selected) {
        try {
          const stat = await vscode.workspace.fs.stat(selectedUri);
          if ((stat.type & vscode.FileType.Directory) !== 0) {
            const folderFiles = await collectFolderUris(selectedUri);
            uris = uris.concat(folderFiles);
          } else {
            uris.push(selectedUri);
          }
        } catch {
          uris.push(selectedUri);
        }
      }

      uris = dedupeUris(uris);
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
