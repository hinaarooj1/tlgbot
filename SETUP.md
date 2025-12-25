# Setup Guide

This guide will help you set up the Telegram Scheduled Poster Bot step by step.

## Prerequisites

1. **Node.js** (version 16 or higher)
   - Check: `node --version`
   - Download: https://nodejs.org/

2. **Telegram Bot Token**
   - Message [@BotFather](https://t.me/BotFather) on Telegram
   - Use `/newbot` command
   - Follow instructions to create a bot
   - Save the token (looks like: `123456789:ABCdefGHIjklMNOpqrsTUVwxyz`)

3. **Your Telegram User ID**
   - Message [@userinfobot](https://t.me/userinfobot) on Telegram
   - It will reply with your user ID (a number)

## Step-by-Step Setup

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Create Configuration File

```bash
# Copy the example config
cp config.yaml.example config.yaml

# Edit the config file
nano config.yaml  # or use your preferred editor
```

### Step 3: Configure Your Bot

Edit `config.yaml`:

1. **Set Bot Token:**
   ```yaml
   telegram:
     bot_token: "ENV:TELEGRAM_BOT_TOKEN"  # Read from .env
   ```
   
   Or directly:
   ```yaml
   telegram:
     bot_token: "your_actual_token_here"
   ```

2. **Set Admin User IDs:**
   ```yaml
   telegram:
     admin_user_ids:
       - 123456789  # Your Telegram user ID from @userinfobot
   ```

3. **Configure Groups:**
   - Add your bot to a Telegram group
   - Send `/ping` in the group
   - Check the bot logs - it will show the chat ID
   - Add to config:
   ```yaml
   groups:
     - name: "My Group"
       chat_id: -1001234567890  # Use the ID from logs
   ```

4. **Add Messages:**
   ```yaml
   messages:
     - id: "greeting"
       text: "Hello! Today is {date}"
   ```

5. **Configure Schedules:**
   ```yaml
   schedules:
     - id: "daily"
       enabled: true
       cron: "0 9 * * *"  # Every day at 9 AM
       groups: ["My Group"]
       messages: ["greeting"]
       order: "fixed"
   ```

### Step 4: (Optional) Create .env File

If using `ENV:TELEGRAM_BOT_TOKEN` in config:

```bash
# Create .env file
echo "TELEGRAM_BOT_TOKEN=your_token_here" > .env
```

### Step 5: Test the Bot

```bash
# Start the bot
npm start
```

You should see:
```
Telegram Scheduled Poster Bot Starting...
Bot authenticated: @your_bot_username
Bot initialized successfully and ready to accept commands!
```

### Step 6: Test Commands

1. In a Telegram group or private chat with the bot:
   - Send `/ping` - Should show chat ID
   - Send `/status` - Should show bot status (admin only)
   - Send `/post_now` - Should trigger a post (admin only)

### Step 7: Verify Scheduled Posts

Wait for the scheduled time or manually trigger with `/post_now`.

Check logs:
```bash
tail -f logs/telegram-bot.log
```

## Proxy Setup (If Telegram is Blocked)

If you're in a country where Telegram is blocked (like Pakistan):

1. **Option A: Use VPN/Proxy**
   - Get a SOCKS5 proxy (usually from VPN software)
   - Add to `config.yaml`:
   ```yaml
   telegram:
     proxy_url: "socks5://127.0.0.1:1080"
   ```

2. **Option B: Deploy to Cloud**
   - Deploy to Railway, Render, or similar
   - Bot runs outside the blocked region

## Deployment

### Local/Development

```bash
npm start
```

### Production (systemd)

1. Edit `telegram-bot.service`:
   - Set `YOUR_USERNAME`
   - Set `/path/to/telegram-bot`

2. Install service:
   ```bash
   sudo cp telegram-bot.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable telegram-bot
   sudo systemctl start telegram-bot
   ```

3. Check status:
   ```bash
   sudo systemctl status telegram-bot
   ```

### Production (Docker)

```bash
# Build
docker build -t telegram-bot .

# Run
docker-compose up -d
```

## Troubleshooting

### "Config file not found"
- Make sure you copied `config.yaml.example` to `config.yaml`

### "Invalid bot token"
- Verify token from @BotFather
- Check for extra spaces or quotes

### "Group chat_id not found"
- Add bot to group first
- Use `/ping` to get chat ID
- Chat IDs for groups are negative numbers

### "Access denied" for commands
- Verify your user ID is in `admin_user_ids`
- Get your user ID from @userinfobot

### Scheduled posts not working
- Check schedule is `enabled: true`
- Verify cron expression (use https://crontab.guru)
- Check logs for errors

## Next Steps

- Review `README.md` for detailed documentation
- Check `config.yaml.example` for all configuration options
- Customize messages and schedules for your needs

## Need Help?

1. Check logs: `logs/telegram-bot.log`
2. Review configuration
3. Verify all IDs and tokens are correct
4. Check README.md for detailed information

