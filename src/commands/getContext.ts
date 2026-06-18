import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { GetContextResult } from '../types/contextContracts';

export function registerGetContextCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand('contextBuilder.getContext', (): GetContextResult => {
    return {
      success: true,
      context: store.getContextString(),
      tokenCount: store.getTokenCount()
    };
  });
}
