# ⚙️ Configuration Guide

## Environment Variables Reference

This document provides a comprehensive reference for all environment variables used by WallWhale Server. Configuration is validated using Zod schema validation with sensible defaults for development.

### 📋 Table of Contents

- [Application Metadata](#application-metadata)
- [Server Configuration](#server-configuration)
- [Admin Bootstrap](#admin-bootstrap)
- [Storage Configuration](#storage-configuration)
- [Security Configuration](#security-configuration)
- [Network Security](#network-security)
- [TLS Configuration](#tls-configuration)
- [Database Configuration](#database-configuration)
- [Performance & Concurrency](#performance--concurrency)
- [Rate Limiting](#rate-limiting)
- [Monitoring & Observability](#monitoring--observability)
- [Redis Configuration](#redis-configuration)
- [Email Configuration](#email-configuration)
- [Webhook Configuration](#webhook-configuration)
- [File Retention Policy](#file-retention-policy)
- [Feature Flags](#feature-flags)
- [API Documentation](#api-documentation)

---

## Application Metadata

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `APP_NAME` | Application display name | `"WallWhale"` | `"My Workshop Manager"` |
| `APP_VERSION` | Application version | `"1.0.0"` | `"2.1.0"` |
| `APP_DESCRIPTION` | Application description | `"Enterprise-grade WallWhale management API"` | `"Production Workshop Manager"` |

## Server Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `PORT` | Server port number | `3000` | `8080` |
| `HOST` | Server bind address | `"0.0.0.0"` | `"127.0.0.1"` |
| `NODE_ENV` | Environment mode | `"development"` | `"production"` |

**Environment Modes:**
- `development` - Pretty logs, debug info, relaxed security
- `test` - Testing environment with mocked dependencies
- `staging` - Production-like environment for testing
- `production` - Optimized for production with strict security

## Admin Bootstrap

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `ADMIN_EMAIL` | Initial admin user email | `"admin@wallwhale.com"` | `"admin@company.com"` |
| `ADMIN_PASSWORD` | Initial admin password | `"change-me"` | `"SecurePass123!"` |

> **⚠️ Security Warning:** Change default admin credentials immediately in production!

## Storage Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `SAVE_ROOT` | Root directory for downloads | `"./downloads"` | `"/data/workshop"` |
| `REQUIRE_SUBPATH` | Required subpath validation | `"projects\\myprojects"` | `"content/mods"` |

**Path Requirements:**
- `SAVE_ROOT` must be writable by the application user
- `REQUIRE_SUBPATH` is validated for security (basic protection against path traversal)
- Use absolute paths in production for clarity

## Security Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `JWT_SECRET` | JWT signing secret (min 32 chars) | `"dev-secret"` | `"your-32-character-secret-here"` |
| `API_KEY_SALT` | API key salt (min 16 chars) | `"dev-salt"` | `"your-16-character-salt"` |
| `BCRYPT_ROUNDS` | Password hashing rounds | `12` | `14` |

> **🔐 Security Requirements:**
> - `JWT_SECRET`: Minimum 32 characters, use cryptographically secure random string
> - `API_KEY_SALT`: Minimum 16 characters, unique per environment
> - `BCRYPT_ROUNDS`: 10-15 rounds (higher = more secure but slower)

## Network Security

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `IP_ALLOW_LIST` | Comma-separated allowed IPs/networks | `""` | `"192.168.1.0/24,10.0.0.0/8"` |
| `IP_DENY_LIST` | Comma-separated blocked IPs | `""` | `"192.168.1.100,10.0.0.50"` |
| `CORS_ORIGINS` | CORS allowed origins | `"*"` | `"https://app.company.com,https://admin.company.com"` |

**IP List Format:**
- Individual IPs: `192.168.1.100`
- CIDR notation: `192.168.1.0/24`
- Multiple entries: `192.168.1.0/24,10.0.0.0/8`

**CORS Best Practices:**
- Use specific origins in production: `https://yourdomain.com`
- Avoid wildcards (`*`) in production
- Include port numbers if needed: `https://localhost:3000`

## TLS Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `TLS_ENABLE` | Enable TLS/HTTPS | `false` | `true` |
| `TLS_KEY_PATH` | Path to private key file | `""` | `"/etc/ssl/private/server.key"` |
| `TLS_CERT_PATH` | Path to certificate file | `""` | `"/etc/ssl/certs/server.crt"` |

**Certificate Setup:**
```bash
# Generate self-signed certificate
npm run cert:generate

# Get Let's Encrypt certificate
npm run cert:letsencrypt --domain yourdomain.com --email admin@yourdomain.com

# Use custom certificates
TLS_CERT_PATH=/path/to/cert.pem
TLS_KEY_PATH=/path/to/key.pem
```

## Database Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `DATABASE_URL` | Database connection URL | `"file:./prisma/dev.db"` | `"postgresql://user:pass@localhost:5432/wallwhale"` |

**Supported Databases:**
- **SQLite** (Development): `file:./data/depot.db`
- **PostgreSQL** (Production): `postgresql://user:password@host:port/database`
- **MySQL**: `mysql://user:password@host:port/database`

**Connection String Examples:**
```bash
# SQLite (file-based)
DATABASE_URL="file:./data/depot.db"

# PostgreSQL (recommended for production)
DATABASE_URL="postgresql://wallwhale:secure_password@localhost:5432/wallwhale"

# Docker PostgreSQL
DATABASE_URL="postgresql://wallwhale:secure_password@wallwhale-db:5432/wallwhale"
```

## Performance & Concurrency

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `GLOBAL_CONCURRENCY` | Global concurrent downloads | `2` | `5` |
| `PER_KEY_CONCURRENCY` | Per-API-key concurrency | `1` | `3` |
| `MAX_UPLOAD_SIZE` | Maximum upload size | `"100MB"` | `"500MB"` |
| `REQUEST_TIMEOUT` | HTTP request timeout (ms) | `30000` | `60000` |

**Performance Tuning:**
- **Low-end servers**: Keep defaults (2 global, 1 per-key)
- **Medium servers**: 5 global, 2 per-key
- **High-end servers**: 10 global, 3 per-key
- **Memory**: ~50MB per concurrent download

## Rate Limiting

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `RATE_LIMIT_WINDOW` | Rate limit window (ms) | `60000` | `300000` |
| `RATE_LIMIT_MAX` | Max requests per window | `100` | `1000` |
| `RATE_LIMIT_SKIP_FAILED_REQUESTS` | Skip failed requests in count | `true` | `false` |

**Rate Limiting Strategy:**
- **Development**: Higher limits for easier testing
- **Production**: Lower limits to prevent abuse
- **API Keys**: Can override global limits per key

## Monitoring & Observability

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `ENABLE_METRICS` | Enable Prometheus metrics | `true` | `false` |
| `ENABLE_HEALTH_CHECKS` | Enable health check endpoints | `true` | `false` |
| `LOG_LEVEL` | Logging level | `"info"` | `"debug"` |
| `LOG_FORMAT` | Log format | `"json"` | `"pretty"` |

**Log Levels:**
- `fatal` - Only fatal errors
- `error` - Errors and fatal
- `warn` - Warnings, errors, fatal
- `info` - Info, warnings, errors, fatal
- `debug` - Debug info and above
- `trace` - Maximum verbosity

## Redis Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `REDIS_URL` | Redis connection URL | `""` | `"redis://localhost:6379"` |
| `REDIS_PASSWORD` | Redis password | `""` | `"your-redis-password"` |
| `REDIS_DB` | Redis database number | `0` | `1` |

**Redis Use Cases:**
- Session storage (optional replacement for JWT-only)
- Distributed caching
- Rate limiting coordination across instances
- Job queue management

## Email Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `SMTP_HOST` | SMTP server hostname | `""` | `"smtp.gmail.com"` |
| `SMTP_PORT` | SMTP server port | `587` | `465` |
| `SMTP_USER` | SMTP username | `""` | `"notifications@company.com"` |
| `SMTP_PASS` | SMTP password | `""` | `"app-specific-password"` |
| `SMTP_FROM` | From email address | `"noreply@wallwhale.com"` | `"WallWhale <noreply@company.com>"` |

**Email Features:**
- Download completion notifications
- System health alerts
- Security event notifications
- Admin notifications

## Webhook Configuration

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `WEBHOOK_SUCCESS_URL` | Success notification URL | `""` | `"https://api.company.com/webhooks/success"` |
| `WEBHOOK_FAILURE_URL` | Failure notification URL | `""` | `"https://api.company.com/webhooks/failure"` |
| `WEBHOOK_SECRET` | Webhook signature secret | `""` | `"your-webhook-secret"` |

**Webhook Payloads:**
```json
{
  "event": "download.success",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {
    "jobId": "job_abc123",
    "workshopId": "123456789",
    "fileSize": "1.2 GB",
    "duration": "5m 32s"
  }
}
```

## File Retention Policy

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `CLEANUP_INTERVAL` | Cleanup check interval (ms) | `86400000` | `3600000` |
| `MAX_FILE_AGE` | Maximum file age (ms) | `604800000` | `2592000000` |
| `AUTO_CLEANUP_ENABLED` | Enable automatic cleanup | `true` | `false` |

**Retention Examples:**
- `86400000ms` = 24 hours
- `604800000ms` = 7 days
- `2592000000ms` = 30 days

## Feature Flags

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `ENABLE_ZIPPING` | Enable ZIP compression | `true` | `false` |

**Available Features:**
- ZIP compression for downloads
- Automatic file cleanup
- Prometheus metrics collection
- Health check endpoints
- API documentation serving

## API Documentation

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `DOCS_ENABLED` | Enable API documentation | `true` | `false` |
| `DOCS_PATH` | Documentation route path | `"/docs"` | `"/api-docs"` |
| `DOCS_TITLE` | Documentation title | `"WallWhale API"` | `"My API"` |
| `DOCS_DESCRIPTION` | Documentation description | `"Enterprise API for managing Steam Workshop downloads"` | `"Custom API description"` |

## Configuration Examples

### Development Environment
```bash
# .env
NODE_ENV=development
PORT=3000
DATABASE_URL="file:./data/depot.db"
SAVE_ROOT="./downloads"
JWT_SECRET="dev-secret-32-characters-minimum"
API_KEY_SALT="dev-salt-16-chars"
LOG_LEVEL=debug
LOG_FORMAT=pretty
```

### Production Environment
```bash
# .env
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
DATABASE_URL="postgresql://wallwhale:secure_password@db:5432/wallwhale"
SAVE_ROOT="/data/downloads"
JWT_SECRET="your-production-jwt-secret-32-chars-minimum"
API_KEY_SALT="your-production-salt-16-chars-minimum"
TLS_ENABLE=true
TLS_CERT_PATH="/etc/ssl/certs/server.crt"
TLS_KEY_PATH="/etc/ssl/private/server.key"
LOG_LEVEL=info
LOG_FORMAT=json
CORS_ORIGINS="https://yourdomain.com"
IP_ALLOW_LIST="10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"
```

### Docker Environment
```bash
# .env
NODE_ENV=production
DATABASE_URL="postgresql://wallwhale:secure_password@wallwhale-db:5432/wallwhale"
REDIS_URL="redis://wallwhale-redis:6379"
SAVE_ROOT="/app/downloads"
JWT_SECRET="docker-production-secret-32-chars"
API_KEY_SALT="docker-salt-16-characters-min"
ENABLE_METRICS=true
ENABLE_HEALTH_CHECKS=true
```

## Configuration Validation

WallWhale validates all configuration at startup:

```bash
# Check configuration
npm run config:validate

# Interactive setup (fixes common issues)
npm run setup

# Quick setup with specific values
npm run quick-setup --env production --database postgresql
```

## Security Best Practices

### Secret Management
1. **Use strong secrets**: Minimum 32 characters for JWT, 16 for salts
2. **Environment-specific secrets**: Different secrets per environment
3. **Secret rotation**: Regular rotation of sensitive secrets
4. **External secret stores**: Use Vault, AWS Secrets Manager, etc.

### Network Security
1. **IP restrictions**: Use IP allow lists in production
2. **CORS policy**: Specific origins only, no wildcards
3. **Rate limiting**: Appropriate limits based on usage patterns
4. **TLS everywhere**: Always use HTTPS in production

### File Security
1. **Secure paths**: Validate and restrict download paths
2. **File permissions**: Proper permissions on sensitive files
3. **Cleanup policies**: Regular cleanup of old files
4. **Access controls**: API key-based file access restrictions

## Troubleshooting Configuration

### Common Issues

**Invalid JWT Secret:**
```
Error: JWT secret must be at least 32 characters
```
**Solution:** Generate a secure secret:
```bash
openssl rand -hex 32
```

**Database Connection Failed:**
```
Error: P1001: Can't reach database server
```
**Solution:** Verify DATABASE_URL and database availability:
```bash
npm run db:test-connection
```

**TLS Certificate Issues:**
```
Error: ENOENT: no such file or directory, open 'certs/cert.pem'
```
**Solution:** Generate certificates:
```bash
npm run cert:setup
```

### Debug Configuration
```bash
# Show current configuration
npm run config:show

# Validate configuration
npm run config:validate

# Check environment issues
npm run env:check
```

## Related Documentation

- **[Environment Setup](ENV.md)** - Environment variable utilities
- **[Security Guide](SECURITY.md)** - Security configuration and best practices
- **[Development Guide](DEVELOPMENT.md)** - Development environment setup
- **[CLI Reference](CLI.md)** - Command-line configuration tools

---

## Related Documentation

- **[Environment Setup](ENV.md)** - Environment variable utilities
- **[Security Guide](SECURITY.md)** - Security configuration and best practices
- **[Development Guide](DEVELOPMENT.md)** - Development environment setup
- **[CLI Reference](CLI.md)** - Command-line configuration tools

---

**Last Updated:** January 2025
**Author:** WallWhale Development Team