import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { RemoveFromContextResult } from '../types/contextContracts';

function toInputArray(
  inputs: (string | vscode.Uri)[] | string | vscode.Uri | undefined
): Array<string | vscode.Uri> {
  if (Array.isArray(inputs)) {
    return inputs;
  }

  if (typeof inputs === 'undefined') {
    return [];
  }

  return [inputs];
}

export function registerRemoveFromContextCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand(
    'contextBuilder.removeFromContext',
    async (
      inputs?: (string | vscode.Uri)[] | string | vscode.Uri
    ): Promise<RemoveFromContextResult> => {
      const rawInputs = toInputArray(inputs);
      if (rawInputs.length === 0) {
        return {
          success: false,
          message: 'Argument must be a non-empty array of URIs or file paths.',
          removed: [],
          notFound: []
        };
      }

      const uris: vscode.Uri[] = [];
      const unresolved: string[] = [];

      for (const input of rawInputs) {
        const resolved = ContextStore.resolveUri(input);
        if (resolved) {
          uris.push(resolved);
          continue;
        }

        unresolved.push(String(input));
      }

      if (uris.length === 0) {
        return {
          success: false,
          message: 'No valid URI could be resolved from input.',
          removed: [],
          notFound: unresolved
        };
      }

      const result = await store.removeByUris(uris);
      if (unresolved.length > 0) {
        result.notFound = result.notFound.concat(unresolved);
      }

      return result;
    }
  );
}
