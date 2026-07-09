import * as vscode from 'vscode';
import { ContextStore } from '../state/contextStore';
export function registerApplyAutoContextCommand(store: ContextStore): vscode.Disposable {
  const output = vscode.window.createOutputChannel('Context Builder');
  const command = vscode.commands.registerCommand('contextBuilder.applyAutoContext', async () => {
    const result = await store.applyAutoContext();
    result.errors.forEach(error => output.appendLine(`- ${error}`));
    if (result.errors.length) output.show(true);
    void vscode.window.showInformationMessage(`Auto-Context applied: ${result.added.length} file(s) loaded.`);
    return result;
  });
  return vscode.Disposable.from(output, command);
}
