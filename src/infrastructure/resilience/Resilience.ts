export type CircuitBreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface CircuitBreakerOptions {
  failureThreshold: number;
  cooldownMs: number;
}

export class CircuitBreaker {
  private state: CircuitBreakerState = "CLOSED";
  private consecutiveFailures = 0;
  private openedAt = 0;

  constructor(
    private readonly options: CircuitBreakerOptions = {
      failureThreshold: 3,
      cooldownMs: 15_000,
    },
    private readonly nowFn: () => number = () => Date.now(),
  ) {}

  getState(): CircuitBreakerState {
    if (this.state === "OPEN" && this.nowFn() - this.openedAt >= this.options.cooldownMs) {
      this.state = "HALF_OPEN";
    }
    return this.state;
  }

  canExecute(): boolean {
    const current = this.getState();
    return current === "CLOSED" || current === "HALF_OPEN";
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.state = "CLOSED";
  }

  recordFailure(): void {
    this.consecutiveFailures += 1;
    if (this.state === "HALF_OPEN" || this.consecutiveFailures >= this.options.failureThreshold) {
      this.state = "OPEN";
      this.openedAt = this.nowFn();
    }
  }

  reset(): void {
    this.state = "CLOSED";
    this.consecutiveFailures = 0;
    this.openedAt = 0;
  }
}

export class TokenBucketLimiter {
  private tokens: number;
  private lastRefillMs: number;

  constructor(
    private readonly capacity: number,
    private readonly refillPerSecond: number,
    private readonly nowFn: () => number = () => Date.now(),
  ) {
    this.tokens = capacity;
    this.lastRefillMs = nowFn();
  }

  private refill(): void {
    const now = this.nowFn();
    const elapsedSeconds = Math.max(0, (now - this.lastRefillMs) / 1000);
    if (elapsedSeconds > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSeconds * this.refillPerSecond);
      this.lastRefillMs = now;
    }
  }

  tryConsume(cost = 1): boolean {
    this.refill();
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return true;
    }
    return false;
  }

  availableTokens(): number {
    this.refill();
    return Number(this.tokens.toFixed(2));
  }
}
