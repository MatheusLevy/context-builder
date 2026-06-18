import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
import { CommandResult, SortMode } from '../types/contextContracts';

const VALID_MODES: SortMode[] = ['added', 'pathAsc', 'pathDesc', 'sizeAsc', 'sizeDesc'];

export function registerSetSortModeCommand(store: ContextStore): vscode.Disposable {
  return vscode.commands.registerCommand(
    'contextBuilder.setSortMode',
    async (mode: string): Promise<CommandResult> => {
      if (!VALID_MODES.includes(mode as SortMode)) {
        return {
          success: false,
          message: `Invalid mode: ${mode}. Valid values: ${VALID_MODES.join(', ')}`
        };
      }

      await store.setSortMode(mode as SortMode);
      return {
        success: true,
        message: `Sort mode updated to ${mode}.`
      };
    }
  );
}
