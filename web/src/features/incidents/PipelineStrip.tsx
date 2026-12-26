import { formatCount, formatDuration } from "@/shared/lib/format";
import "./pipeline-strip.css";

export type StripMetrics = {
  visibleMessages?: number;
  inFlightMessages?: number;
  oldestMessageSeconds?: number;
  dlqMessages?: number;
  lambdaInvocations?: number;
  lambdaErrors?: number;
  lambdaThrottles?: number;
};

type Stage = "queue" | "lambda" | "dlq";

/** Which stages each detector implicates, so the strip points at the fault. */
const implicated: Record<string, Stage[]> = {
  consumer_stalled: ["queue", "lambda"],
  lambda_throttled: ["lambda"],
  dlq_growth: ["dlq"],
  retry_storm: ["queue", "lambda"],
};

type Props = {
  queue: string;
  lambda: string;
  dlq: string;
  metrics?: StripMetrics;
  detector?: string;
  severity?: string;
  /** When known, waiting and age are drawn against the limits the detectors use. */
  limits?: { backlog: number; ageSeconds: number };
};

type Fact = { label: string; value: string; gauge?: { now: number; limit: number; text: string } };

function shortName(arn: string): string {
  const tail = arn.split(":").pop() ?? arn;
  return tail.split("/").pop() ?? tail;
}

/** Fill runs to twice the limit, so the limit mark sits in the middle and a breach is visible past it. */
function Gauge({ now, limit, text }: { now: number; limit: number; text: string }) {
  return (
    <>
      <span className={`strip__gauge${now >= limit ? " strip__gauge--over" : ""}`} aria-hidden="true">
        <span style={{ width: `${Math.min(100, (50 * now) / Math.max(1, limit))}%` }} />
      </span>
      <span className="strip__limit">{text}</span>
    </>
  );
}

/**
 * The SQS -> Lambda -> DLQ path drawn as three stages. Stages implicated by the
 * active detector are marked so responders see where the fault sits before
 * reading any numbers.
 */
export function PipelineStrip({ queue, lambda, dlq, metrics, detector, severity = "critical", limits }: Props) {
  const hot = new Set(detector ? implicated[detector] ?? [] : []);
  const stage = (id: Stage, title: string, resource: string, facts: Fact[]) => (
    <li className={`strip__stage${hot.has(id) ? ` strip__stage--${severity === "warning" ? "warn" : "critical"}` : ""}`} aria-label={`${title}${hot.has(id) ? ", implicated" : ""}`}>
      <span className="strip__kind">{title}</span>
      <span className="strip__resource" title={resource}>
        {shortName(resource)}
      </span>
      {metrics && (
        <dl className="strip__facts">
          {facts.map(({ label, value, gauge }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value}
                {gauge && <Gauge {...gauge} />}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
  const m = metrics ?? {};
  return (
    <ol className="strip">
      {stage("queue", "Queue", queue, [
        { label: "Waiting", value: formatCount(m.visibleMessages ?? 0), gauge: limits && { now: m.visibleMessages ?? 0, limit: limits.backlog, text: `limit ${formatCount(limits.backlog)}` } },
        { label: "Oldest", value: formatDuration(m.oldestMessageSeconds ?? 0), gauge: limits && { now: m.oldestMessageSeconds ?? 0, limit: limits.ageSeconds, text: `limit ${formatDuration(limits.ageSeconds)}` } },
        { label: "In flight", value: formatCount(m.inFlightMessages ?? 0) },
      ])}
      {stage("lambda", "Consumer", lambda, [
        { label: "Invocations", value: formatCount(m.lambdaInvocations ?? 0) },
        { label: "Errors", value: formatCount(m.lambdaErrors ?? 0) },
        { label: "Throttles", value: formatCount(m.lambdaThrottles ?? 0) },
      ])}
      {stage("dlq", "Dead letters", dlq, [{ label: "Messages", value: formatCount(m.dlqMessages ?? 0) }])}
    </ol>
  );
}
