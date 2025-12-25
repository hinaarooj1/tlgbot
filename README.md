# Telegram Scheduled Poster Bot

A Node.js bot that automatically posts messages to Telegram groups at scheduled intervals using cron-based scheduling.

## Features

- ✅ **Beautiful Web UI** - User-friendly interface for managing everything (no technical knowledge required!)
- ✅ Scheduled posting with cron expressions or interval-based scheduling
- ✅ Support for multiple groups and multiple messages
- ✅ Message ordering: round-robin, random, or fixed
- ✅ Message placeholders: `{date}`, `{time}`, `{datetime}`
- ✅ Admin-only commands for control and status
- ✅ Retry logic with configurable attempts
- ✅ Comprehensive logging (file + console)
- ✅ Proxy support (for countries where Telegram is blocked)
- ✅ YAML configuration file
- ✅ Easy deployment with systemd or Docker

## Requirements

- Node.js 16.x or higher
- npm or yarn
- A Telegram bot token (from [@BotFather](https://t.me/BotFather))
- Access to a server to run the bot (or use cloud hosting)

## Quick Start

### Option 1: Using Web UI (Recommended - Easiest!)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

3. **Open web browser:**
   ```
   http://localhost:3000
   ```

4. **Configure everything through the beautiful web interface!**
   - Add bot token and admin IDs in Settings
   - Add groups, messages, and schedules using the UI
   - No need to edit config files manually!

   See [WEB_UI_GUIDE.md](WEB_UI_GUIDE.md) for detailed instructions.

### Option 2: Manual Configuration (Advanced)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Copy the example config file:**
   ```bash
   cp config.yaml.example config.yaml
   ```

3. **Edit config.yaml with your settings:**
   ```bash
   nano config.yaml  # or use your favorite editor
   ```

**Required settings in `config.yaml`:**
- `telegram.bot_token`: Your bot token from BotFather (or use `ENV:TELEGRAM_BOT_TOKEN` to read from environment)
- `telegram.admin_user_ids`: Your Telegram user ID(s) (admin commands will only work for these users)
- `groups`: At least one group with `chat_id`
- `messages`: At least one message template
- `schedules`: At least one schedule configuration

### 3. Get Your Telegram User ID

To get your Telegram user ID:
1. Start a chat with [@userinfobot](https://t.me/userinfobot) on Telegram
2. It will reply with your user ID
3. Add that ID to `telegram.admin_user_ids` in `config.yaml`

### 4. Get Group Chat ID

To get a group chat ID:
1. Add your bot to the group
2. Send `/ping` or `/start` in the group
3. Check the bot logs - it will display the chat ID
4. Add that ID to the `groups` section in `config.yaml`

### 5. Run the Bot

```bash
# Development mode (with auto-restart on file changes)
npm run dev

# Production mode
npm start
```

## Configuration Guide

### Basic Configuration Structure

```yaml
telegram:
  bot_token: "ENV:TELEGRAM_BOT_TOKEN"  # Read from .env file
  admin_user_ids:
    - 123456789  # Your Telegram user ID

groups:
  - name: "Main Group"
    chat_id: -1001234567890  # Negative number for groups

messages:
  - id: "message_1"
    text: "Hello! Today is {date}"

schedules:
  - id: "daily_post"
    enabled: true
    cron: "0 9 * * *"  # Every day at 9:00 AM
    groups: ["Main Group"]
    messages: ["message_1"]
    order: "round_robin"
```

### Schedule Types

**Cron-based (recommended):**
```yaml
cron: "0 9 * * *"  # Every day at 9:00 AM
cron: "0 */2 * * *"  # Every 2 hours
cron: "0 10 * * 1"  # Every Monday at 10:00 AM
```

**Interval-based:**
```yaml
interval_minutes: 60  # Every 60 minutes
```

### Message Ordering

- `round_robin`: Cycle through messages in order
- `random`: Select a random message each time
- `fixed`: Always use the first message

### Message Placeholders

- `{date}` - Current date (e.g., "12/25/2024")
- `{time}` - Current time (e.g., "14:30:00")
- `{datetime}` - Date and time combined

### Proxy Configuration (for blocked regions)

If Telegram is blocked in your country, add proxy configuration:

```yaml
telegram:
  proxy_url: "socks5://127.0.0.1:1080"  # SOCKS5 proxy
  # or
  proxy_url: "http://proxy-server.com:8080"  # HTTP proxy
```

Or set environment variable:
```bash
export PROXY_URL=socks5://127.0.0.1:1080
```

## Admin Commands

All commands work only for users listed in `telegram.admin_user_ids`.

- `/start` or `/ping` - Show chat ID and bot status
- `/status` - Show bot status, schedules, and groups
- `/post_now [schedule_id]` - Trigger immediate post (optional: specify schedule ID)
- `/help` - Show available commands

## Deployment

### Option 1: systemd Service (Linux)

1. Edit `telegram-bot.service`:
   - Change `YOUR_USERNAME` to your system user
   - Change `/path/to/telegram-bot` to your actual bot directory

2. Install the service:
   ```bash
   sudo cp telegram-bot.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable telegram-bot
   sudo systemctl start telegram-bot
   ```

3. Check status:
   ```bash
   sudo systemctl status telegram-bot
   sudo journalctl -u telegram-bot -f  # View logs
   ```

### Option 2: Docker (Optional)

Create a `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

CMD ["node", "bot.js"]
```

Build and run:
```bash
docker build -t telegram-bot .
docker run -d --name telegram-bot --restart always \
  -v $(pwd)/config.yaml:/app/config.yaml \
  -v $(pwd)/logs:/app/logs \
  telegram-bot
```

### Option 3: Cloud Deployment

Deploy to platforms like:
- **Railway.app** (recommended - free tier available)
- **Render.com** (free tier)
- **Heroku** (limited free tier)
- **DigitalOcean App Platform**
- **AWS EC2** (free tier for 12 months)

## Environment Variables

Create a `.env` file (optional, if using `ENV:` prefix in config.yaml):

```env
TELEGRAM_BOT_TOKEN=your_bot_token_here
PROXY_URL=socks5://127.0.0.1:1080  # Optional
```

## Logging

Logs are written to:
- Console (if `logging.console: true`)
- File: `logs/telegram-bot.log` (if `logging.file` is configured)

Log levels: `debug`, `info`, `warn`, `error`

## Error Handling

- Automatic retry on failed message sends (configurable attempts and delays)
- Connection errors are handled automatically
- Invalid configurations fail fast with clear error messages

## Security Notes

- Never commit `config.yaml` or `.env` to version control (they're in `.gitignore`)
- Bot token should be kept secure
- Admin user IDs restrict command access
- Consider using environment variables for sensitive data

## Troubleshooting

### Bot doesn't respond to commands
- Check that your user ID is in `admin_user_ids`
- Verify bot is added to the group/channel
- Check logs for errors

### Messages not sending
- Verify group `chat_id` is correct (must be negative for groups)
- Check that bot has permission to send messages in the group
- Review logs for API errors

### Scheduled posts not working
- Verify schedule is `enabled: true`
- Check cron expression is valid (use [crontab.guru](https://crontab.guru))
- Ensure at least one message and group is configured

### Connection errors
- If Telegram is blocked, configure proxy
- Check internet connectivity
- Review logs for specific error messages

## License

ISC

## Support

For issues and questions:
1. Check the logs: `logs/telegram-bot.log`
2. Review configuration in `config.yaml`
3. Verify bot token and chat IDs are correct

