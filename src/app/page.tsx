export default function Home() {
  return (
    <main style={{ maxWidth: 640, margin: "4rem auto", padding: "0 1rem", fontFamily: "system-ui" }}>
      <h1>Order metrics</h1>
      <p>
        Four metric functions over the May to October 2025 store order history live in{" "}
        <code>src/lib/metrics.ts</code>. Run <code>npm run report</code> for terminal output and{" "}
        <code>npm test</code> to verify them. See the README.
      </p>
    </main>
  );
}
