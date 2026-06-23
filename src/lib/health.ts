export type HealthStatus = {
  service: "gpa-the-luxury";
  status: "ok";
  timestamp: string;
};

export function getHealthStatus(now = new Date()): HealthStatus {
  return {
    service: "gpa-the-luxury",
    status: "ok",
    timestamp: now.toISOString()
  };
}
