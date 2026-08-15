import { strict as assert } from "node:assert";
import { analyzeMarkdown, prepareRebasedPaste, rebaseHeadings } from "../markdown";

suite("Smart Markdown Paste", () => {
  test("rebases pasted headings beneath the current section", () => {
    const result = prepareRebasedPaste(
      "# Document\n\n## Existing section\n\n",
      "# Foo\n\n## Bar\n\n### Baz\n",
    );

    assert.deepEqual(result, {
      kind: "paste",
      text: "### Foo\n\n#### Bar\n\n##### Baz\n",
      shift: 2,
    });
  });

  test("can shift an already-deep fragment upward", () => {
    const result = prepareRebasedPaste("# Parent\n\n", "### Foo\n#### Bar\n");

    assert.deepEqual(result, {
      kind: "paste",
      text: "## Foo\n### Bar\n",
      shift: -1,
    });
  });

  test("pastes unchanged when there is no parent heading", () => {
    const clipboard = "# Foo\n## Bar\n";
    assert.deepEqual(prepareRebasedPaste("intro text\n", clipboard), {
      kind: "paste",
      text: clipboard,
      shift: 0,
    });
  });

  test("pastes unchanged when the clipboard has no headings", () => {
    const clipboard = "plain text\n";
    assert.deepEqual(prepareRebasedPaste("## Parent\n", clipboard), {
      kind: "paste",
      text: clipboard,
      shift: 0,
    });
  });

  test("ignores headings inside fenced code blocks", () => {
    const clipboard = "# Real\n```md\n# Not a heading\n## Still code\n```\n## Child\n";
    const result = prepareRebasedPaste("## Parent\n", clipboard);

    assert.deepEqual(result, {
      kind: "paste",
      text: "### Real\n```md\n# Not a heading\n## Still code\n```\n#### Child\n",
      shift: 2,
    });
  });

  test("ignores YAML comments that look like headings", () => {
    const clipboard = "---\n# yaml comment\ntitle: Test\n---\n# Real heading\n";
    const result = prepareRebasedPaste("# Parent\n", clipboard);

    assert.deepEqual(result, {
      kind: "paste",
      text: "---\n# yaml comment\ntitle: Test\n---\n## Real heading\n",
      shift: 1,
    });
  });

  test("pastes literally when the cursor is inside a fence", () => {
    const clipboard = "# Looks like Markdown\n";
    const context = "## Parent\n\n```md\n";

    assert.deepEqual(prepareRebasedPaste(context, clipboard), {
      kind: "paste",
      text: clipboard,
      shift: 0,
    });
  });

  test("rejects a rebase that would exceed H6", () => {
    assert.deepEqual(prepareRebasedPaste("##### Parent\n", "# Foo\n## Bar\n"), {
      kind: "overflow",
      deepestHeadingLevel: 7,
    });
  });

  test("preserves CRLF line endings", () => {
    assert.equal(rebaseHeadings("# Foo\r\n## Bar\r\n", 1), "## Foo\r\n### Bar\r\n");
  });

  test("tracks the current heading outside literal blocks", () => {
    const analysis = analyzeMarkdown(
      "# Root\n```md\n###### code\n```\n## Real parent\n~~~\n# code again\n~~~\n",
    );

    assert.deepEqual(analysis.headingLevels, [1, 2]);
    assert.equal(analysis.lastHeadingLevel, 2);
    assert.equal(analysis.inFence, false);
  });
});
