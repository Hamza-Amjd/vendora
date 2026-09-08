import clsx from "clsx";

type Props = {
  environment: "development" | "production";
  className?: string;
};

/**
 * Says which environment the dashboard is pointed at.
 *
 * Development is deliberately loud: with every store behind one deployment, the
 * expensive mistake is editing a live store while believing you are in a
 * sandbox.
 */
const EnvironmentBadge = ({ environment, className }: Props) => {
  const isDev = environment === "development";

  return (
    <span
      title={
        isDev
          ? "Development - reading and writing the -dev databases"
          : "Production - this is live store data"
      }
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        isDev
          ? "border-amber-300 bg-amber-50 text-amber-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700",
        className
      )}
    >
      <span
        aria-hidden
        className={clsx(
          "h-1.5 w-1.5 rounded-full",
          isDev ? "bg-amber-500" : "bg-emerald-500"
        )}
      />
      {isDev ? "Dev" : "Live"}
    </span>
  );
};

export default EnvironmentBadge;
