import { createFileRoute } from "@tanstack/react-router";
import { getClawHubSiteUrl } from "../../lib/site";

export const Route = createFileRoute("/cli/auth")({
  component: CliAuth,
});

function CliAuth() {
  return (
    <main className="section">
      <div className="card">
        <h1 className="section-title" style={{ marginTop: 0 }}>
          Rarehub CLI auth
        </h1>
        <p className="section-subtitle">
          Rarehub does not mint browser API tokens. Authenticate with Rare, then pass the session
          token to the CLI.
        </p>
        <div className="stat" style={{ display: "grid", gap: 8 }}>
          <code>rare auth login --aud rarehub</code>
          <code>export RAREHUB_SESSION_TOKEN=&lt;rare_session_token&gt;</code>
          <code>rarehub whoami --site {getClawHubSiteUrl()}</code>
        </div>
      </div>
    </main>
  );
}
