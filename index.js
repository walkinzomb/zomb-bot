const fs = require("fs");
const path = require("path");

// ==========================================
// ZOMB HOLIDAY SNOWFLAKE SYSTEM
// ==========================================

const SNOWFLAKE_FILE =
  process.env.SNOWFLAKE_FILE ||
  path.join("/data", "zomb-snowflakes.json");

function loadSnowflakes() {
  try {
    return JSON.parse(
      fs.readFileSync(SNOWFLAKE_FILE, "utf8")
    );
  } catch {
    return { guilds: {} };
  }
}

const snowflakeData = loadSnowflakes();

function saveSnowflakes() {
  try {
    fs.mkdirSync(path.dirname(SNOWFLAKE_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      SNOWFLAKE_FILE,
      JSON.stringify(snowflakeData, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB SNOWFLAKE ERROR]", error);
    return false;
  }
}

function getSnowflakeGuild(guildId) {
  if (!snowflakeData.guilds[guildId]) {
    snowflakeData.guilds[guildId] = {
      messageCount: 0,
      balances: {},
      gifts: {}
    };
  }

  return snowflakeData.guilds[guildId];
}

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  GuildVoiceStates,
  EmbedBuilder,
  AttachmentBuilder,
  ChannelType,
  ComponentType,
  AuditLogEvent,
  PermissionsBitField,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require("discord.js");

const { createCanvas, GlobalFonts, loadImage } = require("@napi-rs/canvas");

const fontPath = path.join(
  __dirname,
  "node_modules",
  "@fontsource",
  "roboto",
  "files",
  "roboto-latin-400-normal.woff2"
);

GlobalFonts.registerFromPath(fontPath, "Roboto");

console.log("[ZOMB] Roboto font registered:", GlobalFonts.has("Roboto"));

// ==========================================
// ZOMB DASHBOARD IMAGE RENDERER
// ==========================================

function drawZombBackground(ctx, width, height) {
  ctx.fillStyle = "#080B10";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(0, 220, 255, 0.07)";
  ctx.lineWidth = 1;

  for (let x = 0; x < width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y < height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawZombCard(ctx, x, y, width, height, title, value) {
  ctx.fillStyle = "#101720";
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.fill();

  ctx.strokeStyle = "#123B49";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#8A9BA8";
  ctx.font = "16px sans-serif";
  ctx.fillText(title.toUpperCase(), x + 18, y + 30);

  ctx.fillStyle = "#00D9FF";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText(String(value), x + 18, y + 70);
}
// ==========================================
// ZOMB ACTIVITY CHART
// ==========================================

function drawZombActivityChart(ctx, x, y, width, height, daily, metric) {
  const periods = [1, 7, 14, 30];

  ctx.fillStyle = "#101720";
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.fill();

  ctx.strokeStyle = "#123B49";
  ctx.stroke();

  ctx.fillStyle = "#00D9FF";
  ctx.font = "bold 20px Roboto";
  ctx.fillText(
    metric === "messages" ? "MESSAGE ACTIVITY" : "VOICE ACTIVITY",
    x + 20,
    y + 32
  );

  const now = new Date();

  periods.forEach((days, index) => {
    let total = 0;

    for (let i = 0; i < days; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);

      const key = date.toISOString().slice(0, 10);
      const entry = daily[key] || {};

      total += entry[metric] || 0;
    }

    const labelY = y + 75 + index * 38;

    ctx.fillStyle = "#8A9BA8";
    ctx.font = "15px Roboto";
    ctx.fillText(`${days} DAY${days === 1 ? "" : "S"}`, x + 20, labelY);

    ctx.fillStyle = "#00D9FF";
    ctx.font = "bold 16px Roboto";

    const value = metric === "voiceSeconds"
      ? `${(total / 3600).toFixed(2)} hrs`
      : `${total} messages`;

    ctx.fillText(value, x + 125, labelY);
  });
}


async function createZombDashboard(guild, member, stats) {
  const width = 1000;
  const height = 760;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  drawZombBackground(ctx, width, height);

 
  // ==========================================
  // STATBOT-STYLE MEMBER HEADER
  // ==========================================

  const avatarSize = 68;
  const avatarX = 40;
  const avatarY = 35;

  try {
    const avatarURL = member.user.displayAvatarURL({
      extension: "png",
      size: 128
    });

    const avatar = await loadImage(avatarURL);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(avatarX, avatarY, avatarSize, avatarSize, 15);
    ctx.clip();

    ctx.drawImage(
      avatar,
      avatarX,
      avatarY,
      avatarSize,
      avatarSize
    );

    ctx.restore();
  } catch (error) {
    console.error("[ZOMB AVATAR ERROR]", error);
  }

  // Display name: server nickname, then global display name
  const displayName =
    member.nickname ||
    member.user.globalName ||
    member.user.username;

  const username = member.user.username;

  // Display name
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 29px sans-serif";
  ctx.fillText(displayName, 125, 65);

  // Username
  const nameWidth = ctx.measureText(displayName).width;

  ctx.fillStyle = "#A0A0A0";
  ctx.font = "20px sans-serif";
  ctx.fillText(
    username,
    125 + nameWidth + 10,
    65
  );

  // Member report subtitle
  ctx.fillStyle = "#A0A0A0";
  ctx.font = "17px sans-serif";
  ctx.fillText("MEMBER ACTIVITY REPORT", 125, 92);


  // ==========================================
  // STATISTICS CARDS
  // ==========================================

  drawZombCard(ctx, 40, 235, 210, 105, "Total Messages", stats.messages || 0);

  drawZombCard(
    ctx, 270, 235, 210, 105,
    "Voice Hours",
    ((stats.voiceSeconds || 0) / 3600).toFixed(1)
  );

  drawZombCard(
    ctx, 500, 235, 210, 105,
    "Text Channels",
    Object.keys(stats.textChannels || {}).length
  );

  drawZombCard(
    ctx, 730, 235, 230, 105,
    "Voice Channels",
    Object.keys(stats.voiceChannels || {}).length
  );

  // ==========================================
  // ACTIVITY CHARTS
  // ==========================================

  drawZombActivityChart(
    ctx, 40, 370, 440, 220,
    stats.daily || {},
    "messages"
  );

  drawZombActivityChart(
    ctx, 510, 370, 450, 220,
    stats.daily || {},
    "voiceSeconds"
  );

  // ==========================================
  // FOOTER
  // ==========================================

  ctx.fillStyle = "#00D9FF";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("ZOMB NETWORK // ACTIVITY TRACKING", 40, 700);

  ctx.fillStyle = "#667784";
  ctx.font = "13px sans-serif";
  ctx.fillText(
    `GENERATED ${new Date().toLocaleString()}`,
    40,
    725
  );
  ctx.fillStyle = "#A0A0A0";
ctx.font = "bold 17px sans-serif";
ctx.textAlign = "right";
ctx.fillText("Powered by ZOMB", 960, 725);
ctx.textAlign = "left";

  return canvas.toBuffer("image/png");
}


// ==========================================
// ZOMB CONFIGURATION
// ==========================================

const DEFAULT_VOUCH_ROLE_IDS = {
  admin: [
    "1572797324210602035",
    "1573204007646793738"
  ],
  staff: [
    "1570875395505389691",
    "1570875403210330124",
    "1570875406276624464"
  ]
};

const VOUCH_ROLES_FILE = path.join("/data", "vouchroles.json");

let VOUCH_ROLE_IDS = {
  admin: [...DEFAULT_VOUCH_ROLE_IDS.admin],
  staff: [...DEFAULT_VOUCH_ROLE_IDS.staff]
};

try {
  if (fs.existsSync(VOUCH_ROLES_FILE)) {
    const savedVouchRoles = JSON.parse(
      fs.readFileSync(VOUCH_ROLES_FILE, "utf8")
    );

    VOUCH_ROLE_IDS.admin = [
      ...new Set([
        ...DEFAULT_VOUCH_ROLE_IDS.admin,
        ...(savedVouchRoles.admin || [])
      ])
    ];

    VOUCH_ROLE_IDS.staff = [
      ...new Set([
        ...DEFAULT_VOUCH_ROLE_IDS.staff,
        ...(savedVouchRoles.staff || [])
      ])
    ];
  }
} catch (error) {
  console.error("[ZOMB VOUCH ROLES LOAD ERROR]", error);
}

function saveVouchRoles() {
  fs.writeFileSync(
    VOUCH_ROLES_FILE,
    JSON.stringify(VOUCH_ROLE_IDS, null, 2)
  );
}


// ==========================================
// ZOMB TEMPORARY VOICE ROOM STORAGE
// ==========================================

const VOICE_DATA_FILE = path.join("/data", "zomb-voice-rooms.json");

let voiceRoomData = {};

try {
  if (fs.existsSync(VOICE_DATA_FILE)) {
    voiceRoomData = JSON.parse(
      fs.readFileSync(VOICE_DATA_FILE, "utf8")
    );
  }
} catch (error) {
  console.error("[ZOMB VOICE] Failed to load voice data:", error);
}

function saveVoiceRoomData() {
  try {
    fs.writeFileSync(
      VOICE_DATA_FILE,
      JSON.stringify(voiceRoomData, null, 2)
    );
  } catch (error) {
    console.error("[ZOMB VOICE] Failed to save voice data:", error);
  }
}
// ==========================================
// ZOMB WARNING STORAGE
// ==========================================

const WARNINGS_FILE = path.join("/data", "warnings.json");

let warningsData = {};

function loadWarnings() {
  try {
    if (!fs.existsSync(WARNINGS_FILE)) {
      return {};
    }

    return JSON.parse(
      fs.readFileSync(WARNINGS_FILE, "utf8")
    );
  } catch (error) {
    console.error("[ZOMB WARN LOAD ERROR]", error);
    return {};
  }
}

function saveWarnings() {
  try {
    fs.mkdirSync(path.dirname(WARNINGS_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      WARNINGS_FILE,
      JSON.stringify(warningsData, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB WARN SAVE ERROR]", error);
    return false;
  }
}

warningsData = loadWarnings();
// ==========================================
// ZOMB PREFIX STORAGE
// ==========================================

const PREFIX_FILE = path.join("/data", "prefixes.json");

let prefixData = {};

try {
  if (fs.existsSync(PREFIX_FILE)) {
    prefixData = JSON.parse(
      fs.readFileSync(PREFIX_FILE, "utf8")
    );
  }
} catch (error) {
  console.error("[ZOMB PREFIX LOAD ERROR]", error);
  prefixData = {};
}

function savePrefixes() {
  try {
    fs.mkdirSync(path.dirname(PREFIX_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      PREFIX_FILE,
      JSON.stringify(prefixData, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB PREFIX SAVE ERROR]", error);
    return false;
  }
}

function getPrefix(guildId) {
  return prefixData[guildId] || "~";
}
// ==========================================
// ZOMB ALIAS STORAGE
// ==========================================

const ALIASES_FILE = process.env.ALIASES_FILE ||
  path.join("/data", "aliases.json");

function loadAliases() {
  try {
    return JSON.parse(fs.readFileSync(ALIASES_FILE, "utf8"));
  } catch {
    return {};
  }
}

let aliases = loadAliases();

function saveAliases() {
  fs.mkdirSync(path.dirname(ALIASES_FILE), {
    recursive: true
  });

  fs.writeFileSync(
    ALIASES_FILE,
    JSON.stringify(aliases, null, 2)
  );
}

// ==========================================
// ZOMB AUTORESPONDER STORAGE
// ==========================================

const AUTORESPONDER_FILE = process.env.AUTORESPONDER_FILE ||
  path.join("/data", "autoresponders.json");

function loadAutoresponders() {
  try {
    return JSON.parse(
      fs.readFileSync(AUTORESPONDER_FILE, "utf8")
    );
  } catch {
    return {};
  }
}

let autoresponders = loadAutoresponders();

function saveAutoresponders() {
  try {
    fs.mkdirSync(path.dirname(AUTORESPONDER_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      AUTORESPONDER_FILE,
      JSON.stringify(autoresponders, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB AUTORESPONDER SAVE ERROR]", error);
    return false;
  }
}

// ==========================================
// ZOMB AFK STORAGE
// ==========================================

const AFK_FILE = process.env.AFK_FILE ||
  path.join("/data", "afk.json");

function loadAfk() {
  try {
    return JSON.parse(fs.readFileSync(AFK_FILE, "utf8"));
  } catch {
    return {};
  }
}

let afkUsers = loadAfk();

function saveAfk() {
  fs.mkdirSync(path.dirname(AFK_FILE), {
    recursive: true
  });

  fs.writeFileSync(
    AFK_FILE,
    JSON.stringify(afkUsers, null, 2)
  );
}
const LOG_CHANNEL_ID = "1575507474709090446";
const AUDIT_LOOKBACK_MS = 15000;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent
  ]
});


// ==========================================
// ZOMB GLOBAL EMBED SYSTEM
// ==========================================

function zombEmbed(title, description, color = 0x00CFFF) {
  return new EmbedBuilder()
    .setColor(color)
    .setAuthor({ name: "ZOMB" })
    .setTitle(title || null)
    .setDescription(String(description).slice(0, 4000))
    .setFooter({ text: "ZOMB" })
    .setTimestamp();
}

function zombPayload(payload, title = "NOTICE") {
  if (typeof payload === "string") {
    return { embeds: [zombEmbed(title, payload)] };
  }

  if (!payload || typeof payload !== "object") return payload;
  if (payload.embeds?.length) return payload;

  if (payload.content) {
    const { content, ...rest } = payload;
    return {
      ...rest,
      embeds: [zombEmbed(title, content)]
    };
  }

  return payload;
}

// ==========================================
// SLASH COMMANDS
// ==========================================

const commands = [
  new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Check ZOMB's response time"),

  new SlashCommandBuilder()
    .setName("help")
    .setDescription("View ZOMB commands")
].map(command => command.toJSON());


// ==========================================
// DATA STORAGE
// ==========================================

let antiNukeData = {
  trusted: {},
  whitelist: {},
  enabled: {},
  logs: {},
    logRoles: {},
  logCategories: {},
  punishment: {},
  antiBot: {},
  vouches: {},
  vouchRoles: {},
  jailRoles: {},
  jailChannels: {},
  serverWhitelist: ["1574119118175600640"]
};

const DATA_FILE = process.env.ANTINUKE_FILE || path.join("/data", "antinuke.json");
function loadAntiNukeData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return {
        trusted: {},
        whitelist: {},
        enabled: {},
        logs: {},
logRoles: {},
logCategories: {},
punishment: {},
        antiBot: {},
        vouches: {},
        vouchRoles: {},
        jailRoles: {},
        jailChannels: {},
        serverWhitelist: ["1574119118175600640"]
      };
    }

    const saved = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

    return {
      trusted: saved.trusted || {},
      whitelist: saved.whitelist || {},
      enabled: saved.enabled || {},
     logs: saved.logs || {},
logRoles: saved.logRoles || {},
logCategories: saved.logCategories || {},
punishment: saved.punishment || {},
      antiBot: saved.antiBot || {},
      vouches: saved.vouches || {},
      vouchRoles: saved.vouchRoles || {},
      jailRoles: saved.jailRoles || {},
      jailChannels: saved.jailChannels || {},
     serverWhitelist: [
  ...new Set([
    "1574119118175600640",
    ...(Array.isArray(saved.serverWhitelist)
      ? saved.serverWhitelist.map(String)
      : [])
  ])
]
    };

  } catch (error) {
    console.error("[ZOMB] Failed to load anti-nuke data:", error);
    return {
      trusted: {},
      whitelist: {},
      enabled: {},
      logs: {},
logRoles: {},
logCategories: {},
punishment: {},
      antiBot: {},
      vouches: {},
      vouchRoles: {},
      jailRoles: {},
      jailChannels: {},
      serverWhitelist: ["1574119118175600640"]
    };
  }
}


function saveAntiNukeData() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify(antiNukeData, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB SAVE ERROR]", error);
    return false;
  }
}

antiNukeData = loadAntiNukeData();

// ==========================================
// ZOMB TICKET DATA
// ==========================================

const TICKET_DATA_FILE = process.env.TICKET_FILE ||
  path.join("/data", "tickets.json");

function loadTicketData() {
  try {
    if (!fs.existsSync(TICKET_DATA_FILE)) {
      return {};
    }

    return JSON.parse(
      fs.readFileSync(TICKET_DATA_FILE, "utf8")
    );
  } catch (error) {
    console.error("[ZOMB TICKET LOAD ERROR]", error);
    return {};
  }
}

let ticketData = loadTicketData();

function saveTicketData() {
  try {
    fs.mkdirSync(path.dirname(TICKET_DATA_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      TICKET_DATA_FILE,
      JSON.stringify(ticketData, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB TICKET SAVE ERROR]", error);
    return false;
  }
}

// ==========================================
// VOUCH SYSTEM
// ==========================================

const VOUCH_LIMITS = {
  staff: 3,
  admin: 2
};

const STAFF_EXTRA_PERMISSIONS = [
  PermissionsBitField.Flags.ManageGuild,
  PermissionsBitField.Flags.ManageChannels,
  PermissionsBitField.Flags.KickMembers,
  PermissionsBitField.Flags.BanMembers,
  PermissionsBitField.Flags.ManageMessages,
  PermissionsBitField.Flags.ModerateMembers,
  PermissionsBitField.Flags.ManageWebhooks,
  PermissionsBitField.Flags.ManageNicknames,
  PermissionsBitField.Flags.ViewAuditLog
];

function getVoucherData(guildId, voucherId) {
  antiNukeData.vouches[guildId] ??= {};
  antiNukeData.vouches[guildId][voucherId] ??= {
    staff: [],
    admin: []
  };

  const data = antiNukeData.vouches[guildId][voucherId];

  if (!Array.isArray(data.staff)) data.staff = [];
  if (!Array.isArray(data.admin)) data.admin = [];

  return data;
}

function getSavedVouchRoles(guildId, voucherId, type) {
  antiNukeData.vouchRoles[guildId] ??= {};
  antiNukeData.vouchRoles[guildId][voucherId] ??= {
    staff: {},
    admin: {}
  };
  antiNukeData.vouchRoles[guildId][voucherId][type] ??= {};

  return antiNukeData.vouchRoles[guildId][voucherId][type];
}

// ==========================================
// ZOMB OWNER / TRUST CHECK
// ==========================================

const ZOMB_OWNER_ID = "1573934668980428947";

function isTrusted(guildId, userId, ownerId) {
  return userId === ZOMB_OWNER_ID ||
    userId === ownerId ||
    (antiNukeData.trusted[guildId] || []).includes(userId);
}

// ==========================================
// ANTI-NUKE THRESHOLDS
// ==========================================

const ANTI_NUKE_LIMITS = {
  channelDelete: { max: 1, windowMs: 10000 },
  channelCreate: { max: 2, windowMs: 10000 },
  roleDelete: { max: 1, windowMs: 10000 },
  roleCreate: { max: 4, windowMs: 10000 },
  roleUpdate: { max: 2, windowMs: 10000 },
  channelPermissionChange: { max: 2, windowMs: 10000 },
  memberKick: { max: 2, windowMs: 10000 },
  memberBan: { max: 1, windowMs: 10000 },
  botAdd: { max: 1, windowMs: 10000 },
  webhookCreate: { max: 2, windowMs: 10000 },
  webhookDelete: { max: 1, windowMs: 10000 },
  webhookUpdate: { max: 3, windowMs: 10000 },
  guildUpdate: { max: 1, windowMs: 10000 }
};

const actionTracker = new Map();
const processedAuditEntries = new Set();

// ==========================================
// ANTI-SPAM SETTINGS
// ==========================================

const spamTracker = new Map();
const spamAlertCooldown = new Map();

const SPAM_LIMIT = 5;
const SPAM_WINDOW_MS = 5000;
const SPAM_COOLDOWN_MS = 30000;

// ==========================================
// ANTI-LINK SETTINGS
// ==========================================

const linkTracker = new Map();
const linkAlertCooldown = new Map();

const LINK_LIMIT = 1;
const LINK_WINDOW_MS = 10000;
const LINK_COOLDOWN_MS = 30000;

// ==========================================
// ANTI-RAID SETTINGS
// ==========================================

const raidTracker = new Map();
const raidAlertCooldown = new Map();

const RAID_LIMIT = 5;
const RAID_WINDOW_MS = 10000;
const RAID_COOLDOWN_MS = 60000;

// ==========================================
// DANGEROUS PERMISSIONS
// ==========================================

const DANGEROUS_PERMISSIONS = [
  PermissionsBitField.Flags.Administrator,
  PermissionsBitField.Flags.ManageGuild,
  PermissionsBitField.Flags.ManageRoles,
  PermissionsBitField.Flags.ManageChannels,
  PermissionsBitField.Flags.BanMembers,
  PermissionsBitField.Flags.KickMembers,
  PermissionsBitField.Flags.ManageWebhooks,
  PermissionsBitField.Flags.ManageMessages,
  PermissionsBitField.Flags.MentionEveryone
];

function addedDangerousPermission(oldRole, newRole) {
  const oldBits = oldRole.permissions.bitfield;
  const newBits = newRole.permissions.bitfield;

  return DANGEROUS_PERMISSIONS.some(permission =>
    (newBits & permission) !== 0n &&
    (oldBits & permission) === 0n
  );
}

// ==========================================
// LOGGING
// ==========================================

async function sendAntiNukeLog(guild, title, description) {
  try {
    const channelId =
      antiNukeData.logs?.[guild.id] ||
      LOG_CHANNEL_ID;

    const logChannel = await guild.channels
      .fetch(channelId)
      .catch(() => null);

    if (
      !logChannel ||
      !logChannel.isTextBased() ||
      !logChannel.send
    ) {
      console.error("[ZOMB] Log channel unavailable.");
      return false;
    }

    await logChannel.send({
      embeds: [
        zombEmbed(title, description, 0x8B0000)
          .setFooter({ text: "ZOMB ANTINUKE SECURITY" })
      ]
    });

    return true;
  } catch (error) {
    console.error("[ZOMB LOG ERROR]", error);
    return false;
  }
}

// ==========================================
// ANTI-SPAM DETECTION
// ==========================================

async function checkAntiSpam(message) {
  if (!message.guild || message.author.bot) return;

  const guildId = message.guild.id;
  const userId = message.author.id;

  if (antiNukeData.enabled[guildId] !== true) return;
  if (userId === message.guild.ownerId) return;

  const trustedList = antiNukeData.trusted[guildId] || [];
  if (trustedList.includes(userId)) return;

  const key = `${guildId}:${userId}`;
  const now = Date.now();

  const timestamps = (spamTracker.get(key) || [])
    .filter(time => now - time < SPAM_WINDOW_MS);

  timestamps.push(now);
  spamTracker.set(key, timestamps);

  if (timestamps.length < SPAM_LIMIT) return;

  const lastAlert = spamAlertCooldown.get(key) || 0;
  if (now - lastAlert < SPAM_COOLDOWN_MS) return;

  spamAlertCooldown.set(key, now);

  await sendAntiNukeLog(
    message.guild,
    "ANTI-SPAM ALERT",
    `**Member:** ${message.author.tag}\n` +
    `**User ID:** ${userId}\n` +
    `**Messages:** ${timestamps.length} in 5 seconds\n` +
    "**Action:** Spam detected. No automatic punishment."
  );
}

// ==========================================
// ANTI-LINK DETECTION
// ==========================================

async function checkAntiLink(message) {
  if (!message.guild || message.author.bot) return;

  const guildId = message.guild.id;
  const userId = message.author.id;

  if (antiNukeData.enabled[guildId] !== true) return;
  if (userId === message.guild.ownerId) return;

  const trusted = antiNukeData.trusted[guildId] || [];
  if (trusted.includes(userId)) return;

  const inviteRegex =
    /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[A-Za-z0-9-]+/gi;

  if (inviteRegex.test(message.content)) return;

  const linkRegex = /https?:\/\/\S+|www\.\S+/gi;
  const links = message.content.match(linkRegex);

  if (!links) return;

  const key = `${guildId}:${userId}`;
  const now = Date.now();

  const timestamps = (linkTracker.get(key) || [])
    .filter(time => now - time < LINK_WINDOW_MS);

  timestamps.push(now);
  linkTracker.set(key, timestamps);

  if (timestamps.length < LINK_LIMIT) return;

  const lastAlert = linkAlertCooldown.get(key) || 0;
  if (now - lastAlert < LINK_COOLDOWN_MS) return;

  linkAlertCooldown.set(key, now);

  const detectedLinks = links
    .slice(0, 5)
    .join(", ")
    .slice(0, 900);

  await sendAntiNukeLog(
    message.guild,
    "ANTI-LINK ALERT",
    `**Member:** ${message.author.tag}\n` +
    `**User ID:** ${userId}\n` +
    `**Link posted:** ${detectedLinks}\n` +
    "**Action:** Link detected. No automatic deletion or punishment."
  );
}

// ==========================================
// ANTI-INVITE DETECTION
// ==========================================

async function checkAntiInvite(message) {
  if (!message.guild || message.author.bot) return;

  const guildId = message.guild.id;
  const userId = message.author.id;

  if (antiNukeData.enabled[guildId] !== true) return;
  if (userId === message.guild.ownerId) return;

  const trusted = antiNukeData.trusted[guildId] || [];
  if (trusted.includes(userId)) return;

  const inviteRegex =
    /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[A-Za-z0-9-]+/gi;

  const invites = message.content.match(inviteRegex);
  if (!invites) return;

  let deleteStatus = "Failed - check Manage Messages permission";

  try {
    await message.delete();
    deleteStatus = "Successfully deleted";
  } catch (error) {
    console.error("[ZOMB ANTI-INVITE DELETE ERROR]", error);
  }

  await sendAntiNukeLog(
    message.guild,
    "ANTI-INVITE DETECTED",
    `**Member:** ${message.author.tag}\n` +
    `**User ID:** ${userId}\n` +
    `**Invite posted:** ${invites.join(", ").slice(0, 900)}\n` +
    `**Message deletion:** ${deleteStatus}`
  );
}

// ==========================================
// ANTI-RAID DETECTION
// ==========================================

async function checkAntiRaid(member) {
  if (!member.guild) return;

  const guild = member.guild;
  const guildId = guild.id;

  if (antiNukeData.enabled[guildId] !== true) return;

  const now = Date.now();

  const timestamps = (raidTracker.get(guildId) || [])
    .filter(time => now - time < RAID_WINDOW_MS);

  timestamps.push(now);
  raidTracker.set(guildId, timestamps);

  if (timestamps.length < RAID_LIMIT) return;

  const lastAlert = raidAlertCooldown.get(guildId) || 0;
  if (now - lastAlert < RAID_COOLDOWN_MS) return;

  raidAlertCooldown.set(guildId, now);

  await sendAntiNukeLog(
    guild,
    "ANTI-RAID ALERT",
    `**Server:** ${guild.name}\n` +
    `**Recent joins:** ${timestamps.length} in 10 seconds\n` +
    `**Latest member:** ${member.user.tag}\n` +
    `**User ID:** ${member.id}\n` +
    "**Action:** Possible join raid detected. No automatic kick or ban."
  );
}

// ==========================================
// ATTACKER PROTECTION
// ==========================================

async function punishAttacker(
  guild,
  executorId,
  executorName,
  actionName,
  threshold
) {
  let roleResponse = "Not attempted";
  let banResponse = "Not attempted";

  if (antiNukeData.punishment[guild.id] !== true) {
    await sendAntiNukeLog(
      guild,
      "SUSPICIOUS ACTIVITY DETECTED",
      `**Executor:** ${executorName}\n` +
      `**User ID:** ${executorId}\n` +
      `**Action:** ${actionName}\n` +
      `**Threshold:** ${threshold}\n\n` +
      "Automatic punishment is currently disabled."
    );
    return;
  }

  if (
    executorId === guild.ownerId ||
    executorId === client.user.id
  ) return;

 const trusted = antiNukeData.trusted[guild.id] || [];
if (trusted.includes(executorId)) return;

const whitelist = antiNukeData.whitelist[guild.id] || [];
if (whitelist.includes(executorId)) return;

  const member = await guild.members
    .fetch(executorId)
    .catch(() => null);

  if (!member || member.user.bot) return;

  const reason =
    `ZOMB Anti-Nuke: Excessive ${actionName} activity`;

  if (!member.bannable) {
    await sendAntiNukeLog(
      guild,
      "ATTACK DETECTED - ACTION BLOCKED",
      `**Executor:** ${executorName}\n` +
      `**Action:** ${actionName}\n` +
      "ZOMB cannot punish this member because of role hierarchy or permissions."
    );
    return;
  }

  try {
    const removableRoles = member.roles.cache
      .filter(role =>
        role.id !== guild.id && role.editable
      )
      .map(role => role.id);

    if (removableRoles.length > 0) {
      await member.roles.remove(removableRoles, reason);
      roleResponse = "Manageable roles removed";
    } else {
      roleResponse = "No manageable roles";
    }
  } catch (error) {
    console.error("[ZOMB ROLE REMOVAL ERROR]", error);
    roleResponse = "Failed";
  }

  try {
    await guild.members.ban(executorId, { reason });
    banResponse = "Permanent ban successful";
  } catch (error) {
    console.error("[ZOMB BAN ERROR]", error);
    banResponse = "Failed - check permissions";
  }

  await sendAntiNukeLog(
    guild,
    "ATTACK DETECTED",
    `**Attacker:** ${executorName}\n` +
    `**User ID:** ${executorId}\n` +
    `**Action:** ${actionName}\n` +
    `**Threshold:** ${threshold}\n` +
    `**Role Removal:** ${roleResponse}\n` +
    `**Ban Status:** ${banResponse}`
  );
}

// ==========================================
// AUDIT LOG PROCESSING
// ==========================================

async function processAuditEntries(
  guild,
  actionType,
  actionName,
  targetId = null
) {
  try {
    if (antiNukeData.enabled[guild.id] !== true) return;

    await new Promise(resolve => setTimeout(resolve, 1200));

    const logs = await guild.fetchAuditLogs({
      type: actionType,
      limit: 20
    });

    const now = Date.now();

    const entries = [...logs.entries.values()]
      .filter(entry => {
        return Boolean(
          entry.executor &&
          now - entry.createdTimestamp >= 0 &&
          now - entry.createdTimestamp <= AUDIT_LOOKBACK_MS &&
          (
            !targetId ||
            entry.target?.id === targetId ||
            entry.extra?.channel?.id === targetId
          )
        );
      })
      .sort((a, b) =>
        a.createdTimestamp - b.createdTimestamp
      );

    for (const entry of entries) {
      const uniqueKey = `${guild.id}:${entry.id}`;

      if (processedAuditEntries.has(uniqueKey)) continue;

      processedAuditEntries.add(uniqueKey);

      const executorId = entry.executor.id;

      if (
        executorId === guild.ownerId ||
        executorId === client.user.id ||
        entry.executor.bot
      ) continue;

     const trusted = antiNukeData.trusted[guild.id] || [];
if (trusted.includes(executorId)) continue;

const whitelist = antiNukeData.whitelist[guild.id] || [];
if (whitelist.includes(executorId)) continue;

      const limit = ANTI_NUKE_LIMITS[actionName];
      if (!limit) continue;

      const key =
        `${guild.id}:${executorId}:${actionName}`;

      const timestamps = (actionTracker.get(key) || [])
        .filter(time => now - time < limit.windowMs);

      timestamps.push(now);
      actionTracker.set(key, timestamps);

      if (timestamps.length < limit.max) continue;

      actionTracker.set(key, []);

      await punishAttacker(
        guild,
        executorId,
        entry.executor.username,
        actionName,
        `${limit.max} actions in 10 seconds`
      );
    }

    if (processedAuditEntries.size > 5000) {
      processedAuditEntries.clear();
      actionTracker.clear();
    }
  } catch (error) {
    console.error(`[ZOMB AUDIT ERROR] ${actionName}`, error);
  }
}

// ==========================================
// CHANNEL PROTECTION
// ==========================================

client.on("channelDelete", channel => {
  if (!channel.guild) return;

  processAuditEntries(
    channel.guild,
    AuditLogEvent.ChannelDelete,
    "channelDelete",
    channel.id
  );
});

client.on("channelCreate", channel => {
  if (!channel.guild) return;

  processAuditEntries(
    channel.guild,
    AuditLogEvent.ChannelCreate,
    "channelCreate",
    channel.id
  );
});

function overwriteSnapshot(channel) {
  return [...channel.permissionOverwrites.cache.values()]
    .map(overwrite => ({
      id: overwrite.id,
      allow: overwrite.allow.bitfield.toString(),
      deny: overwrite.deny.bitfield.toString(),
      type: overwrite.type
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

client.on("channelUpdate", (oldChannel, newChannel) => {
  if (!newChannel.guild) return;

  const oldSnapshot = JSON.stringify(overwriteSnapshot(oldChannel));
  const newSnapshot = JSON.stringify(overwriteSnapshot(newChannel));

  if (oldSnapshot === newSnapshot) return;

  processAuditEntries(
    newChannel.guild,
    AuditLogEvent.ChannelOverwriteUpdate,
    "channelPermissionChange",
    newChannel.id
  );
});

// ==========================================
// ROLE PROTECTION
// ==========================================

client.on("roleDelete", role => {
  processAuditEntries(
    role.guild,
    AuditLogEvent.RoleDelete,
    "roleDelete",
    role.id
  );
});

client.on("roleCreate", role => {
  processAuditEntries(
    role.guild,
    AuditLogEvent.RoleCreate,
    "roleCreate",
    role.id
  );
});

client.on("roleUpdate", (oldRole, newRole) => {
  if (!addedDangerousPermission(oldRole, newRole)) return;

  processAuditEntries(
    newRole.guild,
    AuditLogEvent.RoleUpdate,
    "roleUpdate",
    newRole.id
  );
});

// ==========================================
// BAN AND KICK PROTECTION
// ==========================================

client.on("guildBanAdd", ban => {
  processAuditEntries(
    ban.guild,
    AuditLogEvent.MemberBanAdd,
    "memberBan",
    ban.user.id
  );
});



// ==========================================
// SLASH COMMAND REGISTRATION
// ==========================================

const rest = new REST({ version: "10" })
  .setToken(process.env.DISCORD_TOKEN);

async function registerCommands() {
  if (!process.env.CLIENT_ID) {
    throw new Error("CLIENT_ID environment variable is missing.");
  }

  await rest.put(
    Routes.applicationCommands(process.env.CLIENT_ID),
    { body: commands }
  );

  console.log("[ZOMB] Slash commands registered.");
}

// ==========================================
// INTERACTION HANDLER
// ==========================================
// ==========================================
// ZOMB VOICE CONTROL PANEL
// ==========================================


function buildVoiceControlPanel(channelId) {
  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "VoiceMaster Interface",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      "**Privacy**\n" +
      "Manage access and visibility of your voice channel.\n\n" +
      "**Channel Management**\n" +
      "Adjust settings, claim ownership, transfer ownership, or disconnect members."
    );

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`zomb_vc|lock|${channelId}`)
      .setLabel("Lock")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`zomb_vc|unlock|${channelId}`)
      .setLabel("Unlock")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`zomb_vc|hide|${channelId}`)
      .setLabel("Hide")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`zomb_vc|unhide|${channelId}`)
      .setLabel("Reveal")
      .setStyle(ButtonStyle.Secondary)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`zomb_vc|settings|${channelId}`)
      .setLabel("Settings")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`zomb_vc|claim|${channelId}`)
      .setLabel("Claim")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`zomb_vc|transfer|${channelId}`)
      .setLabel("Transfer")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`zomb_vc|kick|${channelId}`)
      .setLabel("Disconnect")
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    embeds: [embed],
    components: [row1, row2]
  };
}

client.on("interactionCreate", async interaction => {
  try {
    // ==========================================
// ZOMB HOLIDAY GIFT CLAIM
// ==========================================

if (
  interaction.isButton() &&
  interaction.customId.startsWith("zomb_snowflake_claim|")
) {
  const [, guildId, giftId] =
    interaction.customId.split("|");

  const data = snowflakeData.guilds[guildId];
  const gift = data?.gifts?.[giftId];

  if (!gift || !interaction.guildId ||
      interaction.guildId !== guildId) {
    return interaction.reply({
      content: "This gift is no longer available.",
      ephemeral: true
    });
  }

  if (gift.claimed) {
    return interaction.reply({
      content: "This gift has already been claimed.",
      ephemeral: true
    });
  }

  gift.claimed = true;

  const oldBalance =
    data.balances[interaction.user.id] || 0;

  data.balances[interaction.user.id] =
    oldBalance + gift.amount;

  if (!saveSnowflakes()) {
    gift.claimed = false;
    data.balances[interaction.user.id] = oldBalance;

    return interaction.reply({
      content: "Could not save your snowflakes. Try again.",
      ephemeral: true
    });
  }

  const disabledButton = new ButtonBuilder()
    .setCustomId("zomb_snowflake_claimed")
    .setLabel("Gift Claimed")
    .setEmoji("❄️")
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(true);

  return interaction.update({
    content:
      `🎁 <@${interaction.user.id}> claimed **${gift.amount} ❄️ snowflakes**!`,
    components: [
      new ActionRowBuilder().addComponents(disabledButton)
    ]
  });
}
      // ==========================================
// ZOMB HELP DROPDOWN HANDLER
// ==========================================


if (
  interaction.isStringSelectMenu() &&
  interaction.customId === "zomb_help_menu"
) {
  const helpPages = {
    general:
      `\`~prefix\` — View current prefix\n` +
      `\`~prefix set !\` — Change server prefix\n` +
      `\`~help\` — View all commands`,

    moderation:
      `\`~ban @user/ID\` — Ban a member\n` +
      `\`~unban USER_ID\` — Unban a user\n` +
      `\`~hardban @user/ID\` — Hard ban\n` +
      `\`~foreverban @user/ID\` — Permanent hard ban\n` +
      `\`~kick @user\` — Kick a member\n` +
      `\`~mute @user [duration]\` — Timeout a member\n` +
      `\`~timeout @user duration\` — Set timeout\n` +
      `\`~warn @user [reason]\` — Warn a member\n` +
      `\`~warnings @user\` — View warnings\n` +
      `\`~clearwarnings @user\` — Clear warnings\n` +
      `\`~unmute @user\` — Remove timeout\n` +
      `\`~bc amount\` — Clear messages\n` +
      `\`~c amount\` — Clear shortcut\n` +
      `\`~purge amount\` — Purge messages\n` +
      `\`~lock\` / \`~l\` — Lock channel\n` +
      `\`~unlock\` / \`~ul\` — Unlock channel\n` +
      `\`~jail setup @role\` — Configure jail\n` +
      `\`~jail @user\` — Jail member\n` +
      `\`~unjail @user\` — Release member`,

    roles:
      `\`~r @user role\` — Toggle role\n` +
      `\`~role @user role\` — Role shortcut\n` +
      `\`~r create RoleName\` — Create role\n` +
      `\`~r color @role color\` — Change color\n` +
      `\`~r icon @role :emoji:\` — Set role icon\n` +
      `\`~r delete @role\` — Delete role\n` +
      `\`~ir role\` — Role information\n` +
      `\`~roleinfo role\` — Role information\n` +
      `\`~roles\` — Server roles\n` +
      `\`~inrole role\` — Members in a role`,

    fun:
      `\`~tictactoe @user\` — Challenge someone\n` +
      `\`~ttt @user\` — Tic-Tac-Toe shortcut\n` +
      `\`~snipe [number]\` — View deleted messages\n` +
      `\`~s [number]\` — Snipe shortcut\n` +
      `\`~snipe clear\` — Clear channel snipes\n` +
      `\`~cs\` — Clear snipe shortcut\n` +
      `\`~snipe clear all\` — Clear server snipes`,

    vouch:
      `\`~vouch @member\` — Start a vouch\n` +
      `\`~vouchlist\` — View vouch statistics\n` +
      `\`~stripstaff @user\` — Strip staff permissions\n` +
      `\`~rolerestore @user/ID\` — Restore roles\n` +
      `\`~vouchreset @user\` — Reset vouch records\n` +
      `\`~vouchreset all\` — Reset all records`,

    security:
      `\`~an\` — Anti-Nuke help\n` +
      `\`~an status\` — Security status\n` +
      `\`~an trust @user\` — Trust member\n` +
      `\`~an untrust @user\` — Remove trust\n` +
      `\`~an trustlist\` — Trusted members\n` +
      `\`~an enable/disable\` — Detection settings\n` +
      `\`~an antibot enable/disable\` — Anti-Bot\n` +
      `\`~an punishment enable/disable\` — Punishment\n` +
      `\`~an setlog #channel\` — Security logs`,

    whitelist:
      `\`~an whitelist add @user\` — Whitelist member\n` +
      `\`~an whitelist remove @user\` — Remove whitelist\n` +
      `\`~an whitelist list\` — View whitelist\n` +
      `\`~an whitelist server SERVER_ID\` — Authorize server\n` +
      `\`~an whitelist server remove SERVER_ID\` — Remove authorization\n` +
      `\`~an whitelist server list\` — Authorized servers`,

    autoresponder:
      `\`~autoresponder add trigger, response __strict\`\n` +
      `\`~autoresponder add trigger, response __non-strict\`\n` +
      `\`~autoresponder remove trigger\`\n` +
      `\`~autoresponder list\`\n` +
      `\`~autoresponder view trigger\`\n` +
      `\`~autoresponder reset\``,

    aliases:
      `\`~alias add name command\` — Create shortcut\n` +
      `\`~alias remove name\` — Remove shortcut\n` +
      `\`~alias list\` — View aliases`,

    afk:
      `\`~afk [reason]\` — Set AFK status\n` +
      `\`~a [reason]\` — AFK shortcut`,

    statistics:
      `\`~serverinfo\` — Server information\n` +
      `\`~history\` — Member history\n` +
      `\`~stats\` — Member statistics\n` +
      `\`~su\` — Statistics shortcut\n` +
      `\`~st\` — Server statistics`,

    logging:
      `\`~logs setup\` — Set up server logging`
  };

  const categories = {
    general: "GENERAL",
    moderation: "MODERATION",
    roles: "ROLE MANAGEMENT",
    fun: "FUN",
    vouch: "VOUCH SYSTEM",
    security: "SECURITY",
    whitelist: "WHITELIST",
    autoresponder: "AUTORESPONDER",
    aliases: "ALIASES",
    afk: "AFK",
    statistics: "STATISTICS",
    logging: "LOGGING"
  };

  const selected = interaction.values[0];

  if (!categories[selected]) {
    return interaction.reply({
      content: "Invalid help category.",
      ephemeral: true
    });
  }

  const counts = {};

  for (const [key, page] of Object.entries(helpPages)) {
    counts[key] = (page.match(/`[^`]+`/g) || []).length;
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId("zomb_help_menu")
    .setPlaceholder("Select a command category")
    .addOptions(
      ...Object.entries(categories).map(([key, name]) => ({
        label: `${name.charAt(0) + name.slice(1).toLowerCase()} (${counts[key]})`,
        value: key
      }))
    );

  return interaction.update({
    embeds: [
      zombEmbed(
        `COMMAND CENTER | ${categories[selected]}`,
        helpPages[selected],
        0x00CFFF
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(menu)
    ]
  });
}

// ==========================================
// TIC TAC TOE BUTTONS
// ==========================================

if (
  interaction.isButton() &&
  interaction.customId.startsWith("zomb_ttt|")
) {
  const [, gameId, indexText] = interaction.customId.split("|");
  const index = Number(indexText);
  const game = ticTacToeGames.get(gameId);

  if (!game) {
    return interaction.reply({
      content: "This game has expired.",
      ephemeral: true
    });
  }

  if (
    interaction.user.id !== game.players.X &&
    interaction.user.id !== game.players.O
  ) {
    return interaction.reply({
      content: "You are not a player in this game.",
      ephemeral: true
    });
  }

  if (game.finished) {
    return interaction.reply({
      content: "This game has already ended.",
      ephemeral: true
    });
  }

  if (interaction.user.id !== game.players[game.turn]) {
    return interaction.reply({
      content: "It is not your turn.",
      ephemeral: true
    });
  }

  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > 8 ||
    game.board[index]
  ) {
    return interaction.reply({
      content: "That square is unavailable.",
      ephemeral: true
    });
  }

  game.board[index] = game.turn;

  const winner = getTicTacToeWinner(game.board);
  let result;

  if (winner) {
    game.finished = true;
    result = `🏆 <@${game.players[winner]}> wins!`;
  } else if (game.board.every(Boolean)) {
    game.finished = true;
    result = "It's a tie!";
  } else {
    game.turn = game.turn === "X" ? "O" : "X";
    result = `**Turn:** <@${game.players[game.turn]}> (${game.turn})`;
  }

  await interaction.update({
    content:
      `**ZOMB TIC TAC TOE**\n\n` +
      `❌ X: <@${game.players.X}>\n` +
      `⭕ O: <@${game.players.O}>\n\n` +
      result,
    components: buildTicTacToeRows(gameId, game)
  });

  if (game.finished) {
    ticTacToeGames.delete(gameId);
  }

  return;
}
  
    // ==========================================
    // VOUCH TYPE BUTTONS
    // ==========================================

    if (
      interaction.isButton() &&
      interaction.customId.startsWith("zomb_vouch_type|")
    ) {
      const parts = interaction.customId.split("|");
      const [, guildId, voucherId, targetId, type] = parts;

      if (
        interaction.user.id !== voucherId ||
        interaction.guildId !== guildId
      ) {
        return interaction.reply({
          content: "This vouch menu belongs to someone else.",
          ephemeral: true
        });
      }

      if (!["staff", "admin"].includes(type)) {
        return interaction.reply({
          content: "Invalid vouch type.",
          ephemeral: true
        });
      }

      if (!isTrusted(guildId, voucherId, interaction.guild.ownerId)) {
        return interaction.reply({
          content: "You are no longer trusted to use the vouch system.",
          ephemeral: true
        });
      }

      const voucherData = getVoucherData(guildId, voucherId);
      const limit = VOUCH_LIMITS[type];

      if (
        voucherData[type].includes(targetId) ||
        voucherData[type].length >= limit
      ) {
        return interaction.reply({
          content: "This vouch was already used or your limit has been reached.",
          ephemeral: true
        });
      }

     const allowedRoleOptions = VOUCH_ROLE_IDS[type]
  .map(roleId => interaction.guild.roles.cache.get(roleId))
  .filter(role => role && !role.managed)
  .map(role => ({
    label: role.name.slice(0, 100),
    value: role.id
  }));

if (allowedRoleOptions.length === 0) {
  return interaction.update({
    content: "No approved roles were found. Check your role IDs.",
    embeds: [],
    components: []
  });
}

const roleMenu = new StringSelectMenuBuilder()
  .setCustomId(
    `zomb_vouch_role|${guildId}|${voucherId}|${targetId}|${type}`
  )
  .setPlaceholder(`Choose the ${type} role to assign`)
  .setMinValues(1)
  .setMaxValues(1)
  .addOptions(allowedRoleOptions);

return interaction.update({
  embeds: [
    zombEmbed(
      `${type.toUpperCase()} VOUCH`,
      `Select the exact role you want to give <@${targetId}>.`,
      type === "staff" ? 0x57F287 : 0xED4245
    )
  ],
  content: null,
  components: [
    new ActionRowBuilder().addComponents(roleMenu)
  ]
});
}
    // ==========================================
    // VOUCH ROLE PICKER
    // ==========================================

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId.startsWith("zomb_vouch_role|")
    ) {
      const parts = interaction.customId.split("|");
      const [, guildId, voucherId, targetId, type] = parts;

      if (
        interaction.user.id !== voucherId ||
        interaction.guildId !== guildId
      ) {
        return interaction.reply({
          content: "This role picker belongs to someone else.",
          ephemeral: true
        });
      }

      if (!["staff", "admin"].includes(type)) {
        return interaction.reply({
          content: "Invalid vouch type.",
          ephemeral: true
        });
      }

      if (!isTrusted(guildId, voucherId, interaction.guild.ownerId)) {
        return interaction.reply({
          content: "You are no longer trusted to use the vouch system.",
          ephemeral: true
        });
      }

      await interaction.deferUpdate();

      const guild = interaction.guild;
      const selectedRoleId = interaction.values[0];
      if (!VOUCH_ROLE_IDS[type].includes(selectedRoleId)) {
  return interaction.editReply({
    content: "That role is not an approved ZOMB vouch role.",
    components: []
  });
}

      const [voucherMember, targetMember, botMember, role] =
        await Promise.all([
          guild.members.fetch({
            user: voucherId,
            force: true
          }).catch(() => null),

          guild.members.fetch({
            user: targetId,
            force: true
          }).catch(() => null),

          guild.members.fetchMe().catch(() => null),

          guild.roles.fetch(selectedRoleId).catch(() => null)
        ]);

      if (!voucherMember || !targetMember || !botMember || !role) {
        return interaction.editReply({
          content: "ZOMB could not find the selected member or role.",
          components: []
        });
      }

      const voucherData = getVoucherData(guildId, voucherId);
      const limit = VOUCH_LIMITS[type];

      if (
        voucherData[type].includes(targetId) ||
        voucherData[type].length >= limit
      ) {
        return interaction.editReply({
          content: "This vouch was already used or your limit has been reached.",
          components: []
        });
      }

      if (
        targetId === voucherId ||
        targetId === guild.ownerId ||
        targetMember.user.bot
      ) {
        return interaction.editReply({
          content: "You cannot vouch for this member.",
          components: []
        });
      }

      if (
        role.id === guild.id ||
        role.managed
      ) {
        return interaction.editReply({
          content: "That role cannot be assigned by the vouch system.",
          components: []
        });
      }

      const isAdminRole = role.permissions.has(
        PermissionsBitField.Flags.Administrator
      );

      const isStaffRole =
        !isAdminRole &&
        role.permissions.has(
          PermissionsBitField.Flags.ManageRoles
        ) &&
        STAFF_EXTRA_PERMISSIONS.some(permission =>
          role.permissions.has(permission)
        );

      if (type === "admin" && !isAdminRole) {
        return interaction.editReply({
          content: "The selected role does not have Administrator permission.",
          components: []
        });
      }

      if (type === "staff" && !isStaffRole) {
        return interaction.editReply({
          content: "The selected role does not qualify as a Staff role.",
          components: []
        });
      }

   

const isZombOwner =
  interaction.user.id === ZOMB_OWNER_ID;
const isServerOwner =
  interaction.user.id === interaction.guild.ownerId;

if (
  !botMember.permissions.has(
    PermissionsBitField.Flags.ManageRoles
  ) ||
  role.position >= botMember.roles.highest.position ||
  !role.editable ||
  (
    !isZombOwner &&
    !isServerOwner &&
    role.position >= voucherMember.roles.highest.position
  )
) {
  return interaction.editReply({
    content:
      "ZOMB cannot assign that role because of its permissions or role hierarchy.",
    components: []
  });
}

      if (targetMember.roles.cache.has(role.id)) {
        return interaction.editReply({
          content: "That member already has this role. No vouch was used.",
          components: []
        });
      }

      const savedRoles = getSavedVouchRoles(
        guildId,
        voucherId,
        type
      );

      try {
        await targetMember.roles.add(
          role.id,
          `ZOMB ${type} vouch by ${interaction.user.tag}`
        );

        const verifiedMember = await guild.members.fetch({
          user: targetId,
          force: true
        });

        if (!verifiedMember.roles.cache.has(role.id)) {
          throw new Error("Discord did not confirm the role assignment.");
        }

        // Record the vouch only after Discord confirms the role.
        voucherData[type].push(targetId);
        savedRoles[targetId] = role.id;

        if (!saveAntiNukeData()) {
          voucherData[type] = voucherData[type].filter(
            id => id !== targetId
          );

          delete savedRoles[targetId];

          await targetMember.roles.remove(
            role.id,
            "ZOMB vouch rollback: data could not be saved"
          ).catch(error => {
            console.error("[ZOMB VOUCH ROLLBACK ERROR]", error);
          });

          throw new Error("ZOMB could not save the vouch data.");
        }

        const used = voucherData[type].length;
        const remaining = limit - used;

        return interaction.editReply({
          content:
            `**VOUCH SUCCESSFUL**\n\n` +
            `**Voucher:** <@${voucherId}>\n` +
            `**Member:** <@${targetId}>\n` +
            `**Position:** ${type.toUpperCase()}\n` +
            `**Role assigned:** <@&${role.id}>\n` +
            `**Vouches used:** ${used}/${limit}\n` +
            `**Vouches remaining:** ${remaining}`,
          components: []
        });
      } catch (error) {
        console.error("[ZOMB VOUCH ERROR]", error);

        return interaction.editReply({
          content:
            "ZOMB could not complete and save the role assignment. Your vouch was not recorded.",
          components: []
        });
      }
    }

  

   

// ==========================================
// ZOMB TICKET CREATE BUTTON
// ==========================================

if (
  interaction.isButton() &&
  interaction.customId === "zomb_ticket_create"
) {
  const guild = interaction.guild;

  if (!guild) {
    return interaction.reply({
      content: "Tickets can only be opened inside a server.",
      ephemeral: true
    });
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const categoryName = "-";

// Refresh the server's channel cache first.
await guild.channels.fetch();

let category = guild.channels.cache.find(
  channel =>
    channel.type === 4 &&
    channel.name === categoryName
);

if (!category) {
  category = await guild.channels.create({
    name: categoryName,
    type: 4
  });
}

    const existingTicket = guild.channels.cache.find(
      channel =>
        channel.parentId === category.id &&
        channel.topic === `ZOMB_TICKET:${interaction.user.id}`
    );

    if (existingTicket) {
      return interaction.editReply({
        content: `You already have an open ticket: ${existingTicket}`
      });
    }

    const botMember = await guild.members.fetchMe();

    const ticketNumber = String(
      guild.channels.cache.filter(
        channel => channel.parentId === category.id
      ).size + 1
    ).padStart(3, "0");

    const ticketChannel = await guild.channels.create({
      name: `ticket-${ticketNumber}`,
      type: 0,
      parent: category.id,
      topic: `ZOMB_TICKET:${interaction.user.id}`,

      permissionOverwrites: [
        {
          id: guild.id,
          deny: ["ViewChannel"]
        },
        {
          id: interaction.user.id,
          allow: [
            "ViewChannel",
            "SendMessages",
            "ReadMessageHistory",
            "AttachFiles"
          ]
        },
        {
          id: botMember.id,
          allow: [
            "ViewChannel",
            "SendMessages",
            "ReadMessageHistory",
            "ManageChannels"
          ]
        },
        ...(ticketData[guild.id]?.staffRoles || []).map(roleId => ({
          id: roleId,
          allow: [
            "ViewChannel",
            "SendMessages",
            "ReadMessageHistory",
            "AttachFiles"
          ]
        }))
      ]
    });

    await ticketChannel.send({
  embeds: [
    zombEmbed(
      "SUPPORT TICKET",
      "Your ticket has been created.\n\nPlease describe your issue and wait for staff to respond."
    )
  ],
  components: [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("zomb_ticket_close")
        .setLabel("Close Ticket")
        .setStyle(ButtonStyle.Danger)
    )
  ]
});

    return interaction.deleteReply();

  } catch (error) {
    console.error(
      "[ZOMB TICKET CREATE ERROR]",
      JSON.stringify(error.rawError || error, null, 2)
    );

    return interaction.editReply({
      content: "Ticket creation failed. Check Railway logs for the exact error."
    });
  }
}
// ==========================================
// ZOMB TICKET CLOSE BUTTON
// ==========================================

if (
  interaction.isButton() &&
  interaction.customId === "zomb_ticket_close"
) {
  const channel = interaction.channel;

  if (!channel || !channel.isTextBased()) {
    return interaction.reply({
      content: "Ticket channel not found.",
      ephemeral: true
    });
  }

  const member = interaction.member;

  const isStaff =
    member.permissions?.has(PermissionFlagsBits.ManageChannels) ||
    member.permissions?.has(PermissionFlagsBits.Administrator);

  if (!isStaff) {
    return interaction.reply({
      content: "You don't have permission to close this ticket.",
      ephemeral: true
    });
  }

  await interaction.reply({
    content: "Ticket closed. Deleting channel..."
  });

  setTimeout(async () => {
    await channel.delete("Ticket closed").catch(error => {
      console.error("[ZOMB TICKET DELETE ERROR]", error);
    });
  }, 1500);

  return;
}
// ==========================================
// ZOMB VOICE CONTROL BUTTONS
// ==========================================


  async function getVoiceControlRoom(interaction, channelId) {
    const guild = interaction.guild;

    if (!guild) return null;

    const guildData = voiceRoomData[guild.id];
    const roomData = guildData?.rooms?.[channelId];

    if (!roomData || roomData.ownerId !== interaction.user.id) {
      return null;
    }

    const channel = await guild.channels.fetch(channelId).catch(() => null);

    if (!channel || channel.type !== ChannelType.GuildVoice) {
      return null;
    }

    return { guild, channel, roomData };
  }

  // BUTTONS
  if (
    interaction.isButton() &&
    interaction.customId.startsWith("zomb_vc|")
  ) {
    const [, action, channelId] = interaction.customId.split("|");

      // CLAIM OWNERSHIP
    if (action === "claim") {
      const guild = interaction.guild;
      const guildData = voiceRoomData[guild.id];
      const roomData = guildData?.rooms?.[channelId];
      const channel = await guild.channels.fetch(channelId).catch(() => null);

      if (
        !roomData ||
        !channel ||
        !channel.members.has(interaction.user.id)
      ) {
        return interaction.reply({
          content: "You must be inside an active voice room to claim it.",
          ephemeral: true
        });
      }

      const currentOwner = await guild.members
        .fetch(roomData.ownerId)
        .catch(() => null);

      if (currentOwner?.voice.channelId === channel.id) {
        return interaction.reply({
          content: "This voice room already has an active owner.",
          ephemeral: true
        });
      }

      roomData.ownerId = interaction.user.id;
      saveVoiceRoomData();

      return interaction.reply({
        content: "You are now the owner of this voice room.",
        ephemeral: true
      });
    }

    const data = await getVoiceControlRoom(interaction, channelId);

    if (!data) {
      return interaction.reply({
        content: "You must own this active voice room to use these controls.",
        ephemeral: true
      });
    }

    const { guild, channel, roomData } = data;

    // SETTINGS MODAL
    if (action === "settings") {
      const modal = new ModalBuilder()
        .setCustomId(`zomb_vc_modal|settings|${channelId}`)
        .setTitle("Voice Room Settings");

      const nameInput = new TextInputBuilder()
        .setCustomId("voice_name")
        .setLabel("New room name")
        .setPlaceholder("Enter a new room name")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);

      const limitInput = new TextInputBuilder()
        .setCustomId("voice_limit")
        .setLabel("Member limit (0–99, 0 = unlimited)")
        .setPlaceholder("Enter a number from 0 to 99")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(2);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nameInput),
        new ActionRowBuilder().addComponents(limitInput)
      );

      return interaction.showModal(modal);
    }

    // LEGACY RENAME / LIMIT MODALS
    if (action === "rename" || action === "limit") {
      const modal = new ModalBuilder()
        .setCustomId(`zomb_vc_modal|${action}|${channelId}`)
        .setTitle(action === "rename" ? "Rename Voice Room" : "Set User Limit");

      const input = new TextInputBuilder()
        .setCustomId("voice_value")
        .setRequired(true)
        .setStyle(TextInputStyle.Short)
        .setMaxLength(action === "rename" ? 100 : 2)
        .setLabel(
          action === "rename"
            ? "New room name"
            : "Maximum members (0–99, 0 = unlimited)"
        );

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      return interaction.showModal(modal);
    }

    // LOCK / UNLOCK
    if (action === "lock" || action === "unlock") {
      const locked = action === "lock";

      await channel.permissionOverwrites.edit(guild.id, {
        Connect: locked ? false : null
      });

      await channel.permissionOverwrites.edit(interaction.user.id, {
        Connect: true
      });

      return interaction.reply({
        content: locked ? "Your voice room is now locked." : "Your voice room is now unlocked.",
        ephemeral: true
      });
    }

    // HIDE / UNHIDE
    if (action === "hide" || action === "unhide") {
      const hidden = action === "hide";

      await channel.permissionOverwrites.edit(guild.id, {
        ViewChannel: hidden ? false : null
      });

      await channel.permissionOverwrites.edit(interaction.user.id, {
        ViewChannel: true
      });

      return interaction.reply({
        content: hidden ? "Your voice room is now hidden." : "Your voice room is now visible.",
        ephemeral: true
      });
    }

    // KICK / TRANSFER MEMBER SELECTOR
    if (
  action === "kick" ||
  action === "transfer"
) {
      const options = [...channel.members.values()]
        .filter(member =>
          !member.user.bot &&
          member.id !== interaction.user.id
        )
        .slice(0, 25)
        .map(member => ({
          label: member.user.username.slice(0, 100),
          description: action === "kick"
            ? "Remove this member from your room"
            : "Transfer room ownership to this member",
          value: member.id
        }));

      if (options.length === 0) {
        return interaction.reply({
          content: "There are no other members in your voice room.",
          ephemeral: true
        });
      }

      const menu = new StringSelectMenuBuilder()
        .setCustomId(`zomb_vc_select|${action}|${channelId}`)
        .setPlaceholder(
          action === "kick" ? "Choose a member to kick" : "Choose the new owner"
        )
        .setMinValues(1)
        .setMaxValues(1)
        .addOptions(options);

      return interaction.reply({
        content: action === "kick"
          ? "Select the member you want to remove."
          : "Select the member who will become the new owner.",
        components: [
          new ActionRowBuilder().addComponents(menu)
        ],
        ephemeral: true
      });
    }
  }

    // VOICE ROOM SETTINGS MODAL SUBMISSIONS
  if (
    interaction.isModalSubmit() &&
    interaction.customId.startsWith("zomb_vc_modal|")
  ) {
    const [, action, channelId] = interaction.customId.split("|");

    const data = await getVoiceControlRoom(interaction, channelId);

    if (!data) {
      return interaction.reply({
        content: "You no longer own this voice room.",
        ephemeral: true
      });
    }

    const { channel } = data;

    if (action === "settings") {
      const name = interaction.fields
        .getTextInputValue("voice_name")
        .trim()
        .replace(/\s+/g, " ");

      const limitValue = interaction.fields
        .getTextInputValue("voice_limit")
        .trim();

      const limit = Number(limitValue);

      if (!name) {
        return interaction.reply({
          content: "Enter a valid room name.",
          ephemeral: true
        });
      }

      if (!/^\d+$/.test(limitValue) || limit < 0 || limit > 99) {
        return interaction.reply({
          content: "Enter a member limit from 0 to 99.",
          ephemeral: true
        });
      }

      await channel.setName(name);
      await channel.setUserLimit(limit);

      return interaction.reply({
        content: "Your voice room settings have been updated.",
        ephemeral: true
      });
    }

    const value = interaction.fields
      .getTextInputValue("voice_value")
      .trim();

    if (action === "rename") {
      const name = value.replace(/\s+/g, " ").slice(0, 100);

      if (!name) {
        return interaction.reply({
          content: "Enter a valid room name.",
          ephemeral: true
        });
      }

      await channel.setName(name);

      return interaction.reply({
        content: `Your voice room has been renamed to **${name}**.`,
        ephemeral: true
      });
    }

    if (action === "limit") {
      const limit = Number(value);

      if (!/^\d+$/.test(value) || limit < 0 || limit > 99) {
        return interaction.reply({
          content: "Enter a whole number from 0 to 99.",
          ephemeral: true
        });
      }

      await channel.setUserLimit(limit);

      return interaction.reply({
        content: limit === 0
          ? "Your room now has no member limit."
          : `Your room limit is now **${limit}** members.`,
        ephemeral: true
      });
    }
  }
    // KICK / TRANSFER SELECT MENU
  if (
    interaction.isStringSelectMenu() &&
    interaction.customId.startsWith("zomb_vc_select|")
  ) {
    const [, action, channelId] = interaction.customId.split("|");

    const data = await getVoiceControlRoom(interaction, channelId);

    if (!data) {
      return interaction.reply({
        content: "You no longer own this voice room.",
        ephemeral: true
      });
    }

    const { guild, channel, roomData } = data;
    const targetId = interaction.values[0];

    const target = await guild.members
      .fetch(targetId)
      .catch(() => null);

    if (
      !target ||
      target.user.bot ||
      target.voice.channelId !== channel.id
    ) {
      return interaction.reply({
        content: "That member is no longer in your voice room.",
        ephemeral: true
      });
    }

    if (action === "kick") {
      await target.voice.disconnect("Removed by voice room owner");

      return interaction.reply({
        content: `**${target.user.username}** was disconnected from your voice room.`,
        ephemeral: true
      });
    }

    if (action === "transfer") {
      roomData.ownerId = target.id;
      saveVoiceRoomData();

      return interaction.reply({
        content: `Voice room ownership has been transferred to <@${target.id}>.`,
        ephemeral: true
      });
    }
  }
    // ==========================================
    // SLASH COMMANDS
    // ==========================================

    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === "ping") {
      return interaction.reply({
        content: `Latency: ${client.ws.ping}ms`,
        ephemeral: true
      });
    }

    if (interaction.commandName === "help") {
      return interaction.reply({
        content:
          "**ZOMB COMMANDS**\n\n" +
          "`~nuke` — Restart the current channel\n" +
          "`~vouch @member` — Start a Staff or Admin vouch\n" +
          "`~vouchlist` — View your vouch usage\n" +
          "`~stripstaff` — Remove a previous vouch\n" +
          "`~an` — Anti-Nuke help\n" +
          "`~an status` — View protection status\n" +
          "`~an trust @user` — Trust a member\n" +
          "`~an untrust @user` — Remove trust\n" +
          "`~an trustlist` — View trusted members\n" +
          "`~an enable` — Enable detection\n" +
          "`~an disable` — Disable detection\n" +
          "`~an antibot enable/disable` — Configure Anti-Bot\n" +
          "`~an punishment enable/disable` — Configure punishment",
        ephemeral: true
      });
    }
  } catch (error) {
    console.error("[ZOMB INTERACTION ERROR]", error);

    const response = {
      embeds: [
        zombEmbed(
          "ERROR",
          "ZOMB encountered an error while processing that interaction.",
          0x8B0000
        )
      ],
      ephemeral: true
    };

    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});



// ==========================================
// ZOMB SNIPE SYSTEM
// ==========================================

const snipeCache = new Map();
const SNIPE_LIMIT = 10;

client.on("messageDelete", async message => {
  try {
    console.log("[ZOMB SNIPE] Delete event detected:", message.id, "Partial:", message.partial);
    if (message.partial) {
      message = await message.fetch().catch(() => null);
    }

    if (!message || !message.guild || !message.author) return;

    const channelId = message.channel.id;

    if (!snipeCache.has(channelId)) {
      snipeCache.set(channelId, []);
    }

    const deletedMessages = snipeCache.get(channelId);

    deletedMessages.unshift({
      author: message.author.tag,
      authorId: message.author.id,
      content: message.content || "*No text content*",
      attachments: [...message.attachments.values()].map(a => a.url),
      deletedAt: Date.now()
    });
    console.log("[ZOMB SNIPE] Saved messages in channel:", deletedMessages.length);

    if (deletedMessages.length > SNIPE_LIMIT) {
      deletedMessages.length = SNIPE_LIMIT;
    }
    // ==========================================
// ZOMB DELETED MESSAGE LOG
// ==========================================

const logChannelId =
  serverLogs[message.guild.id]?.channels?.messages;

if (logChannelId) {
  const logChannel = await client.channels
    .fetch(logChannelId)
    .catch(() => null);

  if (logChannel) {
    const description = [
      `**Author:** ${message.author.tag} (${message.author.id})`,
      `**Channel:** <#${message.channel.id}>`,
      `**Content:** ${message.content || "*No text content*"}`,
      `**Attachments:** ${message.attachments.size}`
    ].join("\n");

    await logChannel.send({
      embeds: [
        zombEmbed("Message Deleted", description, 0x8B0000)
      ]
    });
  }
}
  } catch (error) {
    console.error("[ZOMB SNIPE ERROR]", error);
  }
});

// ==========================================
// PREFIX COMMAND HANDLER
// ==========================================

const LOGS_FILE = process.env.LOGS_FILE ||
  path.join("/data", "server-logs.json");

function loadServerLogs() {
  try {
    return JSON.parse(
      fs.readFileSync(LOGS_FILE, "utf8")
    );
  } catch {
    return {};
  }
}

let serverLogs = loadServerLogs();

function saveServerLogs() {
  try {
    fs.mkdirSync(path.dirname(LOGS_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      LOGS_FILE,
      JSON.stringify(serverLogs, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB SERVER LOG SAVE ERROR]", error);
    return false;
  }
}


// ==========================================
// ZOMB FORCE NAME STORAGE
// ==========================================

const FORCE_NAMES_FILE =
  process.env.FORCE_NAMES_FILE ||
  path.join("/data", "force-names.json");

function loadForceNames() {
  try {
    return JSON.parse(
      fs.readFileSync(FORCE_NAMES_FILE, "utf8")
    );
  } catch {
    return {};
  }
}

let forceNames = loadForceNames();

function saveForceNames() {
  try {
    fs.mkdirSync(path.dirname(FORCE_NAMES_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      FORCE_NAMES_FILE,
      JSON.stringify(forceNames, null, 2)
    );

    return true;
  } catch (error) {
    console.error("[ZOMB FORCE NAME SAVE ERROR]", error);
    return false;
  }
}


client.on("messageCreate", async message => {

  checkAntiSpam(message).catch(error => {
    console.error("[ZOMB ANTISPAM ERROR]", error);
  });

  checkAntiLink(message).catch(error => {
    console.error("[ZOMB ANTILINK ERROR]", error);
  });

  checkAntiInvite(message).catch(error => {
    console.error("[ZOMB ANTI-INVITE ERROR]", error);
  });

  if (!message.guild || message.author.bot) return;
recordMessageStat(message);

// ==========================================
// ZOMB HOLIDAY GIFT DROPS
// ==========================================

const holidayData = getSnowflakeGuild(
  message.guild.id
);

holidayData.messageCount++;

if (holidayData.messageCount >= 6) {
  holidayData.messageCount = 0;

  const giftId =
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);

  holidayData.gifts[giftId] = {
    claimed: false,
    amount: Math.floor(Math.random() * 15) + 1,
    channelId: message.channel.id
  };

  saveSnowflakes();

  const giftEmbed = new EmbedBuilder()
    .setColor(0x00D9FF)
    .setTitle("HOLIDAY GIFT DROP")
    .setDescription(
      "A holiday gift has dropped!\n\n" +
      "Click the present below to claim your random snowflakes."
    )
    .setFooter({ text: "ZOMB" })
    .setTimestamp();

  const giftButton = new ButtonBuilder()
    .setCustomId(
      `zomb_snowflake_claim|${message.guild.id}|${giftId}`
    )
    .setLabel("Claim Gift")
    .setEmoji("❄️")
    .setStyle(ButtonStyle.Primary);

  await message.channel.send({
    embeds: [giftEmbed],
    components: [
      new ActionRowBuilder().addComponents(giftButton)
    ]
  }).catch(error => {
    console.error("[ZOMB GIFT DROP ERROR]", error);
    delete holidayData.gifts[giftId];
    saveSnowflakes();
  });
}

  
const prefix = getPrefix(message.guild.id);

let args = message.content.trim().split(/\s+/);

if (!args[0].startsWith(prefix)) return;

let command = "~" + args[0].slice(prefix.length).toLowerCase();
// ==========================================
// ZOMB SNOWFLAKE BALANCE
// ==========================================

if (
  command === "~snowflakes" ||
  command === "~sf"
) {
  const target =
    message.mentions.users.first() || message.author;

  const data = getSnowflakeGuild(message.guild.id);

  const balance = data.balances[target.id] || 0;

  return message.reply({
    embeds: [
      zombEmbed(
        "SNOWFLAKE BALANCE",
        `**Member:** ${target}\n` +
        `**Snowflakes:** ${balance} ❄️`
      )
    ]
  });
}
// ==========================================
// ZOMB PREFIX COMMAND
// ==========================================


if (command === "~prefix") {
  if (!message.guild) return;

  if (
    !message.member.permissions.has(
      PermissionFlagsBits.Administrator
    )
  ) {
    return message.reply(
      "You need Administrator permission to change the prefix."
    );
  }

  if (args[1]?.toLowerCase() !== "set" || !args[2]) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Configuration: prefix",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Change the command prefix for this server.\n\n` +
        `**Current Prefix**\n` +
        `\`${prefix}\`\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}prefix set <new prefix>\n` +
        `\`\`\``
      );

    return message.reply({ embeds: [embed] });
  }

  const newPrefix = args[2];

  if (newPrefix.length > 5 || /\s/.test(newPrefix)) {
    return message.reply(
      "Prefix must be 1–5 characters with no spaces."
    );
  }

  const oldPrefix = prefixData[message.guild.id];

  prefixData[message.guild.id] = newPrefix;

  if (!savePrefixes()) {
    if (oldPrefix === undefined) {
      delete prefixData[message.guild.id];
    } else {
      prefixData[message.guild.id] = oldPrefix;
    }

    return message.reply("Could not save the new prefix.");
  }

  return message.reply(
    `Server prefix changed to \`${newPrefix}\`.`
  );
}

// ==========================================
// ZOMB WARN COMMAND
// ==========================================

if (command === "~warn") {
  if (!message.guild) return;

  if (!message.member.permissions.has(
    PermissionFlagsBits.ModerateMembers
  )) {
    return message.reply({
      embeds: [
        zombEmbed(
          "Missing Permissions",
          "You need Moderate Members permission to use this command."
        )
      ]
    });
  }

 if (!args[1]) {
  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Moderation: warn",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      `Issue a warning to a member of this server.\n\n` +
      `**Usage**\n` +
      `\`\`\`text\n` +
      `${prefix}warn <member> [reason]\n` +
      `${prefix}warn @member Spamming\n` +
      `\`\`\``
    );

  return message.reply({ embeds: [embed] });
}

const target =
  message.mentions.members.first() ||
  await message.guild.members.fetch(args[1]).catch(() => null);

  if (!target) {
  return message.reply("That member could not be found in this server.");
}

  if (target.id === message.author.id) {
    return message.reply({
      embeds: [
        zombEmbed("Invalid User", "You cannot warn yourself.")
      ]
    });
  }

  if (target.user?.bot || target.bot) {
    return message.reply({
      embeds: [
        zombEmbed("Invalid User", "You cannot warn a bot.")
      ]
    });
  }

  if (!warningsData[message.guild.id]) {
    warningsData[message.guild.id] = {};
  }

  if (!warningsData[message.guild.id][target.id]) {
    warningsData[message.guild.id][target.id] = [];
  }

  const reason =
    args.slice(2).join(" ") || "No reason provided";

  const warning = {
    id: Date.now().toString(),
    moderator: message.author.id,
    reason,
    timestamp: Date.now()
  };

  warningsData[message.guild.id][target.id].push(warning);

  if (!saveWarnings()) {
    warningsData[message.guild.id][target.id].pop();

    return message.reply({
      embeds: [
        zombEmbed("Error", "The warning could not be saved.")
      ]
    });
  }

  const total =
    warningsData[message.guild.id][target.id].length;

  const embed = new EmbedBuilder()
  .setColor(0x2B2D31)
  .setAuthor({
    name: "Moderation: warn",
    iconURL: client.user.displayAvatarURL()
  })
  .setDescription(
    `Successfully warned **${target.user.tag}**.\n\n` +
    `**Moderator:** ${message.author}\n` +
    `**Reason:** ${reason}\n` +
    `**Warning:** #${total}`
  );

return message.reply({ embeds: [embed] });
}


// ==========================================
// ZOMB WARNINGS
// ==========================================

if (command === "~warnings") {
  if (!message.guild) return;

  if (!message.member.permissions.has(
    PermissionFlagsBits.ModerateMembers
  )) {
    return message.reply(
      "You need the Moderate Members permission."
    );
  }

  const target =
    message.mentions.members.first() ||
    await message.guild.members.fetch(args[1]).catch(() => null);

  if (!target) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: warnings",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `View a member's warning history.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n${prefix}warnings <member>\n\`\`\``
      );

    return message.reply({ embeds: [embed] });
  }

  const warnings =
    warningsData[message.guild.id]?.[target.id] || [];

  if (warnings.length === 0) {
    return message.reply(
      `**${target.user.tag}** has no warnings.`
    );
  }

  const description = warnings
    .slice(-10)
    .map((warning, index) => {
      const warningNumber =
        warnings.length - Math.min(warnings.length, 10) + index + 1;

      const date = Math.floor(warning.timestamp / 1000);

      return (
        `**Warning #${warningNumber}**\n` +
        `**Reason:** ${warning.reason}\n` +
        `**Moderator:** <@${warning.moderator}>\n` +
        `**Date:** <t:${date}:f>`
      );
    })
    .join("\n\n");

  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Moderation: warnings",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      `**Member:** ${target.user.tag}\n` +
      `**Total Warnings:** ${warnings.length}\n\n` +
      description
    )
    .setFooter({
      text: "Showing the 10 most recent warnings"
    });

  return message.reply({ embeds: [embed] });
}

// ==========================================
// ZOMB UNWARN
// ==========================================

if (command === "~unwarn") {
  if (!message.guild) return;

  if (!message.member.permissions.has(
    PermissionFlagsBits.ModerateMembers
  )) {
    return message.reply(
      "You need the Moderate Members permission."
    );
  }

  const warningNumber = Number(args[args.length - 1]);

  const targetInput = args.slice(1, -1).join(" ").toLowerCase();

  const target =
    message.mentions.members.first() ||
    message.guild.members.cache.get(targetInput) ||
    message.guild.members.cache.find(member =>
      member.user.username.toLowerCase() === targetInput ||
      member.displayName.toLowerCase() === targetInput ||
      member.user.username.toLowerCase().startsWith(targetInput) ||
      member.displayName.toLowerCase().startsWith(targetInput)
    ) ||
    await message.guild.members.fetch(targetInput).catch(() => null);

  if (
    !target ||
    !Number.isInteger(warningNumber) ||
    warningNumber < 1
  ) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: unwarn",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Remove a specific warning from a member.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}unwarn <member> <warning number>\n` +
        `${prefix}unwarn @member 2\n` +
        `\`\`\``
      );

    return message.reply({ embeds: [embed] });
  }

  const userWarnings =
    warningsData[message.guild.id]?.[target.id] || [];

  if (userWarnings.length === 0) {
    return message.reply(
      `**${target.user.tag}** has no warnings.`
    );
  }

  if (warningNumber > userWarnings.length) {
    return message.reply(
      `Warning #${warningNumber} does not exist. **${target.user.tag}** has ${userWarnings.length} warnings.`
    );
  }

  const removedWarning = userWarnings.splice(
    warningNumber - 1,
    1
  )[0];

  if (!saveWarnings()) {
    userWarnings.splice(warningNumber - 1, 0, removedWarning);

    return message.reply(
      "The warning could not be removed because saving failed."
    );
  }

  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Moderation: unwarn",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      `Successfully removed warning #${warningNumber} from **${target.user.tag}**.\n\n` +
      `**Reason:** ${removedWarning.reason}\n` +
      `**Moderator:** ${message.author}\n` +
      `**Remaining Warnings:** ${userWarnings.length}`
    );

  return message.reply({ embeds: [embed] });
}

// ==========================================
// ZOMB CLEAR WARNINGS
// ==========================================

if (
  command === "~clearwarnings" ||
  command === "~clearws" ||
  command === "~clearwarns"
) {
  if (!message.guild) return;

  if (!message.member.permissions.has(
    PermissionFlagsBits.ModerateMembers
  )) {
    return message.reply(
      "You need the Moderate Members permission."
    );
  }

  const search = args.slice(1).join(" ").toLowerCase();

  const target =
    message.mentions.members.first() ||
    message.guild.members.cache.get(search) ||
    message.guild.members.cache.find(member =>
      member.user.username.toLowerCase() === search ||
      member.displayName.toLowerCase() === search ||
      member.user.username.toLowerCase().startsWith(search) ||
      member.displayName.toLowerCase().startsWith(search)
    ) ||
    await message.guild.members.fetch(search).catch(() => null);

  if (!target) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: clear warnings",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Clear all warnings from a member.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}clearwarnings <member>\n` +
        `${prefix}clearws <member>\n` +
        `${prefix}clearwarns <member>\n` +
        `\`\`\`\n` +
        `**Accepted:** Mention, user ID, username, or short name.`
      );

    return message.reply({ embeds: [embed] });
  }

  const guildWarnings = warningsData[message.guild.id];
  const existingWarnings = guildWarnings?.[target.id] || [];

  if (existingWarnings.length === 0) {
    return message.reply(
      `**${target.user.tag}** has no warnings to clear.`
    );
  }

  delete guildWarnings[target.id];

  if (!saveWarnings()) {
    guildWarnings[target.id] = existingWarnings;

    return message.reply(
      "The warnings could not be cleared because saving failed."
    );
  }

  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Moderation: clear warnings",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      `Successfully cleared all warnings for **${target.user.tag}**.\n\n` +
      `**Warnings Removed:** ${existingWarnings.length}\n` +
      `**Moderator:** ${message.author}`
    );

  return message.reply({ embeds: [embed] });
}

// ==========================================
// ZOMB VOICE CHANNEL SETUP
// ==========================================


if (
  command === "~vcsetup" ||
  (command === "~vc" && args[1]?.toLowerCase() === "setup") ||
  command === "~vcset"
) {
  if (!message.guild) return;

  if (
    !message.member.permissions.has(
      PermissionsBitField.Flags.ManageChannels
    )
  ) {
    return message.reply(
      "You need Manage Channels to use this command."
    );
  }

  const guild = message.guild;

  if (voiceRoomData[guild.id]?.categoryId) {
    return message.reply(
      "The ZOMB voice system is already configured."
    );
  }

  let category = null;
  let joinChannel = null;
  let createdCategory = false;

  try {
    // ==========================================
    // USE AN EXISTING CATEGORY
    // ~vcset CATEGORY_ID
    // ==========================================

    if (command === "~vcset") {
      const categoryId = args[1];

      if (!categoryId || !/^\d{17,20}$/.test(categoryId)) {
        return message.reply({
          embeds: [
            zombEmbed(
              "VOICE SYSTEM",
              `**Usage**\n\`\`\`text\n${prefix}vcset <category ID>\n\`\`\`\nProvide the ID of an existing server category.`
            )
          ]
        });
      }

      category = await guild.channels
        .fetch(categoryId)
        .catch(() => null);

      if (!category || category.type !== ChannelType.GuildCategory) {
        return message.reply(
          "That ID does not belong to a valid category in this server."
        );
      }
    }

    // ==========================================
    // CREATE A NEW CATEGORY
    // ~vcsetup OR ~vc setup
    // ==========================================

    else {
      category = await guild.channels.create({
        name: "ZOMB VOICE",
        type: ChannelType.GuildCategory
      });

      createdCategory = true;
    }

    // ==========================================
    // CREATE JOIN TO CREATE CHANNEL
    // ==========================================

    joinChannel = await guild.channels.create({
      name: "Join to Create",
      type: ChannelType.GuildVoice,
      parent: category.id
    });

    // ==========================================
    // SAVE VOICE SYSTEM DATA
    // ==========================================

    voiceRoomData[guild.id] = {
      categoryId: category.id,
      joinChannelId: joinChannel.id,
      rooms: {}
    };

    saveVoiceRoomData();

    return message.reply({
      embeds: [
        zombEmbed(
          "VOICE SYSTEM",
          `Voice system successfully configured.\n\n**Category:** ${category}\n**Join to Create:** ${joinChannel}`
        )
      ]
    });

  } catch (error) {
    console.error("[ZOMB VCSETUP ERROR]", error);

    // Clean up anything created if setup fails.
    if (joinChannel) {
      await joinChannel.delete().catch(() => {});
    }

    if (createdCategory && category) {
      await category.delete().catch(() => {});
    }

    return message.reply(
      "Voice setup failed. Check that ZOMB has Manage Channels permission."
    );
  }
}


// ==========================================
// ZOMB MEMBER + SERVER STATS COMMANDS
// ==========================================

if (
  command === "~stats" ||
  command === "~su"
) {
  const target =
    message.mentions.members.first() || message.member;

  const stats = getMemberStats(
    message.guild.id,
    target.id
  );

 const image = await createZombDashboard(
  message.guild,
  target,
  stats
);

  const attachment = new AttachmentBuilder(
    image,
    { name: "zomb-stats.png" }
  );

  return message.reply({
    files: [attachment]
  });
}

// ==========================================
// ZOMB SERVER STATS COMMAND
// ==========================================

if (command === "~st") {
  const guildStats =
    statsData.guilds[message.guild.id] || {
      members: {},
      channels: {}
    };

  const members = Object.entries(guildStats.members);

  const totalMessages = members.reduce(
    (sum, [, data]) => sum + (data.messages || 0),
    0
  );

  const totalVoiceSeconds = members.reduce(
    (sum, [, data]) => sum + (data.voiceSeconds || 0),
    0
  );

  const activeMembers = members.length;

  const canvas = createCanvas(1000, 1100);
  const ctx = canvas.getContext("2d");

  drawZombBackground(ctx, 1000, 1100);

  ctx.fillStyle = "#00D9FF";
  ctx.font = "bold 38px sans-serif";
  ctx.fillText("ZOMB", 40, 65);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "22px sans-serif";
  ctx.fillText("SERVER ACTIVITY REPORT", 175, 65);

  

  drawZombCard(
    ctx, 40, 160, 210, 110,
    "Total Members Tracked", activeMembers
  );

  drawZombCard(
    ctx, 270, 160, 210, 110,
    "Total Messages", totalMessages
  );

  drawZombCard(
    ctx, 500, 160, 210, 110,
    "Voice Hours", (totalVoiceSeconds / 3600).toFixed(1)
  );

  drawZombCard(
    ctx, 730, 160, 230, 110,
    "Text Channels", Object.keys(guildStats.channels).length
  );

  const topMembers = members
    .sort((a, b) => (b[1].messages || 0) - (a[1].messages || 0))
    .slice(0, 5);

  ctx.fillStyle = "#00D9FF";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("TOP MESSAGE CONTRIBUTORS", 40, 335);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "17px sans-serif";

  for (const [userId, data] of topMembers) {
  const index = topMembers.findIndex(
    entry => entry[0] === userId
  );

  const member = await message.guild.members
    .fetch(userId)
    .catch(() => null);

  const username =
    member?.user.username || "Deleted User";

  ctx.fillText(
    `${index + 1}. ${username} | ${data.messages || 0} messages`,
    50,
    380 + index * 35
  );
}
// ==========================================
// SERVER ACTIVITY CHARTS
// ==========================================

const serverDaily = {};

members.forEach(([, data]) => {
  Object.entries(data.daily || {}).forEach(([day, stats]) => {
    if (!serverDaily[day]) {
      serverDaily[day] = {
        messages: 0,
        voiceSeconds: 0
      };
    }

    serverDaily[day].messages += stats.messages || 0;
    serverDaily[day].voiceSeconds += stats.voiceSeconds || 0;
  });
});

drawZombActivityChart(
  ctx, 40, 560, 440, 220,
  serverDaily,
  "messages"
);

drawZombActivityChart(
  ctx, 510, 560, 450, 220,
  serverDaily,
  "voiceSeconds"
);
// ==========================================
// TOP 3 TEXT CHANNELS
// ==========================================

const topTextChannels = Object.entries(guildStats.channels)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3);

ctx.fillStyle = "#00D9FF";
ctx.font = "bold 22px Roboto";
ctx.fillText("TOP 3 TEXT CHANNELS", 40, 850);

ctx.fillStyle = "#FFFFFF";
ctx.font = "17px Roboto";

topTextChannels.forEach(([channelId, count], index) => {
  const channel = message.guild.channels.cache.get(channelId);
  const name = channel ? `#${channel.name}` : "Deleted Channel";

  ctx.fillText(
    `${index + 1}. ${name} | ${count} messages`,
    50,
    890 + index * 35
  );
});

// ==========================================
// TOP 3 VOICE CHANNELS
// ==========================================

const voiceChannelTotals = {};

members.forEach(([, data]) => {
  Object.entries(data.voiceChannels || {}).forEach(([channelId, seconds]) => {
    voiceChannelTotals[channelId] =
      (voiceChannelTotals[channelId] || 0) + seconds;
  });
});

const topVoiceChannels = Object.entries(voiceChannelTotals)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3);

ctx.fillStyle = "#00D9FF";
ctx.font = "bold 22px Roboto";
ctx.fillText("TOP 3 VOICE CHANNELS", 510, 850);

ctx.fillStyle = "#FFFFFF";
ctx.font = "17px Roboto";

topVoiceChannels.forEach(([channelId, seconds], index) => {
  const channel = message.guild.channels.cache.get(channelId);
  const name = channel ? channel.name : "Deleted Channel";

  ctx.fillText(
    `${index + 1}. ${name} | ${(seconds / 3600).toFixed(2)} hours`,
    520,
    890 + index * 35
  );
});
  


  ctx.fillStyle = "#00D9FF";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("ZOMB NETWORK // SERVER TRACKING", 40, 1050);

  ctx.fillStyle = "#667784";
  ctx.font = "13px sans-serif";
  ctx.fillText(
    `GENERATED ${new Date().toLocaleString()}`,
    40,
    1075
  );

  const attachment = new AttachmentBuilder(
    canvas.toBuffer("image/png"),
    { name: "zomb-server-stats.png" }
  );

  return message.reply({
    files: [attachment]
  });
}

// ==========================================
// ZOMB MEMBER HISTORY
// ==========================================

if (command === "~history") {
  const mentionedMember = message.mentions.members.first();

  const target = mentionedMember ||
    (args[1]
      ? await message.guild.members.fetch(args[1]).catch(() => null)
      : message.member);

  if (!target) {
    return message.reply("I couldn't find that member.");
  }

  const key = `${message.guild.id}:${target.id}`;
  const history = memberHistory[key] || [];

  const accountCreated = Math.floor(
    target.user.createdTimestamp / 1000
  );

  const joinedServer = target.joinedTimestamp
    ? Math.floor(target.joinedTimestamp / 1000)
    : null;

  const historyLines = history
    .slice(-15)
    .reverse()
    .map(entry =>
      `**${entry.type}** — ${entry.details}\n<t:${Math.floor(entry.timestamp / 1000)}:R>`
    );

  const embed = new EmbedBuilder()
    .setColor(0x2b2d31)
    .setTitle("ZOMB | MEMBER HISTORY")
    .setThumbnail(target.user.displayAvatarURL({ size: 256 }))
    .setDescription(
      `**Member:** ${target.user.tag}\n` +
      `**User ID:** ${target.id}\n\n` +
      `**Account Created:** <t:${accountCreated}:F>\n` +
      `**Joined Server:** ${joinedServer ? `<t:${joinedServer}:F>` : "Unknown"}\n\n` +
      `**Recorded History:**\n${historyLines.length
        ? historyLines.join("\n\n")
        : "No nickname or role changes recorded since history tracking began."}`
    )
    .setFooter({
      text: `Showing up to 15 recent events • ZOMB`
    });

  return message.reply({ embeds: [embed] });
}


// ==========================================
// ZOMB USER INFO
// ==========================================

if (command === "~userinfo" || command === "~ui") {
  const target =
    message.mentions.members.first() ||
    (args[1]
      ? await message.guild.members.fetch(args[1]).catch(() => null)
      : message.member);

  if (!target) {
    return message.reply("I couldn't find that member.");
  }

  const user = target.user;

  const accountCreated = Math.floor(
    user.createdTimestamp / 1000
  );

  const joinedServer = target.joinedTimestamp
    ? Math.floor(target.joinedTimestamp / 1000)
    : null;

  const roles = target.roles.cache
    .filter(role => role.id !== message.guild.id)
    .sort((a, b) => b.position - a.position)
    .map(role => role.toString());

  const permissions = target.permissions.toArray();

  const permissionNames = permissions.length
    ? permissions.map(permission =>
        permission
          .replace(/([A-Z])/g, " $1")
          .replace(/^./, char => char.toUpperCase())
      ).join(", ")
    : "None";

  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: `ZOMB | USER INFORMATION`
    })
    .setThumbnail(user.displayAvatarURL({
      dynamic: true,
      size: 1024
    }))
    .setDescription(
      `**${user.tag}**\n${user}`
    )
    .addFields(
      {
        name: "User ID",
        value: user.id,
        inline: false
      },
      {
        name: "Account Created",
        value: `<t:${accountCreated}:F>\n<t:${accountCreated}:R>`,
        inline: true
      },
      {
        name: "Joined Server",
        value: joinedServer
          ? `<t:${joinedServer}:F>\n<t:${joinedServer}:R>`
          : "Unknown",
        inline: true
      },
      {
        name: "Highest Role",
        value: target.roles.highest.toString(),
        inline: true
      },
      {
        name: `Roles (${roles.length})`,
        value: roles.length
          ? roles.join(", ").slice(0, 1024)
          : "No roles",
        inline: false
      },
      {
        name: "Permissions",
        value: permissionNames.slice(0, 1024),
        inline: false
      }
    )
    .setFooter({
      text: "ZOMB SECURITY"
    })
    .setTimestamp();

  return message.reply({
    embeds: [embed]
  });
}


// ==========================================
// ZOMB AVATAR
// ==========================================

if (command === "~avatar" || command === "~av") {
  const target =
    message.mentions.users.first() ||
    (args[1]
      ? await message.client.users.fetch(args[1]).catch(() => null)
      : message.author);

  if (!target) {
    return message.reply("I couldn't find that user.");
  }

  const avatarURL = target.displayAvatarURL({
    extension: "png",
    size: 4096
  });

  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "ZOMB | USER AVATAR"
    })
    .setDescription(`**${target.tag}'s avatar**`)
    .setImage(avatarURL)
    .addFields({
      name: "Avatar Links",
      value: `[PNG](${target.displayAvatarURL({ extension: "png", size: 4096 })}) | [JPG](${target.displayAvatarURL({ extension: "jpg", size: 4096 })}) | [WEBP](${target.displayAvatarURL({ extension: "webp", size: 4096 })})`
    })
    .setFooter({
      text: "ZOMB SECURITY"
    })
    .setTimestamp();

  return message.reply({
    embeds: [embed]
  });
}


// ==========================================
// ZOMB SERVER INFO
// ==========================================


if (command === "~serverinfo" || command === "~si") {
  const guild = message.guild;

  await guild.members.fetch();

  const owner = await guild.fetchOwner().catch(() => null);

  const totalMembers = guild.memberCount;

  const botCount = guild.members.cache.filter(
    member => member.user.bot
  ).size;

  const humanCount = totalMembers - botCount;

  const textChannels = guild.channels.cache.filter(
    channel => channel.type === ChannelType.GuildText
  ).size;

  const voiceChannels = guild.channels.cache.filter(
    channel => channel.type === ChannelType.GuildVoice
  ).size;

  const categories = guild.channels.cache.filter(
    channel => channel.type === ChannelType.GuildCategory
  ).size;

  const roles = guild.roles.cache.filter(
    role => role.id !== guild.id
  ).size;

  const createdAt = Math.floor(
    guild.createdTimestamp / 1000
  );

  const verificationLevels = {
    0: "None",
    1: "Low",
    2: "Medium",
    3: "High",
    4: "Very High"
  };

  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Server Information",
      iconURL: client.user.displayAvatarURL()
    })
    .setTitle(guild.name)
    .setThumbnail(
      guild.iconURL({ size: 1024 })
    )
    .addFields(
      {
        name: "Server ID",
        value: guild.id,
        inline: false
      },
      {
        name: "Owner",
        value: owner ? owner.user.tag : "Unknown",
        inline: true
      },
      {
        name: "Created",
        value: `<t:${createdAt}:F>\n<t:${createdAt}:R>`,
        inline: true
      },
      {
        name: "Members",
        value:
          `Total: **${totalMembers}**\n` +
          `Humans: **${humanCount}**\n` +
          `Bots: **${botCount}**`,
        inline: true
      },
      {
        name: "Channels",
        value:
          `Text: **${textChannels}**\n` +
          `Voice: **${voiceChannels}**\n` +
          `Categories: **${categories}**`,
        inline: true
      },
      {
        name: "Roles",
        value: `**${roles}**`,
        inline: true
      },
      {
        name: "Boosts",
        value:
          `Count: **${guild.premiumSubscriptionCount ?? 0}**\n` +
          `Level: **${guild.premiumTier}**`,
        inline: true
      },
      {
        name: "Verification Level",
        value:
          verificationLevels[guild.verificationLevel] || "Unknown",
        inline: true
      }
    );

  const icon = guild.iconURL({
    extension: "png",
    size: 4096
  });

  if (icon) {
    embed.setImage(icon);
  }

  return message.reply({
    embeds: [embed]
  });
}


 // ==========================================
 // ZOMB FORCE NAME TOGGLE
 // ==========================================

if (
  command === "~fn" ||
  command === "~forcename" ||
  command === "~nick" ||
  command === "~nickname"
) {
  if (!message.guild) return;

  if (
    !message.member.permissions.has(
      PermissionsBitField.Flags.ManageNicknames
    )
  ) {
    return message.reply(
      "You need the Manage Nicknames permission."
    );
  }

  const mentionedMember = message.mentions.members.first();

  const target =
    mentionedMember ||
    await message.guild.members.fetch(args[1]).catch(() => null);

  if (!target) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: nickname",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Change or reset a member's nickname.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}nick <member> <new name>\n` +
        `${prefix}nickname <member> <new name>\n` +
        `${prefix}fn <member> <new name>\n` +
        `${prefix}nick <member>\n` +
        `\`\`\`\n` +
        `**Aliases:** nick, nickname, fn, forcename`
      );

    return message.reply({ embeds: [embed] });
  }

  if (target.id === message.author.id) {
    return message.reply("You cannot force your own nickname.");
  }

  const botMember = message.guild.members.me;

  if (
    target.id === message.guild.ownerId ||
    target.roles.highest.position >= message.member.roles.highest.position ||
    target.roles.highest.position >= botMember.roles.highest.position
  ) {
    return message.reply(
      "You cannot change this member's nickname because of role hierarchy."
    );
  }

  const guildId = message.guild.id;
  const userId = target.id;

  if (!forceNames[guildId]) {
    forceNames[guildId] = {};
  }

  const newName = args.slice(2).join(" ").trim();

  // RESET FORCE NAME
  if (!newName) {
    if (!forceNames[guildId][userId]) {
      return message.reply(
        "This member does not have a ZOMB force name."
      );
    }

    const previousName = forceNames[guildId][userId];

    try {
      await target.setNickname(
        null,
        `ZOMB force name reset by ${message.author.tag}`
      );

      delete forceNames[guildId][userId];

      if (!saveForceNames()) {
        forceNames[guildId][userId] = previousName;

        return message.reply(
          "The nickname was reset, but the force-name data could not be saved."
        );
      }

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Moderation: nickname",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully reset **${target.user.tag}** to their normal Discord username.\n\n` +
          `**Moderator:** ${message.author}`
        );

      return message.reply({ embeds: [embed] });

    } catch (error) {
      console.error("[ZOMB FORCE NAME RESET ERROR]", error);

      return message.reply(
        "I could not reset this member's nickname."
      );
    }
  }

  if (newName.length > 32) {
    return message.reply(
      "Nicknames cannot exceed 32 characters."
    );
  }

  // APPLY OR CHANGE FORCE NAME
  try {
    await target.setNickname(
      newName,
      `ZOMB force name applied by ${message.author.tag}`
    );

    const previousName = forceNames[guildId][userId];

    forceNames[guildId][userId] = newName;

    if (!saveForceNames()) {
      if (previousName === undefined) {
        delete forceNames[guildId][userId];
      } else {
        forceNames[guildId][userId] = previousName;
      }

      return message.reply(
        "The nickname was changed, but the force-name data could not be saved."
      );
    }

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: nickname",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Successfully changed **${target.user.tag}**'s nickname.\n\n` +
        `**New Nickname:** ${newName}\n` +
        `**Moderator:** ${message.author}`
      );

    return message.reply({ embeds: [embed] });

  } catch (error) {
    console.error("[ZOMB FORCE NAME ERROR]", error);

    return message.reply(
      "I could not change this member's nickname."
    );
  }
}


// ==========================================
// ZOMB SET BANNER
// ==========================================

if (command === "~setbanner") {
  console.log("[ZOMB] SETBANNER COMMAND DETECTED");
  if (message.author.id !=="1573934668980428947") {
    return message.reply("Only the ZOMB owner can change the bot banner.");
  }

  const banner = message.attachments.first();

  if (!banner) {
    return message.reply("Attach an image when using ~setbanner.");
  }

  if (!banner.contentType?.startsWith("image/")) {
    return message.reply("Please attach a valid image file.");
  }

  try {
    const response = await fetch(banner.url);

    if (!response.ok) {
      throw new Error("Could not download the banner image.");
    }

    const imageBuffer = Buffer.from(
      await response.arrayBuffer()
    );

    await client.user.setBanner(imageBuffer);

    return message.reply("ZOMB's banner has been updated successfully.");
  } catch (error) {
    console.error("[ZOMB BANNER ERROR]", error);

    return message.reply(
      "ZOMB could not update its banner. Check the image format and try again."
    );
  }
}
// ==========================================
// MEMBER COUNT
// ==========================================

if (
  command === "~membercount" ||
  command === "~mc"
) {
  const members = message.guild.memberCount;

  const vcCount = message.guild.voiceStates.cache.filter(
    state =>
      state.channelId &&
      state.member &&
      !state.member.user.bot
  ).size;

  return message.reply({
    embeds: [
      zombEmbed(
        "MEMBER COUNT",
        `**members:** ${members}\n**vc count:** ${vcCount}`
      )
    ]
  });
}

// ==========================================
// ZOMB ALIAS EXECUTION
// ==========================================

if (message.guild) {
  const aliasName = command.replace(/^~/, "").toLowerCase();
  const aliasTemplate = aliases[message.guild.id]?.[aliasName];

  if (aliasTemplate) {
    const originalArguments = args.slice(1);

    let expandedCommand;

    if (/\{\d+\}/.test(aliasTemplate)) {
      expandedCommand = aliasTemplate.replace(
        /\{(\d+)\}/g,
        (_, index) => originalArguments[Number(index)] || ""
      );
    } else {
      expandedCommand = [
        aliasTemplate,
        ...originalArguments
      ].join(" ");
    }

    const expandedParts = expandedCommand.trim().split(/\s+/);

    command = ("~" + expandedParts[0].replace(/^~/, "")).toLowerCase();

    args = [command, ...expandedParts.slice(1)];
  }
}

// ==========================================
// ZOMB AUTORESPONDER MATCHING
// ==========================================

const guildAutoresponders =
  autoresponders[message.guild.id] || {};

const messageContent = message.content.trim().toLowerCase();

// Never let autoresponders intercept ZOMB prefix commands
if (!messageContent.startsWith("~")) {
  for (const [trigger, data] of Object.entries(guildAutoresponders)) {
    const normalizedTrigger = trigger.toLowerCase().trim();

    if (
      data.strict &&
      messageContent === normalizedTrigger
    ) {
      return originalMessageReply(data.response);
    }

    if (
      !data.strict &&
      messageContent.includes(normalizedTrigger)
    ) {
      return originalMessageReply(data.response);
    }
  }
}

// ==========================================
// ZOMB LOG CHANNEL SETUP
// ==========================================


// ==========================================
// ZOMB LOG CHANNEL SETUP
// ==========================================

if (
  command === "~logs" &&
  (args[1] || "").toLowerCase() === "setup"
) {
  console.log("[ZOMB LOG SETUP] Command reached");

  if (
    message.author.id !== message.guild.ownerId &&
    !message.member.permissions.has(
      PermissionsBitField.Flags.ManageGuild
    )
  ) {
    return message.reply(
      "You need Manage Server permission to set up logs."
    );
  }


  const guild = message.guild;
  const guildId = guild.id;

  await guild.roles.fetch();

  const botMember = guild.members.me;

  if (!botMember?.permissions.has(
    PermissionsBitField.Flags.ManageChannels
  )) {
    return message.reply("ZOMB needs the Manage Channels permission.");
  }

  const logNames = [
    "messages",
    "voice",
    "members",
    "channels",
    "moderation",
    "roles"
  ];

  try {
    serverLogs[guildId] ||= {};

    const overwrites = [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionsBitField.Flags.ViewChannel]
      },
      {
        id: guild.ownerId,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.ReadMessageHistory
        ]
      },
      {
        id: client.user.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.EmbedLinks,
          PermissionsBitField.Flags.ReadMessageHistory
        ]
      }
    ];

    // Allow Administrator and Manage Server roles.
    for (const role of guild.roles.cache.values()) {
      if (
        role.id !== guild.roles.everyone.id &&
        (
          role.permissions.has(PermissionsBitField.Flags.Administrator) ||
          role.permissions.has(PermissionsBitField.Flags.ManageGuild)
        )
      ) {
        overwrites.push({
          id: role.id,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        });
      }
    }

    // Find or create the log category.
    let category = guild.channels.cache.find(
      channel =>
        channel.name === "ZOMB LOGS" &&
        channel.type === ChannelType.GuildCategory
    );

    if (!category) {
      category = await guild.channels.create({
        name: "ZOMB LOGS",
        type: ChannelType.GuildCategory,
        permissionOverwrites: overwrites
      });
    }

    serverLogs[guildId].categoryId = category.id;
    serverLogs[guildId].channels ||= {};

    // Create or reuse each log channel.
    for (const name of logNames) {
      let channel = guild.channels.cache.get(
        serverLogs[guildId].channels[name]
      );

      if (!channel) {
        channel = guild.channels.cache.find(
          existing =>
            existing.name === name &&
            existing.parentId === category.id &&
            existing.type === ChannelType.GuildText
        );
      }

      if (!channel) {
        channel = await guild.channels.create({
          name,
          type: ChannelType.GuildText,
          parent: category.id
        });
      }

      serverLogs[guildId].channels[name] = channel.id;
    }

    if (!saveServerLogs()) {
      return message.reply("The log channels were created, but ZOMB could not save their configuration.");
    }

    return message.reply(
      "ZOMB logging channels have been set up successfully."
    );

  } catch (error) {
    console.error("[ZOMB LOG SETUP ERROR]", error);
    return message.reply(
      "ZOMB could not finish setting up the log channels. Check its permissions."
    );
  }
}

// ==========================================
// ZOMB SERVER OWNER PERMISSION BYPASS
// ==========================================

const isServerOwner =
  message.author.id === message.guild.ownerId;

const hasCommandPermission = permission =>
  isServerOwner || message.member.permissions.has(permission);
  
// ==========================================
// ZOMB AUTORESPONDER COMMAND
// ==========================================

if (
  command === "~autoresponder" ||
  command === "~ar" ||
  command === "~ars"
) {
  if (!hasCommandPermission(
    PermissionsBitField.Flags.ManageGuild
  )) {
    return message.reply("You need Manage Server permission to manage autoresponders.");
  }

  const action = (args[1] || "").toLowerCase();
  const guildId = message.guild.id;

  autoresponders[guildId] ||= {};

  
  // ADD AUTORESPONDER
  if (action === "add") {
    const rawInput = message.content
      .replace(/^~(?:autoresponder|ar|ars)\s+add\s+/i, "")
      .trim();

    const commaIndex = rawInput.indexOf(",");

    if (commaIndex === -1) {
      return message.reply(
        "Usage: `~ars add trigger, response __strict`"
      );
    }

    const trigger = rawInput
      .slice(0, commaIndex)
      .trim()
      .toLowerCase();

    let response = rawInput
      .slice(commaIndex + 1)
      .trim();

    const modeMatch = response.match(/__(strict|non-strict)\s*$/i);

    if (!modeMatch) {
      return message.reply(
        "Add `__strict` or `__non-strict` at the end of your message."
      );
    }

    const strict = modeMatch[1].toLowerCase() === "strict";

    response = response
      .slice(0, modeMatch.index)
      .trim();

    if (!trigger || !response) {
      return message.reply(
        "You must provide both a trigger and a response."
      );
    }

    if (autoresponders[guildId][trigger]) {
      return message.reply(
        "That autoresponder already exists. Remove it first."
      );
    }

    autoresponders[guildId][trigger] = {
      strict,
      response
    };

    if (!saveAutoresponders()) {
      delete autoresponders[guildId][trigger];
      return message.reply("Could not save the autoresponder.");
    }

   return originalMessageReply(
  `Autoresponder ${trigger} has been added. Mode: ${strict ? "Strict" : "Non-strict"}.`
);
  }


  // LIST AUTORESPONDERS
  if (action === "list") {
    const entries = Object.entries(autoresponders[guildId]);

    if (!entries.length) {
      return message.reply("There are no autoresponders registered.");
    }

    const description = entries.map(([trigger, data]) =>
      `**${trigger}** — ${data.strict ? "Strict" : "Non-strict"}\nResponse: ${data.response}`
    ).join("\n\n");

    return message.reply({
      embeds: [
        zombEmbed("AUTORESPONDERS", description)
      ]
    });
  }

  // VIEW AUTORESPONDER
  if (action === "view") {
    const triggerInput = (args[2] || "").toLowerCase();
    const trigger = triggerInput.replace(/__(strict|non-strict)$/, "");
    const data = autoresponders[guildId][trigger];

    if (!data) {
      return message.reply("That autoresponder does not exist.");
    }

    return message.reply({
      embeds: [
        zombEmbed(
          "AUTORESPONDER",
          `**Trigger:** ${trigger}\n**Mode:** ${data.strict ? "Strict" : "Non-strict"}\n**Response:** ${data.response}`
        )
      ]
    });
  }

  // RESET AUTORESPONDERS
  if (action === "reset") {
    autoresponders[guildId] = {};

    if (!saveAutoresponders()) {
      return message.reply("Could not save the reset.");
    }

    return message.reply("All autoresponders have been removed.");
  }

  return message.reply(
    "Usage: `~autoresponder add`, `remove`, `list`, `view`, or `reset`."
  );
}

// ==========================================
// ZOMB SERVER LOG STORAGE
// ==========================================



// ==========================================
// ZOMB AFK SYSTEM
// ==========================================

const afkGuildId = message.guild.id;
const afkUserId = message.author.id;

// SET AFK
if (command === "~afk" || command === "~a") {
  const reason = args.slice(1).join(" ") || "AFK";

  afkUsers[afkGuildId] ||= {};

  afkUsers[afkGuildId][afkUserId] = {
    reason,
    since: Date.now()
  };

  saveAfk();

  return message.reply(
    ` **You are now afk:** ${reason}`
  );
}

// CHECK MENTIONED AFK USERS
for (const mentionedUser of message.mentions.users.values()) {
  const afkData = afkUsers[afkGuildId]?.[mentionedUser.id];

  if (afkData) {
    const awayTime = Date.now() - afkData.since;

    const seconds = Math.floor(awayTime / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    let duration;

    if (days > 0) {
      duration = `${days} day(s), ${hours % 24} hour(s)`;
    } else if (hours > 0) {
      duration = `${hours} hour(s), ${minutes % 60} minute(s)`;
    } else if (minutes > 0) {
      duration = `${minutes} minute(s)`;
    } else {
      duration = `${seconds} second(s)`;
    }

    message.reply(
      `<@${mentionedUser.id}> is afk: ${afkData.reason}\nThey have been away for ${duration}.`
    );
  }
}

// AUTOMATICALLY REMOVE AFK WHEN USER RETURNS
const returningAfk = afkUsers[afkGuildId]?.[afkUserId];

if (returningAfk) {
  const awayTime = Date.now() - returningAfk.since;

  const seconds = Math.floor(awayTime / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  let duration;

  if (days > 0) {
    duration = `${days} day(s), ${hours % 24} hour(s)`;
  } else if (hours > 0) {
    duration = `${hours} hour(s), ${minutes % 60} minute(s)`;
  } else if (minutes > 0) {
    duration = `${minutes} minute(s)`;
  } else {
    duration = `${seconds} second(s)`;
  }

  delete afkUsers[afkGuildId][afkUserId];
  saveAfk();

  message.reply(
    ` **, ${message.author.username}!** You were away for **${duration}**.`
  );
}
// ==========================================
// ZOMB ROLE RESTORE COMMAND
// ==========================================

if (command === "~rolerestore") {
  const guildId = message.guild.id;

  if (!hasCommandPermission(
    PermissionsBitField.Flags.ManageRoles
  )) {
    return message.reply("You need Manage Roles permission.");
  }

  const botMember = await message.guild.members.fetchMe();

  if (!botMember.permissions.has(
    PermissionsBitField.Flags.ManageRoles
  )) {
    return message.reply("ZOMB needs Manage Roles permission.");
  }

  antiNukeData.roleRestore ||= {};
  antiNukeData.roleRestore[guildId] ||= {
    lastTargetId: null,
    users: {}
  };

  const restoreCache = antiNukeData.roleRestore[guildId];

  const mentionedUser = message.mentions.users.first();
  const suppliedId = args[1]?.replace(/[<@!>]/g, "");

  const targetId = mentionedUser?.id ||
    (suppliedId && /^\d{17,20}$/.test(suppliedId)
      ? suppliedId
      : restoreCache.lastTargetId);

  if (!targetId) {
    return message.reply("No saved role restoration records found.");
  }

  const targetMember = await message.guild.members
    .fetch(targetId)
    .catch(() => null);

  if (!targetMember) {
    return message.reply("That member is not in this server.");
  }

  const savedRoles = restoreCache.users[targetId] || [];

  if (savedRoles.length === 0) {
    return message.reply("No saved roles found for that member.");
  }

  const restored = [];
  const failed = [];

  for (const roleId of [...savedRoles]) {
    const role = await message.guild.roles
      .fetch(roleId)
      .catch(() => null);

    if (
      !role ||
      role.id === guildId ||
      role.managed ||
      !role.editable
    ) {
      failed.push(roleId);
      continue;
    }

    if (targetMember.roles.cache.has(roleId)) {
      restoreCache.users[targetId] =
        restoreCache.users[targetId].filter(id => id !== roleId);
      continue;
    }

    try {
      await targetMember.roles.add(
        role,
        `ZOMB role restoration by ${message.author.tag}`
      );

      restored.push(role);
      restoreCache.users[targetId] =
        restoreCache.users[targetId].filter(id => id !== roleId);
    } catch (error) {
      console.error("[ZOMB ROLE RESTORE ERROR]", error);
      failed.push(role.name);
    }
  }

  if (restoreCache.users[targetId]?.length === 0) {
    delete restoreCache.users[targetId];
  }

  if (
    !restoreCache.users[targetId] &&
    restoreCache.lastTargetId === targetId
  ) {
    restoreCache.lastTargetId = null;
  }

  saveAntiNukeData();

  return message.reply({
    embeds: [
      zombEmbed(
        "ZOMB ROLE RESTORE",
        `**Member:** ${targetMember}\n\n` +
        `**Roles restored:**\n${restored.map(role => `<@&${role.id}>`).join("\n") || "None"}\n\n` +
        `**Roles unavailable:**\n${failed.join(", ") || "None"}`,
        0x2B2D31
      )
    ]
  });
}
// ==========================================
// ZOMB ALIAS SYSTEM
// ==========================================

if (command === "~alias") {
  if (!hasCommandPermission(
  PermissionsBitField.Flags.ManageRoles
)) {
    return message.reply("You need Administrator permission to manage aliases.");
  }

  const action = (args[1] || "").toLowerCase();
  const guildId = message.guild.id;

  if (!aliases[guildId]) {
    aliases[guildId] = {};
  }

  // ADD ALIAS
  if (action === "add") {
    const aliasName = (args[2] || "")
      .toLowerCase()
      .replace(/^~/, "");

    const template = args.slice(3).join(" ").trim();

    if (!aliasName || !template) {
      return message.reply(
        "Usage: `~alias add alias command {0}`"
      );
    }

    if (aliasName === "alias") {
      return message.reply("You cannot use alias as an alias name.");
    }

    if (aliases[guildId][aliasName]) {
      return message.reply("That alias already exists. Remove it first.");
    }

    aliases[guildId][aliasName] = template.replace(/^~/, "");

    saveAliases();

    return message.reply(
      `Alias **~${aliasName}** has been created!\nCommand: \`~${aliases[guildId][aliasName]}\``
    );
  }

  // REMOVE ALIAS
  if (action === "remove") {
    const aliasName = (args[2] || "")
      .toLowerCase()
      .replace(/^~/, "");

    if (!aliases[guildId][aliasName]) {
      return message.reply("That alias doesn't exist.");
    }

    delete aliases[guildId][aliasName];
    saveAliases();

    return message.reply(`Alias **~${aliasName}** has been removed.`);
  }

  // LIST ALIASES
  if (action === "list") {
    const entries = Object.entries(aliases[guildId]);

    if (!entries.length) {
      return message.reply("There are no aliases registered.");
    }

    const embed = new EmbedBuilder()
      .setColor(0x2b2d31)
      .setTitle("ZOMB ALIASES")
      .setDescription(
        entries.map(([name, template]) =>
          `**~${name}** → \`~${template}\``
        ).join("\n")
      )
      .setFooter({ text: `Total aliases: ${entries.length}` });

    return message.reply({ embeds: [embed] });
  }

  return message.reply(
    "Usage: `~alias add`, `~alias remove`, or `~alias list`"
  );
}





  


// ==========================================
// ZOMB TICKET COMMANDS
// ==========================================

if (command === "~ticket") {
  const ticketAction = (args[1] || "").toLowerCase();
  const ticketGuildId = message.guild.id;

  if (!hasCommandPermission(
    PermissionsBitField.Flags.ManageChannels
  )) {
    return message.reply(
      "You need Manage Channels permission to manage the ticket system."
    );
  }

  // TICKET PANEL SETUP
  if (ticketAction === "setup") {
    const ticketEmbed = new EmbedBuilder()
      .setColor(0x2b2d31)
      .setTitle("ZOMB SUPPORT")
      .setDescription(
        "Need assistance? Click the button below to open a private support ticket.\n\nOur staff team will assist you as soon as possible."
      )
      .setFooter({ text: "ZOMB Ticket System" });

    const ticketButton = new ButtonBuilder()
      .setCustomId("zomb_ticket_create")
      .setLabel("Create Ticket")
      .setStyle(ButtonStyle.Primary);

    const ticketRow = new ActionRowBuilder()
      .addComponents(ticketButton);

    await message.channel.send({
      embeds: [ticketEmbed],
      components: [ticketRow]
    });

    return;
  }

  // TICKET ROLE SETTINGS
  if (ticketAction === "role") {
    const roleAction = (args[2] || "").toLowerCase();
    const role = message.mentions.roles.first();

    if (!ticketData[ticketGuildId]) {
      ticketData[ticketGuildId] = {
        staffRoles: []
      };
    }

    if (!Array.isArray(ticketData[ticketGuildId].staffRoles)) {
      ticketData[ticketGuildId].staffRoles = [];
    }

    if (!role) {
      return message.reply(
        "Usage: `~ticket role @role` or `~ticket role remove @role`"
      );
    }

    if (roleAction === "remove") {
      if (!ticketData[ticketGuildId].staffRoles.includes(role.id)) {
        return message.reply("That role does not have ticket access.");
      }

      const oldRoles = [...ticketData[ticketGuildId].staffRoles];

      ticketData[ticketGuildId].staffRoles =
        oldRoles.filter(id => id !== role.id);

      if (!saveTicketData()) {
        ticketData[ticketGuildId].staffRoles = oldRoles;
        return message.reply("Could not save the ticket role settings.");
      }

      return message.reply(
        `Removed ${role} from the ticket access roles.`
      );
    }

    if (roleAction) {
      return message.reply(
        "Usage: `~ticket role @role` or `~ticket role remove @role`"
      );
    }

    if (ticketData[ticketGuildId].staffRoles.includes(role.id)) {
      return message.reply("That role already has ticket access.");
    }

    ticketData[ticketGuildId].staffRoles.push(role.id);

    if (!saveTicketData()) {
      ticketData[ticketGuildId].staffRoles =
        ticketData[ticketGuildId].staffRoles.filter(id => id !== role.id);

      return message.reply("Could not save the ticket role settings.");
    }

    return message.reply(
      `${role} can now view and access ZOMB tickets.`
    );
  }

  return message.reply(
    "Ticket commands: `~ticket setup`, `~ticket role @role`, `~ticket role remove @role`"
  );
}




// ==========================================
// ZOMB ROLE COMMANDS
// ==========================================


if (
  command === "~r" ||
  command === "~role" ||
  command === "~ir" ||
  command === "~roleinfo" ||
  command === "~roles"
) {
  if (!message.guild) return;

  await message.guild.roles.fetch();

  // ==========================================
  // VIEW ALL SERVER ROLES
  // ==========================================

  if (command === "~roles") {
    await message.guild.members.fetch();

    const roles = message.guild.roles.cache
      .filter(role => role.id !== message.guild.id)
      .sort((a, b) => b.position - a.position);

    const description = roles.map(role => {
      const memberCount = message.guild.members.cache.filter(
        member => member.roles.cache.has(role.id)
      ).size;

      return `**${role.name}** [${memberCount} members]`;
    });

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Server: roles",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        description.join("\n") || "No roles found."
      )
      .setFooter({
        text: `Total roles: ${roles.size}`
      });

    return message.reply({ embeds: [embed] });
  }

  // ==========================================
  // ROLE PERMISSIONS
  // ==========================================

  if (!hasCommandPermission(
    PermissionsBitField.Flags.ManageRoles
  )) {
    return message.reply(
      "You need Manage Roles permission to use this command."
    );
  }

  const botMember = await message.guild.members.fetchMe();

  if (!botMember.permissions.has(
    PermissionsBitField.Flags.ManageRoles
  )) {
    return message.reply("ZOMB needs Manage Roles permission.");
  }

  const action = args[1]?.toLowerCase();

  // ==========================================
  // ROLE SEARCH
  // ==========================================

  const findRole = (input) => {
    if (!input) return null;

    const search = input.toLowerCase()
      .replace(/[‘’]/g, "'")
      .trim();

    const matches = message.guild.roles.cache.filter(role => {
      const name = role.name.toLowerCase()
        .replace(/[‘’]/g, "'")
        .trim();

      return role.id === input || name.includes(search);
    });

    if (matches.size !== 1) return null;

    return matches.first();
  };

  // ==========================================
  // CREATE ROLE
  // ==========================================

  if (action === "create") {
    const roleName = args.slice(2).join(" ").trim();

    if (!roleName) {
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: create",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Create a new server role.\n\n` +
          `**Usage**\n` +
          `\`\`\`text\n${prefix}r create <role name>\n\`\`\``
        );

      return message.reply({ embeds: [embed] });
    }

    try {
      const role = await message.guild.roles.create({
        name: roleName,
        reason: `Role created by ${message.author.tag}`
      });

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: create",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully created the ${role} role.\n\n` +
          `**Moderator:** ${message.author}`
        );

      return message.reply({ embeds: [embed] });
    } catch (error) {
      console.error("[ZOMB ROLE CREATE ERROR]", error);
      return message.reply("ZOMB could not create that role.");
    }
  }

  // ==========================================
  // CHANGE ROLE COLOR
  // ==========================================

  if (action === "color") {
    const colorNames = {
      red: "#ff0000",
      blue: "#0000ff",
      green: "#00ff00",
      yellow: "#ffff00",
      orange: "#ffa500",
      purple: "#800080",
      pink: "#ffc0cb",
      black: "#000000",
      white: "#ffffff",
      cyan: "#00ffff",
      gold: "#ffd700",
      gray: "#808080",
      grey: "#808080",
      aqua: "#00ffff",
      lime: "#00ff00"
    };

    const mentionedRole = message.mentions.roles.first();
    const colorValue = args[args.length - 1];

    const roleInput = mentionedRole
      ? mentionedRole.id
      : args.slice(2, -1).join(" ").trim();

    if (!roleInput || !colorValue) {
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: color",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Change a role's color.\n\n` +
          `**Usage**\n` +
          `\`\`\`text\n` +
          `${prefix}r color <role> <color>\n` +
          `${prefix}r color @VIP red\n` +
          `${prefix}r color @VIP #ff0000\n` +
          `\`\`\``
        );

      return message.reply({ embeds: [embed] });
    }

    const role = findRole(roleInput);

    if (!role) {
      return message.reply("I couldn't find one matching role.");
    }

    if (
      role.managed ||
      (
        message.author.id !== ZOMB_OWNER_ID &&
        message.author.id !== message.guild.ownerId &&
        role.position >= message.member.roles.highest.position
      ) ||
      role.position >= botMember.roles.highest.position
    ) {
      return message.reply("You cannot manage that role.");
    }

    const color = colorNames[colorValue.toLowerCase()] || colorValue;

    if (!/^#?[0-9a-fA-F]{6}$/.test(color)) {
      return message.reply("Please provide a valid color name or hex code.");
    }

    try {
      await role.setColor(color);

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: color",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully changed **${role.name}**'s color.\n\n` +
          `**New Color:** ${color}`
        );

      return message.reply({ embeds: [embed] });
    } catch (error) {
      console.error("[ZOMB ROLE COLOR ERROR]", error);
      return message.reply("ZOMB could not change that role's color.");
    }
  }

  // ==========================================
  // ROLE ICON
  // ==========================================

  if (action === "icon") {
    const mentionedRole = message.mentions.roles.first();
    const emojiInput = args[args.length - 1];

    const roleInput = mentionedRole
      ? mentionedRole.id
      : args.slice(2, -1).join(" ").trim();

    if (!roleInput || !emojiInput) {
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: icon",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Change a role's icon using a server emoji.\n\n` +
          `**Usage**\n` +
          `\`\`\`text\n${prefix}r icon <role> <server emoji>\n\`\`\``
        );

      return message.reply({ embeds: [embed] });
    }

    const role = findRole(roleInput);

    if (!role) {
      return message.reply("I couldn't find that role.");
    }

    if (
      role.managed ||
      (
        message.author.id !== ZOMB_OWNER_ID &&
        message.author.id !== message.guild.ownerId &&
        role.position >= message.member.roles.highest.position
      ) ||
      role.position >= botMember.roles.highest.position
    ) {
      return message.reply("You cannot manage that role.");
    }

    const emojiId = emojiInput.match(/\d{17,20}/)?.[0];
    const emojiName = emojiInput.match(/^:([^:]+):$/)?.[1];

    const emoji = message.guild.emojis.cache.find(e =>
      (emojiId && e.id === emojiId) ||
      (emojiName && e.name === emojiName)
    );

    if (!emoji) {
      return message.reply("Please use a custom emoji from this server.");
    }

    try {
      await role.setIcon(
        emoji.imageURL({ extension: "png", size: 256 })
      );

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: icon",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully changed the icon for **${role.name}**.`
        );

      return message.reply({ embeds: [embed] });
    } catch (error) {
      console.error("[ZOMB] Role icon error:", error);

      return message.reply(
        "I couldn't set that role icon. Make sure this server supports role icons."
      );
    }
  }

  // ==========================================
  // DELETE ROLE
  // ==========================================

  if (action === "delete") {
    const mentionedRole = message.mentions.roles.first();

    const roleInput = mentionedRole
      ? mentionedRole.id
      : args.slice(2).join(" ").trim();

    if (!roleInput) {
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: delete",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Delete a server role.\n\n` +
          `**Usage**\n` +
          `\`\`\`text\n${prefix}r delete <role>\n\`\`\``
        );

      return message.reply({ embeds: [embed] });
    }

    const role = findRole(roleInput);

    if (!role) {
      return message.reply("I couldn't find that role.");
    }

    if (
      role.managed ||
      (
        message.author.id !== ZOMB_OWNER_ID &&
        message.author.id !== message.guild.ownerId &&
        role.position >= message.member.roles.highest.position
      ) ||
      role.position >= botMember.roles.highest.position
    ) {
      return message.reply("You cannot delete that role.");
    }

    const roleName = role.name;

    try {
      await role.delete(`Deleted by ${message.author.tag}`);

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: delete",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully deleted the **${roleName}** role.\n\n` +
          `**Moderator:** ${message.author}`
        );

      return message.reply({ embeds: [embed] });
    } catch (error) {
      console.error("[ZOMB ROLE DELETE ERROR]", error);
      return message.reply("ZOMB could not delete that role.");
    }
  }

  // ==========================================
  // ROLE INFO / MEMBER LIST
  // ==========================================

  if (command === "~ir" || command === "~roleinfo") {
    const roleInput =
      message.mentions.roles.first()?.id ||
      args.slice(1).join(" ").trim();

    const role = findRole(roleInput);

    if (!role) {
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Role management: info",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `View members who have a specific role.\n\n` +
          `**Usage**\n` +
          `\`\`\`text\n${prefix}roleinfo <role>\n${prefix}ir <role>\n\`\`\``
        );

      return message.reply({ embeds: [embed] });
    }

    await message.guild.members.fetch();

    const members = role.members.map(member => member.user.tag);

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Role management: info",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `**Role:** ${role.name}\n\n` +
        (
          members.length
            ? members.map((name, i) => `**${i + 1}.** ${name}`).join("\n")
            : "Nobody currently has this role."
        )
      )
      .setFooter({
        text: `Total members: ${members.length}`
      });

    return message.reply({ embeds: [embed] });
  }

  // ==========================================
  // ROLE TOGGLE / MEMBER SEARCH
  // ==========================================

  let targetMember = null;
  let roleInput = "";

  const mentionedMember = message.mentions.members.first();

  if (mentionedMember) {
    targetMember = mentionedMember;

    roleInput = message.mentions.roles.first()?.id ||
      args.slice(2).join(" ").trim();
  } else {
    await message.guild.members.fetch();

    const normalizeName = name =>
      name.toLowerCase().trim();

    for (let i = args.length - 1; i >= 2; i--) {
      const memberName = args.slice(1, i).join(" ");
      const remainingRole = args.slice(i).join(" ");

      if (!remainingRole) continue;

      const searchName = normalizeName(memberName);

      const exactMatches = message.guild.members.cache.filter(member =>
        [
          member.displayName,
          member.user.username,
          member.user.globalName,
          member.user.tag
        ].filter(Boolean).some(name =>
          normalizeName(name) === searchName
        )
      );

      const partialMatches = message.guild.members.cache.filter(member =>
        [
          member.displayName,
          member.user.username,
          member.user.globalName,
          member.user.tag
        ].filter(Boolean).some(name =>
          normalizeName(name).includes(searchName)
        )
      );

      const matches = exactMatches.size > 0
        ? exactMatches
        : partialMatches;

      if (matches.size === 1) {
        targetMember = matches.first();
        roleInput = remainingRole;
        break;
      }

      if (matches.size > 1) {
        return message.reply(
          `Multiple members match "${memberName}". Please use a mention.`
        );
      }
    }
  }

  if (!targetMember || !roleInput) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Role management: role",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Add or remove one or more roles from a member.\n\n` +
        `Multiple roles must be separated by commas.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}r <member> <roles>\n` +
        `${prefix}r @member @pic, @vip\n` +
        `\`\`\``
      );

    return message.reply({ embeds: [embed] });
  }

  const role = findRole(roleInput);

  if (!role) {
    return message.reply("I couldn't find that role in this server.");
  }

  if (
    role.id === message.guild.id ||
    role.managed ||
    (
      message.author.id !== ZOMB_OWNER_ID &&
      message.author.id !== message.guild.ownerId &&
      role.position >= message.member.roles.highest.position
    ) ||
    role.position >= botMember.roles.highest.position
  ) {
    return message.reply("You cannot manage that role.");
  }

  if (targetMember.roles.cache.has(role.id)) {
    const guildVouchRoles =
      antiNukeData.vouchRoles?.[message.guild.id] || {};

    const wasVouched = Object.entries(guildVouchRoles).some(
      ([voucherId, voucherTypes]) =>
        ["staff", "admin"].some(type =>
          voucherTypes?.[type]?.[targetMember.id] === role.id
        )
    );

    if (wasVouched) {
      return message.reply(
        "You cannot remove a role given through the vouch system."
      );
    }

    await targetMember.roles.remove(role);

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Role management: role",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Successfully removed ${role} from ${targetMember}.\n\n` +
        `**Moderator:** ${message.author}`
      );

    return message.reply({ embeds: [embed] });
  }

  await targetMember.roles.add(role);

  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Role management: role",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      `Successfully added ${role} to ${targetMember}.\n\n` +
      `**Moderator:** ${message.author}`
    );

  return message.reply({ embeds: [embed] });
}


// ==========================================
// ZOMB INROLE COMMAND
// ==========================================


if (command === "~inrole") {
  const roleInput =
    message.mentions.roles.first()?.id ||
    args.slice(1).join(" ").trim();

  if (!roleInput) {
    return message.reply("Usage: `~inrole Role Name`");
  }

  await message.guild.roles.fetch();

  const roleSearch = roleInput
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .trim();

  const matches = message.guild.roles.cache.filter(r => {
    const name = r.name
      .toLowerCase()
      .replace(/[‘’]/g, "'")
      .trim();

    return r.id === roleInput || name.includes(roleSearch);
  });

  if (matches.size === 0) {
    return message.reply("I couldn't find that role in this server.");
  }

  if (matches.size > 1) {
    return message.reply(
      `Multiple roles match "${roleInput}": ${matches.map(r => r.name).join(", ")}`
    );
  }

  const role = matches.first();

  await message.guild.members.fetch();

  const members = role.members.map(member => member.user.tag);

  const embed = new EmbedBuilder()
    .setColor(role.color || 0x2b2d31)
    .setTitle(`MEMBERS IN ${role.name}`)
    .setDescription(
      members.length
        ? members.map((name, i) => `**${i + 1}.** ${name}`).join("\n")
        : "Nobody currently has this role."
    )
    .setFooter({ text: `Total members: ${members.length}` });

  return message.reply({ embeds: [embed] });
}
// ==========================================
// ZOMB SNIPE COMMANDS
// ==========================================


if (command === "~snipe" || command === "~s" || command === "~cs") {

  // CLEAR ALL SERVER SNIPES
  if (
    (command === "~snipe" && args[1]?.toLowerCase() === "clear" && args[2]?.toLowerCase() === "all") ||
    (command === "~cs" && args[1]?.toLowerCase() === "all")
  ) {
   if (!hasCommandPermission(
  PermissionsBitField.Flags.ManageMessages
)) {
      return message.reply("❌ You need Administrator permission to clear all server snipes.");
    }

    let cleared = 0;

    message.guild.channels.cache.forEach(channel => {
      if (snipeCache.has(channel.id)) {
        snipeCache.delete(channel.id);
        cleared++;
      }
    });

    return message.reply(`✅ Cleared snipe history from ${cleared} server channels.`);
  }

  // CLEAR CURRENT CHANNEL
  if (
    (command === "~snipe" && args[1]?.toLowerCase() === "clear") ||
    command === "~cs"
  ) {
    const deleted = snipeCache.get(message.channel.id) || [];
    const count = deleted.length;

    snipeCache.delete(message.channel.id);

    return message.reply(`✅ Cleared ${count} saved snipes in this channel.`);
  }

  // DISPLAY SNIPE
  const requested = Number(args[1] || 1);

  if (!Number.isInteger(requested) || requested < 1 || requested > SNIPE_LIMIT) {
    return message.reply(
      `Choose a snipe number from 1 to ${SNIPE_LIMIT}. Usage: \`~snipe [number]\``
    );
  }

  const deletedMessages = snipeCache.get(message.channel.id) || [];
  const sniped = deletedMessages[requested - 1];

  if (!sniped) {
    return message.reply(
      `There isn't a deleted message #${requested} saved in this channel.`
    );
  }

  const embed = zombEmbed(
    `SNIPE ${requested}`,
    `**Author:** <@${sniped.authorId}> (${sniped.author})\n` +
    `**Deleted:** <t:${Math.floor(sniped.deletedAt / 1000)}:R>\n\n` +
    `**Message:**\n${sniped.content.slice(0, 3000)}`,
    0x5865F2
  );

  const imageUrl = sniped.attachments.find(url =>
    /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(url)
  );

  if (imageUrl) embed.setImage(imageUrl);

  if (sniped.attachments.length) {
    const attachmentText = sniped.attachments
      .map((url, index) => `[Attachment ${index + 1}](${url})`)
      .join("\n");

    embed.addFields({
      name: "Attachments",
      value: attachmentText.slice(0, 1000)
    });
  }

  return message.reply({ embeds: [embed] });
}

  if (command === "~tictactoe" || command === "~ttt") {
    console.log("[ZOMB COMMAND]", message.content);
  console.log("ZOMB DETECTED TIC TAC TOE COMMAND");
}




 // ==========================================
 // ZOMB INTERACTIVE HELP MENU
 // ==========================================

if (command === "~help") {
  const p = prefix;

  const menu = new StringSelectMenuBuilder()
    .setCustomId("zomb_help_menu")
    .setPlaceholder("Select a command category")
   
.addOptions(
  { label: "General (3)", value: "general", description: "General bot commands" },
  { label: "Moderation (19)", value: "moderation", description: "Moderation commands" },
  { label: "Role Management (10)", value: "roles", description: "Manage server roles" },
  { label: "Fun (7)", value: "fun", description: "Games and entertainment" },
  { label: "Vouch System (6)", value: "vouch", description: "Staff and admin vouches" },
  { label: "Security (9)", value: "security", description: "Anti-Nuke commands" },
  { label: "Whitelist (6)", value: "whitelist", description: "Authorized members and servers" },
  { label: "Autoresponder (6)", value: "autoresponder", description: "Automatic responses" },
  { label: "Aliases (3)", value: "aliases", description: "Command shortcuts" },
  { label: "AFK (2)", value: "afk", description: "AFK commands" },
  { label: "Statistics (5)", value: "statistics", description: "Server statistics" },
  { label: "Logging (1)", value: "logging", description: "Logging commands" }
);


  const helpEmbed = zombEmbed(
    "COMMAND CENTER",
    `Welcome to **ZOMB**.\n\n` +
    `**Prefix:** \`${p}\`\n` +
    `**Slash Commands:** \`/ping\`\n\n` +
    `Select a category below to browse commands.`,
    0x00CFFF
  );

  return message.reply({
    embeds: [helpEmbed],
    components: [
      new ActionRowBuilder().addComponents(menu)
    ]
  });
}




// ==========================================
// TIC TAC TOE COMMAND
// ==========================================

if (command === "~tictactoe" || command === "~ttt") {
  const opponent = message.mentions.users.first();

  if (!opponent) {
    return message.reply("Usage: `~tictactoe @user`");
  }

  if (
    opponent.bot ||
    opponent.id === message.author.id
  ) {
    return message.reply("Choose another human member to play against.");
  }

  const gameId =
    `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  const game = {
    players: {
      X: message.author.id,
      O: opponent.id
    },
    board: Array(9).fill(null),
    turn: "X",
    finished: false
  };

  ticTacToeGames.set(gameId, game);

  setTimeout(() => {
    ticTacToeGames.delete(gameId);
  }, 10 * 60 * 1000);

  return message.reply({
    content:
      `**ZOMB TIC TAC TOE**\n\n` +
      `❌ X: ${message.author}\n` +
      `⭕ O: ${opponent}\n\n` +
      `**Turn:** ${message.author} (X)`,
    components: buildTicTacToeRows(gameId, game)
  });
}


  // ==========================================
  // ZOMB LOCK / UNLOCK COMMANDS
  // ==========================================

  if (
  command === "~lock" ||
  command === "~l" ||
  command === "~unlock" ||
  command === "~ul"
) {
  if (!hasCommandPermission(
    PermissionsBitField.Flags.ManageChannels
  )) {
    return message.reply(
      "You need Manage Channels permission to use this command."
    );
  }

  const botMember = await message.guild.members.fetchMe();

  if (!botMember.permissions.has(
    PermissionsBitField.Flags.ManageChannels
  )) {
    return message.reply(
      "ZOMB needs Manage Channels permission to lock and unlock channels."
    );
  }

  const channel = message.channel;

  if (!channel.permissionOverwrites) {
    return message.reply(
      "This channel cannot be locked or unlocked."
    );
  }

  const everyoneRole = message.guild.roles.everyone;
  const isLock = command === "~lock" || command === "~l";

  try {
    if (isLock) {
      await channel.permissionOverwrites.edit(everyoneRole, {
        SendMessages: false,
        SendMessagesInThreads: false
      });

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Moderation: lock",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully locked ${channel}.\n\n` +
          `Members can no longer send messages in this channel.`
        );

      return message.reply({ embeds: [embed] });
    }

    await channel.permissionOverwrites.edit(everyoneRole, {
      SendMessages: null,
      SendMessagesInThreads: null
    });

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: unlock",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Successfully unlocked ${channel}.\n\n` +
        `Members can send messages in this channel again.`
      );

    return message.reply({ embeds: [embed] });

  } catch (error) {
    console.error("[ZOMB LOCK ERROR]", error);

    return message.reply(
      "ZOMB could not change this channel's permissions."
    );
  }
}
if (command === "~slowmode") {
  if (!message.guild) return;

  if (!hasCommandPermission(
    PermissionsBitField.Flags.ManageChannels
  )) {
    return message.reply(
      "You need Manage Channels permission to use this command."
    );
  }

  const botMember = await message.guild.members.fetchMe();

  if (!botMember.permissions.has(
    PermissionsBitField.Flags.ManageChannels
  )) {
    return message.reply(
      "ZOMB needs Manage Channels permission."
    );
  }

  const input = args[1]?.toLowerCase();

  if (!input) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: slowmode",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Set a message cooldown for this channel.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}slowmode <duration>\n` +
        `${prefix}slowmode off\n` +
        `\`\`\`\n` +
        `**Examples**\n` +
        `\`${prefix}slowmode 5\`\n` +
        `\`${prefix}slowmode 10m\`\n` +
        `\`${prefix}slowmode off\`\n\n` +
        `**Maximum:** 6 hours`
      );

    return message.reply({ embeds: [embed] });
  }

  let seconds = 0;

  if (input !== "off") {
    const duration = parseDuration(input);

    if (!duration || duration < 1000 || duration > 21600000) {
      return message.reply(
        "Invalid duration. Use seconds, minutes, or hours. Minimum: 1 second. Maximum: 6 hours."
      );
    }

    seconds = Math.floor(duration / 1000);

    if (seconds < 1 || seconds > 21600) {
      return message.reply("Slowmode must be between 1 second and 6 hours.");
    }
  }

  try {
    await message.channel.setRateLimitPerUser(
      seconds,
      `Slowmode changed by ${message.author.tag}`
    );

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: slowmode",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        input === "off"
          ? `Slowmode has been disabled in ${message.channel}.`
          : `Slowmode set to **${seconds} seconds** in ${message.channel}.`
      );

    return message.reply({ embeds: [embed] });

  } catch (error) {
    console.error("[ZOMB SLOWMODE ERROR]", error);
    return message.reply("ZOMB could not change this channel's slowmode.");
  }
}
// ==========================================
// ZOMB MESSAGE CLEAR / PURGE COMMANDS
// ==========================================

if (
  command === "~bc" ||
  command === "~c" ||
  command === "~purge" ||
  command === "~clear"
) {
  if (!hasCommandPermission(
    PermissionsBitField.Flags.ManageMessages
  )) {
    return message.reply(
      "You need Manage Messages permission to use this command."
    );
  }

  const botMember = await message.guild.members.fetchMe();

  if (!botMember.permissions.has(
    PermissionsBitField.Flags.ManageMessages
  )) {
    return message.reply(
      "ZOMB needs Manage Messages permission."
    );
  }

  try {

    // BOT CLEANER: AUTOMATICALLY DELETE BOT MESSAGES
    if (command === "~bc") {
      let deletedCount = 0;
      let lastMessageId;

      while (true) {
        const options = { limit: 100 };

        if (lastMessageId) {
          options.before = lastMessageId;
        }

        const messages = await message.channel.messages.fetch(options);

        if (messages.size === 0) break;

        lastMessageId = messages.last().id;

        const botMessages = messages.filter(
          msg =>
            (
              msg.author.bot ||
              msg.content.trim().startsWith(prefix)
            ) &&
            msg.id !== message.id
        );

        if (botMessages.size > 0) {
          const deleted = await message.channel.bulkDelete(
            botMessages,
            true
          );

          deletedCount += deleted.size;
        }

        if (messages.size < 100) break;
      }

      await message.delete().catch(() => {});

      const confirmation = await message.channel.send(
        `Successfully cleared **${deletedCount} bot messages**.`
      );

      setTimeout(() => {
        confirmation.delete().catch(() => {});
      }, 5000);

      return;
    }

    // NORMAL NUMBER-BASED PURGE
    const amount = Number(args[1]);

    if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Moderation: purge",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Delete messages from this channel.\n\n` +
          `**Usage**\n` +
          `\`\`\`text\n` +
          `${prefix}c <amount>\n` +
          `${prefix}purge <amount>\n` +
          `${prefix}clear <amount>\n` +
          `${prefix}bc\n` +
          `\`\`\`\n` +
          `**Amount:** 1–100 messages\n` +
          `**Aliases:** bc, c, purge, clear`
        );

      return message.reply({ embeds: [embed] });
    }

    const deleted = await message.channel.bulkDelete(amount + 1, true);
    const cleared = Math.max(deleted.size - 1, 0);

    const confirmation = await message.channel.send(
      `Successfully cleared **${cleared} messages**.`
    );

    setTimeout(() => {
      confirmation.delete().catch(() => {});
    }, 5000);

  } catch (error) {
    console.error("[ZOMB PURGE ERROR]", error);
    return message.reply("I couldn't clear those messages.");
  }

  return;
}


// ==========================================
// MODERATION TARGET HELPER
// ==========================================

const moderationTargetId =
  message.mentions.users.first()?.id ||
  args[1]?.replace(/[<@!>]/g, "");

const validModerationTarget =
  /^\d{17,20}$/.test(moderationTargetId || "");

// ==========================================
// BAN / HARDBAN / FOREVERBAN
// ==========================================


if (
  command === "~ban" ||
  command === "~hardban" ||
  command === "~foreverban" ||
  command === "~hb" ||
  command === "~softban"
) {
  if (!message.guild) return;

  if (
    !hasCommandPermission(
      PermissionsBitField.Flags.BanMembers
    )
  ) {
    return message.reply("You need the Ban Members permission.");
  }

  const botMember = message.guild.members.me;

  if (
    !botMember?.permissions.has(
      PermissionsBitField.Flags.BanMembers
    )
  ) {
    return message.reply("ZOMB needs the Ban Members permission.");
  }

  const isSoftBan = command === "~softban";

  const hardBan =
    command === "~hardban" ||
    command === "~foreverban" ||
    command === "~hb" ||
    isSoftBan;

  if (!validModerationTarget) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: isSoftBan
          ? "Moderation: softban"
          : "Moderation: ban",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `${isSoftBan
          ? "Temporarily ban and unban a member to remove their recent messages."
          : "Ban a member from this server."}\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}${isSoftBan ? "softban" : "ban"} <member>\n` +
        `${prefix}${isSoftBan ? "softban" : "ban"} <user ID>\n` +
        `\`\`\`` +
        (isSoftBan
          ? ""
          : `\n**Aliases:** hardban, foreverban, hb`)
      );

    return message.reply({ embeds: [embed] });
  }

  if (moderationTargetId === message.guild.ownerId) {
    return message.reply("The server owner cannot be banned.");
  }

  if (moderationTargetId === message.author.id) {
    return message.reply("You cannot ban yourself.");
  }

  const targetMember = await message.guild.members
    .fetch(moderationTargetId)
    .catch(() => null);

  if (
    targetMember &&
    message.author.id !== message.guild.ownerId &&
    targetMember.roles.highest.position >=
      message.member.roles.highest.position
  ) {
    return message.reply(
      "You cannot ban someone with an equal or higher role."
    );
  }

  if (
    targetMember &&
    !targetMember.bannable
  ) {
    return message.reply(
      "ZOMB cannot ban that member. Check role hierarchy."
    );
  }

  const targetUser = await client.users
    .fetch(moderationTargetId)
    .catch(() => null);

  if (!targetUser) {
    return message.reply(
      "ZOMB could not find that Discord user."
    );
  }

  const reason =
    args.slice(2).join(" ") ||
    `Action by ${message.author.tag}`;

  try {
    await message.guild.members.ban(moderationTargetId, {
      reason: `ZOMB ${command}: ${reason}`,
      deleteMessageSeconds: hardBan ? 604800 : 0
    });

    if (isSoftBan) {
      await message.guild.members.unban(
        moderationTargetId,
        `ZOMB softban completed: ${reason}`
      );
    }

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: isSoftBan
          ? "Moderation: softban"
          : hardBan
            ? "Moderation: hardban"
            : "Moderation: ban",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Successfully ${isSoftBan ? "softbanned" : "banned"} **${targetUser.tag}**.\n\n` +
        `**User ID:** ${moderationTargetId}\n` +
        `**Moderator:** ${message.author}\n` +
        `**Reason:** ${reason}` +
        (isSoftBan
          ? "\n**Status:** Unbanned and allowed to rejoin."
          : "")
      );

    return message.reply({ embeds: [embed] });

  } catch (error) {
    console.error("[ZOMB BAN ERROR]", error);

    return message.reply(
      isSoftBan
        ? "ZOMB could not complete the softban. Check its permissions."
        : "ZOMB could not ban that user. Check its permissions."
    );
  }
}


// ==========================================
// UNBAN
// ==========================================

if (command === "~unban") {
  if (!message.guild) return;

  const isBotOwner =
    message.author.id === "1573934668980428947";

  const isServerOwner =
    message.guild.ownerId === message.author.id;

  if (
    !isBotOwner &&
    !isServerOwner &&
    !hasCommandPermission(
      PermissionsBitField.Flags.BanMembers
    )
  ) {
    return message.reply(
      "You need the Ban Members permission."
    );
  }

  const userId = args[1]?.replace(/[<@!>]/g, "");

  if (!/^\d{17,20}$/.test(userId || "")) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: unban",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Remove a user's ban from this server.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n~unban <user ID>\n\`\`\``
      );

    return message.reply({ embeds: [embed] });
  }

  try {
    await message.guild.members.unban(
      userId,
      `Unbanned by ${message.author.tag}`
    );

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: unban",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Successfully unbanned **${userId}**.\n\n` +
        `**Moderator:** ${message.author}`
      );

    return message.reply({ embeds: [embed] });
  } catch (error) {
    console.error("[ZOMB UNBAN ERROR]", error);

    return message.reply(
      "Could not unban that user. Check the ID and ZOMB's permissions."
    );
  }
}


// ==========================================
// KICK
// ==========================================

if (command === "~kick") {
  if (
    !hasCommandPermission(
      PermissionsBitField.Flags.KickMembers
    )
  ) {
    return message.reply("You need the Kick Members permission.");
  }

  
if (!validModerationTarget) {
  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Moderation: kick",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      `Remove a member from this server.\n\n` +
      `**Usage**\n` +
      `\`\`\`text\n` +
      `${prefix}kick <member>\n` +
      `${prefix}kick <user ID>\n` +
      `\`\`\``
    );

  return message.reply({ embeds: [embed] });
}


  const target = await message.guild.members
    .fetch(moderationTargetId)
    .catch(() => null);

  if (!target) {
    return message.reply("That member is not in this server.");
  }

  if (
    message.author.id !== message.guild.ownerId &&
    target.roles.highest.position >= message.member.roles.highest.position
  ) {
    return message.reply("You cannot kick someone with an equal or higher role.");
  }

  if (!target.kickable) {
    return message.reply("ZOMB cannot kick that member. Check its permissions and role hierarchy.");
  }

  const reason = args.slice(2).join(" ") || "No reason provided.";

  try {
    await target.kick(
      `ZOMB kick by ${message.author.tag}: ${reason}`
    );

    
const embed = new EmbedBuilder()
  .setColor(0x2B2D31)
  .setAuthor({
    name: "Moderation: kick",
    iconURL: client.user.displayAvatarURL()
  })
  .setDescription(
    `Successfully kicked **${target.user.tag}**.\n\n` +
    `**Moderator:** ${message.author}\n` +
    `**Reason:** ${reason}`
  );

return message.reply({ embeds: [embed] });

  } catch (error) {
    console.error("[ZOMB KICK ERROR]", error);
    return message.reply("ZOMB could not kick that member.");
  }
}

// ==========================================
// MUTE / TIMEOUT
// ==========================================

if (command === "~mute" || command === "~timeout") {
  if (
    !hasCommandPermission(
      PermissionsBitField.Flags.ModerateMembers
    )
  ) {
    return message.reply("You need the Moderate Members permission.");
  }

  if (!validModerationTarget) {
  const embed = new EmbedBuilder()
    .setColor(0x2B2D31)
    .setAuthor({
      name: "Moderation: timeout",
      iconURL: client.user.displayAvatarURL()
    })
    .setDescription(
      `Temporarily prevent a member from sending messages or speaking.\n\n` +
      `**Usage**\n` +
      `\`\`\`text\n` +
      `${prefix}mute <member> [duration]\n` +
      `${prefix}timeout <member> <duration>\n` +
      `\`\`\`\n` +
      `**Examples**\n` +
      `\`${prefix}mute @user\`\n` +
      `\`${prefix}timeout @user 30m\`\n\n` +
      `**Maximum Duration:** 28 days`
    );

  return message.reply({ embeds: [embed] });
}

  const target = await message.guild.members
    .fetch(moderationTargetId)
    .catch(() => null);

  if (!target) {
    return message.reply("That member is not in this server.");
  }

  if (
    message.author.id !== message.guild.ownerId &&
    target.roles.highest.position >= message.member.roles.highest.position
  ) {
    return message.reply("You cannot timeout someone with an equal or higher role.");
  }

  const durationText =
    command === "~mute" && !parseDuration(args[2])
      ? "10m"
      : args[2];

  const duration = parseDuration(durationText);

  if (!duration) {
    return message.reply(
      "Invalid duration. Use seconds, minutes, hours, or days, such as `30s`, `10m`, `2h`, or `1d`. Maximum: 28 days."
    );
  }

  if (!target.moderatable) {
    return message.reply("ZOMB cannot timeout that member. Check its permissions and role hierarchy.");
  }

  const reasonStart =
    command === "~mute" && durationText === "10m" && !parseDuration(args[2])
      ? 2
      : 3;

  const reason =
    args.slice(reasonStart).join(" ") || "No reason provided.";

  try {
    await target.timeout(
      duration,
      `ZOMB ${command}: ${reason}`
    );

    const embed = new EmbedBuilder()
  .setColor(0x2B2D31)
  .setAuthor({
    name: "Moderation: timeout",
    iconURL: client.user.displayAvatarURL()
  })
  .setDescription(
    `Successfully timed out **${target.user.tag}**.\n\n` +
    `**Duration:** ${durationText}\n` +
    `**Moderator:** ${message.author}\n` +
    `**Reason:** ${reason}`
  );

return message.reply({ embeds: [embed] });
  } catch (error) {
    console.error("[ZOMB TIMEOUT ERROR]", error);
    return message.reply("ZOMB could not timeout that member.");
  }
}

// ==========================================
// UNMUTE
// ==========================================


if (command === "~unmute") {
  if (
    !hasCommandPermission(
      PermissionsBitField.Flags.ModerateMembers
    )
  ) {
    return message.reply("You need the Moderate Members permission.");
  }

  if (!validModerationTarget) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: unmute",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Remove a member's active timeout.\n\n` +
        `**Usage**\n` +
        `\`\`\`text\n` +
        `${prefix}unmute <member>\n` +
        `${prefix}unmute <user ID>\n` +
        `\`\`\``
      );

    return message.reply({ embeds: [embed] });
  }

  const target = await message.guild.members
    .fetch(moderationTargetId)
    .catch(() => null);

  if (!target) {
    return message.reply("That member is not in this server.");
  }

  if (target.id === message.author.id) {
    return message.reply("You cannot unmute yourself.");
  }

  if (
    target.id !== message.guild.ownerId &&
    target.roles.highest.position >=
      message.member.roles.highest.position &&
    message.author.id !== message.guild.ownerId
  ) {
    return message.reply(
      "You cannot unmute a member with an equal or higher role."
    );
  }

  if (!target.moderatable) {
    return message.reply("ZOMB cannot remove that member's timeout.");
  }

  try {
    await target.timeout(
      null,
      `Timeout removed by ${message.author.tag}`
    );

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: unmute",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Successfully removed the timeout from **${target.user.tag}**.\n\n` +
        `**Moderator:** ${message.author}`
      );

    return message.reply({ embeds: [embed] });
  } catch (error) {
    console.error("[ZOMB UNMUTE ERROR]", error);
    return message.reply("ZOMB could not remove that timeout.");
  }
}



// ==========================================
// JAIL SETUP / JAIL / UNJAIL
// ==========================================


if (command === "~jail" || command === "~unjail") {
  if (!message.guild) return;

  if (
    !hasCommandPermission(
      PermissionsBitField.Flags.ManageRoles
    )
  ) {
    return message.reply("You need the Manage Roles permission.");
  }

  const guildId = message.guild.id;
  const botMember = message.guild.members.me;

  if (
    !botMember?.permissions.has(
      PermissionsBitField.Flags.ManageRoles
    ) ||
    !botMember.permissions.has(
      PermissionsBitField.Flags.ManageChannels
    )
  ) {
    return message.reply(
      "ZOMB needs Manage Roles and Manage Channels permissions."
    );
  }

  // ==========================================
  // JAIL SETUP
  // ==========================================

  if (
    command === "~jail" &&
    args[1]?.toLowerCase() === "setup"
  ) {
    const jailRole = message.mentions.roles.first();

    if (!jailRole) {
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Moderation: jail setup",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Configure the jail role and private jail channel.\n\n` +
          `**Usage**\n` +
          `\`\`\`text\n${prefix}jail setup @JailRole\n\`\`\``
        );

      return message.reply({ embeds: [embed] });
    }

    if (
      jailRole.managed ||
      (
        message.author.id !== ZOMB_OWNER_ID &&
        message.author.id !== message.guild.ownerId &&
        jailRole.position >= message.member.roles.highest.position
      ) ||
      jailRole.position >= botMember.roles.highest.position ||
      !jailRole.editable
    ) {
      return message.reply(
        "That jail role must be below ZOMB's highest role and your highest role."
      );
    }

    try {
      let jailChannel = null;

      const savedChannelId =
        antiNukeData.jailChannels[guildId];

      if (savedChannelId) {
        jailChannel = await message.guild.channels
          .fetch(savedChannelId)
          .catch(() => null);
      }

      if (!jailChannel) {
        jailChannel = await message.guild.channels.create({
          name: "jail",
          type: 0,
          reason: "ZOMB jail system setup",
          permissionOverwrites: [
            {
              id: message.guild.roles.everyone.id,
              deny: [
                PermissionsBitField.Flags.ViewChannel
              ]
            },
            {
              id: jailRole.id,
              allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages,
                PermissionsBitField.Flags.ReadMessageHistory
              ]
            },
            {
              id: botMember.id,
              allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages,
                PermissionsBitField.Flags.ReadMessageHistory,
                PermissionsBitField.Flags.ManageChannels
              ]
            }
          ]
        });
      }

      await jailChannel.permissionOverwrites.edit(jailRole.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true
      });

      for (const role of message.guild.roles.cache.values()) {
        if (
          role.id === message.guild.roles.everyone.id ||
          role.id === jailRole.id
        ) continue;

        const isStaff =
          role.permissions.has(
            PermissionsBitField.Flags.Administrator
          ) ||
          role.permissions.has(
            PermissionsBitField.Flags.ManageMessages
          ) ||
          role.permissions.has(
            PermissionsBitField.Flags.ManageRoles
          );

        if (isStaff) {
          await jailChannel.permissionOverwrites.edit(role.id, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true
          });
        }
      }

      await message.guild.channels.fetch();

      for (const channel of message.guild.channels.cache.values()) {
        if (channel.id === jailChannel.id) continue;

        await channel.permissionOverwrites.edit(jailRole.id, {
          ViewChannel: false
        });
      }

      antiNukeData.jailRoles[guildId] = jailRole.id;
      antiNukeData.jailChannels[guildId] = jailChannel.id;

      if (!saveAntiNukeData()) {
        return message.reply(
          "The jail channel was configured, but ZOMB could not save the setup."
        );
      }

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Moderation: jail setup",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully configured the jail system.\n\n` +
          `**Jail Role:** ${jailRole}\n` +
          `**Jail Channel:** ${jailChannel}\n` +
          `**Moderator:** ${message.author}\n\n` +
          `Jailed members can access the jail channel. Other channels are hidden from the jail role.`
        );

      return message.reply({ embeds: [embed] });

    } catch (error) {
      console.error("[ZOMB JAIL SETUP ERROR]", error);

      return message.reply(
        "ZOMB could not finish jail setup. Check that it has Manage Channels and Manage Roles."
      );
    }
  }

  // ==========================================
  // JAIL / UNJAIL MEMBER
  // ==========================================

  if (!validModerationTarget) {
    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: command === "~jail"
          ? "Moderation: jail"
          : "Moderation: unjail",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        command === "~jail"
          ? `Place a member in jail.\n\n**Usage**\n\`\`\`text\n${prefix}jail @member\n\`\`\``
          : `Release a member from jail.\n\n**Usage**\n\`\`\`text\n${prefix}unjail @member\n\`\`\``
      );

    return message.reply({ embeds: [embed] });
  }

  const target = await message.guild.members
    .fetch(moderationTargetId)
    .catch(() => null);

  if (!target) {
    return message.reply("I couldn't find that member.");
  }

  if (
    target.id === message.guild.ownerId ||
    target.id === message.author.id
  ) {
    return message.reply(
      "You cannot jail or unjail yourself or the server owner."
    );
  }

  if (
    message.author.id !== message.guild.ownerId &&
    target.roles.highest.position >=
      message.member.roles.highest.position
  ) {
    return message.reply(
      "You cannot manage a member with an equal or higher role."
    );
  }

  const jailRoleId = antiNukeData.jailRoles[guildId];
  const jailChannelId = antiNukeData.jailChannels[guildId];

  if (!jailRoleId || !jailChannelId) {
    return message.reply(
      `Jail is not configured. Use \`${prefix}jail setup @JailRole\` first.`
    );
  }

  const jailRole = await message.guild.roles
    .fetch(jailRoleId)
    .catch(() => null);

  const jailChannel = await message.guild.channels
    .fetch(jailChannelId)
    .catch(() => null);

  if (!jailRole || !jailRole.editable) {
    return message.reply(
      "The configured jail role is missing or cannot be managed by ZOMB."
    );
  }

  if (!jailChannel) {
    return message.reply(
      `The jail channel is missing. Run \`${prefix}jail setup @JailRole\` again.`
    );
  }

  try {
    if (command === "~jail") {
      if (target.roles.cache.has(jailRole.id)) {
        return message.reply("That member is already jailed.");
      }

      await target.roles.add(
        jailRole,
        `Jailed by ${message.author.tag}`
      );

      await jailChannel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(0x2B2D31)
            .setAuthor({
              name: "Moderation: jail",
              iconURL: client.user.displayAvatarURL()
            })
            .setDescription(
              `**Member:** ${target}\n` +
              `**Moderator:** ${message.author}\n\n` +
              `This member has been placed in jail.`
            )
        ]
      });

      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setAuthor({
          name: "Moderation: jail",
          iconURL: client.user.displayAvatarURL()
        })
        .setDescription(
          `Successfully jailed **${target.user.tag}**.\n\n` +
          `**Jail Role:** ${jailRole}\n` +
          `**Jail Channel:** ${jailChannel}\n` +
          `**Moderator:** ${message.author}`
        );

      return message.reply({ embeds: [embed] });
    }

    if (!target.roles.cache.has(jailRole.id)) {
      return message.reply("That member does not have the jail role.");
    }

    await target.roles.remove(
      jailRole,
      `Released by ${message.author.tag}`
    );

    await jailChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x2B2D31)
          .setAuthor({
            name: "Moderation: unjail",
            iconURL: client.user.displayAvatarURL()
          })
          .setDescription(
            `**Member:** ${target}\n` +
            `**Moderator:** ${message.author}`
          )
      ]
    });

    const embed = new EmbedBuilder()
      .setColor(0x2B2D31)
      .setAuthor({
        name: "Moderation: unjail",
        iconURL: client.user.displayAvatarURL()
      })
      .setDescription(
        `Successfully released **${target.user.tag}** from jail.\n\n` +
        `**Moderator:** ${message.author}`
      );

    return message.reply({ embeds: [embed] });

  } catch (error) {
    console.error("[ZOMB JAIL ERROR]", error);

    return message.reply(
      "ZOMB could not complete the jail action. Check its role hierarchy and channel permissions."
    );
  }
}


  // ==========================================
  // ZOMB CHANNEL NUKE
  // ==========================================

  if (command === "~nuke") {
    if (message.author.id !== message.guild.ownerId) {
      return message.reply("Only the server owner can use this command.");
    }

    if (message.channel.isThread()) {
      return message.reply("You cannot restart a thread.");
    }

    const botMember = message.guild.members.me;

    if (
      !botMember ||
      !botMember.permissions.has(
        PermissionsBitField.Flags.ManageChannels
      )
    ) {
      return message.reply("ZOMB needs Manage Channels permission.");
    }

    if (
      !message.channel.deletable ||
      !message.channel.manageable
    ) {
      return message.reply("ZOMB cannot delete or clone this channel. Check its permissions.");
    }

    const oldChannel = message.channel;
    let prompt;

    try {
      prompt = await message.reply(
        "**CHANNEL RESTART CONFIRMATION**\n\n" +
        "React with 💣 within 5 seconds to confirm.\n" +
        "If you do not react, the operation will be cancelled."
      );

      await prompt.react("💣");

      const collected = await prompt.awaitReactions({
        filter: (reaction, user) =>
          reaction.emoji.name === "💣" &&
          user.id === message.guild.ownerId,
        max: 1,
        time: 5000
      });

      if (!collected.size) {
        await prompt.edit({
          embeds: [
            zombEmbed(
              "CHANNEL RESTART CANCELLED",
              "The confirmation time expired."
            )
          ],
          content: null
        });

        return;
      }

      const newChannel = await oldChannel.clone({
        reason: `Channel restart requested by ${message.author.tag}`
      });

      try {
        await oldChannel.delete(
          "ZOMB channel restart confirmed"
        );
      } catch (error) {
        console.error("[ZOMB NUKE DELETE ERROR]", error);

        await newChannel.delete(
          "ZOMB restart rollback because original channel could not be deleted"
        ).catch(() => {});

        throw error;
      }

     await newChannel.send("first");
    } catch (error) {
      console.error("[ZOMB NUKE ERROR]", error);

      await message.channel.send({
        embeds: [
          zombEmbed(
            "CHANNEL RESTART FAILED",
            "ZOMB could not complete the channel restart. Check its permissions.",
            0x8B0000
          )
        ]
      }).catch(() => {});
    }

    return;
  }
  


if (command === "~forcerestart") {
  if (message.author.id !== message.guild.ownerId) {
    return message.reply("Only the server owner can use this command.");
  }

  if (message.channel.isThread()) {
    return message.reply("You cannot restart a server from a thread.");
  }

  const botMember = message.guild.members.me;

  if (
    !botMember ||
    !botMember.permissions.has(
      PermissionsBitField.Flags.ManageChannels
    )
  ) {
    return message.reply("ZOMB needs Manage Channels permission.");
  }

  try {
    let channels = await message.guild.channels.fetch();

    const unavailable = channels.filter(
      channel => channel && !channel.deletable
    );

    if (unavailable.size > 0) {
      return message.reply(
        "ZOMB cannot delete these channels:\n" +
        unavailable.map(channel =>
          `#${channel.name} (${channel.id})`
        ).join("\n")
      );
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("zomb_forcerestart_confirm")
        .setLabel("Confirm Restart")
        .setStyle(ButtonStyle.Danger),

      new ButtonBuilder()
        .setCustomId("zomb_forcerestart_cancel")
        .setLabel("Cancel")
        .setStyle(ButtonStyle.Secondary)
    );

    const prompt = await message.reply({
      embeds: [
        zombEmbed(
          "SERVER RESTART CONFIRMATION",
          "**WARNING: THIS ACTION IS PERMANENT.**\n\n" +
          "Every server channel and category will be deleted.\n\n" +
          "Roles, members, and server settings will remain.\n\n" +
          "Press Confirm Restart to continue."
        )
      ],
      components: [row]
    });

    const interaction = await prompt.awaitMessageComponent({
      filter: i =>
        i.user.id === message.guild.ownerId &&
        (
          i.customId === "zomb_forcerestart_confirm" ||
          i.customId === "zomb_forcerestart_cancel"
        ),
      time: 30000
    }).catch(() => null);

    if (!interaction) {
      await prompt.edit({
        embeds: [
          zombEmbed(
            "SERVER RESTART CANCELLED",
            "Confirmation expired. No channels were deleted."
          )
        ],
        components: []
      }).catch(() => {});

      return;
    }

    if (interaction.customId === "zomb_forcerestart_cancel") {
      await interaction.update({
        embeds: [
          zombEmbed(
            "SERVER RESTART CANCELLED",
            "The operation was cancelled. No channels were deleted."
          )
        ],
        components: []
      });

      return;
    }

    await interaction.update({
      embeds: [
        zombEmbed(
          "SERVER RESTARTING",
          "Confirmation accepted. ZOMB is deleting the server channels and categories."
        )
      ],
      components: []
    });

    channels = await message.guild.channels.fetch();

    const unavailableAfterConfirm = channels.filter(
      channel => channel && !channel.deletable
    );

    if (unavailableAfterConfirm.size > 0) {
      await message.channel.send(
        "Restart stopped. ZOMB cannot delete:\n" +
        unavailableAfterConfirm.map(channel =>
          `#${channel.name} (${channel.id})`
        ).join("\n")
      ).catch(() => {});

      return;
    }

    const orderedChannels = [...channels.values()]
      .filter(channel => channel)
      .sort((a, b) => {
        if (a.type === 4) return 1;
        if (b.type === 4) return -1;
        return 0;
      });

    for (const channel of orderedChannels) {
      await channel.delete(
        `Server force restart requested by ${message.author.tag}`
      );
    }

    console.log(
      `[ZOMB FORCERESTART] Server ${message.guild.id} has been emptied.`
    );

  } catch (error) {
    console.error("[ZOMB FORCERESTART ERROR]", error);
  }

  return;
}


// ==========================================
// ZOMB VOUCH COMMAND
// ==========================================


  if (command === "~vouch") {
    const vouchArgs = message.content.trim().split(/\s+/);
    const guildId = message.guild.id;
    const trusted = antiNukeData.trusted[guildId] || [];

    if (!isTrusted(guildId, message.author.id, message.guild.ownerId)) {
      return message.reply("Only trusted members can use the vouch system.");
    }
    // ==========================================
    // VOUCH ROLE CONFIGURATION
    // ==========================================

    if (vouchArgs[1]?.toLowerCase() === "add") {
      const type = vouchArgs[2]?.toLowerCase();

      if (type !== "staff" && type !== "admin") {
        return message.reply(
          "Usage: `~vouch add staff <role>` or `~vouch add admin <role>`"
        );
      }

      const roleInput = vouchArgs.slice(3).join(" ").trim();

      if (!roleInput) {
        return message.reply(
          "Provide a role mention, role ID, or role name."
        );
      }

      const roleIdMatch = roleInput.match(/^<@&(\d+)>$/);
      const roleId = roleIdMatch
        ? roleIdMatch[1]
        : roleInput.match(/^\d+$/)
          ? roleInput
          : null;

      let selectedRole = null;

      if (roleId) {
        selectedRole = message.guild.roles.cache.get(roleId);
      } else {
        const searchName = roleInput.toLowerCase();

        const exactMatches = message.guild.roles.cache.filter(
          role => role.name.toLowerCase() === searchName
        );

        if (exactMatches.size === 1) {
          selectedRole = exactMatches.first();
        } else if (exactMatches.size > 1) {
          return message.reply(
            "Multiple roles match that name. Please use the role ID."
          );
        } else {
          const partialMatches = message.guild.roles.cache.filter(
            role => role.name.toLowerCase().includes(searchName)
          );

          if (partialMatches.size === 1) {
            selectedRole = partialMatches.first();
          } else if (partialMatches.size > 1) {
            return message.reply(
              "Multiple roles match that name. Use a more specific name or role ID."
            );
          }
        }
      }

      if (!selectedRole) {
        return message.reply("I couldn't find that role in this server.");
      }

      if (
        selectedRole.id === message.guild.id ||
        selectedRole.managed
      ) {
        return message.reply(
          "That role cannot be added to the vouch system."
        );
      }

      if (VOUCH_ROLE_IDS[type].includes(selectedRole.id)) {
        return message.reply(
          `${selectedRole} is already registered as a ${type.toUpperCase()} vouch role.`
        );
      }

      VOUCH_ROLE_IDS[type].push(selectedRole.id);

      try {
        saveVouchRoles();
      } catch (error) {
        VOUCH_ROLE_IDS[type] = VOUCH_ROLE_IDS[type].filter(
          id => id !== selectedRole.id
        );

        console.error("[ZOMB VOUCH ROLE SAVE ERROR]", error);

        return message.reply(
          "ZOMB couldn't save the vouch role configuration."
        );
      }

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x2b2d31)
            .setTitle("ZOMB VOUCH CONFIGURATION")
            .setDescription(
              `${selectedRole} (\`${selectedRole.id}\`) has been added to the **${type.toUpperCase()}** vouch roles.`
            )
            .setFooter({ text: "ZOMB VOUCH SYSTEM" })
        ]
      });
    }
    const targetUser = message.mentions.users.first();

    if (!targetUser) {
      return message.reply(
  "**ZOMB VOUCH COMMANDS**\n\n" +
  "`~vouch @member` — Start a Staff or Admin vouch.\n" +
  "`~vouch add staff @role` — Add an eligible Staff role.\n" +
  "`~vouch add admin @role` — Add an eligible Admin role.\n" +
  "`~vouchlist` — View personal usage and server vouch records.\n\n" +

  "**STAFF MANAGEMENT**\n\n" +
  "`~stripstaff @member` — Remove powerful-permission roles and restore the original voucher's slot.\n\n" +

  "**VOUCH RESET**\n\n" +
  "`~vouchreset @member` — Reset one member's vouch records.\n" +
  "`~vouchreset all` — Reset all server vouch records.\n\n" +

  "**VOUCH LIMITS**\n" +
  "Staff: 3 vouches\n" +
  "Admin: 2 vouches\n\n" +

  "**HOW IT WORKS**\n" +
  "1. Mention a member with `~vouch @member`.\n" +
  "2. Select Staff or Admin.\n" +
  "3. Select the role you want to give.\n" +
  "4. ZOMB assigns the role and records the vouch."
);
    }

    if (
      targetUser.bot ||
      targetUser.id === message.author.id ||
      targetUser.id === message.guild.ownerId
    ) {
      return message.reply("You cannot vouch for that member.");
    }

    getVoucherData(guildId, message.author.id);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(
          `zomb_vouch_type|${guildId}|${message.author.id}|${targetUser.id}|staff`
        )
        .setLabel("Staff")
       .setStyle(ButtonStyle.Success),

      new ButtonBuilder()
        .setCustomId(
          `zomb_vouch_type|${guildId}|${message.author.id}|${targetUser.id}|admin`
        )
        .setLabel("Admin")
        .setStyle(ButtonStyle.Danger)
    );

    return message.reply({
      content:
        `**ZOMB VOUCH SYSTEM**\n\n` +
        `**Member:** ${targetUser}\n\n` +
        "Choose the position you want to vouch for:",
      components: [row]
    });
  }

  // ==========================================
  // ZOMB VOUCH LIST
  // ==========================================

 
  
  if (command === "~vouchlist") {
    const guildId = message.guild.id;

    if (!isTrusted(guildId, message.author.id, message.guild.ownerId)) {
      return message.reply("Only trusted members can view their vouch usage.");
    }

    const voucherData = getVoucherData(guildId, message.author.id);

    const staffUsed = voucherData.staff.length;
    const adminUsed = voucherData.admin.length;

    const personalVouches = [
      ...voucherData.staff.map(id => `• <@${id}> (\`${id}\`) — **STAFF**`),
      ...voucherData.admin.map(id => `• <@${id}> (\`${id}\`) — **ADMIN**`)
    ];

    const personalList = personalVouches.length
      ? personalVouches.join("\n")
      : "You haven't vouched for anyone yet.";

    const allVouches = antiNukeData.vouches[guildId] || {};
    const vouchedMembers = new Set();
    const vouchLines = [];

    for (const [voucherId, data] of Object.entries(allVouches)) {
      for (const targetId of (data.staff || [])) {
        vouchedMembers.add(targetId);
        vouchLines.push(`• <@${targetId}> — **STAFF** (vouched by <@${voucherId}>)`);
      }

      for (const targetId of (data.admin || [])) {
        vouchedMembers.add(targetId);
        vouchLines.push(`• <@${targetId}> — **ADMIN** (vouched by <@${voucherId}>)`);
      }
    }

    const vouchList = vouchLines.length
      ? vouchLines.join("\n").slice(0, 3000)
      : "No members have been vouched yet.";

    const embed = new EmbedBuilder()
      .setColor(0x2b2d31)
      .setTitle("ZOMB VOUCH LIST")
      .setDescription(
        `**YOUR VOUCH USAGE**\n` +
        `Staff: ${staffUsed}/${VOUCH_LIMITS.staff} (${VOUCH_LIMITS.staff - staffUsed} remaining)\n` +
        `Admin: ${adminUsed}/${VOUCH_LIMITS.admin} (${VOUCH_LIMITS.admin - adminUsed} remaining)\n\n` +
        `**YOUR VOUCHED MEMBERS**\n${personalList}\n\n` +
        `**SERVER VOUCHES**\n${vouchList}`
      )
      .setFooter({
        text: `TOTAL VOUCHED MEMBERS: ${vouchedMembers.size}`
      });

    return message.reply({ embeds: [embed] });
  }



 
// ==========================================
// ZOMB STRIPSTAFF COMMAND
// ==========================================

if (command === "~stripstaff") {
  const guildId = message.guild.id;

  if (!isTrusted(guildId, message.author.id, message.guild.ownerId)) {
    return message.reply("Only trusted members can use this command.");
  }

  const targetMember = message.mentions.members.first();

  if (!targetMember) {
    return message.reply("Usage: `~stripstaff @member`");
  }

  if (targetMember.id === message.author.id) {
    return message.reply("You cannot strip your own roles with this command.");
  }

  const botMember = await message.guild.members.fetchMe();

  if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    return message.reply("ZOMB needs Manage Roles permission.");
  }

  // Powerful permissions that trigger role removal.
  const powerfulPermissions = [
    PermissionsBitField.Flags.Administrator,
    PermissionsBitField.Flags.ManageGuild,
    PermissionsBitField.Flags.ManageRoles,
    PermissionsBitField.Flags.ManageChannels,
    PermissionsBitField.Flags.BanMembers,
    PermissionsBitField.Flags.KickMembers,
    PermissionsBitField.Flags.ModerateMembers,
    PermissionsBitField.Flags.ManageWebhooks,
    PermissionsBitField.Flags.ManageMessages,
    PermissionsBitField.Flags.ManageThreads,
    PermissionsBitField.Flags.ManageEvents
  ];

  const rolesToRemove = targetMember.roles.cache.filter(role =>
    role.id !== guildId &&
    !role.managed &&
    powerfulPermissions.some(permission =>
      role.permissions.has(permission)
    )
  );

  if (rolesToRemove.size === 0) {
    return message.reply(
      `${targetMember} has no roles with the selected powerful permissions.`
    );
  }

  const removedRoleIds = [];
  const failedRoles = [];

  for (const role of rolesToRemove.values()) {
    if (!role.editable) {
      failedRoles.push(role.name);
      continue;
    }

    try {
      await targetMember.roles.remove(
        role.id,
        `ZOMB Stripstaff used by ${message.author.tag}`
      );

      removedRoleIds.push(role.id);
    } catch (error) {
      console.error("[ZOMB STRIPSTAFF ROLE ERROR]", error);
      failedRoles.push(role.name);
    }
  }
  // SAVE REMOVED ROLES FOR ZOMB ROLERESTORE
  antiNukeData.roleRestore ||= {};
  antiNukeData.roleRestore[guildId] ||= {
    lastTargetId: null,
    users: {}
  };

  const restoreCache = antiNukeData.roleRestore[guildId];

  restoreCache.users[targetMember.id] ||= [];

  for (const roleId of removedRoleIds) {
    if (!restoreCache.users[targetMember.id].includes(roleId)) {
      restoreCache.users[targetMember.id].push(roleId);
    }
  }

  if (removedRoleIds.length > 0) {
    restoreCache.lastTargetId = targetMember.id;
  }

  const roleRestoreSaved = saveAntiNukeData();
  // Restore the original voucher's vouch slot
  // when the removed role was given through ZOMB Vouch.
  const restoredVouches = [];

  const guildVouches = antiNukeData.vouches?.[guildId] || {};
  const guildVouchRoles = antiNukeData.vouchRoles?.[guildId] || {};

  const changes = [];

  for (const [voucherId, voucherData] of Object.entries(guildVouches)) {
    for (const type of ["staff", "admin"]) {
      const savedRoles =
        guildVouchRoles[voucherId]?.[type] || {};

      const roleId = savedRoles[targetMember.id];

      if (
        (voucherData[type] || []).includes(targetMember.id) &&
        roleId &&
        removedRoleIds.includes(roleId)
      ) {
        changes.push({
          voucherId,
          type,
          voucherData,
          savedRoles,
          oldVouches: [...voucherData[type]],
          oldRoleId: roleId
        });

        voucherData[type] = voucherData[type].filter(
          id => id !== targetMember.id
        );

        delete savedRoles[targetMember.id];

        restoredVouches.push({
          voucherId,
          type
        });
      }
    }
  }

  if (changes.length > 0 && !saveAntiNukeData()) {
    // Restore records in memory if saving failed.
    for (const change of changes) {
      change.voucherData[change.type] = change.oldVouches;
      change.savedRoles[targetMember.id] = change.oldRoleId;
    }

    return message.reply(
      "The roles were removed, but ZOMB could not save the vouch changes. Check Railway logs."
    );
  }

  const removedNames = removedRoleIds.map(
    id => `<@&${id}>`
  );

  const restoredText = restoredVouches.length > 0
    ? restoredVouches.map(vouch =>
        `<@${vouch.voucherId}> — ${vouch.type.toUpperCase()} vouch slot restored.`
      ).join("\n")
    : "No matching ZOMB vouch records needed restoring.";

  return message.reply({
    embeds: [
      zombEmbed(
        "ZOMB STRIPSTAFF",
        `**Member:** ${targetMember}\n\n` +
        `**Roles removed:**\n${removedNames.join("\n") || "None"}\n\n` +
        `**Vouch restoration:**\n${restoredText}\n\n` +
        `**Roles ZOMB could not remove:**\n${failedRoles.join(", ") || "None"}`,
        0x8B0000
      )
    ]
  });
}


  // ==========================================
  // VOUCH RESET — SERVER OWNER ONLY
  // ==========================================

  if (command === "~vouchreset") {
    if (message.author.id !== message.guild.ownerId) {
      return message.reply(
        "Only the server owner can use this command."
      );
    }

    const target = message.mentions.users.first();
    const resetAll = args[1]?.toLowerCase() === "all";

    if (!resetAll && !target) {
      return message.reply(
  "**ZOMB VOUCH SYSTEM**\n\n" +
  "`~vouch @member` — Start a Staff or Admin vouch.\n" +
  "`~vouch add staff @role` — Add an eligible Staff role.\n" +
  "`~vouch add admin @role` — Add an eligible Admin role.\n" +
  "`~vouchlist` — View vouch usage and records.\n" +
  "`~stripstaff @member` — Strip powerful-permission roles and restore the original voucher's slot.\n\n" +
  "**VOUCH RESET**\n\n" +
  "`~vouchreset @member` — Reset one member's vouch records.\n" +
  "`~vouchreset all` — Reset all server vouch records."
);
    }

    const guildId = message.guild.id;

    antiNukeData.vouches[guildId] ||= {};
    antiNukeData.vouchRoles[guildId] ||= {};

    const oldVouches = {
      ...antiNukeData.vouches[guildId]
    };

    const oldRoles = {
      ...antiNukeData.vouchRoles[guildId]
    };

    if (resetAll) {
      antiNukeData.vouches[guildId] = {};
      antiNukeData.vouchRoles[guildId] = {};
    } else {
      delete antiNukeData.vouches[guildId][target.id];
      delete antiNukeData.vouchRoles[guildId][target.id];
    }

    if (!saveAntiNukeData()) {
      antiNukeData.vouches[guildId] = oldVouches;
      antiNukeData.vouchRoles[guildId] = oldRoles;

      return message.reply(
        "ZOMB could not save the reset. No vouch records were changed."
      );
    }

    return message.reply({
      embeds: [
        zombEmbed(
          "VOUCH RESET SUCCESSFUL",
          resetAll
            ? "All trusted members' Staff and Admin vouch records have been reset."
            : `The Staff and Admin vouch records for <@${target.id}> have been reset.`,
          0x57F287
        ).setFooter({
          text: "Existing Discord roles were not removed."
        })
      ]
    });
  }

  // ==========================================
  // ANTI-NUKE COMMANDS
  // ==========================================

 if (command === "~an" || command === "~antinuke") {

  if (message.author.id !== message.guild.ownerId) {
    return message.reply("Only the server owner can manage ZOMB's anti-nuke system.");
  }

  const action = (args[1] || "").toLowerCase();
  const guildId = message.guild.id;
  
  // ==========================================
  // ZOMB ANTI-NUKE LOGGING SETUP
  // ==========================================

  if (action === "setup") {
    const guild = message.guild;

    if (!Array.isArray(antiNukeData.logRoles[guildId])) {
      antiNukeData.logRoles[guildId] = [];
    }

    // CHECK FOR EXISTING LOG CHANNEL
    const existingLog = antiNukeData.logs[guildId]
      ? await guild.channels.fetch(antiNukeData.logs[guildId]).catch(() => null)
      : null;

    if (existingLog) {
      return message.reply(
        `Anti-Nuke logging is already configured in ${existingLog}.`
      );
    }

    try {
      const botMember = await guild.members.fetchMe();

      const adminRoles = guild.roles.cache
        .filter(role =>
          role.permissions.has(PermissionsBitField.Flags.Administrator)
        )
        .map(role => ({
          id: role.id,
          allow: [
            "ViewChannel",
            "SendMessages",
            "ReadMessageHistory"
          ]
        }));

      const staffRoles = antiNukeData.logRoles[guildId].map(roleId => ({
        id: roleId,
        allow: [
          "ViewChannel",
          "SendMessages",
          "ReadMessageHistory"
        ]
      }));

      const category = await guild.channels.create({
        name: "ANTI-NUKE",
        type: 4,
        permissionOverwrites: [
          {
            id: guild.id,
            deny: ["ViewChannel"]
          },
          {
            id: botMember.id,
            allow: [
              "ViewChannel",
              "SendMessages",
              "ReadMessageHistory",
              "ManageChannels",
              "ManageMessages"
            ]
          },
          ...adminRoles,
          ...staffRoles
        ]
      });

      const logChannel = await guild.channels.create({
        name: "anti-nuke-logs",
        type: 0,
        parent: category.id
      });

      antiNukeData.logCategories[guildId] = category.id;
      antiNukeData.logs[guildId] = logChannel.id;

      if (!saveAntiNukeData()) {
        await category.delete().catch(() => {});
        delete antiNukeData.logCategories[guildId];
        delete antiNukeData.logs[guildId];

        return message.reply(
          "ZOMB created the channels but could not save the logging configuration."
        );
      }

     
      const sent = await sendAntiNukeLog(
        guild,
        "Anti-Nuke Enabled",
        "Anti-Nuke logging has been successfully configured."
      );

      if (!sent) {
        return message.reply(
          `Anti-Nuke was configured, but ZOMB couldn't send the confirmation log. Check its permissions.`
        );
      }

      return message.reply(
        `Anti-Nuke logging enabled.\n\nCategory: ${category.name}\nLog channel: ${logChannel}`
      );

    } catch (error) {
      console.error("[ZOMB ANTI-NUKE SETUP ERROR]", error);

      return message.reply(
        "ZOMB couldn't complete Anti-Nuke setup. Check its server permissions."
      );
    }
  }

  // ==========================================
  // ZOMB ANTI-NUKE LOG ROLES
  // ==========================================

  if (action === "logrole") {
    const roleAction = (args[2] || "").toLowerCase();

    const role = roleAction === "remove"
      ? message.mentions.roles.first()
      : message.mentions.roles.first();

    if (!Array.isArray(antiNukeData.logRoles[guildId])) {
      antiNukeData.logRoles[guildId] = [];
    }

    if (!role) {
      return message.reply(
        "Usage: `~an logrole @role` or `~an logrole remove @role`"
      );
    }

    const categoryId = antiNukeData.logCategories[guildId];

    const category = categoryId
      ? await message.guild.channels.fetch(categoryId).catch(() => null)
      : null;

    // REMOVE ROLE
    if (roleAction === "remove") {
      if (!antiNukeData.logRoles[guildId].includes(role.id)) {
        return message.reply(
          "That role does not have Anti-Nuke log access."
        );
      }

      const oldRoles = [...antiNukeData.logRoles[guildId]];

      antiNukeData.logRoles[guildId] =
        oldRoles.filter(id => id !== role.id);

      try {
        if (category) {
          await category.permissionOverwrites.delete(role.id).catch(() => {});
        }

        if (!saveAntiNukeData()) {
          antiNukeData.logRoles[guildId] = oldRoles;

          if (category) {
            await category.permissionOverwrites.edit(role.id, {
              ViewChannel: true,
              SendMessages: true,
              ReadMessageHistory: true
            }).catch(() => {});
          }

          return message.reply(
            "ZOMB could not save the Anti-Nuke role settings."
          );
        }

        return message.reply(
          `${role} has been removed from Anti-Nuke log access.`
        );

      } catch (error) {
        console.error("[ZOMB LOG ROLE REMOVE ERROR]", error);
        antiNukeData.logRoles[guildId] = oldRoles;

        return message.reply(
          "ZOMB could not update that role's channel permissions."
        );
      }
    }

    // ADD ROLE
    if (roleAction) {
      return message.reply(
        "Usage: `~an logrole @role` or `~an logrole remove @role`"
      );
    }

    if (antiNukeData.logRoles[guildId].includes(role.id)) {
      return message.reply(
        "That role already has Anti-Nuke log access."
      );
    }

    try {
      if (category) {
        await category.permissionOverwrites.edit(role.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true
        });
      }

      antiNukeData.logRoles[guildId].push(role.id);

      if (!saveAntiNukeData()) {
        antiNukeData.logRoles[guildId] =
          antiNukeData.logRoles[guildId].filter(id => id !== role.id);

        if (category) {
          await category.permissionOverwrites.delete(role.id).catch(() => {});
        }

        return message.reply(
          "ZOMB could not save the Anti-Nuke role settings."
        );
      }

      return message.reply(
        `${role} can now view and access Anti-Nuke logs.`
      );

    } catch (error) {
      console.error("[ZOMB LOG ROLE ADD ERROR]", error);

      return message.reply(
        "ZOMB could not update that role's channel permissions."
      );
    }
  }


  // ==========================================
  // ANTI-BOT SETTINGS
  // ==========================================

  if (action === "antibot") {
    const setting = (args[2] || "").toLowerCase();

    if (setting === "enable") {
      antiNukeData.antiBot[guildId] = true;
      saveAntiNukeData();

      return message.reply("Anti-Bot protection has been enabled.");
    }

    if (setting === "disable") {
      antiNukeData.antiBot[guildId] = false;
      saveAntiNukeData();

      return message.reply("Anti-Bot protection has been disabled.");
    }

    return message.reply(
      "Usage: `~an antibot enable` or `~an antibot disable`"
    );
  }

  if (!Array.isArray(antiNukeData.trusted[guildId])) {
    antiNukeData.trusted[guildId] = [];
  }

  const trustedList = antiNukeData.trusted[guildId];

  // ==========================================
  // ANTI-NUKE WHITELIST
  // ==========================================

  if (!Array.isArray(antiNukeData.whitelist[guildId])) {
    antiNukeData.whitelist[guildId] = [];
  }

  const whitelist = antiNukeData.whitelist[guildId];

 if (action === "whitelist") {

  // BOT OWNER ONLY
  const BOT_OWNER_ID = "1573934668980428947";

  if (message.author.id !== BOT_OWNER_ID) {
    return message.reply(
      "Only the ZOMB bot owner can manage the whitelist."
    );
  }

    const setting = (args[2] || "").toLowerCase();

    // SERVER WHITELIST
    if (setting === "server") {
      if (!Array.isArray(antiNukeData.serverWhitelist)) {
        antiNukeData.serverWhitelist = [];
      }

      const serverAction = (args[3] || "").toLowerCase();

      // ADD SERVER
      if (/^\d{17,20}$/.test(args[3] || "")) {
        const serverId = args[3];

        if (antiNukeData.serverWhitelist.includes(serverId)) {
          return message.reply("That server is already whitelisted.");
        }

        antiNukeData.serverWhitelist.push(serverId);

        if (!saveAntiNukeData()) {
          antiNukeData.serverWhitelist.pop();
          return message.reply("ZOMB could not save the server whitelist.");
        }

        return message.reply(
          `Server ID \`${serverId}\` has been added to ZOMB's authorized server list.`
        );
      }

      // REMOVE SERVER
      if (serverAction === "remove") {
        const serverId = args[4];

        if (!/^\d{17,20}$/.test(serverId || "")) {
          return message.reply(
            "Usage: `~an whitelist server remove SERVER_ID`"
          );
        }

        if (!antiNukeData.serverWhitelist.includes(serverId)) {
          return message.reply("That server is not whitelisted.");
        }

        const oldList = [...antiNukeData.serverWhitelist];

        antiNukeData.serverWhitelist =
          oldList.filter(id => id !== serverId);

        if (!saveAntiNukeData()) {
          antiNukeData.serverWhitelist = oldList;
          return message.reply("ZOMB could not save the server whitelist.");
        }

        return message.reply(
          `Server ID \`${serverId}\` has been removed from the authorized server list.`
        );
      }

      // VIEW SERVERS
      if (serverAction === "list") {
        const servers = antiNukeData.serverWhitelist;

        if (servers.length === 0) {
          return message.reply("No servers are currently authorized.");
        }

        return message.reply({
          embeds: [
            zombEmbed(
              "AUTHORIZED SERVERS",
              servers.map(id => `• \`${id}\``).join("\n")
            )
          ]
        });
      }

    
        

return message.reply(
  "**ZOMB WHITELIST COMMANDS**\n\n" +

  "**MEMBER WHITELIST (Bot Owner Only)**\n" +
  "`~an whitelist add @user` — Add a member\n" +
  "`~an whitelist remove @user` — Remove a member\n" +
  "`~an whitelist list` — View members\n\n" +

  "**SERVER WHITELIST (Bot Owner Only)**\n" +
  "`~an whitelist server SERVER_ID` — Authorize a server\n" +
  "`~an whitelist server remove SERVER_ID` — Remove authorization\n" +
  "`~an whitelist server list` — View authorized servers"
);


    }

    // ADD MEMBER
    if (setting === "add") {
      const userId =
        message.mentions.users.first()?.id ||
        args[3]?.match(/^\d{17,20}$/)?.[0];

      if (!userId) {
        return message.reply(
          "Usage: `~an whitelist add @user`"
        );
      }

      const member = await message.guild.members
        .fetch(userId)
        .catch(() => null);

      if (!member) {
        return message.reply("That member is not in this server.");
      }

      if (whitelist.includes(userId)) {
        return message.reply("That member is already whitelisted.");
      }

      whitelist.push(userId);

      if (!saveAntiNukeData()) {
        whitelist.pop();
        return message.reply("ZOMB could not save the whitelist change.");
      }

    return message.reply(
  `<@${userId}> (${userId}) has now been whitelisted and will not trigger Anti Nuke.`
);
    }

    // REMOVE MEMBER
    if (setting === "remove") {
      const userId =
        message.mentions.users.first()?.id ||
        args[3]?.match(/^\d{17,20}$/)?.[0];

      if (!userId) {
        return message.reply(
          "Usage: `~an whitelist remove @user`"
        );
      }

      if (!whitelist.includes(userId)) {
        return message.reply("That member is not whitelisted.");
      }

      const oldWhitelist = [...whitelist];

      antiNukeData.whitelist[guildId] =
        whitelist.filter(id => id !== userId);

      if (!saveAntiNukeData()) {
        antiNukeData.whitelist[guildId] = oldWhitelist;
        return message.reply("ZOMB could not save the whitelist change.");
      }

   return message.reply(
  `<@${userId}> (${userId}) has been removed from the Anti Nuke whitelist.`
);
    }

    // VIEW WHITELIST
    if (setting === "list") {
      if (whitelist.length === 0) {
        return message.reply("The anti-nuke whitelist is currently empty.");
      }

      const members = await Promise.all(
        whitelist.map(id =>
          message.guild.members.fetch(id).catch(() => null)
        )
      );

      const entries = whitelist.map((id, index) =>
        members[index]
          ? `• ${members[index].user.username} (<@${id}>)`
          : `• <@${id}>`
      );

      return message.reply({
        embeds: [
          zombEmbed(
            "ANTI-NUKE WHITELIST",
            entries.join("\n")
          )
        ]
      });
    }

    return message.reply(
      "**WHITELIST COMMANDS**\n\n" +
      "`~an whitelist add @user` — Add a member\n" +
      "`~an whitelist remove @user` — Remove a member\n" +
      "`~an whitelist list` — View whitelisted members"
    );
  }

  // ==========================================
  // TRUST MEMBER
  // ==========================================

  if (action === "trust") {
    const userId =
      message.mentions.users.first()?.id ||
      args[2]?.match(/^\d{17,20}$/)?.[0];

    if (!userId) {
      return message.reply(
        "Usage: `~an trust @user` or `~an trust USER_ID`"
      );
    }

    const trustedUser = await client.users
      .fetch(userId)
      .catch(() => null);

    if (
      !trustedUser ||
      trustedUser.bot ||
      userId === message.author.id
    ) {
      return message.reply("Invalid user. You cannot trust bots or yourself.");
    }

    if (trustedList.includes(userId)) {
      return message.reply("This member is already trusted.");
    }

    trustedList.push(userId);

    if (!saveAntiNukeData()) {
      trustedList.pop();
      return message.reply("ZOMB could not save the trust change.");
    }

    return message.reply(
      `${trustedUser.username} is now trusted by ZOMB.`
    );
  }

  // ==========================================
  // UNTRUST MEMBER
  // ==========================================

  if (action === "untrust") {
    const userId =
      message.mentions.users.first()?.id ||
      args[2]?.match(/^\d{17,20}$/)?.[0];

    if (!userId) {
      return message.reply(
        "Usage: `~an untrust @user` or `~an untrust USER_ID`"
      );
    }

    if (!trustedList.includes(userId)) {
      return message.reply("This member is not trusted.");
    }

    const oldTrustedList = [...trustedList];

    antiNukeData.trusted[guildId] =
      trustedList.filter(id => id !== userId);

    if (!saveAntiNukeData()) {
      antiNukeData.trusted[guildId] = oldTrustedList;
      return message.reply("ZOMB could not save the trust change.");
    }

    return message.reply(
      `<@${userId}> was removed from the ZOMB trust team.`
    );
  }

  // ==========================================
  // TRUST LIST
  // ==========================================

  if (action === "trustlist") {
    if (trustedList.length === 0) {
      return message.reply("The ZOMB trusted team is currently empty.");
    }

    const members = await Promise.all(
      trustedList.map(id =>
        client.users.fetch(id).catch(() => null)
      )
    );

    const usernames = members
      .filter(Boolean)
      .map(user => `• ${user.username}`);

    return message.reply({
      embeds: [
        zombEmbed(
          "TRUST TEAM",
          usernames.join("\n")
        )
      ]
    });
  }

  // ==========================================
  // ENABLE DETECTION
  // ==========================================

  if (action === "enable") {
    antiNukeData.enabled[guildId] = true;

    if (!saveAntiNukeData()) {
      antiNukeData.enabled[guildId] = false;
      return message.reply("ZOMB could not save this setting.");
    }

    return message.reply("Anti-Nuke detection has been enabled.");
  }

  // ==========================================
  // DISABLE DETECTION
  // ==========================================

  if (action === "disable") {
    antiNukeData.enabled[guildId] = false;

    if (!saveAntiNukeData()) {
      antiNukeData.enabled[guildId] = true;
      return message.reply("ZOMB could not save this setting.");
    }

    return message.reply("Anti-Nuke detection has been disabled.");
  }

  // ==========================================
  // AUTOMATIC PUNISHMENT
  // ==========================================

  if (action === "punishment") {
    const setting = (args[2] || "").toLowerCase();

    if (setting === "enable") {
      antiNukeData.punishment[guildId] = true;
      saveAntiNukeData();

      return message.reply("Automatic punishment has been enabled.");
    }

    if (setting === "disable") {
      antiNukeData.punishment[guildId] = false;
      saveAntiNukeData();

      return message.reply("Automatic punishment has been disabled.");
    }

    return message.reply(
      "Usage: `~an punishment enable` or `~an punishment disable`"
    );
  }

  // ==========================================
  // STATUS
  // ==========================================

  if (action === "status") {
    const enabled =
      antiNukeData.enabled[guildId] === true;

    const punishment =
      antiNukeData.punishment[guildId] === true;

    const antiBot =
      antiNukeData.antiBot[guildId] === true;

    return message.reply(
      `**SECURITY STATUS**\n\n` +
      `**Detection:** ${enabled ? "ENABLED" : "DISABLED"}\n` +
      `**Automatic Punishment:** ${punishment ? "ENABLED" : "DISABLED"}\n` +
      `**Anti-Bot:** ${antiBot ? "ENABLED" : "DISABLED"}\n` +
      `**Trusted Members:** ${trustedList.length}`
    );
  }

  // ==========================================
  // SET LOG CHANNEL
  // ==========================================

  if (action === "setlog") {
    const selectedChannel =
      message.mentions.channels.first();

    const channelId =
      selectedChannel?.id || LOG_CHANNEL_ID;

    const logChannel = await message.guild.channels
      .fetch(channelId)
      .catch(() => null);

    if (
      !logChannel ||
      !logChannel.isTextBased() ||
      !logChannel.send
    ) {
      return message.reply("ZOMB cannot access that logging channel.");
    }

    antiNukeData.logs[guildId] = channelId;

    if (!saveAntiNukeData()) {
      delete antiNukeData.logs[guildId];
      return message.reply("ZOMB could not save the logging channel.");
    }

    
    const sent = await sendAntiNukeLog(
      message.guild,
      "Security Logs Connected",
      "ZOMB is now connected to this security log channel."
    );

    if (!sent) {
      return message.reply(
        "The channel was saved, but ZOMB couldn't send the confirmation embed. Check its channel permissions."
      );
    }

    return message.reply(
      `Logging configured successfully in ${logChannel}.`
    );
  }
  }

  
  
  // ==========================================
  // HELP
  // ==========================================

  if (command === "~help") {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("zomb_help_menu")
    .setPlaceholder("Select a command category")
    .addOptions(
      { label: "General (3)", value: "general", description: "General bot commands" },
      { label: "Moderation (19)", value: "moderation", description: "Moderation commands" },
      { label: "Role Management (10)", value: "roles", description: "Manage server roles" },
      { label: "Fun (7)", value: "fun", description: "Games and entertainment" },
      { label: "Vouch System (6)", value: "vouch", description: "Staff and admin vouches" },
      { label: "Security (9)", value: "security", description: "Anti-Nuke commands" },
      { label: "Whitelist (6)", value: "whitelist", description: "Authorized members and servers" },
      { label: "Autoresponder (6)", value: "autoresponder", description: "Automatic responses" },
      { label: "Aliases (3)", value: "aliases", description: "Command shortcuts" },
      { label: "AFK (2)", value: "afk", description: "AFK commands" },
      { label: "Statistics (5)", value: "statistics", description: "Server statistics" },
      { label: "Logging (1)", value: "logging", description: "Logging commands" }
    );

  const helpEmbed = zombEmbed(
    "COMMAND CENTER",
    `Welcome to **ZOMB**.\n\n` +
    `**Prefix:** \`${prefix}\`\n` +
    `**Slash Commands:** \`/ping\`\n\n` +
    `Select a category below to browse commands.`,
    0x00CFFF
  );

  return message.reply({
    embeds: [helpEmbed],
    components: [
      new ActionRowBuilder().addComponents(menu)
    ]
  });
}

});

// ==========================================
// BOT READY
// ==========================================

client.once("clientReady", () => {
  console.log(`[ZOMB] Online as ${client.user.tag}`);
});

// ==========================================
// ZOMB SERVER AUTHORIZATION
// ==========================================

async function checkServerAuthorization(guild) {
  const authorizedServers = antiNukeData.serverWhitelist || [];

  if (authorizedServers.includes(guild.id)) {
    console.log(`[ZOMB] Authorized server: ${guild.name}`);
    return;
  }

  console.log(`[ZOMB] Unauthorized server: ${guild.name} — Leaving.`);

  await guild.leave().catch(error => {
    console.error("[ZOMB] Could not leave unauthorized server:", error);
  });
}

// CHECK NEW SERVERS
client.on("guildCreate", async guild => {
  await checkServerAuthorization(guild);
});

// CHECK SERVERS WHEN BOT STARTS
client.once("clientReady", async () => {
  for (const guild of client.guilds.cache.values()) {
    await checkServerAuthorization(guild);
  }
});

// ==========================================
// ZOMB SERVER LOGGING SYSTEM
// ==========================================

async function sendServerLog(guild, channelType, title, description, color = 0x2B2D31) {
  try {
    const logId = serverLogs[guild.id]?.channels?.[channelType];
    if (!logId) return;

    const logChannel = await guild.channels.fetch(logId).catch(() => null);
    if (!logChannel || !logChannel.isTextBased()) return;

    await logChannel.send({
      embeds: [
        zombEmbed(title, String(description).slice(0, 3900), color)
      ]
    });
  } catch (error) {
    console.error(`[ZOMB LOG ERROR] ${channelType}:`, error);
  }
}

// ==========================================
// MESSAGE EDIT LOGGING
// ==========================================

client.on("messageUpdate", async (oldMessage, newMessage) => {
  try {
    if (oldMessage.partial) {
      oldMessage = await oldMessage.fetch().catch(() => null);
    }

    if (newMessage.partial) {
      newMessage = await newMessage.fetch().catch(() => null);
    }

    if (!oldMessage?.guild || !newMessage?.author) return;
    if (newMessage.author.bot) return;
    if (oldMessage.content === newMessage.content) return;

    await sendServerLog(
      newMessage.guild,
      "messages",
      "Message Edited",
      `**Author:** ${newMessage.author.tag} (${newMessage.author.id})\n` +
      `**Channel:** <#${newMessage.channel.id}>\n` +
      `**Before:** ${oldMessage.content || "No text"}\n` +
      `**After:** ${newMessage.content || "No text"}\n` +
      `[Jump to message](${newMessage.url})`
    );
  } catch (error) {
    console.error("[ZOMB MESSAGE EDIT LOG ERROR]", error);
  }
});

// ==========================================
// BULK MESSAGE DELETE LOGGING
// ==========================================

client.on("messageDeleteBulk", async (messages, channel) => {
  if (!channel.guild) return;

  await sendServerLog(
    channel.guild,
    "messages",
    "Bulk Messages Deleted",
    `**Channel:** <#${channel.id}>\n` +
    `**Messages deleted:** ${messages.size}`
  );
});


// ==========================================
// ZOMB VOICE STATISTICS + LOGGING
// ==========================================

const activeVoiceSessions = new Map();

function startVoiceSession(member, channel) {
  const key = `${member.guild.id}:${member.id}`;

  activeVoiceSessions.set(key, {
    startedAt: Date.now(),
    channelId: channel.id
  });
}

function endVoiceSession(member) {
  const key = `${member.guild.id}:${member.id}`;
  const session = activeVoiceSessions.get(key);

  if (!session) return;

  const seconds = Math.floor(
    (Date.now() - session.startedAt) / 1000
  );

  activeVoiceSessions.delete(key);

  if (seconds <= 0) return;

  const stats = getMemberStats(
    member.guild.id,
    member.id
  );

  const day = new Date().toISOString().slice(0, 10);

  stats.voiceSeconds += seconds;

  if (!stats.daily[day]) {
    stats.daily[day] = {
      messages: 0,
      voiceSeconds: 0
    };
  }

  stats.daily[day].voiceSeconds += seconds;

  stats.voiceChannels[session.channelId] =
    (stats.voiceChannels[session.channelId] || 0) + seconds;

  saveStats();
}

// ==========================================
// ZOMB VOICE TRACKING + JOIN TO CREATE
// ==========================================

client.on("voiceStateUpdate", async (oldState, newState) => {
  const member = newState.member || oldState.member;

  if (!member || member.user.bot) return;

  const oldChannel = oldState.channel;
  const newChannel = newState.channel;

  // ==========================================
  // VOICE TRACKING + LOGGING
  // ==========================================

  if (!oldChannel && newChannel) {
    startVoiceSession(member, newChannel);

    await sendServerLog(
      newState.guild,
      "voice",
      "Voice Channel Joined",
      `**Member:** ${member.user.tag} (${member.id})\n**Channel:** ${newChannel}`
    );
  }

  else if (oldChannel && !newChannel) {
    endVoiceSession(member);

    await sendServerLog(
      oldState.guild,
      "voice",
      "Voice Channel Left",
      `**Member:** ${member.user.tag} (${member.id})\n**Channel:** ${oldChannel}`
    );
  }

  else if (
    oldChannel &&
    newChannel &&
    oldChannel.id !== newChannel.id
  ) {
    endVoiceSession(member);
    startVoiceSession(member, newChannel);

    await sendServerLog(
      newState.guild,
      "voice",
      "Voice Channel Switched",
      `**Member:** ${member.user.tag} (${member.id})\n` +
      `**From:** ${oldChannel}\n**To:** ${newChannel}`
    );
  }

  // ==========================================
  // CREATE PERSONAL VOICE ROOM
  // ==========================================

  const guildData = voiceRoomData[newState.guild.id];

  if (
    newChannel &&
    guildData &&
    newChannel.id === guildData.joinChannelId
  ) {
    const room = await newState.guild.channels.create({
      name: `${member.user.username}'s room`,
      type: 2,
      parent: guildData.categoryId
    });

    guildData.rooms[room.id] = {
      ownerId: member.id
    };

    saveVoiceRoomData();

    await member.voice.setChannel(room);
    await room.send(
  buildVoiceControlPanel(room.id)
);
  }

  // ==========================================
  // DELETE EMPTY PERSONAL VOICE ROOM
  // ==========================================

  if (oldChannel && oldChannel.id !== newChannel?.id) {
    const oldGuildData = voiceRoomData[oldState.guild.id];

    if (oldGuildData?.rooms?.[oldChannel.id]) {
      if (oldChannel.members.size === 0) {
        delete oldGuildData.rooms[oldChannel.id];

        saveVoiceRoomData();

        await oldChannel.delete().catch(console.error);
      }
    }
  }
});


// ==========================================
// MEMBER JOIN LOGGING
// ==========================================

client.on("guildMemberAdd", async member => {
  await sendServerLog(
    member.guild,
    "members",
    "Member Joined",
    `**Member:** ${member.user.tag}\n` +
    `**User ID:** ${member.id}\n` +
    `**Account Created:** <t:${Math.floor(member.user.createdTimestamp / 1000)}:F>`
  );
});

// ==========================================
// MEMBER LEAVE LOGGING
// ==========================================

client.on("guildMemberRemove", async member => {
  await sendServerLog(
    member.guild,
    "members",
    "Member Left",
    `**Member:** ${member.user.tag || member.id}\n` +
    `**User ID:** ${member.id}`
  );
});


// ==========================================
// ZOMB MEMBER HISTORY STORAGE
// ==========================================

const MEMBER_HISTORY_FILE =
  process.env.MEMBER_HISTORY_FILE ||
  path.join("/data", "member-history.json");

function loadMemberHistory() {
  try {
    return JSON.parse(
      fs.readFileSync(MEMBER_HISTORY_FILE, "utf8")
    );
  } catch {
    return {};
  }
}

let memberHistory = loadMemberHistory();

function saveMemberHistory() {
  try {
    fs.mkdirSync(path.dirname(MEMBER_HISTORY_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      MEMBER_HISTORY_FILE,
      JSON.stringify(memberHistory, null, 2)
    );
  } catch (error) {
    console.error("[ZOMB HISTORY SAVE ERROR]", error);
  }
}

function recordMemberHistory(guildId, memberId, entry) {
  const key = `${guildId}:${memberId}`;

  if (!memberHistory[key]) {
    memberHistory[key] = [];
  }

  memberHistory[key].push({
    ...entry,
    timestamp: Date.now()
  });

  // Keep the latest 30 events per member.
  memberHistory[key] = memberHistory[key].slice(-30);

  saveMemberHistory();
}


// ==========================================
// MEMBER UPDATE LOGGING
// ==========================================

client.on("guildMemberUpdate", async (oldMember, newMember) => {
  const changes = [];
  const historyEntries = [];

  if (oldMember.nickname !== newMember.nickname) {
    const oldName = oldMember.nickname || "None";
    const newName = newMember.nickname || "None";

    changes.push(
      `**Nickname:** ${oldName} → ${newName}`
    );

    historyEntries.push({
      type: "Nickname Changed",
      details: `${oldName} → ${newName}`
    });
  }

  const oldRoles = new Set(oldMember.roles.cache.map(role => role.id));
  const newRoles = new Set(newMember.roles.cache.map(role => role.id));

  const added = [...newRoles].filter(id => !oldRoles.has(id));
  const removed = [...oldRoles].filter(id => !newRoles.has(id));

  for (const id of added) {
    const role = newMember.guild.roles.cache.get(id);

    changes.push(`**Role Added:** <@&${id}>`);

    historyEntries.push({
      type: "Role Added",
      details: role ? role.name : id
    });
  }

  for (const id of removed) {
    const role = oldMember.guild.roles.cache.get(id);

    changes.push(`**Role Removed:** ${role ? role.name : id}`);

    historyEntries.push({
      type: "Role Removed",
      details: role ? role.name : id
    });
  }

  if (changes.length === 0) return;

  for (const entry of historyEntries) {
    recordMemberHistory(
      newMember.guild.id,
      newMember.id,
      entry
    );
  }

  await sendServerLog(
    newMember.guild,
    "members",
    "Member Updated",
    `**Member:** ${newMember.user.tag} (${newMember.id})\n${changes.join("\n")}`
  );
});


// ==========================================
// CHANNEL LOGGING
// ==========================================

client.on("channelCreate", async channel => {
  if (!channel.guild) return;

  await sendServerLog(
    channel.guild,
    "channels",
    "Channel Created",
    `**Channel:** ${channel}\n**Name:** ${channel.name}\n**ID:** ${channel.id}`
  );
});

client.on("channelDelete", async channel => {
  if (!channel.guild) return;

  await sendServerLog(
    channel.guild,
    "channels",
    "Channel Deleted",
    `**Name:** ${channel.name}\n**ID:** ${channel.id}`
  );
});

client.on("channelUpdate", async (oldChannel, newChannel) => {
  if (!newChannel.guild) return;

  const changes = [];

  if (oldChannel.name !== newChannel.name) {
    changes.push(`**Name:** ${oldChannel.name} → ${newChannel.name}`);
  }

  if (oldChannel.topic !== newChannel.topic) {
    changes.push("**Channel topic changed**");
  }

  if (JSON.stringify(overwriteSnapshot(oldChannel)) !==
      JSON.stringify(overwriteSnapshot(newChannel))) {
    changes.push("**Channel permissions changed**");
  }

  if (changes.length === 0) return;

  await sendServerLog(
    newChannel.guild,
    "channels",
    "Channel Updated",
    `**Channel:** ${newChannel}\n${changes.join("\n")}`
  );
});

// ==========================================
// ROLE LOGGING
// ==========================================

client.on("roleCreate", async role => {
  await sendServerLog(
    role.guild,
    "roles",
    "Role Created",
    `**Role:** ${role.name}\n**ID:** ${role.id}`
  );
});

client.on("roleDelete", async role => {
  await sendServerLog(
    role.guild,
    "roles",
    "Role Deleted",
    `**Role:** ${role.name}\n**ID:** ${role.id}`
  );
});

client.on("roleUpdate", async (oldRole, newRole) => {
  const changes = [];

  if (oldRole.name !== newRole.name) {
    changes.push(`**Name:** ${oldRole.name} → ${newRole.name}`);
  }

  if (oldRole.hexColor !== newRole.hexColor) {
    changes.push(`**Color:** ${oldRole.hexColor} → ${newRole.hexColor}`);
  }

  if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
    changes.push("**Permissions changed**");
  }

  if (oldRole.hoist !== newRole.hoist) {
    changes.push("**Display separately changed**");
  }

  if (oldRole.mentionable !== newRole.mentionable) {
    changes.push("**Mentionable setting changed**");
  }

  if (changes.length === 0) return;

  await sendServerLog(
    newRole.guild,
    "roles",
    "Role Updated",
    `**Role:** ${newRole.name}\n${changes.join("\n")}`
  );
});

// ==========================================
// MODERATION LOGGING
// ==========================================

client.on("guildBanAdd", async ban => {
  await sendServerLog(
    ban.guild,
    "moderation",
    "Member Banned",
    `**User:** ${ban.user.tag}\n**User ID:** ${ban.user.id}`,
    0x8B0000
  );
});

client.on("guildBanRemove", async ban => {
  await sendServerLog(
    ban.guild,
    "moderation",
    "Member Unbanned",
    `**User:** ${ban.user.tag}\n**User ID:** ${ban.user.id}`
  );
});

// ==========================================
// WEBHOOK LOGGING
// ==========================================

client.on("webhooksUpdate", async channel => {
  if (!channel.guild) return;

  await sendServerLog(
    channel.guild,
    "moderation",
    "Webhook Activity",
    `**Channel:** ${channel}\nWebhook configuration was changed.`
  );
});

 // ==========================================
 // ZOMB STATISTICS STORAGE
 // ==========================================

const STATS_FILE =
  process.env.STATS_FILE ||
  path.join("/data", "zomb-stats.json");

function loadStats() {
  try {
    return JSON.parse(
      fs.readFileSync(STATS_FILE, "utf8")
    );
  } catch {
    return {
      guilds: {}
    };
  }
}

let statsData = loadStats();

function saveStats() {
  try {
    fs.mkdirSync(path.dirname(STATS_FILE), {
      recursive: true
    });

    fs.writeFileSync(
      STATS_FILE,
      JSON.stringify(statsData, null, 2)
    );
  } catch (error) {
    console.error("[ZOMB STATS SAVE ERROR]", error);
  }
}

function getMemberStats(guildId, userId) {
  if (!statsData.guilds[guildId]) {
    statsData.guilds[guildId] = {
      members: {},
      channels: {}
    };
  }

  const guild = statsData.guilds[guildId];

  if (!guild.members[userId]) {
    guild.members[userId] = {
      messages: 0,
      voiceSeconds: 0,
      daily: {},
      textChannels: {},
      voiceChannels: {}
    };
  }

  return guild.members[userId];
}

function recordMessageStat(message) {
  if (!message.guild || message.author.bot) return;

  const member = getMemberStats(
    message.guild.id,
    message.author.id
  );

  const day = new Date().toISOString().slice(0, 10);

  member.messages++;

  if (!member.daily[day]) {
    member.daily[day] = {
      messages: 0,
      voiceSeconds: 0
    };
  }

  member.daily[day].messages++;

  member.textChannels[message.channel.id] =
    (member.textChannels[message.channel.id] || 0) + 1;

  statsData.guilds[message.guild.id].channels[
    message.channel.id
  ] = (statsData.guilds[message.guild.id].channels[
    message.channel.id
  ] || 0) + 1;

  saveStats();
}

// ==========================================
// ZOMB SERVER JOIN WELCOME
// ==========================================

client.on("guildCreate", async guild => {
  try {
    const botMember =
      guild.members.me || await guild.members.fetchMe();

    const canSend = channel =>
      channel &&
      channel.isTextBased() &&
      channel.permissionsFor(botMember)?.has([
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages
      ]);

    const channel =
      (canSend(guild.systemChannel) && guild.systemChannel) ||
      guild.channels.cache.find(canSend);

    if (!channel) return;

    const prefix = getPrefix(guild.id);

    await channel.send({
      embeds: [
        zombEmbed(
          "Thanks for Adding ZOMB",
          `Thank you for adding **ZOMB** to your server!\n\n` +
          `**Getting Started**\n` +
          `Use \`${prefix}help\` to view all commands and bot information.\n\n` +
          `**Official ZOMB Support Server**\n` +
          `https://discord.gg/zombbot`
        )
      ]
    });

  } catch (error) {
    console.error("[ZOMB SERVER JOIN ERROR]", error);
  }
});

// ==========================================
// START ZOMB
// ==========================================

async function start() {
  if (!process.env.DISCORD_TOKEN) {
    throw new Error("DISCORD_TOKEN environment variable is missing.");
  }

  



  await registerCommands();
  await client.login(process.env.DISCORD_TOKEN);
}

start().catch(error => {
  console.error("[ZOMB START ERROR]", error);
});