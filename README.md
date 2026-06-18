# Context Builder

Context Builder is a Visual Studio Code extension that helps you build a single copyable context string from selected workspace files. It is useful when you want to collect source files, notebooks, or folders into a structured text block that can be pasted into an AI assistant, documentation tool, or review workflow.

The extension adds a **Context Builder** view to the secondary sidebar, lets you add files from the Explorer or editor context menu, shows selected files as removable chips, estimates token count, and copies the generated context to the clipboard.

## Package the extension as a VSIX

The project does not include `@vscode/vsce` as a dependency, so install or run it manually.

Using `npx`:

```bash
npx @vscode/vsce package
```

Or install it globally:

```bash
npm install -g @vscode/vsce
vsce package
```

This creates a `.vsix` file, for example:

```text
context-builder-0.0.1.vsix
```

The `.gitignore` already excludes generated `.vsix` packages.

## Install the extension from VSIX

After generating the `.vsix` file, install it with one of the following methods.

### Option 1: VS Code command line

```bash
code --install-extension context-builder-0.0.1.vsix
```

### Option 2: VS Code UI

1. Open VS Code.
2. Go to the Extensions view.
3. Open the `...` menu.
4. Choose **Install from VSIX...**.
5. Select the generated `.vsix` file.

After installation, reload VS Code if prompted.

## Uninstall the extension

Using the command line:

```bash
code --uninstall-extension matheus.context-builder
```

Or uninstall it from the Extensions view in VS Code.

## Features

- Add the current file, selected file, multiple files, or an entire folder to the context.
- Automatically expands folders into all readable files inside them.
- Skips duplicate files.
- Skips binary files.
- Supports configurable file count and file size limits.
- Converts Jupyter notebooks (`.ipynb`) into a compact XML-like representation of cells.
- Omits notebook outputs from the generated context.
- Displays selected files in a sidebar webview.
- Allows removing individual files from the context.
- Allows clearing the entire context.
- Allows copying the full generated context to the clipboard.
- Allows sorting files by added order, path, or size.
- Exposes agent-friendly commands for programmatic use by other extensions or VS Code automation.

## Requirements

- Visual Studio Code `^1.90.0`
- Node.js
- npm

The extension is written in TypeScript and compiles into the `out/` directory.

## Project structure

```text
context-builder/
├── package.json
├── package-lock.json
├── tsconfig.json
├── src/
│   ├── extension.ts
│   ├── commands/
│   │   ├── addToContext.ts
│   │   ├── addUrisToContext.ts
│   │   ├── clearContext.ts
│   │   ├── copyContext.ts
│   │   ├── getContext.ts
│   │   ├── getContextFiles.ts
│   │   ├── getContextState.ts
│   │   ├── removeFromContext.ts
│   │   └── setSortMode.ts
│   ├── core/
│   │   ├── contextXmlBuilder.ts
│   │   ├── notebookParser.ts
│   │   └── tokenCounter.ts
│   ├── state/
│   │   └── contextStore.ts
│   ├── types/
│   │   └── contextContracts.ts
│   ├── ui/
│   │   └── contextSidebarProvider.ts
│   └── utils/
│       └── folderCollector.ts
└── media/
    └── context-builder.svg
```

## Install dependencies

From the project root:

```bash
npm install
```

## Compile the extension

To compile once:

```bash
npm run compile
```

This runs:

```bash
tsc -p ./
```

The compiled JavaScript output is generated in:

```text
out/
```

## Compile in watch mode

During development, you can run TypeScript in watch mode:

```bash
npm run watch
```

This recompiles automatically when files inside `src/` change.

## Run the extension locally

1. Open the project folder in VS Code.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Compile the extension:

   ```bash
   npm run compile
   ```

4. Press `F5` in VS Code.

This opens a new **Extension Development Host** window with Context Builder enabled.

## Usage

### Add a file to context

You can add files in several ways:

1. Right-click a file in the Explorer.
2. Select **Context Builder: Add to Context**.

You can also right-click inside an open editor or from the editor title context menu and choose **Add to Context**.

If no explicit file is passed to the command, the extension tries to add the active editor file.

### Add a folder to context

Right-click a folder in the Explorer and select:

```text
Context Builder: Add to Context
```

The extension recursively collects readable files inside the folder and adds them to the context.

Unreadable folders are skipped instead of failing the whole operation.

### Open the Context Builder sidebar

The extension contributes a secondary sidebar container named:

```text
Context Builder
```

When files are added, the extension reveals the sidebar automatically.

The sidebar shows:

- number of files
- approximate token count
- selected files as removable chips
- generated context preview
- copy button
- clear button
- sort selector

### Remove a file from context

In the Context Builder sidebar, click the `x` button on a file chip.

### Clear all context

Use one of these options:

- Click **Clear Context** in the Context Builder sidebar.
- Run **Context Builder: Clear Context** from the Command Palette.

### Copy the generated context

Use one of these options:

- Click **Copy Context** in the Context Builder sidebar.
- Run **Context Builder: Copy Context** from the Command Palette.

The context is copied to the clipboard.

## Generated context format

The generated context starts with:

```text
Context Files:
```

Regular text files are wrapped like this:

```xml
<file path="src/example.ts">
file contents here
</file>
```

Jupyter notebooks are represented as:

```xml
<jupyter-notebook path="notebooks/example.ipynb">
<cell index="0" type="markdown">
<source><![CDATA[markdown source here]]></source>
</cell>
<cell index="1" type="code">
<source><![CDATA[code source here]]></source>
<execution_count>1</execution_count>
</cell>
</jupyter-notebook>
```

Notebook outputs are intentionally omitted to keep the context smaller and cleaner.

If a file already contains a `<jupyter-notebook` block, it is inserted directly without being wrapped in an additional `<file>` tag.

## Token counting

The token count is an approximation.

The extension estimates tokens with this heuristic:

```ts
Math.ceil(text.length / 4)
```

This is intended for fast UI feedback, not exact model-specific tokenization.

## Commands

### User-facing commands

| Command ID | Title | Description |
|---|---|---|
| `contextBuilder.addToContext` | `Context Builder: Add to Context` | Adds the selected file, folder, or active editor file to the context. |
| `contextBuilder.clearContext` | `Context Builder: Clear Context` | Removes all files from the current context. |
| `contextBuilder.copyContext` | `Context Builder: Copy Context` | Copies the generated context string to the clipboard. |

### Agent/programmatic commands

These commands are useful when another extension, script, or VS Code automation wants to interact with Context Builder.

| Command ID | Description |
|---|---|
| `contextBuilder.addUrisToContext` | Adds one or more URI strings, file paths, or `vscode.Uri` objects to context. |
| `contextBuilder.removeFromContext` | Removes one or more URI strings, file paths, or `vscode.Uri` objects from context. |
| `contextBuilder.getContext` | Returns the generated context string and approximate token count. |
| `contextBuilder.getContextFiles` | Returns serializable metadata for the files currently in context. |
| `contextBuilder.getContextState` | Returns files, sort mode, token count, and generated context. |
| `contextBuilder.setSortMode` | Updates the current sort mode. |

## Command return contracts

The command contracts are defined in:

```text
src/types/contextContracts.ts
```

### `contextBuilder.getContext`

Returns:

```ts
{
  success: true,
  context: string,
  tokenCount: number
}
```

### `contextBuilder.getContextFiles`

Returns:

```ts
{
  success: true,
  files: Array<{
    uri: string,
    relativePath: string,
    size: number,
    name: string
  }>
}
```

### `contextBuilder.getContextState`

Returns:

```ts
{
  success: true,
  state: {
    files: Array<{
      uri: string,
      relativePath: string,
      size: number,
      name: string
    }>,
    sortMode: 'added' | 'pathAsc' | 'pathDesc' | 'sizeAsc' | 'sizeDesc',
    tokenCount: number,
    context: string
  }
}
```

### `contextBuilder.addUrisToContext`

Accepts:

```ts
string | vscode.Uri | Array<string | vscode.Uri>
```

Returns:

```ts
{
  success: boolean,
  message?: string,
  added: string[],
  duplicates: string[],
  errors: string[]
}
```

### `contextBuilder.removeFromContext`

Accepts:

```ts
string | vscode.Uri | Array<string | vscode.Uri>
```

Returns:

```ts
{
  success: boolean,
  message?: string,
  removed: string[],
  notFound: string[]
}
```

### `contextBuilder.setSortMode`

Accepts one of:

```ts
'added' | 'pathAsc' | 'pathDesc' | 'sizeAsc' | 'sizeDesc'
```

Returns:

```ts
{
  success: boolean,
  message?: string
}
```

## Programmatic usage examples

### Add files by path

```ts
await vscode.commands.executeCommand(
  'contextBuilder.addUrisToContext',
  ['src/extension.ts', 'src/state/contextStore.ts']
);
```

### Add a file by URI

```ts
const uri = vscode.Uri.file('/absolute/path/to/file.ts');

await vscode.commands.executeCommand(
  'contextBuilder.addUrisToContext',
  uri
);
```

### Get the generated context

```ts
const result = await vscode.commands.executeCommand<{
  success: boolean;
  context: string;
  tokenCount: number;
}>('contextBuilder.getContext');

if (result?.success) {
  console.log(result.context);
  console.log(result.tokenCount);
}
```

### Get the full state

```ts
const state = await vscode.commands.executeCommand(
  'contextBuilder.getContextState'
);

console.log(state);
```

### Change sort mode

```ts
await vscode.commands.executeCommand(
  'contextBuilder.setSortMode',
  'pathAsc'
);
```

### Remove files from context

```ts
await vscode.commands.executeCommand(
  'contextBuilder.removeFromContext',
  ['src/extension.ts']
);
```

## Sorting modes

| Sort mode | Meaning |
|---|---|
| `added` | Keeps files in the order they were added. |
| `pathAsc` | Sorts by relative path from A to Z. |
| `pathDesc` | Sorts by relative path from Z to A. |
| `sizeAsc` | Sorts by file size from smaller to larger. |
| `sizeDesc` | Sorts by file size from larger to smaller. |

The current sort mode is persisted in the workspace state.

## Configuration

The extension contributes the following settings under `contextBuilder`.

### `contextBuilder.maxFileSizeKB`

Maximum file size allowed when adding files to context.

```json
{
  "contextBuilder.maxFileSizeKB": 0
}
```

Default:

```text
0
```

A value of `0` disables the file size limit.

### `contextBuilder.maxFilesInContext`

Maximum number of files allowed in the context list.

```json
{
  "contextBuilder.maxFilesInContext": 200
}
```

Default:

```text
200
```

### `contextBuilder.defaultSortMode`

Default sorting mode used when no custom sort mode has been saved for the workspace.

```json
{
  "contextBuilder.defaultSortMode": "added"
}
```

Allowed values:

```text
added
pathAsc
pathDesc
sizeAsc
sizeDesc
```

## How files are handled

When adding files, the extension:

1. Resolves the URI or file path.
2. Rejects non-local resources.
3. Checks whether the file is already in context.
4. Checks the maximum file count.
5. Checks whether the resource is a regular file.
6. Applies the configured maximum file size.
7. Reads the file.
8. Skips likely binary files.
9. Converts `.ipynb` notebooks into notebook XML.
10. Stores file content in VS Code workspace state.
11. Updates the sidebar UI.

The extension only accepts local `file:` resources. Non-file schemes are skipped.

## Binary file detection

Binary file detection is intentionally simple and fast.

The extension checks the first 8000 bytes of a file. If a null byte is found, the file is considered binary and skipped.

## Persistence

The selected files, their contents, and the current sort mode are stored in VS Code workspace state using the key:

```text
contextBuilder.files.v1
```

This means the context is restored for the same workspace when VS Code is reopened.

## Development notes

### Activation

The extension activates on these events:

- `contextBuilder.addToContext`
- `contextBuilder.clearContext`
- `contextBuilder.copyContext`
- `contextBuilder.addUrisToContext`
- `contextBuilder.removeFromContext`
- `contextBuilder.getContext`
- `contextBuilder.getContextFiles`
- `contextBuilder.getContextState`
- `contextBuilder.setSortMode`
- `onView:contextBuilderView`

### Main entry point

The extension entry point is:

```text
src/extension.ts
```

The compiled entry point configured in `package.json` is:

```text
out/extension.js
```

### Sidebar provider

The sidebar webview is implemented in:

```text
src/ui/contextSidebarProvider.ts
```

It handles UI messages for:

- requesting state
- removing files
- copying context
- clearing context
- changing sort mode

### State management

Context state is managed by:

```text
src/state/contextStore.ts
```

This file handles:

- adding files
- removing files
- clearing context
- sorting files
- generating context string
- estimating token count
- persisting and restoring workspace state

## Troubleshooting

### `npm run compile` fails

Make sure dependencies are installed:

```bash
npm install
```

Then compile again:

```bash
npm run compile
```

### The extension does not appear after installing

Reload VS Code:

```text
Developer: Reload Window
```

Then open the secondary sidebar and look for **Context Builder**.

### A file was not added

Possible reasons:

- The file is already in context.
- The file is larger than `contextBuilder.maxFileSizeKB`.
- The maximum file count was reached.
- The file is binary.
- The file is not a local `file:` URI.
- The file could not be read due to permissions.

### A folder did not add all files

Unreadable folders are skipped. This can happen because of permissions, symlinks, or filesystem errors.

### Token count looks approximate

That is expected. The extension uses a fast `characters / 4` approximation instead of a tokenizer.

## License

MIT
