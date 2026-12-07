import type { MetricResult } from "@/lib/tools";
import styles from "./Charts.module.css";

interface Bar {
  label: string;
  value: number;
  text: string;
}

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

const usd = (n: number) => `$${n.toFixed(2)}`;

/** Draws the tool result: bars for three metrics, a plain number for repeat customers. */
export function MetricChart({ result }: { result: MetricResult }) {
  let body: React.ReactNode;
  let title: string;

  switch (result.metric) {
    case "salesByDay": {
      const data = result.data as { date: string; sales: number }[];
      title = "Sales by day";
      body = <Bars bars={data.map((d) => ({ label: d.date.slice(5), value: d.sales, text: usd(d.sales) }))} />;
      break;
    }
    case "topProducts": {
      const data = result.data as { rank: number; product_title: string; quantity: number }[];
      title = "Top products by units sold";
      body = (
        <Bars bars={data.map((d) => ({ label: d.product_title, value: d.quantity, text: `${d.quantity}` }))} />
      );
      break;
    }
    case "returnsByProduct": {
      const data = result.data as { product_title: string; returns: number }[];
      title = "Returned items by product";
      body = data.length ? (
        <Bars bars={data.map((d) => ({ label: d.product_title, value: d.returns, text: `${d.returns}` }))} />
      ) : (
        <p className={styles.empty}>No returns in this range.</p>
      );
      break;
    }
    case "repeatCustomers": {
      const data = result.data as { count: number; customer_ids: string[] };
      title = "Repeat customers";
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
