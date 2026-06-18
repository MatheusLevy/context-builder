export interface NotebookCell {
  index: number;
  type: 'code' | 'markdown' | 'raw';
  source: string;
  executionCount?: number | null;
  outputs?: unknown[];
}

export interface ParsedNotebook {
  cells: NotebookCell[];
  metadata?: Record<string, unknown>;
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toCdata(input: string): string {
  // Split CDATA terminators so notebook source can be embedded safely.
  return `<![CDATA[${input.replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
}

function sourceToString(source: unknown): string {
  if (typeof source === 'string') {
    return source;
  }

  if (Array.isArray(source)) {
    return source.map(line => (typeof line === 'string' ? line : String(line))).join('');
  }

  return String(source);
}

export function parseNotebook(content: string): ParsedNotebook | null {
  try {
    const raw = JSON.parse(content);

    if (!raw || typeof raw !== 'object') {
      return null;
    }

    if (!Array.isArray(raw.cells)) {
      return null;
    }

    const cells: NotebookCell[] = [];

    for (let index = 0; index < raw.cells.length; index++) {
      const cell = raw.cells[index];
      if (!cell || typeof cell !== 'object') continue;

      const type = cell.cell_type;
      if (type !== 'code' && type !== 'markdown' && type !== 'raw') continue;

      const source = sourceToString(cell.source);

      const parsed: NotebookCell = {
        index,
        type: type as 'code' | 'markdown' | 'raw',
        source,
        executionCount: cell.execution_count
      };

      if (Array.isArray(cell.outputs)) {
        parsed.outputs = cell.outputs;
      }

      cells.push(parsed);
    }

    return {
      cells,
      metadata: raw.metadata
    };
  } catch (error) {
    return null;
  }
}

export function buildNotebookXml(relativePath: string, notebook: ParsedNotebook): string {
  const escapedPath = escapeXml(relativePath);

  const cellXmls = notebook.cells.map(cell => {
    const sourceCdata = toCdata(cell.source);
    let cellXml = `<cell index="${cell.index}" type="${cell.type}">`;
    cellXml += `\n<source>${sourceCdata}</source>`;

    if (cell.executionCount !== undefined && cell.executionCount !== null) {
      cellXml += `\n<execution_count>${cell.executionCount}</execution_count>`;
    }

    // Do not include cell outputs in the generated XML — omit outputs intentionally.
    cellXml += '\n</cell>';
    return cellXml;
  });

  const notebookXml = `<jupyter-notebook path="${escapedPath}">\n${cellXmls.join('\n')}\n</jupyter-notebook>`;

  return notebookXml;
}
