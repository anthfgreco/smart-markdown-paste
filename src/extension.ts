import * as vscode from "vscode";
import { prepareRebasedPaste } from "./markdown";

const COMMAND = "smart-markdown-paste.pasteRebased";

/** Activate extension: registers the smart Markdown paste command. */
export function activate(context: vscode.ExtensionContext) {
  const disposable = vscode.commands.registerCommand(COMMAND, pasteWithRebasedHeadings);
  context.subscriptions.push(disposable);
}

async function pasteWithRebasedHeadings() {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== "markdown") return;

  const clipboard = await vscode.env.clipboard.readText();
  if (!clipboard) {
    void vscode.window.showInformationMessage("Clipboard has no text to paste.");
    return;
  }

  // Different cursors can be inside different heading contexts. Keep that rare
  // case predictable by pasting literally rather than guessing one hierarchy.
  if (editor.selections.length !== 1) {
    await insertText(editor, clipboard);
    return;
  }

  const insertionPosition = editor.selection.start;
  const contextText = editor.document.getText(
    new vscode.Range(new vscode.Position(0, 0), insertionPosition),
  );
  const result = prepareRebasedPaste(contextText, clipboard);

  if (result.kind === "overflow") {
    void vscode.window.showWarningMessage(
      `Cannot rebase pasted Markdown: it would create an H${result.deepestHeadingLevel} heading (Markdown stops at H6).`,
    );
    return;
  }

  await insertText(editor, result.text);
}

async function insertText(editor: vscode.TextEditor, text: string) {
  const didEdit = await editor.edit(
    (editBuilder) => {
      for (const selection of editor.selections) {
        editBuilder.replace(selection, text);
      }
    },
    {
      undoStopBefore: true,
      undoStopAfter: true,
    },
  );

  if (!didEdit) {
    void vscode.window.showWarningMessage("Could not paste into the active editor.");
  }
}

// VS Code calls this on extension unload (not used here).
export function deactivate() {
  /* no-op */
}
