# Proxy Setup Guide for Telegram Bot (Pakistan/Blocked Regions)

Since Telegram is blocked in Pakistan, you have several options to test your bot:

## Option 1: Use a VPN/Proxy (Recommended for Testing)

### Step 1: Get a Proxy/VPN
- Use a VPN service (ExpressVPN, NordVPN, etc.)
- Or use a free SOCKS5 proxy
- Or set up your own proxy server

### Step 2: Configure Proxy in .env file

Add to your `.env` file:

```env
BOT_TOKEN=your_bot_token_here

# For SOCKS5 proxy (most common):
PROXY_URL=socks5://127.0.0.1:1080

# For HTTP/HTTPS proxy:
PROXY_URL=http://proxy-server.com:8080

# With authentication:
PROXY_URL=socks5://username:password@proxy-server.com:1080
```

### Step 3: Install Dependencies
```bash
npm install
```

### Step 4: Run the Bot
```bash
npm start
```

## Option 2: Deploy on Cloud Server (Best for Production)

Deploy your bot on a server outside Pakistan:

### Free Options:
1. **Heroku** (Free tier available)
2. **Railway** (Free tier)
3. **Render** (Free tier)
4. **DigitalOcean** (Paid, $5/month)
5. **AWS EC2** (Free tier for 12 months)
6. **Google Cloud** (Free tier)

### Quick Deploy to Heroku:

1. Install Heroku CLI
2. Create `Procfile`:
   ```
   worker: node bot.js
   ```
3. Deploy:
   ```bash
   heroku create your-bot-name
   heroku config:set BOT_TOKEN=your_token
   git push heroku main
   ```

## Option 3: Use Telegram's Built-in Proxy (MTProto)

Telegram has its own proxy feature, but this is for the Telegram client, not for bots. Bots need to connect through standard HTTP/SOCKS proxies.

## Option 4: Use a VPS with VPN

1. Rent a VPS outside Pakistan (e.g., DigitalOcean, Vultr)
2. Install VPN on the VPS
3. Run your bot on the VPS

## Testing Locally with Proxy

If you have a local SOCKS5 proxy (like from VPN software):

1. Check if your VPN/Proxy software exposes a local SOCKS5 port
2. Common ports: 1080, 10808, 7890
3. Add to `.env`:
   ```env
   PROXY_URL=socks5://127.0.0.1:1080
   ```

## Quick Test Setup

1. Install a free VPN browser extension that supports SOCKS5
2. Find the local SOCKS5 port it uses
3. Configure in `.env`
4. Run your bot

---

**Note**: Make sure your proxy/VPN is working by testing it in a browser first before configuring the bot.

