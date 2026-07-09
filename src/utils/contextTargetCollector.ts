import * as vscode from 'vscode';
import { collectFolderUris } from './folderCollector';

function dedupeUris(uris: readonly vscode.Uri[]): vscode.Uri[] {
  const seen = new Set<string>();
  return uris.filter(uri => { const key = uri.toString(); if (seen.has(key)) return false; seen.add(key); return true; });
}

export function collectTargetUris(resource?: vscode.Uri, resources?: vscode.Uri[]): vscode.Uri[] {
  if (resources?.length) return dedupeUris(resources);
  if (resource) return [resource];
  const active = vscode.window.activeTextEditor?.document.uri;
  return active ? [active] : [];
}

export async function expandTargetUrisToFiles(targets: readonly vscode.Uri[]): Promise<vscode.Uri[]> {
  const expanded: vscode.Uri[] = [];
  for (const target of targets) {
    try {
      const stat = await vscode.workspace.fs.stat(target);
      if ((stat.type & vscode.FileType.Directory) !== 0) expanded.push(...await collectFolderUris(target));
      else expanded.push(target);
    } catch { expanded.push(target); }
  }
  return dedupeUris(expanded);
}
