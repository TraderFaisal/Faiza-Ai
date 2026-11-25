import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull().default('New Conversation'),
    summary: text('summary'),
    isPinned: boolean('is_pinned').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('conversations_user_id_idx').on(table.userId),
    index('conversations_updated_at_idx').on(table.updatedAt),
  ]
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .references(() => conversations.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(), // 'user' | 'assistant' | 'system'
    content: text('content').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('messages_conversation_id_idx').on(table.conversationId),
    index('messages_user_id_idx').on(table.userId),
    index('messages_created_at_idx').on(table.createdAt),
  ]
);

export const memories = pgTable(
  'memories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    memoryType: text('memory_type').notNull(), // PROFILE | PREFERENCES | GOALS | INTERESTS | PROJECTS | IMPORTANT_CONTEXT | COMMUNICATION_STYLE
    memoryContent: text('memory_content').notNull(),
    importance: integer('importance').default(3).notNull(),
    isPinned: boolean('is_pinned').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('memories_user_id_idx').on(table.userId),
    index('memories_type_idx').on(table.memoryType),
  ]
);

export const userPreferences = pgTable('user_preferences', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  language: text('language').default('Auto').notNull(),
  warmth: text('warmth').default('High').notNull(),
  friendliness: text('friendliness').default('High').notNull(),
  affectionLevel: text('affection_level').default('Balanced').notNull(),
  humor: text('humor').default('Balanced').notNull(),
  playfulness: text('playfulness').default('Balanced').notNull(),
  formality: text('formality').default('Casual').notNull(),
  responseLength: text('response_length').default('Balanced').notNull(),
  emotionalSupport: text('emotional_support').default('High').notNull(),
  empathy: text('empathy').default('High').notNull(),
  proactivity: text('proactivity').default('Balanced').notNull(),
  proactiveConversation: boolean('proactive_conversation').default(true).notNull(),
  followUpFrequency: text('follow_up_frequency').default('Balanced').notNull(),
  silenceBehavior: text('silence_behavior').default('GentlePrompt').notNull(), // Silent | GentlePrompt | Adaptive
  silenceTimeoutSec: integer('silence_timeout_sec').default(16).notNull(),
  quietMode: boolean('quiet_mode').default(false).notNull(),
  voiceId: text('voice_id').default('Kore').notNull(),
  voiceSpeed: text('voice_speed').default('0.92').notNull(),
  voiceVolume: text('voice_volume').default('1.00').notNull(),
  autoSpeak: boolean('auto_speak').default(true).notNull(),
  autoListening: boolean('auto_listening').default(false).notNull(),
  memoryEnabled: boolean('memory_enabled').default(true).notNull(),
  theme: text('theme').default('dark').notNull(),
  uiDesign: text('ui_design').default('cinematic').notNull(), // cinematic | minimal | neural | command
  hudIntensity: text('hud_intensity').default('Balanced').notNull(),
  accentColor: text('accent_color').default('violet').notNull(),
  animationIntensity: text('animation_intensity').default('Balanced').notNull(),
  defaultPage: text('default_page').default('hud').notNull(),
  model: text('model').default('gemini-4-hydrogen').notNull(),
  routingMode: text('routing_mode').default('auto').notNull(), // auto | fast | smart | deep
  thinkingLevel: text('thinking_level').default('LOW').notNull(),
  customInstructions: text('custom_instructions').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const assistantItems = pgTable(
  'assistant_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    itemType: text('item_type').notNull(), // 'task' | 'note' | 'reminder'
    title: text('title').notNull(),
    content: text('content').notNull().default(''),
    priority: text('priority').notNull().default('medium'), // 'low' | 'medium' | 'high'
    category: text('category').notNull().default('General'),
    dueAt: text('due_at'),
    completed: boolean('completed').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('assistant_items_user_id_idx').on(table.userId)]
);

export const usageLogs = pgTable(
  'usage_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    model: text('model').notNull(),
    endpoint: text('endpoint').notNull(),
    status: text('status').notNull(), // 'success' | 'error'
    latencyMs: integer('latency_ms').notNull().default(0),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('usage_logs_created_at_idx').on(table.createdAt)]
);

export const usersRelations = relations(users, ({ many, one }) => ({
  conversations: many(conversations),
  memories: many(memories),
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
  assistantItems: many(assistantItems),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, {
    fields: [conversations.userId],
    references: [users.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  user: one(users, {
    fields: [messages.userId],
    references: [users.id],
  }),
}));

export const memoriesRelations = relations(memories, ({ one }) => ({
  user: one(users, {
    fields: [memories.userId],
    references: [users.id],
  }),
}));

export const userPreferencesRelations = relations(userPreferences, ({ one }) => ({
  user: one(users, {
    fields: [userPreferences.userId],
    references: [users.id],
  }),
}));

export const assistantItemsRelations = relations(assistantItems, ({ one }) => ({
  user: one(users, {
    fields: [assistantItems.userId],
    references: [users.id],
  }),
}));
