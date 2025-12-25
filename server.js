require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const TelegramScheduledBot = require('./bot');

const app = express();
const PORT = process.env.WEB_PORT || 4004;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Global bot instance
let botInstance = null;
let isInitializing = false;

// Stop bot instance
async function stopBot() {
  if (botInstance && botInstance.telegramClient) {
    try {
      botInstance.telegramClient.stopPolling();
      console.log('Stopped bot polling');
    } catch (e) {
      // Ignore errors
    }
  }
  botInstance = null;
}

// Initialize bot
async function initializeBot() {
  if (isInitializing) return { success: false, error: 'Already initializing' };
  isInitializing = true;
  
  try {
    const configPath = path.join(__dirname, 'config.yaml');
    if (!fs.existsSync(configPath)) {
      isInitializing = false;
      return { success: false, error: 'Config file not found. Please configure bot token in Settings.' };
    }
    
    botInstance = new TelegramScheduledBot();
    await botInstance.initialize();
    isInitializing = false;
    return { success: true };
  } catch (error) {
    isInitializing = false;
    return { success: false, error: error.message };
  }
}

// Create default config file if it doesn't exist
function createDefaultConfig() {
  const configPath = path.join(__dirname, 'config.yaml');
  if (!fs.existsSync(configPath)) {
    const defaultConfig = {
      telegram: {
        bot_token: '',
        admin_user_ids: []
      },
      groups: [],
      messages: [],
      schedules: [],
      logging: {
        level: 'info',
        file: 'logs/telegram-bot.log',
        console: true
      },
      retry: {
        max_attempts: 3,
        delay_seconds: 5
      }
    };
    
    const yamlContent = yaml.dump(defaultConfig, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(configPath, yamlContent, 'utf8');
    console.log('Created default config.yaml file');
  }
}

// Create default config on startup (don't initialize bot yet - let user configure via UI)
createDefaultConfig();

// ============================================================================
// API Routes
// ============================================================================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    botRunning: botInstance !== null,
    timestamp: new Date().toISOString()
  });
});

// Get bot status
app.get('/api/status', async (req, res) => {
  try {
    if (!botInstance) {
      // Check if config file exists and has a token before trying to initialize
      const configPath = path.join(__dirname, 'config.yaml');
      let hasToken = false;
      
      if (fs.existsSync(configPath)) {
        try {
          const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
          hasToken = config.telegram?.bot_token && config.telegram.bot_token.trim() !== '';
        } catch (e) {
          // Config file exists but might be invalid
        }
      }
      
      if (hasToken) {
        // Try to initialize if token exists
        const initResult = await initializeBot();
        return res.json({ 
          running: initResult.success,
          message: initResult.success ? 'Bot running' : initResult.error || 'Bot not initialized',
          initialization: initResult
        });
      } else {
        // No token configured yet - try to get config counts from file
        let groupsCount = 0;
        let messagesCount = 0;
        let schedulesCount = 0;
        
        if (fs.existsSync(configPath)) {
          try {
            const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
            groupsCount = config.groups?.length || 0;
            messagesCount = config.messages?.length || 0;
            schedulesCount = config.schedules?.length || 0;
          } catch (e) {
            // Ignore errors reading config
          }
        }
        
        return res.json({ 
          running: false, 
          message: 'Bot not configured. Please add bot token in Settings.',
          config: {
            groups: groupsCount,
            messages: messagesCount,
            schedules: schedulesCount
          }
        });
      }
    }

    const status = botInstance.scheduler ? botInstance.scheduler.getStatus() : {};
    let botInfo = null;
    
    try {
      if (botInstance.telegramClient) {
        botInfo = await botInstance.telegramClient.getMe();
      }
    } catch (e) {
      // Bot not connected
    }

    // Try to get config counts from bot instance or file
    let groupsCount = botInstance.config?.groups?.length || 0;
    let messagesCount = botInstance.config?.messages?.length || 0;
    let schedulesCount = botInstance.config?.schedules?.length || 0;
    
    if (groupsCount === 0 && messagesCount === 0 && schedulesCount === 0) {
      // Fallback to reading from file if bot config is empty
      try {
        const configPath = path.join(__dirname, 'config.yaml');
        if (fs.existsSync(configPath)) {
          const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
          groupsCount = config.groups?.length || 0;
          messagesCount = config.messages?.length || 0;
          schedulesCount = config.schedules?.length || 0;
        }
      } catch (e) {
        // Ignore errors
      }
    }

    res.json({
      running: true,
      bot: botInfo ? {
        username: botInfo.username,
        name: botInfo.first_name
      } : null,
      scheduler: status,
      config: {
        groups: groupsCount,
        messages: messagesCount,
        schedules: schedulesCount
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get configuration
app.get('/api/config', (req, res) => {
  try {
    const configPath = path.join(__dirname, 'config.yaml');
    if (!fs.existsSync(configPath)) {
      // Return default config structure if file doesn't exist
      return res.json({
        telegram: { bot_token: '', admin_user_ids: [] },
        groups: [],
        messages: [],
        schedules: [],
        logging: { level: 'info', file: 'logs/telegram-bot.log', console: true },
        retry: { max_attempts: 3, delay_seconds: 5 }
      });
    }

    const fileContents = fs.readFileSync(configPath, 'utf8');
    const config = yaml.load(fileContents);
    
    // Store original token for saving, but mask for display
    const originalToken = config.telegram?.bot_token || '';
    if (originalToken && originalToken.length > 10 && !originalToken.startsWith('ENV:')) {
      config.telegram.bot_token = originalToken.substring(0, 10) + '...';
      config._originalToken = originalToken; // Store for restoration
    }

    res.json(config);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Save configuration
app.post('/api/config', async (req, res) => {
  try {
    const config = req.body;
    
    // Restore full token if it was masked or use stored original
    if (config._originalToken) {
      config.telegram.bot_token = config._originalToken;
      delete config._originalToken;
    } else if (config.telegram?.bot_token?.includes('...')) {
      // Keep original token from file
      const originalConfigPath = path.join(__dirname, 'config.yaml');
      if (fs.existsSync(originalConfigPath)) {
        const originalConfig = yaml.load(fs.readFileSync(originalConfigPath, 'utf8'));
        if (originalConfig.telegram && originalConfig.telegram.bot_token) {
          config.telegram.bot_token = originalConfig.telegram.bot_token;
        }
      }
    }
    
    // Ensure required structure exists (but don't require token - allow setup via UI)
    if (!config.telegram) {
      config.telegram = { bot_token: '', admin_user_ids: [] };
    }
    if (!config.groups) config.groups = [];
    if (!config.messages) config.messages = [];
    if (!config.schedules) config.schedules = [];
    if (!config.logging) config.logging = { level: 'info', file: 'logs/telegram-bot.log', console: true };
    if (!config.retry) config.retry = { max_attempts: 3, delay_seconds: 5 };

    const configPath = path.join(__dirname, 'config.yaml');
    const yamlContent = yaml.dump(config, { 
      indent: 2,
      lineWidth: -1,
      quotingType: '"'
    });

    fs.writeFileSync(configPath, yamlContent, 'utf8');

    // Stop old bot instance before starting new one
    await stopBot();
    
    let initResult = { success: false, error: 'Bot token not provided' };
    
    if (config.telegram && config.telegram.bot_token && config.telegram.bot_token.trim()) {
      // Wait a bit to ensure old polling is fully stopped
      await new Promise(resolve => setTimeout(resolve, 2000));
      initResult = await initializeBot();
    }

    res.json({ 
      success: true, 
      message: initResult.success ? 'Configuration saved and bot started' : 'Configuration saved. Bot will start once token is configured.',
      initialization: initResult
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get messages
app.get('/api/messages', (req, res) => {
  try {
    const configPath = path.join(__dirname, 'config.yaml');
    if (!fs.existsSync(configPath)) {
      return res.json([]);
    }

    const fileContents = fs.readFileSync(configPath, 'utf8');
    const config = yaml.load(fileContents);
    res.json(config.messages || []);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add message
app.post('/api/messages', async (req, res) => {
  try {
    const { id, text } = req.body;
    if (!id || !text) {
      return res.status(400).json({ error: 'Message id and text are required' });
    }

    const configPath = path.join(__dirname, 'config.yaml');
    const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
    
    if (!config.messages) config.messages = [];
    
    // Check if exists
    const existingIndex = config.messages.findIndex(m => m.id === id);
    if (existingIndex >= 0) {
      config.messages[existingIndex].text = text;
    } else {
      config.messages.push({ id, text });
    }

    const yamlContent = yaml.dump(config, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(configPath, yamlContent, 'utf8');

    // Restart bot
    await stopBot();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await initializeBot();

    res.json({ success: true, message: 'Message saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete message
app.delete('/api/messages/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const configPath = path.join(__dirname, 'config.yaml');
    const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
    
    if (!config.messages) {
      return res.status(404).json({ error: 'No messages found' });
    }

    config.messages = config.messages.filter(m => m.id !== id);

    // Remove from schedules
    if (config.schedules) {
      config.schedules.forEach(schedule => {
        if (schedule.messages) {
          schedule.messages = schedule.messages.filter(m => m !== id);
          if (schedule.messages.length === 0) {
            schedule.messages = [config.messages[0]?.id].filter(Boolean);
          }
        }
      });
    }

    const yamlContent = yaml.dump(config, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(configPath, yamlContent, 'utf8');

    // Restart bot
    await stopBot();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await initializeBot();

    res.json({ success: true, message: 'Message deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get groups
app.get('/api/groups', (req, res) => {
  try {
    const configPath = path.join(__dirname, 'config.yaml');
    if (!fs.existsSync(configPath)) {
      return res.json([]);
    }

    const fileContents = fs.readFileSync(configPath, 'utf8');
    const config = yaml.load(fileContents);
    res.json(config.groups || []);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add/Update group
app.post('/api/groups', async (req, res) => {
  try {
    const { name, chat_id } = req.body;
    if (!name || !chat_id) {
      return res.status(400).json({ error: 'Group name and chat_id are required' });
    }

    const configPath = path.join(__dirname, 'config.yaml');
    const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
    
    if (!config.groups) config.groups = [];
    
    const existingIndex = config.groups.findIndex(g => g.name === name);
    if (existingIndex >= 0) {
      config.groups[existingIndex].chat_id = chat_id;
    } else {
      config.groups.push({ name, chat_id });
    }

    const yamlContent = yaml.dump(config, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(configPath, yamlContent, 'utf8');

    // Restart bot
    await stopBot();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await initializeBot();

    res.json({ success: true, message: 'Group saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete group
app.delete('/api/groups/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const configPath = path.join(__dirname, 'config.yaml');
    const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
    
    if (!config.groups) {
      return res.status(404).json({ error: 'No groups found' });
    }

    config.groups = config.groups.filter(g => g.name !== name);

    // Remove from schedules
    if (config.schedules) {
      config.schedules.forEach(schedule => {
        if (schedule.groups) {
          schedule.groups = schedule.groups.filter(g => g !== name);
          if (schedule.groups.length === 0) {
            schedule.enabled = false;
          }
        }
      });
    }

    const yamlContent = yaml.dump(config, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(configPath, yamlContent, 'utf8');

    // Restart bot
    await stopBot();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await initializeBot();

    res.json({ success: true, message: 'Group deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get schedules
app.get('/api/schedules', (req, res) => {
  try {
    const configPath = path.join(__dirname, 'config.yaml');
    if (!fs.existsSync(configPath)) {
      return res.json([]);
    }

    const fileContents = fs.readFileSync(configPath, 'utf8');
    const config = yaml.load(fileContents);
    res.json(config.schedules || []);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add/Update schedule
app.post('/api/schedules', async (req, res) => {
  try {
    const schedule = req.body;
    if (!schedule.id) {
      return res.status(400).json({ error: 'Schedule id is required' });
    }

    const configPath = path.join(__dirname, 'config.yaml');
    const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
    
    if (!config.schedules) config.schedules = [];
    
    const existingIndex = config.schedules.findIndex(s => s.id === schedule.id);
    if (existingIndex >= 0) {
      config.schedules[existingIndex] = schedule;
    } else {
      config.schedules.push(schedule);
    }

    const yamlContent = yaml.dump(config, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(configPath, yamlContent, 'utf8');

    // Restart bot
    await stopBot();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await initializeBot();

    res.json({ success: true, message: 'Schedule saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete schedule
app.delete('/api/schedules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const configPath = path.join(__dirname, 'config.yaml');
    const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
    
    if (!config.schedules) {
      return res.status(404).json({ error: 'No schedules found' });
    }

    config.schedules = config.schedules.filter(s => s.id !== id);

    const yamlContent = yaml.dump(config, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(configPath, yamlContent, 'utf8');

    // Restart bot
    await stopBot();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await initializeBot();

    res.json({ success: true, message: 'Schedule deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Trigger post now
app.post('/api/post-now', async (req, res) => {
  try {
    if (!botInstance || !botInstance.scheduler) {
      return res.status(400).json({ error: 'Bot is not running' });
    }

    const { scheduleId } = req.body;
    await botInstance.scheduler.postNow(scheduleId || null);

    res.json({ success: true, message: 'Post triggered' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get logs
app.get('/api/logs', (req, res) => {
  try {
    const logPath = path.join(__dirname, 'logs', 'telegram-bot.log');
    if (!fs.existsSync(logPath)) {
      return res.json({ logs: [] });
    }

    const logs = fs.readFileSync(logPath, 'utf8');
    const logLines = logs.split('\n').filter(line => line.trim()).slice(-100);
    
    res.json({ logs: logLines });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Restart bot
app.post('/api/restart', async (req, res) => {
  try {
    await stopBot();
    await new Promise(resolve => setTimeout(resolve, 2000));
    const result = await initializeBot();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve UI
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`Web UI server running on http://localhost:${PORT}`);
  console.log(`Bot is initializing...`);
});

