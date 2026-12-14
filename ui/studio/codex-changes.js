// Convert Codex journal entries and app-server history to the same file edits.
// In particular, an addition/deletion carries a file body, not a unified diff.
(() => {
  "use strict";

  function resolve(path, cwd) {
    if (!path || !cwd || /^(?:\/|~\/|[A-Za-z]:[\\/])/.test(path)) return path;
    return cwd.replace(/\/$/, "") + "/" + path.replace(/^\.\//, "");
  }

  function linesOf(body) {
    if (!body) return [];
    const lines = body.split(/\r?\n/);
    if (!lines.at(-1)) lines.pop();
    return lines;
  }

  function parse(path, destination, kind, text, format) {
    const change = {path, destination, kind, diff:[], add:0, del:0, available:typeof text === "string"};
    if (!change.available) return change;
    const body = format === "content";
    const sign = kind === "delete" ? "-" : "+";
    let oldLine = body ? 1 : null, newLine = oldLine, inHunk = format === "patch";
    function append(t, l, n) {
      if (t === "+") change.add++;
      if (t === "-") change.del++;
      if (change.diff.length < 4000) change.diff.push({t, l, n});
      else change.truncated = true;
    }
    for (const line of linesOf(text)) {
      if (body) {
        append(sign, line, newLine++);
        continue;
      }
      const header = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
      if (header || (format === "patch" && line.startsWith("@@"))) {
        if (change.diff.length) append("…");
        oldLine = header ? Number(header[1]) : null;
        newLine = header ? Number(header[2]) : null;
        inHunk = true;
        continue;
      }
      if (!inHunk && /^(?:--- |\+\+\+ |diff --git |index )/.test(line)) continue;
      const t = line[0];
      if (t !== " " && t !== "+" && t !== "-") continue;
      append(t, line.slice(1), t === "-" ? oldLine : newLine);
      if (t !== "+" && oldLine != null) oldLine++;
      if (t !== "-" && newLine != null) newLine++;
    }
    return change;
  }

  function recorded(changes, cwd) {
    const items = Array.isArray(changes) ? changes.map(c => [c?.path, c]) : Object.entries(changes || {});
    const edits = [];
    for (const [path, c] of items) {
      if (typeof path !== "string" || !path || !c) continue;
      const destination = c.move_path || c.movePath || c.kind?.movePath || c.kind?.move_path || path;
      const kind = String(c.kind?.type || c.type || c.kind || "update").toLowerCase();
      const unified = c.unified_diff ?? c.unifiedDiff;
      const body = (kind === "add" || kind === "delete") && (c.content != null || unified == null);
      const text = body ? c.content ?? c.diff : unified ?? c.diff;
      edits.push(parse(resolve(path, cwd), resolve(destination, cwd), kind, text, body ? "content" : "unified"));
    }
    return edits;
  }

  // Older journals can contain just the literal apply_patch request and its reply.
  function literal(patch, cwd) {
    const edits = [];
    for (const m of String(patch || "").matchAll(/^\*\*\* (Add|Delete|Update) File: (.+)\r?\n([\s\S]*?)(?=^\*\*\* (?:Add|Delete|Update) File: |^\*\*\* End Patch|(?![\s\S]))/gm)) {
      const path = m[2].trim(), move = /^\*\*\* Move to: (.+)$/m.exec(m[3]);
      const dest = move ? move[1].trim() : path;
      if (path.includes("${") || dest.includes("${")) continue;
      const change = parse(resolve(path,cwd), resolve(dest,cwd), m[1].toLowerCase(), m[3], "patch");
      if (change.kind === "delete" && !change.del) change.available = false;
      edits.push(change);
    }
    return edits;
  }

  function verb(change) {
    if (change.destination !== change.path) return "Moved";
    return change.kind === "delete" ? "Deleted" : "Update";
  }

  function describe(part, edits) {
    part.codexEdits = edits;
    const files = edits.map(e => e.destination);
    part.input.files = files;
    part.input.file_path = files[0];
    part.summary = edits.map(e => verb(e) + " " + e.destination.split(/[\\/]/).pop() +
      (e.add || e.del ? " (+" + e.add + " -" + e.del + ")" : "")).join(", ");
  }

  window.TSU_CODEX_CHANGES = {resolve, recorded, literal, describe, verb};
})();
