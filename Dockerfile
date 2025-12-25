FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application files
COPY bot.js ./
COPY config.yaml.example ./

# Create logs directory
RUN mkdir -p logs

# Run as non-root user (security best practice)
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001
USER nodejs

# Expose no ports (bot doesn't need incoming connections)

CMD ["node", "bot.js"]

