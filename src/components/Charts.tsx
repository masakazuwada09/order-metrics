import type { MetricResult } from "@/lib/tools";
import styles from "./Charts.module.css";

interface Bar {
  label: string;
  value: number;
  text: string;
}

type ChartShape = "line" | "bar" | "table" | "card";

const METRIC_META: Record<string, { title: string; shape: ChartShape }> = {
  salesByDay: { title: "Sales by day", shape: "line" },
  topProducts: { title: "Top products by units sold", shape: "bar" },
  returnsByProduct: { title: "Returned items by product", shape: "bar" },
  repeatCustomers: { title: "Repeat customers", shape: "card" },
  returnDetails: { title: "Return details", shape: "table" },
  recentReturns: { title: "Return details", shape: "table" },
  returnsTable: { title: "Return details", shape: "table" },
};

const BAR_SKELETON_WIDTHS = ["88%", "68%", "52%", "38%", "28%"];

function Bars({ bars }: { bars: Bar[] }) {
  const max = Math.max(...bars.map((b) => b.value), 0);
  return (
    <div className={styles.bars} role="list">
      {bars.map((b) => (
        <div className={styles.row} key={b.label} role="listitem">
          <span className={styles.label}>{b.label}</span>
          <span className={styles.track}>
            <span className={styles.fill} style={{ width: max > 0 ? `${(b.value / max) * 100}%` : "0%" }} />
          </span>
          <span className={styles.value}>{b.text}</span>
        </div>
      ))}
    </div>
  );
}

function SkeletonBody({ shape }: { shape: ChartShape }) {
  switch (shape) {
    case "line":
      return (
        <div className={styles.skelLineBox} aria-hidden="true">
          <div className={styles.skelLinePlot}>
            <svg className={styles.skelLineSvg} viewBox="0 0 300 100" preserveAspectRatio="none">
              <polyline
                fill="none"
                stroke="#d0d5dd"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="8,76 58,64 108,72 158,34 208,52 258,28 292,42"
              />
            </svg>
          </div>
          <div className={styles.skelAxis}>
            <span className={styles.skeleton} style={{ width: "2.5rem", height: "10px" }} />
            <span className={styles.skeleton} style={{ width: "2.5rem", height: "10px" }} />
            <span className={styles.skeleton} style={{ width: "2.5rem", height: "10px" }} />
            <span className={styles.skeleton} style={{ width: "2.5rem", height: "10px" }} />
          </div>
        </div>
      );
    case "bar":
      return (
        <div className={styles.bars} aria-hidden="true">
          {BAR_SKELETON_WIDTHS.map((width, idx) => (
            <div className={styles.row} key={idx}>
              <span className={styles.skeleton} style={{ width: "75%", height: "12px" }} />
              <span className={styles.track}>
                <span className={styles.skeleton} style={{ width, height: "100%" }} />
              </span>
              <span className={styles.skeleton} style={{ width: "2.5rem", height: "12px", justifySelf: "end" }} />
            </div>
          ))}
        </div>
      );
    case "table":
      return (
        <div className={styles.skelTable} aria-hidden="true">
          {[0, 1, 2, 3].map((row) => (
            <div className={styles.skelTableRow} key={row}>
              <span className={styles.skeleton} style={{ width: "100%", height: row === 0 ? "10px" : "13px" }} />
              <span className={styles.skeleton} style={{ width: "100%", height: row === 0 ? "10px" : "13px" }} />
              <span className={styles.skeleton} style={{ width: "100%", height: row === 0 ? "10px" : "13px" }} />
              <span className={styles.skeleton} style={{ width: "100%", height: row === 0 ? "10px" : "13px" }} />
            </div>
          ))}
        </div>
      );
    case "card":
      return (
        <div className={styles.skelCard} aria-hidden="true">
          <span className={styles.skeleton} style={{ width: "3.5rem", height: "2.5rem" }} />
          <span className={styles.skeleton} style={{ width: "12rem", height: "13px" }} />
        </div>
      );
  }
}

const usd = (n: number) => `$${n.toFixed(2)}`;

export type MetricChartProps =
  | { result: MetricResult; loading?: false }
  | { loading: true; metric: string; start?: string; end?: string };

/** Draws the tool result (or a shape-matched skeleton while the tool streams). */
export function MetricChart(props: MetricChartProps) {
  if (props.loading) {
    const meta = METRIC_META[props.metric] ?? { title: props.metric, shape: "bar" as const };
    const range = props.start && props.end ? `${props.start} to ${props.end}` : "loading…";
    return (
      <figure className={styles.card} aria-busy="true" aria-label={`Loading ${meta.title}`}>
        <figcaption className={styles.caption}>
          <strong>{meta.title}</strong>
          <span>
            {props.metric} · {range}
          </span>
        </figcaption>
        <SkeletonBody shape={meta.shape} />
      </figure>
    );
  }

  const { result } = props;
  let body: React.ReactNode;
  let title: string;

  switch (result.metric) {
    case "salesByDay": {
      const data = result.data as { date: string; sales: number }[];
      title = METRIC_META.salesByDay.title;
      body = <Bars bars={data.map((d) => ({ label: d.date.slice(5), value: d.sales, text: usd(d.sales) }))} />;
      break;
    }
    case "topProducts": {
      const data = result.data as { rank: number; product_title: string; quantity: number }[];
      title = METRIC_META.topProducts.title;
      body = (
        <Bars bars={data.map((d) => ({ label: d.product_title, value: d.quantity, text: `${d.quantity}` }))} />
      );
      break;
    }
    case "returnsByProduct": {
      const data = result.data as { product_title: string; returns: number }[];
      title = METRIC_META.returnsByProduct.title;
      body = data.length ? (
        <Bars bars={data.map((d) => ({ label: d.product_title, value: d.returns, text: `${d.returns}` }))} />
      ) : (
        <p className={styles.empty}>No returns in this range.</p>
      );
      break;
    }
    case "repeatCustomers": {
      const data = result.data as { count: number; customer_ids: string[] };
      title = METRIC_META.repeatCustomers.title;
      body = (
        <div>
          <div className={styles.big}>{data.count}</div>
          <div className={styles.ids}>{data.customer_ids.join(", ") || "none"}</div>
        </div>
      );
      break;
    }
  }

  return (
    <figure className={styles.card}>
      <figcaption className={styles.caption}>
        <strong>{title}</strong>
        <span>
          {result.metric} · {result.start} to {result.end}
        </span>
      </figcaption>
      {body}
    </figure>
  );
}
