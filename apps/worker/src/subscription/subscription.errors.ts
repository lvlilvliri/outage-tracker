export class UnknownSubQueueError extends Error {
  constructor(code: string) {
    super(`Unknown subqueue: ${code}`);
    this.name = 'UnknownSubQueueError';
  }
}

export class UserNotFoundError extends Error {
  constructor(telegramId: bigint) {
    super(`User not found: ${telegramId}`);
    this.name = 'UserNotFoundError';
  }
}

export class NoScheduleError extends Error {
  constructor() {
    super(`Schedule not found`);
    this.name = 'NoScheduleError';
  }
}
