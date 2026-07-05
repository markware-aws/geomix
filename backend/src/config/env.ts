function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  get port(): number {
    return Number(process.env.PORT ?? 4000);
  },
  get databaseUrl(): string {
    return requireEnv("DATABASE_URL");
  },
  get s3Bucket(): string {
    return requireEnv("S3_BUCKET", "geomix-greece-guess");
  },
  get awsRegion(): string {
    return requireEnv("AWS_REGION", "eu-central-1");
  },
  get supabaseUrl(): string {
    return process.env.SUPABASE_URL ?? "";
  },
  get supabaseAnonKey(): string {
    return process.env.SUPABASE_ANON_KEY ?? "";
  },
  get supabaseJwtSecret(): string {
    return process.env.SUPABASE_JWT_SECRET ?? "";
  },
  get corsOrigins(): string[] {
    const raw = process.env.CORS_ORIGIN ?? "http://localhost:3000";
    return raw.split(",").map((o) => o.trim()).filter(Boolean);
  },
  get photoUrlExpiresSeconds(): number {
    return Number(process.env.PHOTO_URL_EXPIRES_SECONDS ?? 300);
  },
};
