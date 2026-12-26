import { BrandWordmark } from "./BrandLogo";
import "./simplave-login-lockup.css";

/** Login-Logo. Desktop spielt die SVG-Sequenz, 2FA und schmale Screens zeigen die helle Wortmarke. */
export function SimplaveLoginLockup({
  svg,
  variant = "login",
}: {
  svg?: string;
  variant?: "login" | "mfa";
}) {
  const still = variant === "mfa";
  return (
    <div
      className={still ? "simplave-login-lockup simplave-login-lockup--mfa" : "simplave-login-lockup"}
      role="img"
      aria-label="simplave"
    >
      {/* Helle Wortmarke, Farben aus --brand-logo-* (Firmenfarbe des letzten Mandanten). */}
      <span className="simplave-login-lockup__still">
        <BrandWordmark tone="light" height={56} decorative />
      </span>
      {still || !svg ? null : (
        <div className="simplave-login-lockup__stage" dangerouslySetInnerHTML={{ __html: svg }} />
      )}
    </div>
  );
}
