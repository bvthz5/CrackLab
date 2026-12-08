export interface PublicEnv {
  readonly appName: string;
  readonly apiBaseUrl: string;
}

export function getPublicEnv(): PublicEnv {
  return {
    appName: process.env.NEXT_PUBLIC_APP_NAME ?? "CrackLab",
    apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api",
  };
}
