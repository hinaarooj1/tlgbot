# Web UI User Guide

The Telegram Scheduled Poster Bot now includes a beautiful, user-friendly web interface that makes managing your bot easy - no technical knowledge required!

## Accessing the Web UI

1. **Start the bot server:**
   ```bash
   npm start
   ```

2. **Open your web browser and go to:**
   ```
   http://localhost:3000
   ```

   Or if deployed on a server:
   ```
   http://your-server-ip:3000
   ```

## Features Overview

### 📊 Dashboard
- **Real-time bot status** - See if your bot is online/offline
- **Quick statistics** - View groups, messages, and active schedules
- **Bot information** - See bot username, name, and job counts
- **Quick actions** - Trigger posts immediately or restart the bot

### 💬 Messages
- **Add messages** - Create new message templates with a simple form
- **Edit messages** - Update existing messages easily
- **Delete messages** - Remove unused messages
- **View all messages** - See all your message templates in one place
- **Placeholder support** - Use `{date}`, `{time}`, `{datetime}` in messages

### ⏰ Schedules
- **Create schedules** - Set up automated posting with cron expressions or intervals
- **Enable/Disable** - Turn schedules on or off with one click
- **Edit schedules** - Modify schedule times, groups, and messages
- **Delete schedules** - Remove schedules you no longer need
- **Visual indicators** - See which schedules are enabled at a glance

### 👥 Groups
- **Add groups** - Configure Telegram groups to post to
- **Edit groups** - Update group names or chat IDs
- **Delete groups** - Remove groups from configuration
- **Easy chat ID entry** - Simple form to add group chat IDs

### ⚙️ Settings
- **Bot configuration** - Set bot token, admin IDs, and proxy settings
- **Logging settings** - Configure log levels and file paths
- **Retry settings** - Adjust retry attempts and delays
- **Auto-restart** - Bot automatically restarts when settings are saved

### 📋 Logs
- **View logs** - See bot activity and errors in real-time
- **Color-coded** - Different colors for errors, warnings, and info
- **Auto-refresh** - Click refresh to see latest logs

## Step-by-Step Guide

### First Time Setup

1. **Start the server:**
   ```bash
   npm start
   ```

2. **Open the web UI** in your browser

3. **Go to Settings:**
   - Click "⚙️ Settings" in the sidebar
   - Enter your bot token (from @BotFather)
   - Add your Telegram user ID (get from @userinfobot)
   - Click "💾 Save Settings"

4. **Add a Group:**
   - Click "👥 Groups" in the sidebar
   - Click "➕ Add Group"
   - Enter group name (e.g., "Main Group")
   - Enter chat ID (add bot to group, send /ping, check logs)
   - Click "💾 Save Group"

5. **Add Messages:**
   - Click "💬 Messages" in the sidebar
   - Click "➕ Add Message"
   - Enter message ID (e.g., "greeting")
   - Enter message text (you can use {date}, {time}, {datetime})
   - Click "💾 Save Message"

6. **Create a Schedule:**
   - Click "⏰ Schedules" in the sidebar
   - Click "➕ Add Schedule"
   - Enter schedule ID (e.g., "daily_morning")
   - Choose schedule type (Cron or Interval)
   - For cron: Enter expression like `0 9 * * *` (9 AM daily)
   - Select target groups
   - Select messages to send
   - Choose message order (round-robin, random, or fixed)
   - Make sure "Enabled" is checked
   - Click "💾 Save Schedule"

7. **Test:**
   - Go to Dashboard
   - Click "📤 Post Now" to test immediately
   - Or wait for the scheduled time

## Using Cron Expressions

The UI supports cron expressions for scheduling. Here are common examples:

| Expression | Meaning |
|------------|---------|
| `0 9 * * *` | Every day at 9:00 AM |
| `0 */2 * * *` | Every 2 hours |
| `0 10 * * 1` | Every Monday at 10:00 AM |
| `0 0 * * 0` | Every Sunday at midnight |
| `*/15 * * * *` | Every 15 minutes |

**Format:** `minute hour day month weekday`

- **Minutes:** 0-59
- **Hours:** 0-23 (24-hour format)
- **Day:** 1-31
- **Month:** 1-12
- **Weekday:** 0-7 (0 or 7 = Sunday, 1 = Monday, etc.)

Use `*` for "any value"

## Tips for Non-Technical Users

### ✅ Safe to Edit
- Message text (the actual content)
- Schedule times
- Enable/disable schedules
- Add new groups, messages, or schedules

### ⚠️ Be Careful With
- Bot token (only change if you created a new bot)
- Chat IDs (make sure they're correct, negative numbers for groups)
- Admin user IDs (only your own or trusted admins)

### 💡 Best Practices
1. **Start simple** - Create one schedule with one message first
2. **Test with Post Now** - Always test before relying on schedules
3. **Use descriptive names** - Name your schedules and messages clearly
4. **Check logs** - If something doesn't work, check the Logs page
5. **Backup before changes** - Copy your config.yaml file before major changes

## Troubleshooting

### Bot shows as "Offline"
- Check if the bot token is correct
- Make sure the bot is running (`npm start`)
- Check the logs page for errors
- Try restarting the bot from Dashboard

### Messages not sending
- Verify bot is added to the group
- Check chat ID is correct (negative number)
- Ensure schedule is enabled
- Check logs for error messages

### Can't save settings
- Make sure all required fields are filled
- Check that bot token is valid
- Verify admin user IDs are numbers only (one per line)

### Schedule not working
- Ensure schedule is enabled (green badge)
- Verify cron expression is correct
- Check that groups and messages are selected
- Look at logs for any errors

## Advanced Features

### Multiple Messages with Round-Robin
1. Create multiple messages
2. Create a schedule
3. Select multiple messages in the schedule
4. Choose "Round Robin" order
5. Bot will cycle through messages

### Random Messages
1. Create multiple messages
2. In schedule, select multiple messages
3. Choose "Random" order
4. Bot will pick a random message each time

### Multiple Groups
- Create multiple groups
- In a schedule, select multiple groups
- Bot will post to all selected groups

## Security Notes

- **Bot token is masked** in the UI for security
- **Only admins** can use Telegram commands
- **Web UI** should be accessed securely (use HTTPS in production)
- **Don't share** your bot token or admin user IDs

## Need Help?

1. Check the **Logs** page for error messages
2. Use **Post Now** to test if bot can send messages
3. Verify all settings in the **Settings** page
4. Make sure bot is added to groups and has permissions
5. Review the main README.md for detailed documentation

The web UI makes managing your Telegram bot as easy as clicking buttons! 🎉

