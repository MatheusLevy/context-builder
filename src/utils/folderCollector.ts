import * as vscode from 'vscode';

export async function collectFolderUris(folderUri: vscode.Uri): Promise<vscode.Uri[]> {
  const files: vscode.Uri[] = [];
  const queue: vscode.Uri[] = [folderUri];

  while (queue.length > 0) {
    const current = queue.shift()!;

    try {
      const entries = await vscode.workspace.fs.readDirectory(current);

      for (const [name, fileType] of entries) {
        const child = vscode.Uri.joinPath(current, name);

        if ((fileType & vscode.FileType.Directory) !== 0) {
          queue.push(child);
        } else if ((fileType & vscode.FileType.File) !== 0) {
          files.push(child);
        }
      }
    } catch (error) {
      // Skip folders that cannot be read (permissions, symlink issues, etc.)
      // Do not fail the whole collection process.
      // eslint-disable-next-line no-console
      console.warn(`Could not read directory ${current.fsPath}: ${String(error)}`);
    }
  }

  return files;
}
