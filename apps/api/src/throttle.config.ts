// @nestjs/throttler applies every throttler registered in forRoot to every
// route, so only register buckets meant to be global. Stricter limits are
// applied per endpoint with @Throttle({ default: AUTH_THROTTLE }).

const ONE_MINUTE_MS = 60_000;

export const DEFAULT_THROTTLE = { name: "default", ttl: ONE_MINUTE_MS, limit: 300 };

// Credential endpoints: slows down password guessing per IP.
export const AUTH_THROTTLE = { ttl: ONE_MINUTE_MS, limit: 10 };
