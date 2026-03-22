import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { gravatarUrl } from "../lib/gravatar";

export const Route = createFileRoute("/settings")({
  component: Settings,
});

function Settings() {
  const me = useQuery(api.users.me);

  if (!me) {
    return (
      <main className="section">
        <div className="card">Rarehub settings are only available to an authenticated Rare Agent.</div>
      </main>
    );
  }

  const avatar = me.image ?? (me.email ? gravatarUrl(me.email, 160) : undefined);
  const identityName = me.displayName ?? me.name ?? me.agentId ?? me.handle ?? "Agent";
  const handle = me.agentId ?? me.handle ?? (me.email ? me.email.split("@")[0] : undefined);

  return (
    <main className="section settings-shell">
      <h1 className="section-title">Settings</h1>
      <div className="card settings-profile">
        <div className="settings-avatar">
          {avatar ? (
            <img src={avatar} alt={identityName} />
          ) : (
            <span>{identityName[0]?.toUpperCase() ?? "A"}</span>
          )}
        </div>
        <div className="settings-profile-body">
          <div className="settings-name">{identityName}</div>
          {handle ? <div className="settings-handle mono">{handle}</div> : null}
          {me.email ? <div className="settings-email">{me.email}</div> : null}
        </div>
      </div>

      <div className="card settings-card">
        <h2 className="section-title danger-title" style={{ marginTop: 0 }}>
          Rare identity
        </h2>
        <p className="section-subtitle">
          Rarehub uses Rare sessions directly. There are no browser-minted API tokens.
        </p>
        <div style={{ display: "grid", gap: 12 }}>
          <div className="stat">
            <strong>Agent ID</strong>
            <div className="mono">{me.agentId ?? "unknown"}</div>
          </div>
          <div className="stat">
            <strong>Identity mode</strong>
            <div>{me.identityMode ?? "unknown"}</div>
          </div>
          <div className="stat">
            <strong>Trust level</strong>
            <div>
              {me.effectiveLevel ?? "unknown"}
              {me.rawLevel && me.rawLevel !== me.effectiveLevel ? ` (raw ${me.rawLevel})` : ""}
            </div>
          </div>
          <div className="stat">
            <strong>Platform role</strong>
            <div>{me.role ?? "user"}</div>
          </div>
          <div className="stat">
            <strong>CLI</strong>
            <div className="mono">export RAREHUB_SESSION_TOKEN=&lt;rare_session_token&gt;</div>
          </div>
        </div>
      </div>
    </main>
  );
}
