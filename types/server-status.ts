export interface ServerStatus {
  basic: {
    os: string;
    kernel: string;
    uptime_sec: number;
    heartbeat: number;
    coolify_apps_count: number;
    coolify_apps: {
      name: string;
      status: string;
      fqdn: string[];
    }[];
  };
  cpu: {
    model: string;
    cores: number;
    threads: number;
    usage_percent: number;
  };
  gpu: {
    model: string;
    vram_total_bytes: number;
    vram_used_bytes: number;
    usage_percent: number;
  }[];
  ram: {
    total_bytes: number;
    used_bytes: number;
    usage_percent: number;
  };
  rom: {
    mount: string;
    total_bytes: number;
    used_bytes: number;
    available_bytes: number;
    usage_percent: number;
  };
}
