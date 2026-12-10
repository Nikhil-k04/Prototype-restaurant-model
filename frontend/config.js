/**
 * Ember & Oak — Runtime API Configuration
 * Locally defaults to Spring Boot on http://localhost:8080/api.
 * For production/S3 builds, pass --api=https://your-api-domain/api to `npm run build`
 * or edit apiBaseUrl below before uploading dist/frontend to S3.
 */
window.EMBER_CONFIG = window.EMBER_CONFIG || {
  apiBaseUrl:
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.protocol === "file:"
      ? "http://localhost:8080/api"
      : "/api"
};
