# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Runtime stage
FROM node:18-alpine

WORKDIR /app

# Install dcron for cron scheduling
RUN apk add --no-cache dcron

# Copy node_modules from builder
COPY --from=builder /app/node_modules ./node_modules

# Copy application code
COPY bin ./bin
COPY lib ./lib
COPY package*.json ./

# Copy entrypoint script BEFORE switching to non-root user
COPY docker-entrypoint.sh /app/docker-entrypoint.sh

# Make entrypoint executable while still root
RUN chmod +x /app/docker-entrypoint.sh

# Create app user for security
RUN addgroup -g 1000 appuser && \
    adduser -D -u 1000 -G appuser appuser && \
    chown -R appuser:appuser /app

# Switch to non-root user
USER appuser

# Create input/output directories with proper permissions (these will be mounted)
# Note: mounted directories are handled by docker-compose
RUN mkdir -p /data/input /data/output /data/logs

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["cron"]
