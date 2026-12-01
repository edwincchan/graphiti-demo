export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function seedWithTimeout(seed: Promise<number>, timeoutMs: number) {
  let timeout: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      seed,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new HttpError(504, "Graphiti is still seeding; try again when it finishes.")), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
