import type { ContextFile } from '../state/contextStore';

export const CONTEXT_PREFIX = 'Context Files: ';

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildContextXml(files: readonly ContextFile[]): string {
  if (files.length === 0) {
    return CONTEXT_PREFIX;
  }

  const blocks = files.map(file => {
    // If the file content already contains a jupyter-notebook XML block,
    // insert it directly without wrapping in <file> tags.
    if (file.content.includes('<jupyter-notebook')) {
      return file.content;
    }

    const escapedPath = escapeXml(file.relativePath);
    return `<file path="${escapedPath}">\n${file.content}\n</file>`;
  });

  return `${CONTEXT_PREFIX}\n${blocks.join('\n')}`;
}
