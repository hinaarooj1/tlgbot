# Ubuntu VPS Deployment Guide

Complete step-by-step guide to deploy the Telegram Scheduled Poster Bot on an Ubuntu VPS.

## Prerequisites

- Ubuntu VPS (18.04, 20.04, 22.04, or newer)
- Root or sudo access
- SSH access to your VPS
- Domain name (optional, not required for bot)

## Step 1: Connect to Your VPS

```bash
ssh root@your_vps_ip
# or
ssh username@your_vps_ip
```

## Step 2: Update System

```bash
sudo apt update
sudo apt upgrade -y
```

## Step 3: Install Node.js

### Option A: Using NodeSource (Recommended - Latest LTS)

```bash
# Install Node.js 20.x LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should show v20.x.x
npm --version   # Should show 10.x.x
```

### Option B: Using Ubuntu Repository

```bash
sudo apt install -y nodejs npm
node --version
npm --version
```

## Step 4: Install Git (if not already installed)

```bash
sudo apt install -y git
```

## Step 5: Create Application Directory

```bash
# Create directory for the bot
sudo mkdir -p /opt/telegram-bot
sudo chown $USER:$USER /opt/telegram-bot
cd /opt/telegram-bot
```

## Step 6: Upload Your Bot Files

You have several options to get files on your VPS:

### Option A: Using Git (Recommended)

```bash
# If you have the code in a Git repository
git clone https://github.com/yourusername/telegram-bot.git .
```

### Option B: Using SCP (from your local machine)

From your local computer:
```bash
scp -r /path/to/bot/* username@your_vps_ip:/opt/telegram-bot/
```

### Option C: Create Files Directly on VPS

```bash
# Create files using nano or vim
nano package.json
# Paste content and save (Ctrl+X, then Y, then Enter)
```

### Option D: Using SFTP Client

Use FileZilla, WinSCP, or similar to upload files.

**Required files to upload:**
- `bot.js`
- `package.json`
- `config.yaml.example`
- `telegram-bot.service`

## Step 7: Install Dependencies

```bash
cd /opt/telegram-bot
npm install --production
```

## Step 8: Configure the Bot

```bash
# Copy example config
cp config.yaml.example config.yaml

# Edit configuration
nano config.yaml
```

**Configure at minimum:**
1. Bot token: `telegram.bot_token`
2. Admin user IDs: `telegram.admin_user_ids`
3. Groups: Add your group(s) with chat IDs
4. Messages: Add message templates
5. Schedules: Configure posting schedules

**Example minimal config:**
```yaml
telegram:
  bot_token: "YOUR_BOT_TOKEN_HERE"
  admin_user_ids:
    - 123456789  # Your Telegram user ID

groups:
  - name: "My Group"
    chat_id: -1001234567890  # Get this by adding bot to group and using /ping

messages:
  - id: "greeting"
    text: "Hello! Today is {date}"

schedules:
  - id: "daily"
    enabled: true
    cron: "0 9 * * *"  # Every day at 9 AM
    groups: ["My Group"]
    messages: ["greeting"]
    order: "fixed"
```

Save the file: `Ctrl+X`, then `Y`, then `Enter`

## Step 9: Test the Bot Manually

Before setting up as a service, test it works:

```bash
# Test run
node bot.js
```

You should see:
```
Telegram Scheduled Poster Bot Starting...
Bot authenticated: @your_bot_username
Bot initialized successfully and ready to accept commands!
```

Press `Ctrl+C` to stop the test.

## Step 10: Get Your Group Chat ID

1. Add your bot to the Telegram group
2. Send `/ping` in the group
3. Check the terminal output or logs - it will show the chat ID
4. Update `config.yaml` with the correct chat ID

## Step 11: Set Up systemd Service

```bash
# Edit the service file
sudo nano /etc/systemd/system/telegram-bot.service
```

Paste this content (update paths and username):

```ini
[Unit]
Description=Telegram Scheduled Poster Bot
After=network.target

[Service]
Type=simple
User=YOUR_USERNAME
WorkingDirectory=/opt/telegram-bot
Environment="NODE_ENV=production"
ExecStart=/usr/bin/node /opt/telegram-bot/bot.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

**Important:** Replace `YOUR_USERNAME` with your actual username (check with `whoami`)

Save: `Ctrl+X`, then `Y`, then `Enter`

## Step 12: Enable and Start the Service

```bash
# Reload systemd to recognize new service
sudo systemctl daemon-reload

# Enable service to start on boot
sudo systemctl enable telegram-bot

# Start the service
sudo systemctl start telegram-bot

# Check status
sudo systemctl status telegram-bot
```

## Step 13: Monitor the Bot

### View logs in real-time:
```bash
sudo journalctl -u telegram-bot -f
```

### View recent logs:
```bash
sudo journalctl -u telegram-bot -n 100
```

### View logs since boot:
```bash
sudo journalctl -u telegram-bot --since boot
```

### View application logs (if configured):
```bash
tail -f /opt/telegram-bot/logs/telegram-bot.log
```

## Step 14: Common Service Commands

```bash
# Stop the bot
sudo systemctl stop telegram-bot

# Start the bot
sudo systemctl start telegram-bot

# Restart the bot
sudo systemctl restart telegram-bot

# Check status
sudo systemctl status telegram-bot

# Disable auto-start on boot
sudo systemctl disable telegram-bot

# Enable auto-start on boot
sudo systemctl enable telegram-bot
```

## Step 15: (Optional) Set Up Firewall

If you have UFW enabled:

```bash
# Check firewall status
sudo ufw status

# Bot doesn't need incoming ports (it makes outbound connections only)
# But if you want to allow SSH:
sudo ufw allow 22/tcp
sudo ufw enable
```

## Step 16: (Optional) Set Up Proxy (If Telegram is Blocked)

If you're in a region where Telegram is blocked:

### Option A: Use Proxy in Config

Edit `config.yaml`:
```yaml
telegram:
  proxy_url: "socks5://127.0.0.1:1080"
```

### Option B: Install VPN/Proxy on VPS

1. Install a VPN client (like WireGuard, OpenVPN)
2. Configure proxy locally
3. Update config.yaml with proxy URL

## Troubleshooting

### Bot won't start

```bash
# Check service status
sudo systemctl status telegram-bot

# Check logs
sudo journalctl -u telegram-bot -n 50

# Check for errors in config
node -c /opt/telegram-bot/bot.js
```

### Bot crashes/restarts

```bash
# View detailed logs
sudo journalctl -u telegram-bot -f

# Check system resources
htop
df -h  # Check disk space
free -h  # Check memory
```

### Can't connect to Telegram

- Verify bot token is correct
- Check internet connectivity: `ping 8.8.8.8`
- If in blocked region, configure proxy
- Check firewall isn't blocking outbound HTTPS (port 443)

### Bot doesn't respond to commands

- Verify your user ID is in `admin_user_ids` in config.yaml
- Check logs for access denied messages
- Ensure bot is added to the group/channel

### Scheduled posts not working

- Verify schedule is `enabled: true`
- Check cron expression is valid
- Verify group chat IDs are correct
- Check logs for errors

### Permission denied errors

```bash
# Fix ownership
sudo chown -R $USER:$USER /opt/telegram-bot

# Or if running as service, use service user
sudo chown -R telegram-bot:telegram-bot /opt/telegram-bot
```

## Updating the Bot

When you need to update:

```bash
# Stop the service
sudo systemctl stop telegram-bot

# Backup current config
cp config.yaml config.yaml.backup

# Update files (via git, scp, etc.)
# For git:
git pull

# Install new dependencies if needed
npm install --production

# Restore your config if needed
cp config.yaml.backup config.yaml

# Start the service
sudo systemctl start telegram-bot

# Check status
sudo systemctl status telegram-bot
```

## Security Best Practices

1. **Use non-root user for service**
   - Already done if you replaced YOUR_USERNAME

2. **Keep config.yaml secure**
   ```bash
   chmod 600 config.yaml
   ```

3. **Regular updates**
   ```bash
   sudo apt update && sudo apt upgrade -y
   ```

4. **Monitor logs regularly**
   ```bash
   sudo journalctl -u telegram-bot --since "1 hour ago"
   ```

5. **Backup configuration**
   ```bash
   cp config.yaml config.yaml.backup
   ```

## Quick Reference

```bash
# Service location
/etc/systemd/system/telegram-bot.service

# Application directory
/opt/telegram-bot

# Configuration file
/opt/telegram-bot/config.yaml

# Logs
/opt/telegram-bot/logs/telegram-bot.log  # Application logs
sudo journalctl -u telegram-bot          # System logs

# Common commands
sudo systemctl status telegram-bot       # Check status
sudo systemctl restart telegram-bot      # Restart
sudo journalctl -u telegram-bot -f       # Follow logs
```

## Verification Checklist

After deployment, verify:

- [ ] Bot starts without errors
- [ ] Bot responds to `/ping` command
- [ ] `/status` command works (admin only)
- [ ] `/post_now` command sends message
- [ ] Scheduled posts work at configured time
- [ ] Logs are being written
- [ ] Service auto-starts on reboot
- [ ] Service restarts automatically on crash

## Need Help?

1. Check logs: `sudo journalctl -u telegram-bot -n 100`
2. Verify configuration: `cat /opt/telegram-bot/config.yaml`
3. Test manually: `cd /opt/telegram-bot && node bot.js`
4. Check system resources: `htop`, `df -h`, `free -h`

