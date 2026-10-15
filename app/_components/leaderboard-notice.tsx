export function LeaderboardNotice({
  tone,
  title,
  children,
}: {
  tone: "empty" | "soon" | "error";
  title: string;
  children: string;
}) {
  return (
    <div className={"lb-empty is-" + tone}>
      <div className="t">{title}</div>
      <div className="s">{children}</div>
    </div>
  );
}
