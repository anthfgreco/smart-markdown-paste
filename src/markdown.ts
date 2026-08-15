const HEADING = /^( {0,3})(#{1,6})(?=[ \t]|$)/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FRONT_MATTER_END = /^(?:---|\.\.\.)[ \t]*$/;

interface FenceState {
  character: "`" | "~";
  length: number;
}

export interface MarkdownAnalysis {
  headingLevels: number[];
  lastHeadingLevel: number | undefined;
  inFence: boolean;
  inFrontMatter: boolean;
}

export type RebasedPasteResult =
  | {
      kind: "paste";
      text: string;
      shift: number;
    }
  | {
      kind: "overflow";
      deepestHeadingLevel: number;
    };

/** Inspect ATX headings while ignoring YAML front matter and fenced code blocks. */
export function analyzeMarkdown(text: string): MarkdownAnalysis {
  const headingLevels: number[] = [];
  let lastHeadingLevel: number | undefined;
  let fence: FenceState | undefined;
  let inFrontMatter = false;

  const lines = text.split(/\r\n|\r|\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];

    if (index === 0 && isFrontMatterStart(line)) {
      inFrontMatter = true;
      continue;
    }

    if (inFrontMatter) {
      if (index > 0 && FRONT_MATTER_END.test(line)) inFrontMatter = false;
      continue;
    }

    if (fence) {
      if (isClosingFence(line, fence)) fence = undefined;
      continue;
    }

    const openingFence = getOpeningFence(line);
    if (openingFence) {
      fence = openingFence;
      continue;
    }

    const heading = line.match(HEADING);
    if (!heading) continue;

    const level = heading[2].length;
    headingLevels.push(level);
    lastHeadingLevel = level;
  }

  return {
    headingLevels,
    lastHeadingLevel,
    inFence: fence !== undefined,
    inFrontMatter,
  };
}

/**
 * Rebase pasted headings so the shallowest pasted heading becomes a direct
 * child of the current document section.
 */
export function prepareRebasedPaste(
  contextText: string,
  clipboardText: string,
): RebasedPasteResult {
  const context = analyzeMarkdown(contextText);
  const pasted = analyzeMarkdown(clipboardText);

  // Literal paste when there is no useful parent/root relationship to rebase.
  if (
    context.inFence ||
    context.inFrontMatter ||
    context.lastHeadingLevel === undefined ||
    pasted.headingLevels.length === 0
  ) {
    return { kind: "paste", text: clipboardText, shift: 0 };
  }

  const pastedRootLevel = Math.min(...pasted.headingLevels);
  const desiredRootLevel = context.lastHeadingLevel + 1;
  const shift = desiredRootLevel - pastedRootLevel;
  const deepestHeadingLevel = Math.max(...pasted.headingLevels) + shift;

  if (deepestHeadingLevel > 6) {
    return { kind: "overflow", deepestHeadingLevel };
  }

  return {
    kind: "paste",
    text: shift === 0 ? clipboardText : rebaseHeadings(clipboardText, shift),
    shift,
  };
}

/** Shift real ATX headings by a fixed amount while preserving all other text. */
export function rebaseHeadings(text: string, shift: number): string {
  const parts = text.split(/(\r\n|\r|\n)/);
  let fence: FenceState | undefined;
  let inFrontMatter = false;
  let lineIndex = 0;

  for (let index = 0; index < parts.length; index += 2) {
    const line = parts[index];

    if (lineIndex === 0 && isFrontMatterStart(line)) {
      inFrontMatter = true;
      lineIndex += 1;
      continue;
    }

    if (inFrontMatter) {
      if (lineIndex > 0 && FRONT_MATTER_END.test(line)) inFrontMatter = false;
      lineIndex += 1;
      continue;
    }

    if (fence) {
      if (isClosingFence(line, fence)) fence = undefined;
      lineIndex += 1;
      continue;
    }

    const openingFence = getOpeningFence(line);
    if (openingFence) {
      fence = openingFence;
      lineIndex += 1;
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      const nextLevel = heading[2].length + shift;
      if (nextLevel < 1 || nextLevel > 6) {
        throw new RangeError(`Cannot shift Markdown heading to H${nextLevel}.`);
      }

      parts[index] = `${heading[1]}${"#".repeat(nextLevel)}${line.slice(heading[0].length)}`;
    }

    lineIndex += 1;
  }

  return parts.join("");
}

function isFrontMatterStart(line: string): boolean {
  return line.replace(/^\uFEFF/, "").trim() === "---";
}

function getOpeningFence(line: string): FenceState | undefined {
  const match = line.match(FENCE);
  if (!match) return undefined;

  const marker = match[1];
  const rest = match[2];

  // CommonMark does not allow backticks in the info string of a backtick fence.
  if (marker[0] === "`" && rest.includes("`")) return undefined;

  return {
    character: marker[0] as FenceState["character"],
    length: marker.length,
  };
}

function isClosingFence(line: string, fence: FenceState): boolean {
  const match = line.match(/^ {0,3}(`+|~+)[ \t]*$/);
  return match !== null && match[1][0] === fence.character && match[1].length >= fence.length;
}
