export function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  return (
    <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemax={max} style={color ? ({ "--c": color } as React.CSSProperties) : undefined}>
      <span style={{ width: max ? (value / max) * 100 + "%" : "0%" }} />
    </div>
  );
}
export const KBadge = ({ k }: { k: string }) => <span className={"kb " + k}>{k}</span>;
