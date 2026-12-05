export function Placeholder({ value, light = false }: { value: string; light?: boolean }) {
  return <span className={light ? "placeholder placeholder-light" : "placeholder"}>{value}</span>;
}
