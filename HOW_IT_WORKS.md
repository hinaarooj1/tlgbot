# How the Telegram Scheduled Poster Bot Works

A detailed explanation of the bot's architecture, components, and workflow.

## Overview

The bot is a Node.js application that connects to Telegram's Bot API, reads scheduled tasks from a YAML configuration file, and automatically posts messages to Telegram groups at specified times using cron-based scheduling.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Telegram Scheduled Bot                    │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐     ┌──────────────┐     ┌─────────────┐ │
│  │   Config     │────▶│  Telegram    │────▶│  Scheduler  │ │
│  │   Loader     │     │   Client     │     │             │ │
│  └──────────────┘     └──────────────┘     └─────────────┘ │
│         │                    │                    │          │
│         │                    │                    │          │
│         ▼                    ▼                    ▼          │
│  ┌──────────────┐     ┌──────────────┐     ┌─────────────┐ │
│  │   Message    │     │   Admin      │     │   Logger    │ │
│  │   Manager    │     │   Commands   │     │             │ │
│  └──────────────┘     └──────────────┘     └─────────────┘ │
│                                                               │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
                  ┌─────────────────┐
                  │  Telegram API   │
                  └─────────────────┘
```

## Core Components

### 1. ConfigLoader Class

**Purpose:** Loads and validates configuration from YAML file.

**How it works:**
- Reads `config.yaml` file
- Parses YAML syntax into JavaScript object
- Resolves environment variables (e.g., `ENV:TELEGRAM_BOT_TOKEN`)
- Validates required fields (token, groups, messages)
- Returns configuration object

**Example flow:**
```
config.yaml → YAML Parser → JavaScript Object → Validation → Ready to Use
```

**Key methods:**
- `load()` - Main method to load config
- `resolveEnvVars()` - Replaces `ENV:VAR_NAME` with actual environment variable
- `validate()` - Ensures all required fields exist

### 2. Logger Class

**Purpose:** Centralized logging with file and console output.

**How it works:**
- Supports log levels: debug, info, warn, error
- Formats messages with timestamp and level
- Writes to both console and log file
- Creates log directory automatically if needed

**Log format:**
```
[2024-01-15T10:30:45.123Z] [INFO] Bot authenticated: @mybot
```

**Log levels:**
- `debug` - Detailed information for debugging
- `info` - General information (default)
- `warn` - Warning messages
- `error` - Error messages

### 3. TelegramClient Class

**Purpose:** Handles all communication with Telegram Bot API.

**How it works:**
1. Creates a TelegramBot instance
2. Configures proxy if needed (for blocked regions)
3. Sets up polling (checks for new messages/updates)
4. Provides methods to send messages and get bot info

**Polling mechanism:**
```
Bot continuously asks Telegram API:
"Any new messages/updates for me?"
↓
Telegram API responds with updates
↓
Bot processes updates (commands, events)
↓
Repeat every few seconds
```

**Proxy support:**
- If `proxy_url` is configured, all requests go through proxy
- Supports SOCKS5 and HTTP/HTTPS proxies
- Useful for countries where Telegram is blocked

### 4. MessageManager Class

**Purpose:** Manages message templates and ordering.

**How it works:**

**Message Storage:**
```
messages:
  - id: "msg1"
    text: "Hello {date}"
  - id: "msg2"
    text: "Goodbye {time}"
```
↓
Stored as JavaScript object:
```javascript
{
  "msg1": "Hello {date}",
  "msg2": "Goodbye {time}"
}
```

**Message Ordering:**

1. **Round-robin:**
   ```
   Post 1: msg1
   Post 2: msg2
   Post 3: msg1  (cycles back)
   Post 4: msg2
   ```

2. **Random:**
   ```
   Post 1: msg2  (random)
   Post 2: msg1  (random)
   Post 3: msg2  (random)
   ```

3. **Fixed:**
   ```
   Post 1: msg1  (always first)
   Post 2: msg1
   Post 3: msg1
   ```

**Placeholder Replacement:**
```
Original: "Hello! Today is {date}, time is {time}"
↓
Replaced: "Hello! Today is 1/15/2024, time is 10:30:45"
```

### 5. Scheduler Class

**Purpose:** Manages scheduled posting tasks.

**How it works:**

**Cron-based scheduling:**
```yaml
cron: "0 9 * * *"  # Every day at 9:00 AM
```

Cron format: `minute hour day month weekday`
- `0 9 * * *` = 9:00 AM every day
- `0 */2 * * *` = Every 2 hours
- `0 10 * * 1` = Every Monday at 10:00 AM

**Interval-based scheduling:**
```yaml
interval_minutes: 60  # Every 60 minutes
```

**Scheduling flow:**
```
1. Scheduler reads all schedules from config
2. For each enabled schedule:
   - Creates a cron job or interval timer
   - Registers callback function
3. When time arrives:
   - Callback executes
   - Gets messages for schedule
   - Gets target groups
   - Sends messages to each group
```

**Execution flow:**
```
Scheduled time arrives
↓
executeSchedule() called
↓
Get messages (with ordering logic)
↓
Get target groups (chat IDs)
↓
For each group:
  For each message:
    sendMessageWithRetry()
```

### 6. Retry Logic

**Purpose:** Handles temporary failures when sending messages.

**How it works:**
```
Attempt 1: Send message
↓ (fails)
Wait 5 seconds
↓
Attempt 2: Send message
↓ (fails)
Wait 5 seconds
↓
Attempt 3: Send message
↓ (succeeds)
Done!
```

**If all attempts fail:**
- Error is logged
- Bot continues running
- Next scheduled post will try again

**Configuration:**
```yaml
retry:
  max_attempts: 3      # Number of retries
  delay_seconds: 5     # Wait between retries
```

### 7. AdminCommands Class

**Purpose:** Handles Telegram commands from admin users.

**Command flow:**
```
User sends /status in Telegram
↓
Telegram API sends update to bot
↓
Bot receives update via polling
↓
AdminCommands checks if user is admin
↓
If admin: Execute command
If not: Send "Access denied"
```

**Available commands:**

1. **/ping or /start**
   - Logs chat ID (useful for configuration)
   - Confirms bot is active

2. **/status**
   - Shows bot information
   - Lists enabled schedules
   - Shows number of groups

3. **/post_now [schedule_id]**
   - Immediately triggers a post
   - Optionally for specific schedule

4. **/help**
   - Lists available commands

**Admin verification:**
```javascript
// Check if user ID is in admin list
if (adminIds.has(userId)) {
  // Allow command
} else {
  // Deny access
}
```

## Complete Workflow

### Bot Startup Sequence

```
1. Application starts
   ↓
2. ConfigLoader loads config.yaml
   ↓
3. Logger initialized
   ↓
4. TelegramClient connects to Telegram API
   ↓
5. Bot authenticates with token
   ↓
6. MessageManager loads message templates
   ↓
7. Scheduler reads schedules and creates jobs
   ↓
8. AdminCommands registers command handlers
   ↓
9. Bot starts polling for updates
   ↓
10. Bot is ready!
```

### Scheduled Post Workflow

```
1. Cron job triggers (e.g., 9:00 AM)
   ↓
2. Scheduler.executeSchedule() called
   ↓
3. Get messages for schedule (with ordering)
   ↓
4. Get target groups (chat IDs)
   ↓
5. For each group:
   ↓
6. For each message:
   ↓
7. Format message (replace placeholders)
   ↓
8. sendMessageWithRetry()
   ↓
9. Attempt 1: Send via Telegram API
   ↓
10a. Success: Log success, move to next
10b. Failure: Wait 5 seconds, retry (up to 3 times)
   ↓
11. All messages sent
   ↓
12. Wait for next scheduled time
```

### Command Handling Workflow

```
1. User sends /status in Telegram
   ↓
2. Telegram API receives message
   ↓
3. Bot polls and receives update
   ↓
4. AdminCommands.onText() handler triggered
   ↓
5. Check if user is admin
   ↓
6a. Admin: Get bot status, send response
6b. Not admin: Send "Access denied"
   ↓
7. Response sent via Telegram API
```

## Data Flow

### Configuration Data Flow

```
config.yaml
    ↓
YAML Parser
    ↓
JavaScript Object
    ↓
ConfigLoader.resolveEnvVars()  (ENV:VAR → actual value)
    ↓
ConfigLoader.validate()
    ↓
Loaded Configuration
    ↓
Used by: TelegramClient, Scheduler, MessageManager, AdminCommands
```

### Message Flow

```
Schedule triggers
    ↓
MessageManager.getMessagesForSchedule()
    ↓
Select messages based on order (round-robin/random/fixed)
    ↓
MessageManager.formatMessage()
    ↓
Replace placeholders ({date}, {time})
    ↓
TelegramClient.sendMessage()
    ↓
HTTP Request to Telegram API
    ↓
Telegram API sends message to group
```

### Error Handling Flow

```
sendMessage() fails
    ↓
Catch error
    ↓
Log warning
    ↓
Check retry attempts
    ↓
If attempts < max:
    Wait delay_seconds
    Retry sendMessage()
    ↓
If attempts >= max:
    Log error
    Continue to next message/schedule
```

## Key Concepts

### Polling vs Webhooks

**Polling (used by this bot):**
- Bot repeatedly asks Telegram: "Any updates?"
- Simple to set up, works behind any firewall
- Slight delay (few seconds)
- Uses more API requests

**Webhooks (not used):**
- Telegram sends updates to your server
- Requires public IP/domain
- Instant updates
- More complex setup

### Cron Expressions

Understanding cron format: `minute hour day month weekday`

| Field | Range | Example | Meaning |
|-------|-------|---------|---------|
| minute | 0-59 | 0 | At minute 0 |
| hour | 0-23 | 9 | At hour 9 |
| day | 1-31 | * | Every day |
| month | 1-12 | * | Every month |
| weekday | 0-7 | * | Every weekday |

Examples:
- `0 9 * * *` = 9:00 AM daily
- `*/15 * * * *` = Every 15 minutes
- `0 0 * * 1` = Midnight every Monday

### Chat IDs

- **Private chats:** Positive numbers (e.g., `123456789`)
- **Groups:** Negative numbers (e.g., `-1001234567890`)
- **Supergroups:** Start with `-100`
- **Channels:** Negative numbers

To get chat ID:
1. Add bot to group
2. Send `/ping`
3. Check logs - chat ID will be displayed

### Message Formatting

Telegram supports HTML and Markdown formatting.

This bot uses HTML mode by default:
- `<b>bold</b>` → **bold**
- `<i>italic</i>` → *italic*
- `<code>code</code>` → `code`

## Security Considerations

1. **Token Security:**
   - Never commit token to git
   - Use environment variables when possible
   - Restrict file permissions: `chmod 600 config.yaml`

2. **Admin Access:**
   - Only listed user IDs can use commands
   - Commands are verified before execution

3. **Error Messages:**
   - Don't expose sensitive info in error messages
   - Logs contain details but not in user-facing messages

## Performance Considerations

1. **Polling Interval:**
   - Default: ~1-2 seconds
   - Adjustable via library settings
   - Too frequent = more API calls

2. **Multiple Groups:**
   - Bot can handle many groups
   - Each scheduled post sends to all configured groups
   - Parallel sending is handled by async/await

3. **Message Queue:**
   - Messages sent sequentially per group
   - Retry logic adds delay on failures
   - Bot continues even if one message fails

## Monitoring and Maintenance

**What to monitor:**
- Service status: `sudo systemctl status telegram-bot`
- Logs: `sudo journalctl -u telegram-bot -f`
- Application logs: `tail -f logs/telegram-bot.log`
- System resources: `htop`, `df -h`

**Regular maintenance:**
- Update Node.js and dependencies periodically
- Review and clean old logs
- Backup configuration file
- Monitor for errors in logs

## Troubleshooting Guide

**Bot not starting:**
1. Check config.yaml syntax
2. Verify bot token is correct
3. Check logs for specific errors
4. Test manually: `node bot.js`

**Scheduled posts not working:**
1. Verify schedule is `enabled: true`
2. Check cron expression is valid
3. Verify group chat IDs are correct
4. Check logs for errors during execution

**Commands not working:**
1. Verify user ID is in admin list
2. Check logs for "Access denied" messages
3. Ensure bot is added to group/channel

**Connection issues:**
1. Check internet connectivity
2. If in blocked region, configure proxy
3. Verify firewall allows outbound HTTPS
4. Check Telegram API status

This architecture ensures the bot is reliable, maintainable, and easy to configure while handling errors gracefully.

