import { ApiError } from "@/lib/api/response";
import { validateDashboardAccountLockoutConfig } from "@/lib/auth/account-lockout";
import { validateDashboardLoginRateLimitConfig } from "@/lib/auth/login-rate-limit";
import { DASHBOARD_SESSION_SECRET_ENV, validateDashboardSessionSecret } from "@/lib/auth/session";

function authConfigError() {
  return new ApiError("INTERNAL_ERROR", "Dashboard auth configuration is invalid.", 500);
}

export function assertDashboardProductionAuthConfig(env: NodeJS.ProcessEnv = process.env) {
  if (env.NODE_ENV !== "production") {
    return {
      production: false,
    };
  }

  try {
    validateDashboardSessionSecret(env[DASHBOARD_SESSION_SECRET_ENV], { production: true });
    validateDashboardLoginRateLimitConfig(env);
    validateDashboardAccountLockoutConfig(env);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw authConfigError();
  }

  return {
    production: true,
  };
}
