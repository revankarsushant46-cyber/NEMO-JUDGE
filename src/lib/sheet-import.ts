// Lightweight zero-dependency CSV/TSV parser for Excel/Google Sheets exports.
// Handles quoted fields, escaped quotes (""), CRLF/LF newlines, and tab-delimited pastes.

import { ALL_TRACKS, HackathonTrack } from "@/types";

export interface ParsedSheetRow {
  repoUrl: string;
  name?: string;
  teamName?: string;
  track?: HackathonTrack;
  demoUrl?: string;
  videoUrl?: string;
  externalSubmissionUrl?: string;
  submittedByEmail?: string;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchTrack(raw?: string): HackathonTrack | undefined {
  if (!raw) return undefined;
  const norm = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!norm) return undefined;
  if ((ALL_TRACKS as string[]).includes(raw.toUpperCase())) return raw.toUpperCase() as HackathonTrack;
  if (norm.includes("coding") || norm.includes("agentic") || norm.includes("engineering")) return "CODING_AGENTIC_ENGINEERING";
  if (norm.includes("apps") || norm.includes("agents")) return "BEST_APPS_AGENTS";
  if (norm.includes("personal")) return "PERSONAL_AI";
  if (norm.includes("physical") || norm.includes("robot")) return "PHYSICAL_AI";
  return undefined;
}

/**
 * Parses CSV or TSV text exported from Excel / Google Sheets into submission import rows.
 * Accepts header rows or headerless single-column GitHub URL lists.
 */
export function parseSpreadsheetRows(rawText: string, maxRows = 50): ParsedSheetRow[] {
  const cleaned = rawText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return [];

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const first = lines[0];
  const delimiter = first.includes("\t") ? "\t" : ",";
  const firstCells = splitDelimitedLine(first, delimiter);
  const normHeaders = firstCells.map(normalizeHeader);

  const hasHeader = normHeaders.some((h) =>
    ["repourl", "repo", "repository", "github", "githuburl", "url", "project", "projectname", "team", "teamname"].includes(h)
  );

  const findIdx = (aliases: string[]) => normHeaders.findIndex((h) => aliases.includes(h));

  if (!hasHeader) {
    // Fallback: treat first column as repo URL list
    return lines
      .slice(0, maxRows)
      .map((l) => splitDelimitedLine(l, delimiter))
      .filter((c) => c[0] && /github\.com/i.test(c[0]))
      .map((c) => ({ repoUrl: c[0], name: c[1] || undefined, teamName: c[2] || undefined }));
  }

  const repoIdx = findIdx(["repourl", "repo", "repository", "github", "githuburl", "url", "sourceurl", "coderepo"]);
  if (repoIdx === -1) return [];

  const nameIdx = findIdx(["name", "project", "projectname", "title", "submission"]);
  const teamIdx = findIdx(["team", "teamname", "author", "participants"]);
  const trackIdx = findIdx(["track", "category"]);
  const demoIdx = findIdx(["demourl", "demo", "liveurl", "website", "appurl"]);
  const videoIdx = findIdx(["videourl", "video", "pitchvideo", "youtube"]);
  const extIdx = findIdx(["externalsubmissionurl", "devposturl", "devpost", "submissionurl", "platformurl"]);
  const emailIdx = findIdx(["email", "submittedbyemail", "contactemail"]);

  const rows: ParsedSheetRow[] = [];
  for (const line of lines.slice(1)) {
    if (rows.length >= maxRows) break;
    const cols = splitDelimitedLine(line, delimiter);
    const repoUrl = cols[repoIdx]?.trim();
    if (!repoUrl) continue;
    rows.push({
      repoUrl,
      name: nameIdx >= 0 ? cols[nameIdx] || undefined : undefined,
      teamName: teamIdx >= 0 ? cols[teamIdx] || undefined : undefined,
      track: trackIdx >= 0 ? matchTrack(cols[trackIdx]) : undefined,
      demoUrl: demoIdx >= 0 ? cols[demoIdx] || undefined : undefined,
      videoUrl: videoIdx >= 0 ? cols[videoIdx] || undefined : undefined,
      externalSubmissionUrl: extIdx >= 0 ? cols[extIdx] || undefined : undefined,
      submittedByEmail: emailIdx >= 0 ? cols[emailIdx] || undefined : undefined,
    });
  }
  return rows;
}
