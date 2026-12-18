'use client';

import { useCallback, useEffect, useState } from "react";
import { ServerStatus } from "../types/server-status";
import styles from "./page.module.css";

const POLL_INTERVAL_MS = 5000;
const MIN_APP_SLOTS = 4;

function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return "0 B";
  const gb = 1024 ** 3;
  const mb = 1024 ** 2;
  if (bytes >= gb) {
    return `${(bytes / gb).toFixed(1)} GB`;
  }
  return `${(bytes / mb).toFixed(1)} MB`;
}

function formatUptime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function formatTimestamp(epochSeconds: number): string {
  if (!epochSeconds) return "—";
  const date = new Date(epochSeconds * 1000);
  return date.toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function parseAppName(rawName: string): { title: string; slug: string | null } {
  const colonIdx = rawName.indexOf(":");
  if (colonIdx === -1) {
    return { title: rawName, slug: null };
  }
  return {
    title: rawName.slice(0, colonIdx),
    slug: rawName.slice(colonIdx + 1),
  };
}

function getUsageLevel(percent: number): "normal" | "warning" | "danger" {
  if (percent >= 90) return "danger";
  if (percent >= 70) return "warning";
  return "normal";
}

function clampPercent(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, percent));
}

function formatAppStatus(status: string): { label: string; isRunning: boolean } {
  const lower = status.toLowerCase();
  const isRunning = lower.startsWith("running");
  if (lower === "running:unknown" || lower === "running") {
    return { label: "Running", isRunning: true };
  }
  const normalized = status.split(":")[0] || status;
  return {
    label: normalized.charAt(0).toUpperCase() + normalized.slice(1),
    isRunning,
  };
}

export default function Home() {
  const [data, setData] = useState<ServerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("—");

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const jsonData: ServerStatus = await res.json();
      setData(jsonData);
      setError(null);
      setLastSyncedAt(
        new Date().toLocaleTimeString("ja-JP", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    } catch {
      setError("Could not reach the server telemetry endpoint.");
    }
  }, []);

  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await fetchStatus();
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchStatus]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!active) return;
      await fetchStatus();
    };

    void load();
    const interval = setInterval(() => {
      void load();
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [fetchStatus]);

  if (!data && error) {
    return (
      <main className={styles.stateScreen}>
        <h1 className={styles.stateTitle}>Telemetry unavailable</h1>
        <p className={styles.stateMessage}>
          {error} Check that api.mofh.dev is reachable and try again.
        </p>
        <button
          type="button"
          className={styles.retryButton}
          onClick={handleManualRefresh}
          disabled={isRefreshing}
        >
          {isRefreshing ? "Retrying..." : "Retry connection"}
        </button>
      </main>
    );
  }

  if (!data) {
    return (
      <main className={styles.stateScreen} aria-busy="true">
        <h1 className={styles.stateTitle}>Connecting to mofh.dev</h1>
        <p className={styles.stateMessage}>Fetching hardware telemetry and application state...</p>
      </main>
    );
  }

  const primaryGpu = data.gpu[0];
  const cpuPct = clampPercent(data.cpu.usage_percent);
  const gpuPct = clampPercent(primaryGpu?.usage_percent ?? 0);
  const ramPct = clampPercent(data.ram.usage_percent);
  const romPct = clampPercent(data.rom.usage_percent);

  const apps = data.basic.coolify_apps ?? [];
  const emptySlotsCount = Math.max(0, MIN_APP_SLOTS - apps.length);

  return (
    <main className={styles.main}>
      {/* Row 1: Hardware Telemetry */}
      <section className={styles.top} aria-label="Hardware telemetry">
        <article className={styles.card}>
          <div className={styles.metricHeader}>
            <span className={styles.metricLabel}>CPU</span>
            <span className={styles.metricValue}>
              {cpuPct.toFixed(1)}
              <span className={styles.metricUnit}>%</span>
            </span>
          </div>
          <div className={styles.meterTrack} role="progressbar" aria-valuenow={Math.round(cpuPct)} aria-valuemin={0} aria-valuemax={100} aria-label="CPU usage">
            <div
              className={styles.meterFill}
              data-level={getUsageLevel(cpuPct)}
              style={{ width: `${cpuPct}%` }}
            />
          </div>
          <div className={styles.metricMeta}>
            <span className={styles.metricPrimaryDetail}>
              {data.cpu.cores} Cores / {data.cpu.threads} Threads
            </span>
            <span className={styles.metricSecondaryDetail} title={data.cpu.model}>
              {data.cpu.model}
            </span>
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.metricHeader}>
            <span className={styles.metricLabel}>GPU</span>
            <span className={styles.metricValue}>
              {primaryGpu ? gpuPct.toFixed(1) : "—"}
              {primaryGpu && <span className={styles.metricUnit}>%</span>}
            </span>
          </div>
          <div className={styles.meterTrack} role="progressbar" aria-valuenow={Math.round(gpuPct)} aria-valuemin={0} aria-valuemax={100} aria-label="GPU usage">
            <div
              className={styles.meterFill}
              data-level={getUsageLevel(gpuPct)}
              style={{ width: `${gpuPct}%` }}
            />
          </div>
          <div className={styles.metricMeta}>
            <span className={styles.metricPrimaryDetail}>
              {primaryGpu
                ? `${formatBytes(primaryGpu.vram_used_bytes)} / ${formatBytes(primaryGpu.vram_total_bytes)}`
                : "No GPU detected"}
            </span>
            <span className={styles.metricSecondaryDetail} title={primaryGpu?.model ?? "GPU not found"}>
              {primaryGpu?.model ?? "Integrated / unavailable"}
            </span>
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.metricHeader}>
            <span className={styles.metricLabel}>Memory</span>
            <span className={styles.metricValue}>
              {ramPct.toFixed(1)}
              <span className={styles.metricUnit}>%</span>
            </span>
          </div>
          <div className={styles.meterTrack} role="progressbar" aria-valuenow={Math.round(ramPct)} aria-valuemin={0} aria-valuemax={100} aria-label="Memory usage">
            <div
              className={styles.meterFill}
              data-level={getUsageLevel(ramPct)}
              style={{ width: `${ramPct}%` }}
            />
          </div>
          <div className={styles.metricMeta}>
            <span className={styles.metricPrimaryDetail}>
              {formatBytes(data.ram.used_bytes)} / {formatBytes(data.ram.total_bytes)}
            </span>
            <span className={styles.metricSecondaryDetail}>System RAM</span>
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.metricHeader}>
            <span className={styles.metricLabel}>Storage</span>
            <span className={styles.metricValue}>
              {romPct.toFixed(1)}
              <span className={styles.metricUnit}>%</span>
            </span>
          </div>
          <div className={styles.meterTrack} role="progressbar" aria-valuenow={Math.round(romPct)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage usage">
            <div
              className={styles.meterFill}
              data-level={getUsageLevel(romPct)}
              style={{ width: `${romPct}%` }}
            />
          </div>
          <div className={styles.metricMeta}>
            <span className={styles.metricPrimaryDetail}>
              {formatBytes(data.rom.used_bytes)} / {formatBytes(data.rom.total_bytes)}
            </span>
            <span className={styles.metricSecondaryDetail}>
              Mount {data.rom.mount} ({formatBytes(data.rom.available_bytes)} free)
            </span>
          </div>
        </article>
      </section>

      {/* Row 2: System & Core Anchor */}
      <section className={styles.basics} aria-label="System overview">
        <article className={styles.card}>
          <div className={styles.infoList}>
            <div className={styles.infoItem}>
              <span className={styles.infoKey}>Operating system</span>
              <span className={styles.infoVal}>{data.basic.os}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoKey}>Kernel</span>
              <span className={styles.infoVal}>{data.basic.kernel}</span>
            </div>
          </div>
        </article>

        <article className={styles.heroCard}>
          <div className={styles.heroTop}>
            <div className={styles.heroIdentity}>
              <h1 className={styles.heroTitle}>mofh.dev</h1>
              <p className={styles.heroSubtitle}>ThinkCentre M75q home node</p>
            </div>
            <div className={styles.heroControls}>
              <span className={styles.statusBadge}>
                <span
                  className={styles.statusDot}
                  data-state={error ? "error" : "live"}
                  aria-hidden="true"
                />
                {error ? "Connection lost" : "Live"}
              </span>
              <button
                type="button"
                className={styles.refreshButton}
                onClick={handleManualRefresh}
                disabled={isRefreshing}
              >
                {isRefreshing ? "Syncing" : "Refresh"}
              </button>
            </div>
          </div>

          <div className={styles.heroBottom}>
            <div className={styles.uptimeBlock}>
              <span className={styles.uptimeLabel}>Continuous uptime</span>
              <span className={styles.uptimeValue}>{formatUptime(data.basic.uptime_sec)}</span>
            </div>
            <span className={styles.lastSync}>Last sync {lastSyncedAt}</span>
          </div>
        </article>

        <article className={styles.card}>
          <div className={styles.infoList}>
            <div className={styles.infoItem}>
              <span className={styles.infoKey}>Heartbeat</span>
              <span className={styles.infoVal}>
                {formatTimestamp(data.basic.heartbeat)}
              </span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoKey}>Deployed apps</span>
              <span className={styles.infoVal}>{data.basic.coolify_apps_count} active</span>
            </div>
          </div>
        </article>
      </section>

      {/* Row 3: Coolify Applications */}
      <section className={styles.apps} aria-label="Deployed applications">
        {apps.map((app) => {
          const { title, slug } = parseAppName(app.name);
          const { label, isRunning } = formatAppStatus(app.status);
          return (
            <article key={app.name} className={styles.appCard}>
              <div className={styles.appHeader}>
                <div className={styles.appTitleGroup}>
                  <h2 className={styles.appName} title={app.name}>
                    {title}
                  </h2>
                  {slug && (
                    <span className={styles.appSlug} title={slug}>
                      {slug}
                    </span>
                  )}
                </div>
                <span className={styles.appStatus} data-running={isRunning}>
                  <span className={styles.appStatusDot} aria-hidden="true" />
                  {label}
                </span>
              </div>

              {app.fqdn.length > 0 && (
                <ul className={styles.fqdnList}>
                  {app.fqdn.map((address) => (
                    <li key={address}>
                      <a
                        href={`https://${address}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.fqdnLink}
                      >
                        <span>{address}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}

        {Array.from({ length: emptySlotsCount }).map((_, idx) => (
          <article key={`empty-${idx}`} className={styles.appCardEmpty} aria-hidden="true">
            <span className={styles.emptySlotTitle}>Standby slot</span>
            <span className={styles.emptySlotDesc}>No service assigned</span>
          </article>
        ))}
      </section>
    </main>
  );
}
