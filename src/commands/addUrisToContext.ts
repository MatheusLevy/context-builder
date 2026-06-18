import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { AddUrisToContextResult } from '../types/contextContracts';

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

export function registerAddUrisToContextCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand(
    'contextBuilder.addUrisToContext',
    async (
      inputs?: (string | vscode.Uri)[] | string | vscode.Uri
    ): Promise<AddUrisToContextResult> => {
      const rawInputs = toInputArray(inputs);
      if (rawInputs.length === 0) {
        return {
          success: false,
          message: 'Argument must be a non-empty array of URIs or file paths.',
          added: [],
          duplicates: [],
          errors: []
        };
      }

      const uris: vscode.Uri[] = [];
      const resolutionErrors: string[] = [];

      for (const input of rawInputs) {
        const resolved = ContextStore.resolveUri(input);
        if (resolved) {
          uris.push(resolved);
          continue;
        }

        resolutionErrors.push(`Could not resolve URI: ${String(input)}`);
      }

      if (uris.length === 0) {
        return {
          success: false,
          message: 'No valid URI could be resolved from input.',
          added: [],
          duplicates: [],
          errors: resolutionErrors
        };
      }

      const addResult = await store.addFromUris(uris);
      if (resolutionErrors.length > 0) {
        addResult.errors = addResult.errors.concat(resolutionErrors);
        if (addResult.added.length === 0 && addResult.duplicates.length === 0) {
          addResult.success = false;
        }
      }

      return addResult;
    }
  );
}
