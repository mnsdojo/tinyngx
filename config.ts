export type Config = {
  listen: number;
  addXForwardedFor: boolean;
  backends: Backend[];
};

export type Backend = {
  url: string;
  alive: boolean;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function loadConfig(path: string): Promise<Config> {
  try {
    const content = await Bun.file(path).text();

    const parsed: unknown = JSON.parse(content);

    if (!isObject(parsed)) {
      throw new Error("Config must be an object");
    }

    // listen
    const listen = typeof parsed.listen === "number" ? parsed.listen : 3000;

    const addXForwardedFor =
      typeof parsed.addXForwardedFor === "boolean"
        ? parsed.addXForwardedFor
        : true;

    if (!Array.isArray(parsed.backends)) {
      throw new Error("backends must be an array");
    }

    const backends: Backend[] = parsed.backends.map((b, index) => {
      if (!isObject(b) || typeof b.url !== "string") {
        throw new Error(`Backend at index ${index} must have a string url`);
      }

      return {
        url: b.url,
        alive: true,
      };
    });

    return {
      listen,
      addXForwardedFor,
      backends,
    };
  } catch (error) {
    throw new Error(
      `Failed to load config: ${
        error instanceof Error ? error.message : "unknown error"
      }`
    );
  }
}
