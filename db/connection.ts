// Neon writes sslmode=require, which pg warns about. verify-full keeps the
// same certificate checks without the warning.
export function toPgConnectionString(connectionString: string) {
  const url = new URL(connectionString)
  if (url.searchParams.get("sslmode") === "require") {
    url.searchParams.set("sslmode", "verify-full")
  }
  return url.toString()
}
