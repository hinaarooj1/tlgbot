require('dotenv').config();
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const cron = require('node-cron');
const TelegramBot = require('node-telegram-bot-api');
const { HttpsProxyAgent } = require('https-proxy-agent');
const { SocksProxyAgent } = require('socks-proxy-agent');

// ============================================================================
// Configuration Loader
// ============================================================================

class ConfigLoader {
  constructor(configPath = 'config.yaml') {
    this.configPath = configPath;
    this.config = null;
  }

  load() {
    try {
      if (!fs.existsSync(this.configPath)) {
        throw new Error(`Config file not found: ${this.configPath}. Please copy config.yaml.example to config.yaml`);
      }

      const fileContents = fs.readFileSync(this.configPath, 'utf8');
      this.config = yaml.load(fileContents);

      // Resolve environment variables
      this.resolveEnvVars(this.config);

      // Validate config
      this.validate();

      return this.config;
    } catch (error) {
      console.error('Error loading configuration:', error.message);
      throw error;
    }
  }

  resolveEnvVars(obj) {
    for (const key in obj) {
      if (typeof obj[key] === 'string' && obj[key].startsWith('ENV:')) {
        const envVar = obj[key].substring(4);
        const envValue = process.env[envVar];
        // If ENV variable exists, use it; otherwise keep empty string (don't throw error)
        obj[key] = envValue || '';
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        this.resolveEnvVars(obj[key]);
      }
    }
  }

  validate() {
    // Only validate bot_token if it's actually set (not empty)
    if (!this.config.telegram || !this.config.telegram.bot_token || this.config.telegram.bot_token.trim() === '') {
      throw new Error('telegram.bot_token is required. Please configure it in Settings.');
    }

    // These validations can be skipped if user is setting up via UI
    // Allow empty groups/messages/schedules during initial setup
    if (!this.config.groups || !Array.isArray(this.config.groups)) {
      this.config.groups = [];
    }

    if (!this.config.messages || !Array.isArray(this.config.messages)) {
      this.config.messages = [];
    }

    if (!this.config.schedules || !Array.isArray(this.config.schedules)) {
      this.config.schedules = [];
    }
  }
}

// ============================================================================
// Logger
// ============================================================================

class Logger {
  constructor(config) {
    this.config = config.logging || { level: 'info', console: true };
    this.logLevels = { debug: 0, info: 1, warn: 2, error: 3 };
    this.currentLevel = this.logLevels[this.config.level] || 1;

    // Ensure log directory exists
    if (this.config.file) {
      const logDir = path.dirname(this.config.file);
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
    }
  }

  formatMessage(level, message) {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  }

  write(message) {
    if (this.config.console) {
      console.log(message);
    }
    if (this.config.file) {
      fs.appendFileSync(this.config.file, message + '\n');
    }
  }

  debug(message) {
    if (this.currentLevel <= this.logLevels.debug) {
      this.write(this.formatMessage('debug', message));
    }
  }

  info(message) {
    if (this.currentLevel <= this.logLevels.info) {
      this.write(this.formatMessage('info', message));
    }
  }

  warn(message) {
    if (this.currentLevel <= this.logLevels.warn) {
      this.write(this.formatMessage('warn', message));
    }
  }

  error(message, error = null) {
    if (this.currentLevel <= this.logLevels.error) {
      let fullMessage = this.formatMessage('error', message);
      if (error) {
        fullMessage += `\n${error.stack || error.message}`;
      }
      this.write(fullMessage);
    }
  }
}

// ============================================================================
// Telegram Client
// ============================================================================

class TelegramClient {
  constructor(token, proxyUrl, logger) {
    this.logger = logger;
    this.bot = null;
    this.init(token, proxyUrl);
  }

  init(token, proxyUrl) {
    let botOptions = { polling: true };

    if (proxyUrl) {
      this.logger.info(`Using proxy: ${proxyUrl.replace(/:([^:@]+)@/, ':****@')}`);
      
      let agent;
      if (proxyUrl.startsWith('socks5://') || proxyUrl.startsWith('socks4://')) {
        agent = new SocksProxyAgent(proxyUrl);
      } else {
        agent = new HttpsProxyAgent(proxyUrl);
      }
      
      botOptions.request = {
        agent: agent,
        timeout: 30000
      };
    }

    this.bot = new TelegramBot(token, botOptions);

    // Handle polling errors
    this.bot.on('polling_error', (error) => {
      if (error.code === 'EFATAL' || error.code === 'ECONNRESET') {
        this.logger.debug(`Connection error (will retry): ${error.message}`);
      } else if (error.response && error.response.statusCode === 409) {
        // 409 Conflict - another bot instance is running
        this.logger.warn('Multiple bot instances detected (409 Conflict). Please stop other instances.');
        this.logger.warn('If you just restarted, wait a few seconds and try again.');
      } else {
        this.logger.error('Polling error:', error);
      }
    });
  }

  async getMe() {
    return await this.bot.getMe();
  }

  async sendMessage(chatId, text, options = {}) {
    return await this.bot.sendMessage(chatId, text, {
      parse_mode: 'HTML',
      ...options
    });
  }

  async getChat(chatId) {
    return await this.bot.getChat(chatId);
  }

  onText(regexp, callback) {
    this.bot.onText(regexp, callback);
  }

  on(event, callback) {
    this.bot.on(event, callback);
  }

  stopPolling() {
    if (this.bot) {
      try {
        this.bot.stopPolling();
      } catch (e) {
        // Ignore errors
      }
    }
  }
}

// ============================================================================
// Message Manager
// ============================================================================

class MessageManager {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.messages = {};
    this.messageIndexes = {}; // For round-robin tracking

    // Build message lookup
    config.messages.forEach(msg => {
      this.messages[msg.id] = msg.text;
      this.messageIndexes[msg.id] = 0;
    });
  }

  getMessage(messageId) {
    return this.messages[messageId] || null;
  }

  getMessagesForSchedule(schedule) {
    const messageIds = schedule.messages || [];
    const messages = messageIds.map(id => this.getMessage(id)).filter(Boolean);
    
    if (messages.length === 0) {
      this.logger.warn(`No valid messages found for schedule ${schedule.id}`);
      return [];
    }

    // Handle ordering
    if (schedule.order === 'fixed' || messages.length === 1) {
      return [messages[0]];
    } else if (schedule.order === 'random') {
      const randomMsg = messages[Math.floor(Math.random() * messages.length)];
      return [randomMsg];
    } else if (schedule.order === 'round_robin') {
      const index = this.messageIndexes[schedule.id] || 0;
      const message = messages[index % messages.length];
      this.messageIndexes[schedule.id] = (index + 1) % messages.length;
      return [message];
    }

    return [messages[0]];
  }

  formatMessage(text) {
    const now = new Date();
    const date = now.toLocaleDateString();
    const time = now.toLocaleTimeString();
    
    return text
      .replace(/{date}/g, date)
      .replace(/{time}/g, time)
      .replace(/{datetime}/g, `${date} ${time}`);
  }
}

// ============================================================================
// Scheduler
// ============================================================================

class Scheduler {
  constructor(config, telegramClient, messageManager, logger) {
    this.config = config;
    this.telegramClient = telegramClient;
    this.messageManager = messageManager;
    this.logger = logger;
    this.cronJobs = [];
    this.intervalJobs = [];
    this.groupMap = {}; // Map group names to chat IDs

    // Build group map
    config.groups.forEach(group => {
      this.groupMap[group.name] = group.chat_id;
    });
  }

  async initialize() {
    this.logger.info('Initializing scheduler...');

    for (const schedule of this.config.schedules || []) {
      if (!schedule.enabled) {
        this.logger.debug(`Schedule ${schedule.id} is disabled, skipping`);
        continue;
      }

      if (schedule.cron) {
        this.scheduleCron(schedule);
      } else if (schedule.interval_minutes) {
        this.scheduleInterval(schedule);
      } else {
        this.logger.warn(`Schedule ${schedule.id} has no cron or interval_minutes, skipping`);
      }
    }

    this.logger.info(`Scheduler initialized with ${this.cronJobs.length} cron jobs and ${this.intervalJobs.length} interval jobs`);
  }

  scheduleCron(schedule) {
    try {
      const task = cron.schedule(schedule.cron, async () => {
        await this.executeSchedule(schedule);
      }, {
        scheduled: true,
        timezone: schedule.timezone || 'UTC'
      });

      this.cronJobs.push({ schedule, task });
      this.logger.info(`Scheduled cron job: ${schedule.id} with pattern ${schedule.cron}`);
    } catch (error) {
      this.logger.error(`Failed to schedule cron job ${schedule.id}:`, error);
    }
  }

  scheduleInterval(schedule) {
    const intervalMs = schedule.interval_minutes * 60 * 1000;
    
    const task = setInterval(async () => {
      await this.executeSchedule(schedule);
    }, intervalMs);

    this.intervalJobs.push({ schedule, task });
    this.logger.info(`Scheduled interval job: ${schedule.id} every ${schedule.interval_minutes} minutes`);
    
    // Execute immediately on startup if desired (optional)
    // await this.executeSchedule(schedule);
  }

  async executeSchedule(schedule) {
    this.logger.info(`Executing schedule: ${schedule.id}`);

    const messages = this.messageManager.getMessagesForSchedule(schedule);
    if (messages.length === 0) {
      this.logger.warn(`No messages to send for schedule ${schedule.id}`);
      return;
    }

    const groupNames = schedule.groups || [];
    for (const groupName of groupNames) {
      const chatId = this.groupMap[groupName];
      if (!chatId) {
        this.logger.warn(`Group "${groupName}" not found for schedule ${schedule.id}`);
        continue;
      }

      for (const messageText of messages) {
        await this.sendMessageWithRetry(chatId, messageText, schedule.id);
      }
    }
  }

  async sendMessageWithRetry(chatId, messageText, scheduleId) {
    const retryConfig = this.config.retry || { max_attempts: 3, delay_seconds: 5 };
    const maxAttempts = retryConfig.max_attempts || 3;
    const delayMs = (retryConfig.delay_seconds || 5) * 1000;
    const formattedMessage = this.messageManager.formatMessage(messageText);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await this.telegramClient.sendMessage(chatId, formattedMessage);
        this.logger.info(`Message sent successfully to chat ${chatId} (schedule: ${scheduleId}, attempt: ${attempt})`);
        return;
      } catch (error) {
        this.logger.warn(`Failed to send message to chat ${chatId} (attempt ${attempt}/${maxAttempts}): ${error.message}`);
        
        if (attempt < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, delayMs));
        } else {
          this.logger.error(`Failed to send message after ${maxAttempts} attempts:`, error);
        }
      }
    }
  }

  async postNow(scheduleId = null) {
    if (scheduleId) {
      const schedule = this.config.schedules.find(s => s.id === scheduleId);
      if (schedule) {
        await this.executeSchedule(schedule);
      } else {
        throw new Error(`Schedule ${scheduleId} not found`);
      }
    } else {
      // Execute first enabled schedule
      const schedule = this.config.schedules.find(s => s.enabled);
      if (schedule) {
        await this.executeSchedule(schedule);
      } else {
        throw new Error('No enabled schedules found');
      }
    }
  }

  getStatus() {
    const enabledSchedules = (this.config.schedules || []).filter(s => s.enabled);
    return {
      totalSchedules: this.config.schedules?.length || 0,
      enabledSchedules: enabledSchedules.length,
      cronJobs: this.cronJobs.length,
      intervalJobs: this.intervalJobs.length,
      groups: Object.keys(this.groupMap).length
    };
  }
}

// ============================================================================
// Admin Commands Handler
// ============================================================================

class AdminCommands {
  constructor(telegramClient, scheduler, config, logger) {
    this.telegramClient = telegramClient;
    this.scheduler = scheduler;
    this.config = config;
    this.logger = logger;
    this.adminIds = new Set(config.telegram.admin_user_ids || []);

    this.setupCommands();
  }

  isAdmin(userId) {
    if (this.adminIds.size === 0) return true; // No admin list means everyone is admin (for setup)
    // Convert userId to string for comparison (admin IDs might be stored as strings in config)
    const userIdStr = String(userId);
    return this.adminIds.has(userId) || this.adminIds.has(userIdStr) || Array.from(this.adminIds).some(id => String(id) === userIdStr);
  }

  setupCommands() {
    // /start or /ping - Log chat ID
    this.telegramClient.onText(/^\/(start|ping)$/, async (msg) => {
      const chatId = msg.chat.id;
      const chatTitle = msg.chat.title || 'Private Chat';
      const userId = msg.from ? msg.from.id : null;
      
      this.logger.info(`Bot added/received message in chat: ${chatTitle} (ID: ${chatId})`);
      if (userId) {
        this.logger.info(`User ID: ${userId}`);
      }
      
      if (this.isAdmin(userId)) {
        await this.telegramClient.sendMessage(chatId, 
          `Bot is active!\n\n` +
          `Chat ID: <code>${chatId}</code>\n` +
          `Chat Title: ${chatTitle}\n` +
          `Your User ID: <code>${userId || 'N/A'}</code>\n\n` +
          `Use /help to see available commands.`,
          { parse_mode: 'HTML' }
        );
      } else {
        await this.telegramClient.sendMessage(chatId, 
          `Hello! This bot is for scheduled posting.\n\n` +
          `Chat ID: <code>${chatId}</code>\n` +
          `Your User ID: <code>${userId || 'N/A'}</code>\n\n` +
          `Note: Admin commands require your User ID to be in the admin list.`,
          { parse_mode: 'HTML' }
        );
      }
    });

    // /help
    this.telegramClient.onText(/^\/help$/, async (msg) => {
      if (!this.isAdmin(msg.from.id)) {
        await this.telegramClient.sendMessage(msg.chat.id, 'Access denied. Admin only.');
        return;
      }

      const helpText = 
        '<b>Available Commands:</b>\n\n' +
        '/status - Show bot status and schedules\n' +
        '/post_now - Trigger immediate post\n' +
        '/help - Show this help message\n\n' +
        '<i>All commands are admin-only.</i>';
      
      await this.telegramClient.sendMessage(msg.chat.id, helpText, { parse_mode: 'HTML' });
    });

    // /status
    this.telegramClient.onText(/^\/status$/, async (msg) => {
      if (!this.isAdmin(msg.from.id)) {
        await this.telegramClient.sendMessage(msg.chat.id, 'Access denied. Admin only.');
        return;
      }

      try {
        const status = this.scheduler.getStatus();
        const botInfo = await this.telegramClient.getMe();
        
        let statusText = 
          `<b>Bot Status</b>\n\n` +
          `Bot: @${botInfo.username} (${botInfo.first_name})\n` +
          `Total Schedules: ${status.totalSchedules}\n` +
          `Enabled Schedules: ${status.enabledSchedules}\n` +
          `Active Cron Jobs: ${status.cronJobs}\n` +
          `Active Interval Jobs: ${status.intervalJobs}\n` +
          `Configured Groups: ${status.groups}\n\n`;
        
        // List enabled schedules
        const enabledSchedules = this.config.schedules.filter(s => s.enabled);
        if (enabledSchedules.length > 0) {
          statusText += '<b>Enabled Schedules:</b>\n';
          enabledSchedules.forEach(s => {
            const cronStr = s.cron || `every ${s.interval_minutes} minutes`;
            statusText += `• ${s.id}: ${cronStr}\n`;
          });
        }

        await this.telegramClient.sendMessage(msg.chat.id, statusText, { parse_mode: 'HTML' });
      } catch (error) {
        this.logger.error('Error in /status command:', error);
        await this.telegramClient.sendMessage(msg.chat.id, 'Error getting status.');
      }
    });

    // /post_now
    this.telegramClient.onText(/^\/post_now(.*)$/, async (msg, match) => {
      if (!this.isAdmin(msg.from.id)) {
        await this.telegramClient.sendMessage(msg.chat.id, 'Access denied. Admin only.');
        return;
      }

      const scheduleId = match[1]?.trim() || null;
      
      try {
        await this.telegramClient.sendMessage(msg.chat.id, 'Triggering post...');
        await this.scheduler.postNow(scheduleId);
        await this.telegramClient.sendMessage(msg.chat.id, `Post triggered successfully${scheduleId ? ` for schedule: ${scheduleId}` : ''}.`);
      } catch (error) {
        this.logger.error('Error in /post_now command:', error);
        await this.telegramClient.sendMessage(msg.chat.id, `Error: ${error.message}`);
      }
    });

    // Log when bot is added to a group
    this.telegramClient.on('new_chat_members', async (msg) => {
      const chatId = msg.chat.id;
      const chatTitle = msg.chat.title || 'Unknown';
      this.logger.info(`Bot added to group: ${chatTitle} (ID: ${chatId})`);
    });
  }
}

// ============================================================================
// Main Application
// ============================================================================

class TelegramScheduledBot {
  constructor() {
    this.config = null;
    this.logger = null;
    this.telegramClient = null;
    this.messageManager = null;
    this.scheduler = null;
    this.adminCommands = null;
  }

  async initialize() {
    try {
      // Load configuration
      const configLoader = new ConfigLoader();
      this.config = configLoader.load();

      // Initialize logger
      this.logger = new Logger(this.config);
      this.logger.info('='.repeat(60));
      this.logger.info('Telegram Scheduled Poster Bot Starting...');
      this.logger.info('='.repeat(60));

      // Initialize Telegram client
      const proxyUrl = this.config.telegram.proxy_url || process.env.PROXY_URL;
      this.telegramClient = new TelegramClient(
        this.config.telegram.bot_token,
        proxyUrl,
        this.logger
      );

      // Validate bot token
      const botInfo = await this.telegramClient.getMe();
      this.logger.info(`Bot authenticated: @${botInfo.username} (${botInfo.first_name})`);

      // Initialize message manager
      this.messageManager = new MessageManager(this.config, this.logger);
      this.logger.info(`Loaded ${this.config.messages.length} message templates`);

      // Initialize scheduler
      this.scheduler = new Scheduler(
        this.config,
        this.telegramClient,
        this.messageManager,
        this.logger
      );
      await this.scheduler.initialize();

      // Initialize admin commands
      this.adminCommands = new AdminCommands(
        this.telegramClient,
        this.scheduler,
        this.config,
        this.logger
      );

      this.logger.info('Bot initialized successfully and ready to accept commands!');
      this.logger.info(`Configured ${this.config.groups.length} group(s)`);
      this.logger.info(`Loaded ${this.config.schedules?.length || 0} schedule(s)`);

    } catch (error) {
      console.error('Failed to initialize bot:', error);
      if (this.logger) {
        this.logger.error('Initialization failed:', error);
      }
      process.exit(1);
    }
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error.message);
});

// Export bot class and instance for use by web server
module.exports = TelegramScheduledBot;

// Only start bot directly if not being required by another module
if (require.main === module) {
  const bot = new TelegramScheduledBot();
  bot.initialize().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}
