const isEnabled = (value) =>
  ["1", "true", "yes", "on"].includes(String(value || "").trim().toLowerCase());

// One place turns DB_* values into mysql2 options, so the server pool and the
// hosted-database scripts cannot connect with different TLS settings.
const connectionOptions = (env = process.env) => {
  const ca = String(env.DB_SSL_CA || "").replace(/\\n/g, "\n").trim();
  const host = String(env.DB_HOST || "127.0.0.1").trim();
  const isTiDbCloud = /\.tidbcloud\.com$/i.test(host);

  // - DB_SSL_CA verifies the server certificate against a custom CA (Aiven, etc.).
  // - TiDB Cloud uses a public CA already trusted by Node.js and requires TLS 1.2+.
  // - DB_SSL=true encrypts connections to providers with self-signed certs (Railway).
  const ssl = ca
    ? { ca, minVersion: "TLSv1.2", rejectUnauthorized: true }
    : isTiDbCloud
      ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
      : isEnabled(env.DB_SSL)
        ? { minVersion: "TLSv1.2", rejectUnauthorized: false }
        : null;

  return {
    host,
    user: env.DB_USER || "root",
    password: env.DB_PASSWORD || "",
    database: env.DB_NAME || "final_pro",
    port: Number(env.DB_PORT || (isTiDbCloud ? 4000 : 3306)),
    charset: "utf8mb4_general_ci",
    ...(ssl ? { ssl } : {}),
  };
};

module.exports = { connectionOptions };
