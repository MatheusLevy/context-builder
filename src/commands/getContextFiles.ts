import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { GetContextFilesResult } from '../types/contextContracts';

export function registerGetContextFilesCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand('contextBuilder.getContextFiles', (): GetContextFilesResult => {
    return {
      success: true,
      files: store.getSerializableFiles()
    };
  });
}
