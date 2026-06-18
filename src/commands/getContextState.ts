import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { GetContextStateResult } from '../types/contextContracts';

export function registerGetContextStateCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand('contextBuilder.getContextState', (): GetContextStateResult => {
    return {
      success: true,
      state: store.getSerializableState()
    };
  });
}
