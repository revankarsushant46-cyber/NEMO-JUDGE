import { ShieldAlert } from "lucide-react";
import { ReproducibilityJob } from "@/types";
import { formatDateTime, REPRO_META, shortSha } from "@/lib/format";
import { Badge, CopyButton, Notice } from "./ui";

export function ReproJobView({ job }: { job: ReproducibilityJob }) {
  const meta = REPRO_META[job.status];
  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
        <Badge tone={meta.tone}>{meta.label}</Badge>
        <span>
          <span className="text-muted">Project type:</span> <span className="font-medium">{job.projectType === "unknown" ? "Not recognised" : job.projectType === "node" ? "Node.js" : "Python"}</span>
        </span>
        <span>
          <span className="text-muted">Commit:</span> <span className="mono">{shortSha(job.commitSha)}</span>
        </span>
        <span>
          <span className="text-muted">Detected from:</span> <span className="mono">{job.detectedFrom.join(", ") || "—"}</span>
        </span>
        <span className="text-muted">Planned {formatDateTime(job.createdAt)}</span>
      </div>

      <Notice tone={job.status === "UNSUPPORTED" ? "neutral" : "warn"} icon={ShieldAlert}>
        <strong className="font-medium">{job.status === "UNSUPPORTED" ? "Unsupported project." : "Not attempted."}</strong> {job.statusReason}
      </Notice>

      {job.plan.length > 0 && (
        <div>
          <div className="label mb-2">Execution plan (what an isolated runner would execute)</div>
          <ol className="overflow-hidden rounded-md border border-line">
            {job.plan.map((p, i) => (
              <li key={i} className="flex flex-col gap-1.5 border-b border-line px-3 py-2.5 last:border-b-0 sm:flex-row sm:items-center sm:gap-3">
                <span className="w-16 shrink-0 text-2xs font-medium uppercase tracking-[0.06em] text-faint">{p.step}</span>
                <code className="mono flex-1 rounded bg-subtle px-2.5 py-1 text-[12.5px] text-ink">{p.command}</code>
                <span className="mono text-[11.5px] text-muted sm:max-w-[32%] sm:truncate" title={p.source}>
                  {p.source}
                </span>
                <CopyButton value={p.command} label="Copy" />
              </li>
            ))}
          </ol>
        </div>
      )}

      <div>
        <div className="label mb-2">Execution output</div>
        {job.logs.length === 0 ? (
          <p className="rounded-md border border-dashed border-line px-3 py-3 text-[13px] text-muted">
            No output. Nothing was executed, so there are no logs, exit codes or test results to show.
          </p>
        ) : (
          <pre className="max-h-80 overflow-auto rounded-md border border-line bg-page/60 p-3 text-[12px]">
            {job.logs.map((l, i) => (
              <div key={i} className={l.type === "stderr" || l.type === "error" ? "text-bad" : "text-ink"}>
                <span className="text-faint">{l.timestamp} </span>
                {l.text}
              </div>
            ))}
          </pre>
        )}
      </div>
    </div>
  );
}
