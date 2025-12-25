# Quick Start Guide - Testing Telegram Bot in Pakistan

## Since Telegram is blocked in Pakistan, here are your options:

### ✅ Option 1: Use VPN/Proxy (Easiest for Testing)

1. **Get a VPN** or set up a proxy:
   - Install a VPN software (ExpressVPN, NordVPN, etc.)
   - Many VPNs expose a local SOCKS5 port (usually 1080 or 10808)

2. **Configure your .env file**:
   ```env
   BOT_TOKEN=your_bot_token_here
   PROXY_URL=socks5://127.0.0.1:1080
   ```
   Replace `1080` with your VPN's SOCKS5 port.

3. **Install and run**:
   ```bash
   npm install
   npm start
   ```

### ✅ Option 2: Deploy on Cloud (Best for Production)

Deploy your bot on a free cloud service outside Pakistan:

**Railway.app (Recommended - Free Tier)**:
1. Go to https://railway.app
2. Create account, connect GitHub
3. Deploy your bot
4. Add `BOT_TOKEN` in environment variables
5. Bot runs 24/7 for free!

**Other Free Options**:
- **Render.com** - Free tier
- **Heroku** - Free tier (limited)
- **Replit** - Free tier

### ✅ Option 3: Use a VPS

1. Get a VPS outside Pakistan (DigitalOcean, Vultr - ~$5/month)
2. Deploy your bot there
3. Bot runs 24/7 without VPN needed

## Proxy Configuration Examples

### SOCKS5 Proxy (Most Common):
```env
PROXY_URL=socks5://127.0.0.1:1080
PROXY_URL=socks5://username:password@proxy-server.com:1080
```

### HTTP/HTTPS Proxy:
```env
PROXY_URL=http://proxy-server.com:8080
PROXY_URL=https://username:password@proxy-server.com:8080
```

## Testing Steps

1. ✅ Add proxy URL to `.env` file
2. ✅ Run `npm install` (if you haven't)
3. ✅ Run `npm start`
4. ✅ You should see: "✅ Bot @your_bot_username is ready!"
5. ✅ Add bot to a Telegram group
6. ✅ Test with `/publish Hello!`

## Troubleshooting

**If you see connection errors:**
- Check if your VPN/proxy is running
- Verify the proxy port is correct
- Try a different proxy server
- Consider deploying to cloud instead

**If bot doesn't respond:**
- Make sure bot is added to the group
- Check console for error messages
- Verify BOT_TOKEN is correct

## Need Help?

- Check `PROXY_SETUP.md` for detailed proxy setup
- Consider cloud deployment for hassle-free testing

