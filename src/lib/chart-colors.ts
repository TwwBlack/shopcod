/** One fixed color per metric, reused by every chart in the app. */
export const METRIC_COLORS = {
  conversations: "var(--chart-1)",
  leads: "var(--chart-2)",
  sales: "var(--chart-3)",
  messages: "var(--chart-4)",
  signups: "var(--chart-1)",
  plans: "var(--chart-5)",
} as const;

export const tooltipStyle = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    color: "var(--popover-foreground)",
    fontSize: 12,
  },
  labelStyle: { color: "var(--muted-foreground)", marginBottom: 4 },
  cursor: { fill: "var(--muted)", opacity: 0.4 },
};
