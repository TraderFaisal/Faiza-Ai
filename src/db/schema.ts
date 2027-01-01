import { relations } from 'drizzle-orm';
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const plans = pgTable(
  'plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(), // FREE | PLUS | PRO | custom
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    priceCents: integer('price_cents').notNull().default(0),
    currency: text('currency').notNull().default('USD'),
    badge: text('badge').notNull().default('Standard'),
    color: text('color').notNull().default('#77DDF7'),
    displayOrder: integer('display_order').notNull().default(0),
    isActive: boolean('is_active').default(true).notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    lifetimeAvailable: boolean('lifetime_available').default(true).notNull(),
    limits: jsonb('limits')
      .$type<{
        dailyMessages: number;
        dailyVoiceMinutes: number;
        maxMemories: number;
        allowedModelTier: 'FAST' | 'SMART' | 'DEEP';
        voiceLiveAccess: boolean;
        youtubeCommands: boolean;
        advancedTools: boolean;
        experimentalFeatures: boolean;
        priorityProcessing: boolean;
        customPersonality: boolean;
        durationDays?: number | null;
        priceBdt?: number;
        billingGroup?: 'FREE' | 'PASS' | 'SUBSCRIPTION' | 'LIFETIME';
        newsCardMaxTemplates?: number;
        posterMaxTemplates?: number;
        logoMaxTemplates?: number;
        logoDailyGenerations?: number;
        logoMultiReference?: boolean;
        logoVariationsMax?: number;
        aiDesignAccess?: boolean;
        photoToolsAccess?: boolean;
        hdExport?: boolean;
        watermarkFree?: boolean;
        svgExport?: boolean;
      }>()
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('plans_order_idx').on(table.displayOrder)]
);

export const planFeatures = pgTable(
  'plan_features',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    planId: uuid('plan_id')
      .references(() => plans.id, { onDelete: 'cascade' })
      .notNull(),
    featureKey: text('feature_key').notNull(),
    label: text('label').notNull(),
    enabled: boolean('enabled').default(true).notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('plan_features_plan_id_idx').on(table.planId),
    uniqueIndex('plan_features_plan_key_uidx').on(table.planId, table.featureKey),
  ]
);

export const userProfiles = pgTable(
  'user_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    activePlanId: uuid('active_plan_id').references(() => plans.id, { onDelete: 'set null' }),
    accountStatus: text('account_status').notNull().default('ACTIVE'), // ACTIVE | SUSPENDED | BANNED
    suspensionReason: text('suspension_reason'),
    forceLogoutAfter: timestamp('force_logout_after'),
    lastSeenAt: timestamp('last_seen_at').defaultNow(),
    lastIp: text('last_ip'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('user_profiles_plan_idx').on(table.activePlanId),
    index('user_profiles_status_idx').on(table.accountStatus),
  ]
);

export const registeredDevices = pgTable(
  'registered_devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    deviceId: text('device_id').notNull(),
    deviceTokenHash: text('device_token_hash').notNull(),
    deviceName: text('device_name').notNull().default('Web Browser'),
    devicePlatform: text('device_platform').notNull().default('Web'),
    userAgent: text('user_agent'),
    status: text('status').notNull().default('ACTIVE'), // ACTIVE | RESET | BLOCKED
    lastActivityAt: timestamp('last_activity_at').defaultNow().notNull(),
    lastIp: text('last_ip'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('registered_devices_user_device_uidx').on(table.userId, table.deviceId),
    index('registered_devices_user_id_idx').on(table.userId),
  ]
);

export const redeemCodes = pgTable(
  'redeem_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    codeHash: text('code_hash').notNull().unique(),
    codeMasked: text('code_masked').notNull(),
    prefix: text('prefix').notNull().default('FAIZA'),
    planId: uuid('plan_id')
      .references(() => plans.id, { onDelete: 'restrict' })
      .notNull(),
    isLifetime: boolean('is_lifetime').default(true).notNull(),
    status: text('status').notNull().default('AVAILABLE'), // AVAILABLE | REDEEMED | DISABLED | EXPIRED | REVOKED
    assignedUserId: integer('assigned_user_id').references(() => users.id, { onDelete: 'set null' }),
    assignedEmail: text('assigned_email'),
    expiresAt: timestamp('expires_at'),
    activationDeadline: timestamp('activation_deadline'),
    notes: text('notes'),
    createdByAdminId: integer('created_by_admin_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    redeemedByUserId: integer('redeemed_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    redeemedAt: timestamp('redeemed_at'),
    boundDeviceId: text('bound_device_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('redeem_codes_status_idx').on(table.status),
    index('redeem_codes_plan_idx').on(table.planId),
    index('redeem_codes_redeemed_by_idx').on(table.redeemedByUserId),
  ]
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    planId: uuid('plan_id').references(() => plans.id, { onDelete: 'restrict' }),
    productType: text('product_type').notNull().default('AI_PLAN'), // AI_PLAN | BOOK | BUNDLE | MEMBERSHIP | GIFT
    productId: text('product_id'),
    productTitle: text('product_title'),
    externalOrderId: text('external_order_id'),
    purchaseRef: text('purchase_ref'),
    senderNumber: text('sender_number'),
    amountBdt: integer('amount_bdt'),
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').notNull().default('USD'),
    paymentMethod: text('payment_method').notNull().default('CARD'),
    paymentProvider: text('payment_provider').notNull().default('FAIZA_CHECKOUT'),
    paymentStatus: text('payment_status').notNull().default('PENDING'), // PENDING | PAID | FAILED | CANCELLED | REFUNDED
    paymentReference: text('payment_reference').notNull().unique(),
    gatewayTransactionId: text('gateway_transaction_id'),
    refundStatus: text('refund_status').notNull().default('NONE'), // NONE | REQUESTED | REFUNDED
    paymentDate: timestamp('payment_date').defaultNow().notNull(),
    verifiedAt: timestamp('verified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('payments_user_id_idx').on(table.userId),
    index('payments_status_idx').on(table.paymentStatus),
    index('payments_created_at_idx').on(table.createdAt),
    index('payments_product_type_idx').on(table.productType),
    index('payments_external_order_idx').on(table.externalOrderId),
  ]
);

export const paymentMethods = pgTable(
  'payment_methods',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    label: text('label').notNull(),
    accountValue: text('account_value').notNull(),
    accountType: text('account_type').notNull().default('Send Money'),
    instructions: text('instructions').notNull().default(''),
    accentColor: text('accent_color').notNull().default('#77DDF7'),
    isActive: boolean('is_active').default(true).notNull(),
    displayOrder: integer('display_order').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('payment_methods_order_idx').on(table.displayOrder)]
);

export const licenses = pgTable(
  'licenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    licenseNumber: text('license_number').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    planId: uuid('plan_id')
      .references(() => plans.id, { onDelete: 'restrict' })
      .notNull(),
    licenseType: text('license_type').notNull().default('REDEEM'), // REDEEM | PAYMENT | ADMIN_GRANT
    isLifetime: boolean('is_lifetime').default(true).notNull(),
    status: text('status').notNull().default('ACTIVE'), // ACTIVE | REVOKED | SUPERSEDED
    activationDate: timestamp('activation_date').defaultNow().notNull(),
    redeemCodeId: uuid('redeem_code_id').references(() => redeemCodes.id, { onDelete: 'set null' }),
    paymentId: uuid('payment_id').references(() => payments.id, { onDelete: 'set null' }),
    boundDeviceId: text('bound_device_id'),
    deviceName: text('device_name'),
    devicePlatform: text('device_platform'),
    lastDeviceActivity: timestamp('last_device_activity'),
    activatedIp: text('activated_ip'),
    createdBy: text('created_by').notNull().default('SYSTEM'),
    revokedDate: timestamp('revoked_date'),
    revocationReason: text('revocation_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('licenses_user_id_idx').on(table.userId),
    index('licenses_status_idx').on(table.status),
    index('licenses_bound_device_idx').on(table.boundDeviceId),
  ]
);

export const redeemActivations = pgTable(
  'redeem_activations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    redeemCodeId: uuid('redeem_code_id')
      .references(() => redeemCodes.id, { onDelete: 'cascade' })
      .notNull(),
    licenseId: uuid('license_id')
      .references(() => licenses.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    planId: uuid('plan_id')
      .references(() => plans.id, { onDelete: 'restrict' })
      .notNull(),
    deviceId: text('device_id').notNull(),
    deviceName: text('device_name'),
    devicePlatform: text('device_platform'),
    ipAddress: text('ip_address'),
    status: text('status').notNull().default('SUCCESS'),
    details: text('details'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('redeem_activations_user_id_idx').on(table.userId),
    index('redeem_activations_created_at_idx').on(table.createdAt),
    uniqueIndex('redeem_activations_code_uidx').on(table.redeemCodeId),
  ]
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
    targetPlanCode: text('target_plan_code'),
    title: text('title').notNull(),
    message: text('message').notNull(),
    category: text('category').notNull().default('SYSTEM'), // LICENSE | PLAN | SECURITY | ANNOUNCEMENT
    isRead: boolean('is_read').default(false).notNull(),
    createdByAdminId: integer('created_by_admin_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('notifications_user_id_idx').on(table.userId),
    index('notifications_created_at_idx').on(table.createdAt),
  ]
);

export const adminRoles = pgTable(
  'admin_roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    role: text('role').notNull().default('ADMIN'), // SUPER_ADMIN | ADMIN | SUPPORT
    isActive: boolean('is_active').default(true).notNull(),
    assignedByUserId: integer('assigned_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('admin_roles_role_idx').on(table.role)]
);

export const adminActivityLogs = pgTable(
  'admin_activity_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminUserId: integer('admin_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    adminEmail: text('admin_email').notNull(),
    action: text('action').notNull(),
    targetUserId: integer('target_user_id').references(() => users.id, { onDelete: 'set null' }),
    targetLicenseId: uuid('target_license_id'),
    targetCodeId: uuid('target_code_id'),
    ipAddress: text('ip_address'),
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('admin_activity_logs_created_at_idx').on(table.createdAt),
    index('admin_activity_logs_action_idx').on(table.action),
  ]
);

export const userActivityLogs = pgTable(
  'user_activity_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    action: text('action').notNull(),
    deviceId: text('device_id'),
    ipAddress: text('ip_address'),
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('user_activity_logs_user_id_idx').on(table.userId),
    index('user_activity_logs_created_at_idx').on(table.createdAt),
  ]
);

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
    isArchived: boolean('is_archived').default(false).notNull(),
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
    memoryType: text('memory_type').notNull(),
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
  silenceBehavior: text('silence_behavior').default('GentlePrompt').notNull(),
  silenceTimeoutSec: integer('silence_timeout_sec').default(16).notNull(),
  quietMode: boolean('quiet_mode').default(false).notNull(),
  voiceId: text('voice_id').default('Kore').notNull(),
  voiceSpeed: text('voice_speed').default('0.92').notNull(),
  voiceVolume: text('voice_volume').default('1.00').notNull(),
  autoSpeak: boolean('auto_speak').default(true).notNull(),
  autoListening: boolean('auto_listening').default(false).notNull(),
  memoryEnabled: boolean('memory_enabled').default(true).notNull(),
  theme: text('theme').default('dark').notNull(),
  uiDesign: text('ui_design').default('cinematic').notNull(),
  hudIntensity: text('hud_intensity').default('Balanced').notNull(),
  accentColor: text('accent_color').default('violet').notNull(),
  animationIntensity: text('animation_intensity').default('Balanced').notNull(),
  defaultPage: text('default_page').default('hud').notNull(),
  model: text('model').default('gemini-4-hydrogen').notNull(),
  routingMode: text('routing_mode').default('auto').notNull(),
  thinkingLevel: text('thinking_level').default('LOW').notNull(),
  customInstructions: text('custom_instructions').default('').notNull(),
  companionPersonality: text('companion_personality').default('friendly').notNull(),
  companionCustomPrompt: text('companion_custom_prompt').default('').notNull(),
  companionMemoryEnabled: boolean('companion_memory_enabled').default(true).notNull(),
  sleepTimeoutSec: integer('sleep_timeout_sec').default(45).notNull(),
  wakeTouchEnabled: boolean('wake_touch_enabled').default(true).notNull(),
  wakeVoiceEnabled: boolean('wake_voice_enabled').default(true).notNull(),
  floatingSide: text('floating_side').default('right').notNull(),
  floatingYRatio: text('floating_y_ratio').default('0.78').notNull(),
  floatingCompactMode: boolean('floating_compact_mode').default(false).notNull(),
  focusMode: boolean('focus_mode').default(false).notNull(),
  proactiveFrequency: text('proactive_frequency').default('Balanced').notNull(),
  proactiveQuietStart: text('proactive_quiet_start').default('23:00').notNull(),
  proactiveQuietEnd: text('proactive_quiet_end').default('07:00').notNull(),
  emotionEngineEnabled: boolean('emotion_engine_enabled').default(true).notNull(),
  batteryOptimizationMode: text('battery_optimization_mode').default('Auto').notNull(),
  fontSize: text('font_size').default('medium').notNull(),
  reducedMotion: boolean('reduced_motion').default(false).notNull(),
  hapticFeedback: boolean('haptic_feedback').default(true).notNull(),
  notificationsEnabled: boolean('notifications_enabled').default(true).notNull(),
  savageModeEnabled: boolean('savage_mode_enabled').default(true).notNull(),
  savageIntensity: integer('savage_intensity').default(4).notNull(),
  savageStyle: text('savage_style').default('Auto').notNull(),
  savageVoicePersonality: text('savage_voice_personality').default('Savage Queen').notNull(),
  savageAnimationEnabled: boolean('savage_animation_enabled').default(true).notNull(),
  savageAutoExpression: boolean('savage_auto_expression').default(true).notNull(),
  savageComedyMemory: boolean('savage_comedy_memory').default(true).notNull(),
  savageProfanityEnabled: boolean('savage_profanity_enabled').default(false).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const assistantItems = pgTable(
  'assistant_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    itemType: text('item_type').notNull(),
    title: text('title').notNull(),
    content: text('content').notNull().default(''),
    priority: text('priority').notNull().default('medium'),
    category: text('category').notNull().default('General'),
    dueAt: text('due_at'),
    repeatRule: text('repeat_rule').default('none').notNull(),
    snoozedUntil: text('snoozed_until'),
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
    keyId: uuid('key_id'),
    keyLabel: text('key_label'),
    model: text('model').notNull(),
    endpoint: text('endpoint').notNull(),
    status: text('status').notNull(),
    latencyMs: integer('latency_ms').notNull().default(0),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('usage_logs_created_at_idx').on(table.createdAt),
    index('usage_logs_key_id_idx').on(table.keyId),
  ]
);

export const managedApiKeys = pgTable(
  'managed_api_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    label: text('label').notNull(),
    provider: text('provider').notNull().default('GEMINI'), // GEMINI | TWELVE_DATA | YOUTUBE | CUSTOM
    keyMasked: text('key_masked').notNull(),
    keyEncrypted: text('key_encrypted').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    priority: integer('priority').default(10).notNull(),
    modelOverride: text('model_override'),
    dailyQuotaLimit: integer('daily_quota_limit'),
    requestsToday: integer('requests_today').default(0).notNull(),
    quotaDate: text('quota_date').default('').notNull(),
    totalRequests: integer('total_requests').default(0).notNull(),
    successCount: integer('success_count').default(0).notNull(),
    errorCount: integer('error_count').default(0).notNull(),
    failoverCount: integer('failover_count').default(0).notNull(),
    maxRetries: integer('max_retries').default(2).notNull(),
    avgLatencyMs: integer('avg_latency_ms').default(0).notNull(),
    healthStatus: text('health_status').default('HEALTHY').notNull(), // HEALTHY | COOLDOWN | RATE_LIMITED | INVALID | DISABLED
    cooldownUntil: timestamp('cooldown_until'),
    lastSuccessAt: timestamp('last_success_at'),
    lastFailureAt: timestamp('last_failure_at'),
    lastHttpStatus: integer('last_http_status'),
    lastUsedAt: timestamp('last_used_at'),
    lastTestStatus: text('last_test_status').default('UNTESTED').notNull(), // UNTESTED | VALID | INVALID | RATE_LIMITED
    lastTestedAt: timestamp('last_tested_at'),
    lastError: text('last_error'),
    notes: text('notes').default('').notNull(),
    createdByAdminId: integer('created_by_admin_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('managed_api_keys_provider_idx').on(table.provider),
    index('managed_api_keys_priority_idx').on(table.priority),
  ]
);

export const userApiKeys = pgTable(
  'user_api_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    label: text('label').notNull().default('Personal Gemini Key'),
    provider: text('provider').notNull().default('GEMINI'),
    keyMasked: text('key_masked').notNull(),
    keyEncrypted: text('key_encrypted').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    lastTestStatus: text('last_test_status').default('UNTESTED').notNull(),
    lastTestedAt: timestamp('last_tested_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('user_api_keys_user_id_idx').on(table.userId)]
);

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userShortcuts = pgTable(
  'user_shortcuts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    prompt: text('prompt').notNull(),
    category: text('category').notNull().default('Productivity'),
    useVoice: boolean('use_voice').default(false).notNull(),
    isPinned: boolean('is_pinned').default(false).notNull(),
    usageCount: integer('usage_count').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('user_shortcuts_user_id_idx').on(table.userId)]
);

export const publicApis = pgTable(
  'public_apis',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    description: text('description').notNull(),
    docsUrl: text('docs_url').notNull(),
    endpointUrl: text('endpoint_url'),
    auth: text('auth').notNull().default('No'),
    https: boolean('https').notNull().default(true),
    cors: text('cors').notNull().default('Unknown'),
    provider: text('provider').notNull().default(''),
    keywords: text('keywords').notNull().default(''),
    searchTokens: text('search_tokens').notNull().default(''),
    verificationStatus: text('verification_status').notNull().default('UNVERIFIED'), // UNVERIFIED | REACHABLE | AUTH_REQUIRED | UNREACHABLE
    lastCheckedAt: timestamp('last_checked_at'),
    lastHttpStatus: integer('last_http_status'),
    cachedDocSummary: text('cached_doc_summary'),
    sourceRowHash: text('source_row_hash').notNull(),
    lastSyncedAt: timestamp('last_synced_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('public_apis_name_docs_uidx').on(table.name, table.docsUrl),
    index('public_apis_category_idx').on(table.category),
    index('public_apis_auth_idx').on(table.auth),
    index('public_apis_https_idx').on(table.https),
    index('public_apis_cors_idx').on(table.cors),
    index('public_apis_name_idx').on(table.name),
  ]
);

export const publicApiSyncState = pgTable('public_api_sync_state', {
  id: text('id').primaryKey(), // 'public-apis'
  sourceUrl: text('source_url').notNull(),
  lastAttemptAt: timestamp('last_attempt_at'),
  lastSuccessAt: timestamp('last_success_at'),
  status: text('status').notNull().default('IDLE'), // IDLE | SYNCING | READY | FALLBACK | ERROR
  totalApis: integer('total_apis').notNull().default(0),
  totalCategories: integer('total_categories').notNull().default(0),
  lastError: text('last_error'),
  etag: text('etag'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ---------------- Module 1: FAIZA Inbuilt Browser ----------------

export const browserSettings = pgTable(
  'browser_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    searchEngine: text('search_engine').notNull().default('gemini_web'), // gemini_web | duckduckgo
    homeUrl: text('home_url').notNull().default('https://en.wikipedia.org/wiki/Artificial_intelligence'),
    readerModeDefault: boolean('reader_mode_default').notNull().default(true),
    safeSearch: boolean('safe_search').notNull().default(true),
    blockTrackers: boolean('block_trackers').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('browser_settings_user_id_idx').on(table.userId)]
);

export const browserBookmarks = pgTable(
  'browser_bookmarks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    url: text('url').notNull(),
    folder: text('folder').notNull().default('General'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('browser_bookmarks_user_id_idx').on(table.userId),
    uniqueIndex('browser_bookmarks_user_url_uidx').on(table.userId, table.url),
  ]
);

export const browserHistory = pgTable(
  'browser_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    url: text('url').notNull(),
    title: text('title').notNull(),
    entryType: text('entry_type').notNull().default('PAGE'), // PAGE | SEARCH
    query: text('query'),
    visitedAt: timestamp('visited_at').defaultNow().notNull(),
  },
  (table) => [
    index('browser_history_user_id_idx').on(table.userId),
    index('browser_history_visited_at_idx').on(table.visitedAt),
  ]
);

// ---------------- Module 2: Screen Vision Sessions (metadata only, NO screenshots stored) ----------------

export const screenShareSessions = pgTable(
  'screen_share_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('ACTIVE'), // ACTIVE | PAUSED | STOPPED
    captureSource: text('capture_source').notNull().default('screen'),
    captureMode: text('capture_mode').notNull().default('ON_DEMAND'), // ON_DEMAND | CHANGE_TRIGGERED | INTERVAL
    intervalSec: integer('interval_sec').notNull().default(10),
    lastAnalyzedAt: timestamp('last_analyzed_at'),
    lastSummary: text('last_summary'),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    endedAt: timestamp('ended_at'),
  },
  (table) => [
    index('screen_share_sessions_user_id_idx').on(table.userId),
    index('screen_share_sessions_status_idx').on(table.status),
  ]
);

// ---------------- Module 3–5: Permissions, Device Connections, Automation & Audit Logs ----------------

export const permissionRecords = pgTable(
  'permission_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    permissionKey: text('permission_key').notNull(), // screen_viewing | screen_analysis | browser_access | mouse_control | keyboard_control | text_input | app_launching | file_access | device_automation
    granted: boolean('granted').notNull().default(false),
    requiresConfirmation: boolean('requires_confirmation').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('permission_records_user_key_uidx').on(table.userId, table.permissionKey),
    index('permission_records_user_id_idx').on(table.userId),
  ]
);

export const deviceConnections = pgTable(
  'device_connections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    platform: text('platform').notNull().default('WEB'), // WEB | WINDOWS | ANDROID | MACOS | LINUX
    agentType: text('agent_type').notNull().default('WEB_SANDBOX'), // WEB_SANDBOX | WINDOWS_NATIVE | ANDROID_ACCESSIBILITY
    tokenHash: text('token_hash').notNull(),
    capabilities: jsonb('capabilities')
      .$type<{
        supportsMouse: boolean;
        supportsKeyboard: boolean;
        supportsAppLaunch: boolean;
        supportsScreenCapture: boolean;
        supportsBrowserDom: boolean;
      }>()
      .notNull(),
    status: text('status').notNull().default('OFFLINE'), // ONLINE | OFFLINE | REVOKED
    lastHeartbeatAt: timestamp('last_heartbeat_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('device_connections_user_id_idx').on(table.userId),
    index('device_connections_status_idx').on(table.status),
  ]
);

export const automationTasks = pgTable(
  'automation_tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    goal: text('goal').notNull(),
    status: text('status').notNull().default('PLANNED'), // PLANNED | AWAITING_CONFIRMATION | RUNNING | COMPLETED | CANCELLED | FAILED
    requiresConfirmation: boolean('requires_confirmation').notNull().default(false),
    confirmedAt: timestamp('confirmed_at'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
  },
  (table) => [
    index('automation_tasks_user_id_idx').on(table.userId),
    index('automation_tasks_status_idx').on(table.status),
  ]
);

export const automationSteps = pgTable(
  'automation_steps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    taskId: uuid('task_id')
      .references(() => automationTasks.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    stepIndex: integer('step_index').notNull(),
    actionType: text('action_type').notNull(),
    target: text('target').notNull().default(''),
    payload: jsonb('payload').$type<Record<string, unknown>>(),
    requiresConfirmation: boolean('requires_confirmation').notNull().default(false),
    status: text('status').notNull().default('PENDING'), // PENDING | AWAITING_CONFIRMATION | RUNNING | VERIFIED | FAILED | CANCELLED
    verificationSummary: text('verification_summary'),
    executedAt: timestamp('executed_at'),
  },
  (table) => [
    index('automation_steps_task_id_idx').on(table.taskId),
    index('automation_steps_user_id_idx').on(table.userId),
  ]
);

export const actionLogs = pgTable(
  'action_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    module: text('module').notNull(), // BROWSER | VISION | DEVICE | AUTOMATION
    action: text('action').notNull(),
    target: text('target').notNull().default(''),
    status: text('status').notNull(), // ALLOWED | BLOCKED | PENDING_CONFIRM | EXECUTED | FAILED | STOPPED
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('action_logs_user_id_idx').on(table.userId),
    index('action_logs_created_at_idx').on(table.createdAt),
  ]
);

// ---------------- Trading Vision & Intelligence History ----------------

export const tradingAnalyses = pgTable(
  'trading_analyses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    asset: text('asset').notNull().default('Unknown'),
    timeframe: text('timeframe').notNull().default('Unknown'),
    dataSource: text('data_source').notNull().default('SCREEN_VISION'), // SCREEN_VISION | NUMERICAL_OHLCV | HYBRID
    marketCondition: text('market_condition').notNull().default('Unclear'),
    strategyDetected: text('strategy_detected').notNull().default('None'),
    decision: text('decision').notNull().default('NO SIGNAL'), // CALL BIAS | PUT BIAS | NO SIGNAL | INSUFFICIENT DATA
    setupStrength: integer('setup_strength').notNull().default(0),
    bullishScore: integer('bullish_score').notNull().default(0),
    bearishScore: integer('bearish_score').notNull().default(0),
    dataQuality: text('data_quality').notNull().default('Unverified'),
    strategyVersion: text('strategy_version').notNull().default('2.0.0'),
    analysisJson: jsonb('analysis_json').$type<Record<string, unknown>>().notNull(),
    reasoning: text('reasoning').notNull().default(''),
    snapshotDataUrl: text('snapshot_data_url'),
    outcome: text('outcome').notNull().default('PENDING'), // PENDING | WIN | LOSS | BREAKEVEN | SKIPPED
    outcomeNotes: text('outcome_notes'),
    verifiedAt: timestamp('verified_at'),
    analyzedAt: timestamp('analyzed_at').defaultNow().notNull(),
  },
  (table) => [
    index('trading_analyses_user_id_idx').on(table.userId),
    index('trading_analyses_asset_idx').on(table.asset),
    index('trading_analyses_decision_idx').on(table.decision),
    index('trading_analyses_outcome_idx').on(table.outcome),
    index('trading_analyses_analyzed_at_idx').on(table.analyzedAt),
  ]
);

export const usersRelations = relations(users, ({ many, one }) => ({
  conversations: many(conversations),
  memories: many(memories),
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  adminRole: one(adminRoles, {
    fields: [users.id],
    references: [adminRoles.userId],
  }),
  devices: many(registeredDevices),
  licenses: many(licenses),
  payments: many(payments),
  notifications: many(notifications),
  assistantItems: many(assistantItems),
  browserBookmarks: many(browserBookmarks),
  browserHistory: many(browserHistory),
  screenShareSessions: many(screenShareSessions),
  permissionRecords: many(permissionRecords),
  deviceConnections: many(deviceConnections),
  automationTasks: many(automationTasks),
  actionLogs: many(actionLogs),
  tradingAnalyses: many(tradingAnalyses),
}));

export const plansRelations = relations(plans, ({ many }) => ({
  features: many(planFeatures),
  licenses: many(licenses),
  redeemCodes: many(redeemCodes),
  payments: many(payments),
}));

export const planFeaturesRelations = relations(planFeatures, ({ one }) => ({
  plan: one(plans, {
    fields: [planFeatures.planId],
    references: [plans.id],
  }),
}));

export const userProfilesRelations = relations(userProfiles, ({ one }) => ({
  user: one(users, {
    fields: [userProfiles.userId],
    references: [users.id],
  }),
  activePlan: one(plans, {
    fields: [userProfiles.activePlanId],
    references: [plans.id],
  }),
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

export const automationTasksRelations = relations(automationTasks, ({ one, many }) => ({
  user: one(users, {
    fields: [automationTasks.userId],
    references: [users.id],
  }),
  steps: many(automationSteps),
}));

// ---------------- V3 Platform Tables: Feedback, Failover Logs, Announcements & Founder Brain ----------------

export const messageFeedback = pgTable(
  'message_feedback',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: uuid('message_id')
      .references(() => messages.id, { onDelete: 'cascade' })
      .notNull(),
    conversationId: uuid('conversation_id')
      .references(() => conversations.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    rating: text('rating').notNull(), // HELPFUL | NOT_HELPFUL | REPORT
    reason: text('reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('message_feedback_msg_user_uidx').on(table.messageId, table.userId),
    index('message_feedback_conv_idx').on(table.conversationId),
  ]
);

export const apiFailoverLogs = pgTable(
  'api_failover_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    fromKeyId: uuid('from_key_id'),
    fromKeyLabel: text('from_key_label'),
    toKeyId: uuid('to_key_id'),
    toKeyLabel: text('to_key_label'),
    model: text('model').notNull().default(''),
    endpoint: text('endpoint').notNull().default(''),
    httpStatus: integer('http_status'),
    reason: text('reason').notNull().default(''),
    latencyMs: integer('latency_ms').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('api_failover_logs_created_at_idx').on(table.createdAt),
    index('api_failover_logs_from_key_idx').on(table.fromKeyId),
  ]
);

export const systemAnnouncements = pgTable(
  'system_announcements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    category: text('category').notNull().default('ANNOUNCEMENT'), // ANNOUNCEMENT | SYSTEM | SECURITY | PLAN
    scope: text('scope').notNull().default('ALL'), // ALL | PLAN
    targetPlanCode: text('target_plan_code'),
    status: text('status').notNull().default('DRAFT'), // DRAFT | SCHEDULED | PUBLISHED | ARCHIVED
    scheduledAt: timestamp('scheduled_at'),
    publishedAt: timestamp('published_at'),
    createdByAdminId: integer('created_by_admin_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('system_announcements_status_idx').on(table.status),
    index('system_announcements_created_at_idx').on(table.createdAt),
  ]
);

export const founderProfiles = pgTable('founder_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerEmail: text('owner_email').notNull().unique(),
  fullName: text('full_name').notNull().default('Faisal Ahmed'),
  roleTitle: text('role_title').notNull().default('Creator & Founder of FAIZA AI'),
  bio: text('bio').notNull().default(''),
  primaryLanguage: text('primary_language').notNull().default('Bengali'),
  secondaryLanguage: text('secondary_language').notNull().default('English & Banglish'),
  workingStyle: text('working_style').notNull().default(''),
  communicationPrefs: text('communication_prefs').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const founderMemories = pgTable(
  'founder_memories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    category: text('category').notNull().default('PROJECT'), // PROJECT | GOAL | PREFERENCE | STYLE | KNOWLEDGE | DECISION
    title: text('title').notNull(),
    content: text('content').notNull(),
    projectKey: text('project_key'),
    source: text('source').notNull().default('MANUAL'),
    confidence: integer('confidence').notNull().default(100),
    approved: boolean('approved').notNull().default(true),
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('founder_memories_category_idx').on(table.category),
    index('founder_memories_enabled_idx').on(table.isEnabled),
  ]
);

export const automationStepsRelations = relations(automationSteps, ({ one }) => ({
  task: one(automationTasks, {
    fields: [automationSteps.taskId],
    references: [automationTasks.id],
  }),
}));

// ---------------- V4 Advanced Gaming Ecosystem Tables ----------------

export const arcadePlayerProfiles = pgTable(
  'arcade_player_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    username: text('username').notNull(),
    avatarUrl: text('avatar_url'),
    xp: integer('xp').notNull().default(0),
    level: integer('level').notNull().default(1),
    faizaCoins: integer('faiza_coins').notNull().default(0),
    totalGamesPlayed: integer('total_games_played').notNull().default(0),
    totalWins: integer('total_wins').notNull().default(0),
    multiplayerMatches: integer('multiplayer_matches').notNull().default(0),
    multiplayerWins: integer('multiplayer_wins').notNull().default(0),
    totalScore: integer('total_score').notNull().default(0),
    achievementPoints: integer('achievement_points').notNull().default(0),
    favoriteGameId: text('favorite_game_id'),
    playedGamesJson: jsonb('played_games_json').$type<string[]>().notNull().default([]),
    dailyStreak: integer('daily_streak').notNull().default(0),
    longestStreak: integer('longest_streak').notNull().default(0),
    lastChallengeCompletedDate: text('last_challenge_completed_date'),
    dailyChallengesCompletedCount: integer('daily_challenges_completed_count').notNull().default(0),
    companionEnabled: boolean('companion_enabled').notNull().default(true),
    companionFrequency: text('companion_frequency').notNull().default('normal'),
    companionLanguage: text('companion_language').notNull().default('Auto'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('arcade_profiles_total_score_idx').on(table.totalScore),
    index('arcade_profiles_xp_idx').on(table.xp),
  ]
);

export const arcadeGameSessions = pgTable(
  'arcade_game_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    sessionTokenHash: text('session_token_hash').notNull().unique(),
    gameId: text('game_id').notNull(),
    difficulty: text('difficulty').notNull().default('normal'),
    mode: text('mode').notNull().default('solo'),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    submittedAt: timestamp('submitted_at'),
    submittedScore: integer('submitted_score'),
    isCompleted: boolean('is_completed').notNull().default(false),
  },
  (table) => [
    index('arcade_sessions_user_id_idx').on(table.userId),
    index('arcade_sessions_started_at_idx').on(table.startedAt),
  ]
);

export const arcadeScoreEntries = pgTable(
  'arcade_score_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    sessionId: uuid('session_id')
      .references(() => arcadeGameSessions.id, { onDelete: 'set null' })
      .unique(),
    gameId: text('game_id').notNull(),
    difficulty: text('difficulty').notNull().default('normal'),
    score: integer('score').notNull().default(0),
    won: boolean('won').notNull().default(false),
    perfectRun: boolean('perfect_run').notNull().default(false),
    durationSec: integer('duration_sec').notNull().default(0),
    livesRemaining: integer('lives_remaining'),
    levelsCleared: integer('levels_cleared').notNull().default(0),
    source: text('source').notNull().default('solo'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('arcade_scores_user_id_idx').on(table.userId),
    index('arcade_scores_game_id_idx').on(table.gameId),
    index('arcade_scores_created_at_idx').on(table.createdAt),
    index('arcade_scores_score_idx').on(table.score),
  ]
);

export const arcadeUserAchievements = pgTable(
  'arcade_user_achievements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    achievementKey: text('achievement_key').notNull(),
    progress: integer('progress').notNull().default(0),
    target: integer('target').notNull().default(1),
    unlocked: boolean('unlocked').notNull().default(false),
    unlockedAt: timestamp('unlocked_at'),
    xpRewarded: integer('xp_rewarded').notNull().default(0),
    coinsRewarded: integer('coins_rewarded').notNull().default(0),
  },
  (table) => [
    uniqueIndex('arcade_user_achievements_user_key_uidx').on(table.userId, table.achievementKey),
    index('arcade_user_achievements_user_id_idx').on(table.userId),
  ]
);

export const arcadeDailyChallengeCompletions = pgTable(
  'arcade_daily_challenge_completions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    challengeDate: text('challenge_date').notNull(),
    challengeKey: text('challenge_key').notNull(),
    title: text('title').notNull(),
    difficulty: text('difficulty').notNull().default('normal'),
    progress: integer('progress').notNull().default(0),
    target: integer('target').notNull().default(1),
    completed: boolean('completed').notNull().default(false),
    completedAt: timestamp('completed_at'),
    rewardClaimed: boolean('reward_claimed').notNull().default(false),
    xpReward: integer('xp_reward').notNull().default(0),
    coinsReward: integer('coins_reward').notNull().default(0),
  },
  (table) => [
    uniqueIndex('arcade_daily_user_date_key_uidx').on(
      table.userId,
      table.challengeDate,
      table.challengeKey
    ),
    index('arcade_daily_user_id_idx').on(table.userId),
    index('arcade_daily_date_idx').on(table.challengeDate),
  ]
);

export const arcadeMultiplayerMatches = pgTable(
  'arcade_multiplayer_matches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roomCode: text('room_code').notNull(),
    gameId: text('game_id').notNull(),
    hostUserId: integer('host_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    guestUserId: integer('guest_user_id').references(() => users.id, { onDelete: 'set null' }),
    winnerUserId: integer('winner_user_id').references(() => users.id, { onDelete: 'set null' }),
    isDraw: boolean('is_draw').notNull().default(false),
    hostScore: integer('host_score').notNull().default(0),
    guestScore: integer('guest_score').notNull().default(0),
    durationSec: integer('duration_sec').notNull().default(0),
    endedReason: text('ended_reason').notNull().default('normal'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('arcade_mp_host_idx').on(table.hostUserId),
    index('arcade_mp_guest_idx').on(table.guestUserId),
    index('arcade_mp_created_at_idx').on(table.createdAt),
  ]
);

// ---------------- V5 Multi-Agent Orchestration Engine Tables ----------------

export const multiAgentRuns = pgTable(
  'multi_agent_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    prompt: text('prompt').notNull(),
    dispatchMode: text('dispatch_mode').notNull().default('auto'), // auto | force_team | direct
    activePersonality: text('active_personality').notNull().default('normal'),
    status: text('status').notNull().default('QUEUED'), // QUEUED | PLANNING | RUNNING | AWAITING_CONFIRMATION | REVIEWING | COMPLETED | PARTIAL | FAILED | CANCELLED
    requiresMultiAgent: boolean('requires_multi_agent').notNull().default(false),
    complexity: text('complexity').notNull().default('simple'), // simple | moderate | complex
    planReasoning: text('plan_reasoning').notNull().default(''),
    planJson: jsonb('plan_json').$type<Record<string, unknown>>(),
    finalResult: text('final_result'),
    conflictsResolvedJson: jsonb('conflicts_resolved_json').$type<string[]>().notNull().default([]),
    budgetJson: jsonb('budget_json').$type<Record<string, unknown>>().notNull(),
    usageJson: jsonb('usage_json').$type<Record<string, unknown>>().notNull(),
    totalRequests: integer('total_requests').notNull().default(0),
    totalTokens: integer('total_tokens').notNull().default(0),
    estimatedCostMicroUsd: integer('estimated_cost_micro_usd').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    errorMessage: text('error_message'),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('multi_agent_runs_user_id_idx').on(table.userId),
    index('multi_agent_runs_status_idx').on(table.status),
    index('multi_agent_runs_created_at_idx').on(table.createdAt),
  ]
);

export const multiAgentSteps = pgTable(
  'multi_agent_steps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    runId: uuid('run_id')
      .references(() => multiAgentRuns.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    taskKey: text('task_key').notNull(),
    agentId: text('agent_id').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    dependsOnJson: jsonb('depends_on_json').$type<string[]>().notNull().default([]),
    waveIndex: integer('wave_index').notNull().default(0),
    priority: text('priority').notNull().default('medium'),
    expectedOutput: text('expected_output').notNull().default(''),
    requestedTool: text('requested_tool'),
    status: text('status').notNull().default('Waiting'), // Idle | Planning | Waiting | Working | Reviewing | Completed | Failed | Cancelled
    retryCount: integer('retry_count').notNull().default(0),
    maxRetries: integer('max_retries').notNull().default(2),
    durationMs: integer('duration_ms').notNull().default(0),
    providerUsed: text('provider_used'),
    modelUsed: text('model_used'),
    promptTokens: integer('prompt_tokens').notNull().default(0),
    completionTokens: integer('completion_tokens').notNull().default(0),
    estimatedCostMicroUsd: integer('estimated_cost_micro_usd').notNull().default(0),
    outputJson: jsonb('output_json').$type<Record<string, unknown>>(),
    toolOutputsJson: jsonb('tool_outputs_json')
      .$type<Array<{ tool: string; summary: string; ok: boolean }>>()
      .notNull()
      .default([]),
    confirmationRequired: boolean('confirmation_required').notNull().default(false),
    confirmationApproved: boolean('confirmation_approved'),
    confirmationReason: text('confirmation_reason'),
    confirmationAction: text('confirmation_action'),
    errorMessage: text('error_message'),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('multi_agent_steps_run_task_uidx').on(table.runId, table.taskKey),
    index('multi_agent_steps_run_id_idx').on(table.runId),
    index('multi_agent_steps_user_id_idx').on(table.userId),
    index('multi_agent_steps_status_idx').on(table.status),
  ]
);

export const multiAgentWorkspaceEntries = pgTable(
  'multi_agent_workspace_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    runId: uuid('run_id')
      .references(() => multiAgentRuns.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    taskKey: text('task_key').notNull(),
    authorAgentId: text('author_agent_id').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    evidenceJson: jsonb('evidence_json')
      .$type<Array<{ source: string; title?: string; snippet: string; url?: string }>>()
      .notNull()
      .default([]),
    confidence: integer('confidence_pct').notNull().default(80),
    approved: boolean('approved').notNull().default(true),
    visibleToAgentsJson: jsonb('visible_to_agents_json').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('multi_agent_workspace_run_id_idx').on(table.runId),
    index('multi_agent_workspace_user_id_idx').on(table.userId),
  ]
);

export const multiAgentRunsRelations = relations(multiAgentRuns, ({ one, many }) => ({
  user: one(users, {
    fields: [multiAgentRuns.userId],
    references: [users.id],
  }),
  steps: many(multiAgentSteps),
  workspaceEntries: many(multiAgentWorkspaceEntries),
}));

export const multiAgentStepsRelations = relations(multiAgentSteps, ({ one }) => ({
  run: one(multiAgentRuns, {
    fields: [multiAgentSteps.runId],
    references: [multiAgentRuns.id],
  }),
  user: one(users, {
    fields: [multiAgentSteps.userId],
    references: [users.id],
  }),
}));

export const multiAgentWorkspaceEntriesRelations = relations(
  multiAgentWorkspaceEntries,
  ({ one }) => ({
    run: one(multiAgentRuns, {
      fields: [multiAgentWorkspaceEntries.runId],
      references: [multiAgentRuns.id],
    }),
    user: one(users, {
      fields: [multiAgentWorkspaceEntries.userId],
      references: [users.id],
    }),
  })
);

// ---------------- FAIZA AI Poster Studio Tables ----------------

export const posterProjects = pgTable(
  'poster_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Islamic'),
    width: integer('width').notNull().default(1080),
    height: integer('height').notNull().default(1080),
    thumbnailDataUrl: text('thumbnail_data_url'),
    documentJson: jsonb('document_json').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('poster_projects_user_id_idx').on(table.userId),
    index('poster_projects_updated_at_idx').on(table.updatedAt),
  ]
);

export const posterCustomTemplates = pgTable(
  'poster_custom_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    category: text('category').notNull().default('Islamic'),
    subCategory: text('sub_category').notNull().default('Custom'),
    width: integer('width').notNull().default(1080),
    height: integer('height').notNull().default(1080),
    thumbnailDataUrl: text('thumbnail_data_url'),
    templateJson: jsonb('template_json').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('poster_custom_templates_user_id_idx').on(table.userId),
  ]
);

export const posterAssets = pgTable(
  'poster_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    assetType: text('asset_type').notNull().default('character'), // character | background | element
    mimeType: text('mime_type').notNull(),
    dataUrl: text('data_url').notNull(),
    width: integer('width'),
    height: integer('height'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('poster_assets_user_id_idx').on(table.userId),
    index('poster_assets_type_idx').on(table.assetType),
  ]
);

export const posterFonts = pgTable(
  'poster_fonts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    familyName: text('family_name').notNull(),
    format: text('format').notNull(), // ttf | otf | woff | woff2
    dataUrl: text('data_url').notNull(),
    isFavorite: boolean('is_favorite').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('poster_fonts_user_id_idx').on(table.userId),
  ]
);

// ---------------- FAIZA AI Mascot Logo Studio Table ----------------

export const mascotLogoProjects = pgTable(
  'mascot_logo_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    logoCategory: text('logo_category').notNull().default('esports-gaming'),
    styleCategory: text('style_category').notNull().default('neon-anime-esports'),
    sourceType: text('source_type').notNull().default('generated'), // generated | template | user-created
    isFavorite: boolean('is_favorite').notNull().default(false),
    thumbnailDataUrl: text('thumbnail_data_url'),
    providerUsed: text('provider_used'),
    modelUsed: text('model_used'),
    documentJson: jsonb('document_json').$type<Record<string, unknown>>().notNull(),
    configJson: jsonb('config_json').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('mascot_logo_projects_user_id_idx').on(table.userId),
    index('mascot_logo_projects_fav_idx').on(table.isFavorite),
    index('mascot_logo_projects_updated_at_idx').on(table.updatedAt),
  ]
);

// ---------------- FAIZA AI Visual Intelligence & Design Reference Library ----------------

export const designReferences = pgTable(
  'design_references',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    familyId: text('family_id').notNull().default('ban-marketing'),
    imageDataUrl: text('image_data_url').notNull(),
    tagsJson: jsonb('tags_json').$type<string[]>().notNull().default([]),
    summary: text('summary').notNull().default(''),
    profileJson: jsonb('profile_json').$type<Record<string, unknown>>().notNull(),
    isFavorite: boolean('is_favorite').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('design_references_user_id_idx').on(table.userId),
    index('design_references_family_idx').on(table.familyId),
    index('design_references_fav_idx').on(table.isFavorite),
    index('design_references_created_at_idx').on(table.createdAt),
  ]
);

// ---------------- FAIZA AI Autonomous Agentic Mode (25+ Step DeepSeek Agent) ----------------

export const agenticTasks = pgTable(
  'agentic_tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    objective: text('objective').notNull(),
    complexity: text('complexity').notNull().default('COMPLEX'), // SIMPLE | MODERATE | COMPLEX | DEEP_RESEARCH
    domain: text('domain').notNull().default('GENERAL'),
    status: text('status').notNull().default('IDLE'), // IDLE | PLANNING | RUNNING | WAITING_FOR_APPROVAL | PAUSED | RETRYING | COMPLETED | FAILED | CANCELLED
    currentPhase: text('current_phase').notNull().default('IDLE'),
    currentStepIndex: integer('current_step_index').notNull().default(0),
    totalSteps: integer('total_steps').notNull().default(0),
    completedSteps: integer('completed_steps').notNull().default(0),
    failedSteps: integer('failed_steps').notNull().default(0),
    blockedSteps: integer('blocked_steps').notNull().default(0),
    unverifiedSteps: integer('unverified_steps').notNull().default(0),
    retryCount: integer('retry_count').notNull().default(0),
    tokenBudget: integer('token_budget').notNull().default(120000),
    tokensUsed: integer('tokens_used').notNull().default(0),
    promptTokens: integer('prompt_tokens').notNull().default(0),
    completionTokens: integer('completion_tokens').notNull().default(0),
    estimatedCostUsd: text('estimated_cost_usd').notNull().default('0'),
    maxSteps: integer('max_steps').notNull().default(40),
    maxRuntimeSec: integer('max_runtime_sec').notNull().default(300),
    retryBudget: integer('retry_budget').notNull().default(12),
    providerUsed: text('provider_used').notNull().default('deepseek'),
    modelUsed: text('model_used').notNull().default('deepseek-chat'),
    allowFallback: boolean('allow_fallback').notNull().default(true),
    pendingApprovalStepId: uuid('pending_approval_step_id'),
    planSummary: text('plan_summary'),
    checkpointJson: jsonb('checkpoint_json').$type<Record<string, unknown>>(),
    contextSummary: text('context_summary'),
    finalReportMd: text('final_report_md'),
    findingsJson: jsonb('findings_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
    recommendationsJson: jsonb('recommendations_json').$type<string[]>().notNull().default([]),
    limitationsJson: jsonb('limitations_json').$type<string[]>().notNull().default([]),
    sourcesJson: jsonb('sources_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
    errorMessage: text('error_message'),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('agentic_tasks_user_id_idx').on(table.userId),
    index('agentic_tasks_status_idx').on(table.status),
    index('agentic_tasks_created_at_idx').on(table.createdAt),
  ]
);

export const agenticSteps = pgTable(
  'agentic_steps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    taskId: uuid('task_id')
      .references(() => agenticTasks.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    stepIndex: integer('step_index').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    objective: text('objective').notNull().default(''),
    toolName: text('tool_name').notNull(),
    inputParams: jsonb('input_params').$type<Record<string, unknown>>().notNull().default({}),
    expectedResult: text('expected_result').notNull().default(''),
    riskLevel: text('risk_level').notNull().default('LOW'),
    requiresApproval: boolean('requires_approval').notNull().default(false),
    verificationMethod: text('verification_method').notNull().default(''),
    retryPolicy: jsonb('retry_policy').$type<{ maxAttempts: number; backoffMs: number; fallbackTool?: string }>().notNull(),
    dependencies: jsonb('dependencies').$type<number[]>().notNull().default([]),
    status: text('status').notNull().default('PENDING'),
    attempts: integer('attempts').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    outputJson: jsonb('output_json').$type<Record<string, unknown>>(),
    verificationStatus: text('verification_status').notNull().default('PENDING'),
    verificationSummary: text('verification_summary'),
    recoveryNote: text('recovery_note'),
    errorMessage: text('error_message'),
    approvedAt: timestamp('approved_at'),
    rejectedAt: timestamp('rejected_at'),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('agentic_steps_task_id_idx').on(table.taskId),
    index('agentic_steps_user_id_idx').on(table.userId),
    uniqueIndex('agentic_steps_task_idx_uidx').on(table.taskId, table.stepIndex),
  ]
);

export const agenticLogs = pgTable(
  'agentic_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    taskId: uuid('task_id')
      .references(() => agenticTasks.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    stepIndex: integer('step_index'),
    phase: text('phase').notNull().default('IDLE'),
    level: text('level').notNull().default('INFO'),
    message: text('message').notNull(),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('agentic_logs_task_id_idx').on(table.taskId),
    index('agentic_logs_created_at_idx').on(table.createdAt),
  ]
);

// ---------------- FAIZA Voice Studio (AI Transcription, Diarization, Translation & Export) ----------------

export const voiceStudioProjects = pgTable(
  'voice_studio_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    status: text('status').notNull().default('uploaded'),
    stageLabel: text('stage_label').notNull().default('Ready to transcribe'),
    progressPct: integer('progress_pct').notNull().default(0),
    chunksTotal: integer('chunks_total').notNull().default(0),
    chunksDone: integer('chunks_done').notNull().default(0),
    sourceLanguage: text('source_language').notNull().default('auto'),
    detectedLanguage: text('detected_language'),
    sttProviderRequested: text('stt_provider_requested').notNull().default('auto'),
    sttProviderUsed: text('stt_provider_used'),
    removeFillerWords: boolean('remove_filler_words').notNull().default(false),
    enableDiarization: boolean('enable_diarization').notNull().default(true),
    storageKey: text('storage_key'),
    audioStorageKey: text('audio_storage_key'),
    thumbnailDataUrl: text('thumbnail_data_url'),
    mediaExpired: boolean('media_expired').notNull().default(false),
    retentionHours: integer('retention_hours').notNull().default(48),
    mediaJson: jsonb('media_json').$type<Record<string, unknown>>().notNull(),
    captionStyleJson: jsonb('caption_style_json').$type<Record<string, unknown>>().notNull(),
    podcastToolsJson: jsonb('podcast_tools_json').$type<Record<string, unknown>>().notNull().default({}),
    highlightsJson: jsonb('highlights_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
    audioProcessingJson: jsonb('audio_processing_json').$type<Record<string, unknown>>(),
    processingLogsJson: jsonb('processing_logs_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
    usageStatsJson: jsonb('usage_stats_json').$type<Record<string, unknown>>(),
    lastJobOptionsJson: jsonb('last_job_options_json').$type<Record<string, unknown>>(),
    errorMessage: text('error_message'),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('voice_studio_projects_user_id_idx').on(table.userId),
    index('voice_studio_projects_status_idx').on(table.status),
    index('voice_studio_projects_expires_at_idx').on(table.expiresAt),
  ]
);

export const voiceStudioSpeakers = pgTable(
  'voice_studio_speakers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => voiceStudioProjects.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    labelKey: text('label_key').notNull(),
    displayName: text('display_name').notNull(),
    color: text('color').notNull().default('#4ade80'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('voice_studio_speakers_project_idx').on(table.projectId),
    uniqueIndex('voice_studio_speakers_proj_key_uidx').on(table.projectId, table.labelKey),
  ]
);

export const voiceStudioSegments = pgTable(
  'voice_studio_segments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => voiceStudioProjects.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    segmentIndex: integer('segment_index').notNull(),
    speakerKey: text('speaker_key').notNull().default('speaker_1'),
    startMs: integer('start_ms').notNull().default(0),
    endMs: integer('end_ms').notNull().default(0),
    text: text('text').notNull(),
    originalText: text('original_text').notNull(),
    correctedText: text('corrected_text'),
    language: text('language'),
    confidence: integer('confidence'), // 0..100 integer pct when engine provides it
    wordsJson: jsonb('words_json').$type<Array<Record<string, unknown>>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('voice_studio_segments_project_idx').on(table.projectId),
    uniqueIndex('voice_studio_segments_proj_idx_uidx').on(table.projectId, table.segmentIndex),
  ]
);

export const voiceStudioTranslations = pgTable(
  'voice_studio_translations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => voiceStudioProjects.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    targetLanguage: text('target_language').notNull(),
    translationStyle: text('translation_style').notNull().default('natural'),
    providerUsed: text('provider_used').notNull().default('gemini'),
    segmentsJson: jsonb('segments_json').$type<Array<Record<string, unknown>>>().notNull(),
    fullText: text('full_text').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('voice_studio_translations_project_idx').on(table.projectId),
    uniqueIndex('voice_studio_translations_proj_lang_uidx').on(table.projectId, table.targetLanguage),
  ]
);

export const voiceStudioExports = pgTable(
  'voice_studio_exports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => voiceStudioProjects.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    format: text('format').notNull(),
    filename: text('filename').notNull(),
    storageKey: text('storage_key').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull().default(0),
    language: text('language'),
    status: text('status').notNull().default('ready'),
    errorMessage: text('error_message'),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('voice_studio_exports_project_idx').on(table.projectId),
    index('voice_studio_exports_user_idx').on(table.userId),
    index('voice_studio_exports_expires_idx').on(table.expiresAt),
  ]
);

// ---------------- FAIZA Notification Intelligence Tables ----------------

export const notificationIntelItems = pgTable(
  'notification_intel_items',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    externalKey: text('external_key').notNull(),
    packageName: text('package_name').notNull(),
    appId: text('app_id').notNull(),
    appName: text('app_name').notNull(),
    sender: text('sender').notNull(),
    title: text('title').notNull().default(''),
    messagePreview: text('message_preview').notNull().default(''),
    wasMasked: boolean('was_masked').notNull().default(false),
    isGroup: boolean('is_group').notNull().default(false),
    category: text('category').notNull().default('normal'),
    confidence: text('confidence').notNull().default('0.55'),
    priority: text('priority').notNull().default('normal'),
    safetyLevel: text('safety_level').notNull().default('safe'),
    isRead: boolean('is_read').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    isPriorityPinned: boolean('is_priority_pinned').notNull().default(false),
    isSilent: boolean('is_silent').notNull().default(false),
    supportsRemoteInput: boolean('supports_remote_input').notNull().default(false),
    replyStatus: text('reply_status').notNull().default('none'),
    replyDraft: text('reply_draft'),
    replySentText: text('reply_sent_text'),
    replyError: text('reply_error'),
    replyProvider: text('reply_provider'),
    replyUpdatedAt: timestamp('reply_updated_at'),
    fingerprint: text('fingerprint').notNull(),
    analysisJson: jsonb('analysis_json'),
    userCorrectedCategory: text('user_corrected_category'),
    source: text('source').notNull().default('android_listener'),
    receivedAt: timestamp('received_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('notif_intel_items_user_ext_uidx').on(table.userId, table.externalKey),
    index('notif_intel_items_user_received_idx').on(table.userId, table.receivedAt),
    index('notif_intel_items_user_category_idx').on(table.userId, table.category),
    index('notif_intel_items_user_read_idx').on(table.userId, table.isRead),
    index('notif_intel_items_user_pkg_idx').on(table.userId, table.packageName),
    index('notif_intel_items_fingerprint_idx').on(table.userId, table.fingerprint),
  ]
);

export const notificationIntelRules = pgTable(
  'notification_intel_rules',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    enabled: boolean('enabled').notNull().default(true),
    conditionsJson: jsonb('conditions_json').notNull(),
    actionsJson: jsonb('actions_json').notNull(),
    replyStyle: text('reply_style').notNull().default('natural'),
    customReplyTemplate: text('custom_reply_template'),
    lastTriggeredAt: timestamp('last_triggered_at'),
    triggerCount: integer('trigger_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('notif_intel_rules_user_idx').on(table.userId),
    index('notif_intel_rules_user_enabled_idx').on(table.userId, table.enabled),
  ]
);

export const notificationIntelRuleLogs = pgTable(
  'notification_intel_rule_logs',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    ruleId: text('rule_id').notNull(),
    ruleName: text('rule_name').notNull(),
    notificationId: text('notification_id'),
    sender: text('sender'),
    appName: text('app_name'),
    matched: boolean('matched').notNull().default(false),
    isDryRun: boolean('is_dry_run').notNull().default(false),
    actionsTriggeredJson: jsonb('actions_triggered_json').notNull(),
    outcome: text('outcome').notNull().default(''),
    executedAt: timestamp('executed_at').defaultNow().notNull(),
  },
  (table) => [
    index('notif_intel_rule_logs_user_idx').on(table.userId, table.executedAt),
    index('notif_intel_rule_logs_rule_idx').on(table.ruleId),
  ]
);

export const notificationIntelSummaries = pgTable(
  'notification_intel_summaries',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    windowKey: text('window_key').notNull(),
    fromIso: text('from_iso').notNull(),
    toIso: text('to_iso').notNull(),
    language: text('language').notNull().default('english'),
    headline: text('headline').notNull(),
    payloadJson: jsonb('payload_json').notNull(),
    totalAnalyzed: integer('total_analyzed').notNull().default(0),
    generatedBy: text('generated_by').notNull().default('local_digest'),
    providerUsed: text('provider_used'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('notif_intel_summaries_user_idx').on(table.userId, table.createdAt),
  ]
);

// =========================================================================
// AI SIR — Smart Education & Learning Hub (Developed by Faisal Ahmed)
// =========================================================================

export const eduStudentProfiles = pgTable('edu_student_profiles', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  studentName: text('student_name').notNull().default('Student'),
  classLevel: text('class_level').notNull().default('10'),
  board: text('board').notNull().default('Dhaka'),
  preferredLanguage: text('preferred_language').notNull().default('bangla'),
  memoryConsent: boolean('memory_consent').notNull().default(false),
  targetExamName: text('target_exam_name').notNull().default('SSC Final Exam'),
  targetExamDate: text('target_exam_date'),
  dailyGoalMinutes: integer('daily_goal_minutes').notNull().default(120),
  selectedSubjectId: text('selected_subject_id'),
  learningNotesSummary: text('learning_notes_summary').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const eduTutorSessions = pgTable(
  'edu_tutor_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    classLevel: text('class_level').notNull().default('10'),
    subjectId: text('subject_id').notNull(),
    subjectName: text('subject_name').notNull(),
    chapterTitle: text('chapter_title').notNull().default('General'),
    topic: text('topic').notNull().default(''),
    language: text('language').notNull().default('bangla'),
    curriculumEdition: text('curriculum_edition').notNull().default('NCTB Class 9–10'),
    messagesJson: jsonb('messages_json').notNull(),
    studyNotesJson: jsonb('study_notes_json').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_tutor_sessions_user_idx').on(table.userId, table.updatedAt),
  ]
);

export const eduMathHistory = pgTable(
  'edu_math_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull().default('algebra'),
    problemText: text('problem_text').notNull(),
    language: text('language').notNull().default('bangla'),
    imageAttached: boolean('image_attached').notNull().default(false),
    resultJson: jsonb('result_json').notNull(),
    providerUsed: text('provider_used'),
    modelUsed: text('model_used'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_math_history_user_idx').on(table.userId, table.createdAt),
  ]
);

export const eduMcqSets = pgTable(
  'edu_mcq_sets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    classLevel: text('class_level').notNull().default('10'),
    subjectId: text('subject_id').notNull(),
    subjectName: text('subject_name').notNull(),
    chapterTitle: text('chapter_title').notNull().default('General'),
    topic: text('topic').notNull().default(''),
    difficulty: text('difficulty').notNull().default('medium'),
    questionCount: integer('question_count').notNull().default(10),
    questionsJson: jsonb('questions_json').notNull(),
    bestScore: integer('best_score'),
    lastScore: integer('last_score'),
    attemptsCount: integer('attempts_count').notNull().default(0),
    providerUsed: text('provider_used'),
    modelUsed: text('model_used'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_mcq_sets_user_idx').on(table.userId, table.createdAt),
  ]
);

export const eduExams = pgTable(
  'edu_exams',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    examType: text('exam_type').notNull().default('ssc_mock'),
    classLevel: text('class_level').notNull().default('10'),
    subjectIdsJson: jsonb('subject_ids_json').notNull(),
    subjectNamesJson: jsonb('subject_names_json').notNull(),
    chapterTitle: text('chapter_title').notNull().default('Mixed Chapters'),
    durationSec: integer('duration_sec').notNull().default(900),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    endsAt: timestamp('ends_at').notNull(),
    submittedAt: timestamp('submitted_at'),
    status: text('status').notNull().default('in_progress'),
    autoSubmitted: boolean('auto_submitted').notNull().default(false),
    parentExamId: uuid('parent_exam_id'),
    questionsJson: jsonb('questions_json').notNull(),
    answersJson: jsonb('answers_json').notNull(),
    reviewFlagsJson: jsonb('review_flags_json').notNull(),
    analysisJson: jsonb('analysis_json'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_exams_user_idx').on(table.userId, table.createdAt),
    index('edu_exams_status_idx').on(table.userId, table.status),
  ]
);

export const eduOcrScans = pgTable(
  'edu_ocr_scans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    sourceMode: text('source_mode').notNull().default('upload'),
    detectedLanguage: text('detected_language').notNull().default('Auto'),
    rawText: text('raw_text').notNull(),
    formattedText: text('formatted_text').notNull(),
    suggestedCorrections: text('suggested_corrections'),
    correctionSummary: text('correction_summary'),
    correctionStatus: text('correction_status').notNull().default('none'),
    activeText: text('active_text').notNull(),
    mathFormulasJson: jsonb('math_formulas_json').notNull(),
    headingsJson: jsonb('headings_json').notNull(),
    providerUsed: text('provider_used'),
    modelUsed: text('model_used'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_ocr_scans_user_idx').on(table.userId, table.createdAt),
  ]
);

export const eduPdfDocuments = pgTable(
  'edu_pdf_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    subjectName: text('subject_name').notNull().default('General'),
    chapterTitle: text('chapter_title').notNull().default(''),
    filename: text('filename').notNull(),
    pageCount: integer('page_count').notNull().default(1),
    sizeBytes: integer('size_bytes').notNull().default(0),
    chunksJson: jsonb('chunks_json').notNull(),
    artifactsJson: jsonb('artifacts_json').notNull(),
    providerUsed: text('provider_used'),
    modelUsed: text('model_used'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_pdf_documents_user_idx').on(table.userId, table.createdAt),
  ]
);

export const eduHomeworkItems = pgTable(
  'edu_homework_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    subjectName: text('subject_name').notNull(),
    chapterTitle: text('chapter_title').notNull().default(''),
    dueDate: text('due_date').notNull(),
    priority: text('priority').notNull().default('medium'),
    estimatedMinutes: integer('estimated_minutes').notNull().default(45),
    scheduledDate: text('scheduled_date'),
    scheduledSlot: text('scheduled_slot'),
    status: text('status').notNull().default('pending'),
    notes: text('notes').notNull().default(''),
    reminderEnabled: boolean('reminder_enabled').notNull().default(false),
    reminderAt: text('reminder_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_homework_user_due_idx').on(table.userId, table.dueDate),
  ]
);

export const eduPracticeLogs = pgTable(
  'edu_practice_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    toolKind: text('tool_kind').notNull(),
    mode: text('mode').notNull().default('conversation'),
    minutesSpent: integer('minutes_spent').notNull().default(5),
    payloadJson: jsonb('payload_json').notNull(),
    providerUsed: text('provider_used'),
    modelUsed: text('model_used'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('edu_practice_logs_user_kind_idx').on(table.userId, table.toolKind, table.createdAt),
  ]
);

// ============================================================================
// FAIZA BOOKS — Digital Bookstore, Automatic Sales, Library & Admin System
// ============================================================================

export const bookCategories = pgTable(
  'book_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull().default(''),
    imageUrl: text('image_url'),
    parentId: uuid('parent_id'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('book_categories_sort_idx').on(table.sortOrder, table.isActive),
  ]
);

export const bookAuthors = pgTable('book_authors', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  bio: text('bio').notNull().default(''),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookPublishers = pgTable('book_publishers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  website: text('website'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const books = pgTable(
  'books',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull().default(''),
    categoryId: uuid('category_id').references(() => bookCategories.id, { onDelete: 'set null' }),
    authorId: uuid('author_id').references(() => bookAuthors.id, { onDelete: 'set null' }),
    publisherId: uuid('publisher_id').references(() => bookPublishers.id, { onDelete: 'set null' }),
    coverUrl: text('cover_url'),
    previewImagesJson: jsonb('preview_images_json').notNull().default([]),
    language: text('language').notNull().default('Bangla'),
    pageCount: integer('page_count').notNull().default(0),
    publishedDate: text('published_date'),
    isbn: text('isbn'),
    tagsJson: jsonb('tags_json').notNull().default([]),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    isFree: boolean('is_free').notNull().default(false),
    originalPriceBdt: integer('original_price_bdt').notNull().default(0),
    sellingPriceBdt: integer('selling_price_bdt').notNull().default(0),
    salePriceBdt: integer('sale_price_bdt'),
    saleStartsAt: timestamp('sale_starts_at'),
    saleEndsAt: timestamp('sale_ends_at'),
    accessPolicy: text('access_policy').notNull().default('read_and_download'),
    accessDurationDays: integer('access_duration_days'),
    status: text('status').notNull().default('draft'),
    isFeatured: boolean('is_featured').notNull().default(false),
    isBestseller: boolean('is_bestseller').notNull().default(false),
    isTrending: boolean('is_trending').notNull().default(false),
    isEditorsChoice: boolean('is_editors_choice').notNull().default(false),
    ratingAvg: integer('rating_avg_x10').notNull().default(0),
    ratingCount: integer('rating_count').notNull().default(0),
    salesCount: integer('sales_count').notNull().default(0),
    downloadsCount: integer('downloads_count').notNull().default(0),
    viewsCount: integer('views_count').notNull().default(0),
    // V2: Read Before Buy preview, offline policy, scheduled publishing, membership, gifts
    previewEnabled: boolean('preview_enabled').notNull().default(true),
    previewPageLimit: integer('preview_page_limit'), // null => inherit global setting (default 2)
    previewStartPage: integer('preview_start_page').notNull().default(1),
    previewWatermark: boolean('preview_watermark').notNull().default(true),
    offlineAllowed: boolean('offline_allowed').notNull().default(true),
    offlineAccessDays: integer('offline_access_days'),
    scheduledPublishAt: timestamp('scheduled_publish_at'),
    scheduledTimezone: text('scheduled_timezone').notNull().default('Asia/Dhaka'),
    membershipIncluded: boolean('membership_included').notNull().default(false),
    giftEnabled: boolean('gift_enabled').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('books_status_cat_idx').on(table.status, table.categoryId, table.createdAt),
    index('books_featured_idx').on(table.status, table.isFeatured, table.isBestseller),
    index('books_sales_idx').on(table.status, table.salesCount),
    index('books_scheduled_idx').on(table.status, table.scheduledPublishAt),
  ]
);

export const bookFiles = pgTable(
  'book_files',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    format: text('format').notNull().default('pdf'),
    storageKey: text('storage_key').notNull().unique(),
    originalFilename: text('original_filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: text('sha256').notNull().default(''),
    isPrimary: boolean('is_primary').notNull().default(true),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('book_files_book_idx').on(table.bookId, table.isPrimary)]
);

export const bookFileBlobs = pgTable(
  'book_file_blobs',
  {
    storageKey: text('storage_key').notNull(),
    kind: text('kind').notNull().default('file'),
    chunkIndex: integer('chunk_index').notNull(),
    chunkData: bytea('chunk_data').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.storageKey, table.kind, table.chunkIndex] }),
    index('book_file_blobs_lookup_idx').on(table.kind, table.storageKey),
  ]
);

export const bookCoupons = pgTable('book_coupons', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type').notNull().default('percent'),
  discountValue: integer('discount_value').notNull(),
  minOrderBdt: integer('min_order_bdt').notNull().default(0),
  maxDiscountBdt: integer('max_discount_bdt'),
  usageLimit: integer('usage_limit'),
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: timestamp('expires_at'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookOrders = pgTable(
  'book_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderRef: text('order_ref').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    subtotalBdt: integer('subtotal_bdt').notNull(),
    discountBdt: integer('discount_bdt').notNull().default(0),
    totalBdt: integer('total_bdt').notNull(),
    couponCode: text('coupon_code'),
    currency: text('currency').notNull().default('BDT'),
    paymentMethod: text('payment_method').notNull(),
    paymentStatus: text('payment_status').notNull().default('pending'),
    transactionId: text('transaction_id'),
    senderNumber: text('sender_number'),
    gatewayRef: text('gateway_ref'),
    gatewayPayloadJson: jsonb('gateway_payload_json'),
    idempotencyKey: text('idempotency_key').unique(),
    adminNote: text('admin_note'),
    paidAt: timestamp('paid_at'),
    refundedAt: timestamp('refunded_at'),
    // V2: Manual-only payment metadata & order types (book | bundle | gift | membership)
    orderType: text('order_type').notNull().default('book'),
    bundleId: uuid('bundle_id'),
    giftId: uuid('gift_id'),
    subscriptionPlanId: uuid('subscription_plan_id'),
    manualProofNote: text('manual_proof_note'),
    paymentChannelLabel: text('payment_channel_label'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('book_orders_user_idx').on(table.userId, table.createdAt),
    index('book_orders_status_idx').on(table.paymentStatus, table.createdAt),
  ]
);

export const bookOrderItems = pgTable(
  'book_order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .references(() => bookOrders.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'restrict' })
      .notNull(),
    titleSnapshot: text('title_snapshot').notNull(),
    unitPriceBdt: integer('unit_price_bdt').notNull(),
    discountBdt: integer('discount_bdt').notNull().default(0),
    finalPriceBdt: integer('final_price_bdt').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('book_order_items_order_idx').on(table.orderId)]
);

export const bookPayments = pgTable(
  'book_payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .references(() => bookOrders.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    gateway: text('gateway').notNull(),
    mode: text('mode').notNull().default('sandbox'),
    amountBdt: integer('amount_bdt').notNull(),
    currency: text('currency').notNull().default('BDT'),
    transactionId: text('transaction_id'),
    gatewayPaymentId: text('gateway_payment_id'),
    status: text('status').notNull().default('pending'),
    verifiedOnServer: boolean('verified_on_server').notNull().default(false),
    rawResponseJson: jsonb('raw_response_json'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('book_payments_order_idx').on(table.orderId),
    index('book_payments_tx_idx').on(table.transactionId),
  ]
);

export const userBookEntitlements = pgTable(
  'user_book_entitlements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    orderId: uuid('order_id').references(() => bookOrders.id, { onDelete: 'set null' }),
    source: text('source').notNull().default('purchase'),
    grantedAt: timestamp('granted_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at'),
    isRevoked: boolean('is_revoked').notNull().default(false),
    revokedReason: text('revoked_reason'),
  },
  (table) => [
    uniqueIndex('user_book_entitlements_uniq').on(table.userId, table.bookId),
    index('user_book_entitlements_user_idx').on(table.userId, table.isRevoked),
  ]
);

export const userBookLibrary = pgTable(
  'user_book_library',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    isFavorite: boolean('is_favorite').notNull().default(false),
    lastOpenedAt: timestamp('last_opened_at'),
    lastViewedAt: timestamp('last_viewed_at'),
    downloadedAt: timestamp('downloaded_at'),
    addedAt: timestamp('added_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_book_library_uniq').on(table.userId, table.bookId),
  ]
);

export const bookReadingProgress = pgTable(
  'book_reading_progress',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    currentPage: integer('current_page').notNull().default(1),
    totalPages: integer('total_pages').notNull().default(0),
    progressPercent: integer('progress_percent').notNull().default(0),
    bookmarksJson: jsonb('bookmarks_json').notNull().default([]),
    readerTheme: text('reader_theme').notNull().default('dark'),
    readingDurationSec: integer('reading_duration_sec').notNull().default(0),
    lastSyncedAt: timestamp('last_synced_at').defaultNow().notNull(),
    clientUpdatedAt: timestamp('client_updated_at'),
    deviceId: text('device_id'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('book_reading_progress_uniq').on(table.userId, table.bookId),
  ]
);

export const bookWishlists = pgTable(
  'book_wishlists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('book_wishlists_uniq').on(table.userId, table.bookId)]
);

export const bookReviews = pgTable(
  'book_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('book_reviews_uniq').on(table.userId, table.bookId)]
);

export const bookDownloadLogs = pgTable(
  'book_download_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    entitlementId: uuid('entitlement_id').references(() => userBookEntitlements.id, {
      onDelete: 'set null',
    }),
    ipAddress: text('ip_address'),
    watermarked: boolean('watermarked').notNull().default(false),
    downloadedAt: timestamp('downloaded_at').defaultNow().notNull(),
  },
  (table) => [index('book_download_logs_book_idx').on(table.bookId, table.downloadedAt)]
);

export const bookGatewaySettings = pgTable('book_gateway_settings', {
  gateway: text('gateway').primaryKey(),
  isEnabled: boolean('is_enabled').notNull().default(false),
  mode: text('mode').notNull().default('sandbox'),
  displayLabel: text('display_label').notNull(),
  merchantNumber: text('merchant_number').notNull().default(''),
  instructions: text('instructions').notNull().default(''),
  encryptedCredentials: text('encrypted_credentials'),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookStoreSettings = pgTable('book_store_settings', {
  id: text('id').primaryKey().default('default'),
  storeName: text('store_name').notNull().default('FAIZA BOOKS'),
  tagline: text('tagline').notNull().default('Curated Digital Bookstore for Bangladesh'),
  supportEmail: text('support_email').notNull().default(''),
  supportPhone: text('support_phone').notNull().default(''),
  watermarkEnabled: boolean('watermark_enabled').notNull().default(true),
  allowGuestPreview: boolean('allow_guest_preview').notNull().default(true),
  // V2 settings
  globalPreviewPageLimit: integer('global_preview_page_limit').notNull().default(2),
  recommendationsEnabled: boolean('recommendations_enabled').notNull().default(true),
  priceDropAlertsEnabled: boolean('price_drop_alerts_enabled').notNull().default(true),
  emailAlertsEnabled: boolean('email_alerts_enabled').notNull().default(false),
  readingGoalsEnabled: boolean('reading_goals_enabled').notNull().default(true),
  offlineReadingEnabled: boolean('offline_reading_enabled').notNull().default(true),
  manualPaymentsOnly: boolean('manual_payments_only').notNull().default(true),
  manualPaymentGuide: text('manual_payment_guide').notNull().default(
    'Send Money to our bKash, Nagad, or Rocket number below, then submit your Sender Number and Transaction ID (TrxID). Access unlocks after admin verification.'
  ),
  priceDropTemplate: text('price_drop_template').notNull().default(
    'Price dropped on "{{title}}": now ৳{{newPrice}} (was ৳{{oldPrice}}, save ৳{{save}}).'
  ),
  refundPolicyText: text('refund_policy_text').notNull().default(
    'Refunds may be requested within 7 days of purchase for duplicate charges, broken files, or payment mismatches. Approved refunds revoke digital access for refunded items.'
  ),
  backupSchedule: text('backup_schedule').notNull().default('manual'),
  backupRetentionDays: integer('backup_retention_days').notNull().default(30),
  lastBackupAt: timestamp('last_backup_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookAdminAuditLogs = pgTable(
  'book_admin_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminUserId: integer('admin_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id'),
    detailsJson: jsonb('details_json').notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('book_admin_audit_logs_idx').on(table.createdAt)]
);

// ============================================================================
// FAIZA BOOKS — ULTIMATE V2 TABLES
// ============================================================================

export const bookRecommendationConfigs = pgTable('book_recommendation_configs', {
  sectionKey: text('section_key').primaryKey(),
  title: text('title').notNull(),
  sourceType: text('source_type').notNull().default('hybrid'),
  isEnabled: boolean('is_enabled').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  pinnedBookIdsJson: jsonb('pinned_book_ids_json').$type<string[]>().notNull().default([]),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookRecommendationDismissals = pgTable(
  'book_recommendation_dismissals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('book_rec_dismiss_uniq').on(table.userId, table.bookId)]
);

export const bookPriceAlerts = pgTable(
  'book_price_alerts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    alertType: text('alert_type').notNull().default('price_drop'), // price_drop | discount | available
    oldPriceBdt: integer('old_price_bdt').notNull().default(0),
    newPriceBdt: integer('new_price_bdt').notNull().default(0),
    message: text('message').notNull(),
    dedupeKey: text('dedupe_key').notNull().unique(),
    channel: text('channel').notNull().default('in_app'), // in_app | email
    deliveryStatus: text('delivery_status').notNull().default('sent'), // sent | skipped | failed
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('book_price_alerts_user_idx').on(table.userId, table.createdAt),
    index('book_price_alerts_book_idx').on(table.bookId, table.createdAt),
  ]
);

export const bookFlashSaleCampaigns = pgTable(
  'book_flash_sale_campaigns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    campaignType: text('campaign_type').notNull().default('flash_sale'), // flash_sale | daily_deal
    bannerUrl: text('banner_url'),
    startsAt: timestamp('starts_at').notNull(),
    endsAt: timestamp('ends_at').notNull(),
    priority: integer('priority').notNull().default(10),
    maxPurchasesPerUser: integer('max_purchases_per_user'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('book_flash_sales_window_idx').on(table.isActive, table.startsAt, table.endsAt)]
);

export const bookFlashSaleItems = pgTable(
  'book_flash_sale_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    campaignId: uuid('campaign_id')
      .references(() => bookFlashSaleCampaigns.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    discountPercent: integer('discount_percent'),
    fixedPriceBdt: integer('fixed_price_bdt'),
    stockLimit: integer('stock_limit'),
    soldCount: integer('sold_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('book_flash_items_uniq').on(table.campaignId, table.bookId)]
);

export const bookReadingDailyActivity = pgTable(
  'book_reading_daily_activity',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    activityDate: text('activity_date').notNull(), // YYYY-MM-DD in user timezone
    timezone: text('timezone').notNull().default('Asia/Dhaka'),
    readingSeconds: integer('reading_seconds').notNull().default(0),
    pagesTurned: integer('pages_turned').notNull().default(0),
    booksTouchedJson: jsonb('books_touched_json').$type<string[]>().notNull().default([]),
    qualifiesStreak: boolean('qualifies_streak').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('book_daily_activity_uniq').on(table.userId, table.activityDate),
    index('book_daily_activity_user_idx').on(table.userId, table.activityDate),
  ]
);

export const bookReadingGoals = pgTable('book_reading_goals', {
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .primaryKey(),
  monthlyBookGoal: integer('monthly_book_goal').notNull().default(4),
  dailyMinutesGoal: integer('daily_minutes_goal').notNull().default(20),
  timezone: text('timezone').notNull().default('Asia/Dhaka'),
  remindersEnabled: boolean('reminders_enabled').notNull().default(true),
  currentStreak: integer('current_streak').notNull().default(0),
  longestStreak: integer('longest_streak').notNull().default(0),
  lastStreakDate: text('last_streak_date'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookFavoriteQuotes = pgTable(
  'book_favorite_quotes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id').references(() => books.id, { onDelete: 'set null' }),
    bookTitle: text('book_title').notNull(),
    authorName: text('author_name').notNull().default(''),
    pageNumber: integer('page_number').notNull().default(1),
    quoteText: text('quote_text').notNull(),
    personalNote: text('personal_note').notNull().default(''),
    themeKey: text('theme_key').notNull().default('parchment'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('book_quotes_user_idx').on(table.userId, table.createdAt)]
);

export const bookOfflineAccessRecords = pgTable(
  'book_offline_access_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    deviceId: text('device_id').notNull().default('browser'),
    accessSource: text('access_source').notNull().default('purchase'), // purchase | free | membership | bundle | gift
    expiresAt: timestamp('expires_at'),
    downloadedAt: timestamp('downloaded_at').defaultNow().notNull(),
    lastVerifiedAt: timestamp('last_verified_at').defaultNow().notNull(),
    isRevoked: boolean('is_revoked').notNull().default(false),
  },
  (table) => [uniqueIndex('book_offline_access_uniq').on(table.userId, table.bookId, table.deviceId)]
);

export const bookRefundRequests = pgTable(
  'book_refund_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .references(() => bookOrders.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    reason: text('reason').notNull(),
    details: text('details').notNull().default(''),
    status: text('status').notNull().default('requested'), // requested | under_review | approved | rejected | processing | refunded
    amountBdt: integer('amount_bdt').notNull().default(0),
    refundTxId: text('refund_tx_id'),
    internalNote: text('internal_note').notNull().default(''),
    customerNote: text('customer_note').notNull().default(''),
    reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('book_refund_order_uniq').on(table.orderId),
    index('book_refund_status_idx').on(table.status, table.createdAt),
  ]
);

export const bookBulkImportJobs = pgTable(
  'book_bulk_import_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminUserId: integer('admin_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    sourceType: text('source_type').notNull().default('csv'), // csv | zip | multi_pdf
    filename: text('filename').notNull(),
    status: text('status').notNull().default('preview'), // preview | completed | partial | failed
    totalRecords: integer('total_records').notNull().default(0),
    importedCount: integer('imported_count').notNull().default(0),
    failedCount: integer('failed_count').notNull().default(0),
    duplicateCount: integer('duplicate_count').notNull().default(0),
    reportJson: jsonb('report_json').notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
  },
  (table) => [index('book_bulk_jobs_idx').on(table.createdAt)]
);

export const bookVersions = pgTable(
  'book_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    versionNumber: integer('version_number').notNull(),
    storageKey: text('storage_key').notNull(),
    originalFilename: text('original_filename').notNull(),
    format: text('format').notNull().default('pdf'),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: text('sha256').notNull().default(''),
    note: text('note').notNull().default(''),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('book_versions_book_idx').on(table.bookId, table.versionNumber)]
);

export const bookBackupRecords = pgTable(
  'book_backup_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    filename: text('filename').notNull(),
    storageKey: text('storage_key').notNull(),
    backupType: text('backup_type').notNull().default('manual'), // manual | scheduled | pre_restore
    sizeBytes: integer('size_bytes').notNull().default(0),
    encrypted: boolean('encrypted').notNull().default(true),
    status: text('status').notNull().default('completed'), // completed | failed | deleted
    tableCountsJson: jsonb('table_counts_json').notNull().default({}),
    createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('book_backups_idx').on(table.createdAt)]
);

export const bookHomepageSections = pgTable(
  'book_homepage_sections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sectionKey: text('section_key').notNull().unique(),
    sectionType: text('section_type').notNull(), // featured | trending | new_arrivals | bestselling | free | premium | flash_sale | daily_deals | recommended | categories | bundles | custom
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    layoutMode: text('layout_mode').notNull().default('grid'), // grid | carousel
    visibleCount: integer('visible_count').notNull().default(8),
    sortOrder: integer('sort_order').notNull().default(0),
    isEnabled: boolean('is_enabled').notNull().default(true),
    bannerUrl: text('banner_url'),
    selectedBookIdsJson: jsonb('selected_book_ids_json').$type<string[]>().notNull().default([]),
    collectionSlug: text('collection_slug'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('book_home_sections_order_idx').on(table.sortOrder, table.isEnabled)]
);

export const bookBanners = pgTable(
  'book_banners',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    imageUrl: text('image_url').notNull(),
    ctaText: text('cta_text').notNull().default('Explore Now'),
    destinationUrl: text('destination_url').notNull().default(''),
    targetCollection: text('target_collection'),
    bannerType: text('banner_type').notNull().default('promo'), // promo | membership | flash_sale | featured | sponsored
    priority: integer('priority').notNull().default(10),
    startsAt: timestamp('starts_at'),
    endsAt: timestamp('ends_at'),
    isEnabled: boolean('is_enabled').notNull().default(true),
    impressionsCount: integer('impressions_count').notNull().default(0),
    clicksCount: integer('clicks_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('book_banners_active_idx').on(table.isEnabled, table.priority)]
);

export const bookAdEvents = pgTable(
  'book_ad_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bannerId: uuid('banner_id')
      .references(() => bookBanners.id, { onDelete: 'cascade' })
      .notNull(),
    eventType: text('event_type').notNull(), // impression | click
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('book_ad_events_banner_idx').on(table.bannerId, table.eventType, table.createdAt)]
);

export const bookSeoSettings = pgTable('book_seo_settings', {
  id: text('id').primaryKey().default('default'),
  metaTitle: text('meta_title').notNull().default('FAIZA BOOKS — Curated Digital Bookstore for Bangladesh'),
  metaDescription: text('meta_description').notNull().default(
    'Discover Bengali and English digital books across Islamic studies, literature, psychology, business, and science with instant private access.'
  ),
  metaKeywords: text('meta_keywords').notNull().default('faiza books, bangla ebook, digital bookstore bangladesh, pdf books bdt'),
  ogImageUrl: text('og_image_url').notNull().default(''),
  canonicalBaseUrl: text('canonical_base_url').notNull().default(''),
  robotsTxt: text('robots_txt').notNull().default(
    'User-agent: *\nAllow: /books\nDisallow: /books/library\nDisallow: /admin/books\nDisallow: /api/\n'
  ),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// BOOKSTORE-ONLY Membership (strictly isolated from FAIZA AI platform plans!)
export const bookSubscriptionPlans = pgTable('book_subscription_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  billingCycle: text('billing_cycle').notNull().default('monthly'), // monthly | yearly
  durationDays: integer('duration_days').notNull().default(30),
  priceBdt: integer('price_bdt').notNull().default(0),
  originalPriceBdt: integer('original_price_bdt').notNull().default(0),
  description: text('description').notNull().default(''),
  benefitsJson: jsonb('benefits_json').$type<string[]>().notNull().default([]),
  memberDiscountPercent: integer('member_discount_percent').notNull().default(10),
  accessScope: text('access_scope').notNull().default('selected'), // selected | all_marked
  isEnabled: boolean('is_enabled').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookSubscriptions = pgTable(
  'book_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    planId: uuid('plan_id')
      .references(() => bookSubscriptionPlans.id, { onDelete: 'restrict' })
      .notNull(),
    status: text('status').notNull().default('pending'), // pending | active | expired | cancelled
    startsAt: timestamp('starts_at'),
    expiresAt: timestamp('expires_at'),
    source: text('source').notNull().default('manual_order'), // manual_order | admin_complimentary
    lastOrderId: uuid('last_order_id').references(() => bookOrders.id, { onDelete: 'set null' }),
    cancelledAt: timestamp('cancelled_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('book_subs_user_idx').on(table.userId, table.status),
    index('book_subs_expiry_idx').on(table.status, table.expiresAt),
  ]
);

export const bookSubscriptionTransactions = pgTable(
  'book_subscription_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subscriptionId: uuid('subscription_id')
      .references(() => bookSubscriptions.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    orderId: uuid('order_id').references(() => bookOrders.id, { onDelete: 'set null' }),
    amountBdt: integer('amount_bdt').notNull(),
    paymentMethod: text('payment_method').notNull().default('manual'),
    transactionId: text('transaction_id'),
    status: text('status').notNull().default('pending'), // pending | paid | rejected | refunded
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('book_sub_tx_sub_idx').on(table.subscriptionId)]
);

export const bookGifts = pgTable(
  'book_gifts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    giftCode: text('gift_code').notNull().unique(),
    senderUserId: integer('sender_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    recipientEmail: text('recipient_email').notNull(),
    recipientUserId: integer('recipient_user_id').references(() => users.id, { onDelete: 'set null' }),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'restrict' })
      .notNull(),
    orderId: uuid('order_id').references(() => bookOrders.id, { onDelete: 'set null' }),
    message: text('message').notNull().default(''),
    paymentStatus: text('payment_status').notNull().default('pending'), // pending | paid | rejected | refunded
    claimStatus: text('claim_status').notNull().default('unclaimed'), // unclaimed | claimed | revoked
    claimedAt: timestamp('claimed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('book_gifts_sender_idx').on(table.senderUserId, table.createdAt),
    index('book_gifts_recipient_idx').on(table.recipientEmail, table.claimStatus),
  ]
);

export const bookBundles = pgTable('book_bundles', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  coverUrl: text('cover_url'),
  originalTotalBdt: integer('original_total_bdt').notNull().default(0),
  bundlePriceBdt: integer('bundle_price_bdt').notNull().default(0),
  reduceForOwned: boolean('reduce_for_owned').notNull().default(true),
  startsAt: timestamp('starts_at'),
  endsAt: timestamp('ends_at'),
  isFeatured: boolean('is_featured').notNull().default(false),
  isEnabled: boolean('is_enabled').notNull().default(true),
  salesCount: integer('sales_count').notNull().default(0),
  revenueBdt: integer('revenue_bdt').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookBundleItems = pgTable(
  'book_bundle_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bundleId: uuid('bundle_id')
      .references(() => bookBundles.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: uuid('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('book_bundle_items_uniq').on(table.bundleId, table.bookId)]
);

// ============================================================================
// FAIZA AUTO EDITOR 2.0 (Additive tables — zero modifications to existing)
// ============================================================================

export const autoEditorProjects = pgTable(
  'auto_editor_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull().default('Untitled Auto Edit'),
    description: text('description').notNull().default(''),
    targetPlatform: text('target_platform').notNull().default('reels'),
    aspectRatio: text('aspect_ratio').notNull().default('9:16'),
    targetDurationSec: integer('target_duration_sec'),
    stylePreset: text('style_preset').notNull().default('viral_reels'),
    language: text('language').notNull().default('auto'),
    silenceThresholdDb: integer('silence_threshold_db').notNull().default(-35),
    silenceMinMs: integer('silence_min_ms').notNull().default(500),
    status: text('status').notNull().default('draft'),
    activePlanId: uuid('active_plan_id'),
    voiceStudioProjectId: uuid('voice_studio_project_id').references(() => voiceStudioProjects.id, {
      onDelete: 'set null',
    }),
    legacyMotionProjectId: text('legacy_motion_project_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('auto_editor_projects_user_idx').on(table.userId, table.updatedAt),
    index('auto_editor_projects_status_idx').on(table.status),
  ]
);

export const autoEditorAssets = pgTable(
  'auto_editor_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => autoEditorProjects.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    kind: text('kind').notNull().default('source_video'),
    storageBackend: text('storage_backend').notNull().default('local_disk'),
    storageKey: text('storage_key').notNull(),
    originalFilename: text('original_filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull().default(0),
    sha256: text('sha256'),
    probeJson: jsonb('probe_json').$type<Record<string, unknown> | null>(),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('auto_editor_assets_project_idx').on(table.projectId, table.kind),
    index('auto_editor_assets_user_idx').on(table.userId),
  ]
);

export const autoEditorAnalyses = pgTable(
  'auto_editor_analyses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => autoEditorProjects.id, { onDelete: 'cascade' })
      .notNull(),
    assetId: uuid('asset_id')
      .references(() => autoEditorAssets.id, { onDelete: 'cascade' })
      .notNull(),
    probeJson: jsonb('probe_json').$type<Record<string, unknown>>().notNull(),
    silenceRangesJson: jsonb('silence_ranges_json').$type<Array<Record<string, unknown>>>().notNull(),
    sceneCutsJson: jsonb('scene_cuts_json').$type<Array<Record<string, unknown>>>().notNull(),
    audioMetricsJson: jsonb('audio_metrics_json').$type<Record<string, unknown>>().notNull(),
    transcriptJson: jsonb('transcript_json').$type<Record<string, unknown>>().notNull(),
    visualJson: jsonb('visual_json').$type<Record<string, unknown>>().notNull(),
    uncertaintySummaryJson: jsonb('uncertainty_summary_json').$type<string[]>().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('auto_editor_analyses_project_idx').on(table.projectId, table.createdAt)]
);

export const autoEditorEditPlans = pgTable(
  'auto_editor_edit_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => autoEditorProjects.id, { onDelete: 'cascade' })
      .notNull(),
    version: integer('version').notNull().default(1),
    prompt: text('prompt').notNull().default(''),
    generatedBy: text('generated_by').notNull().default('rule_fallback'),
    providerUsed: text('provider_used'),
    summary: text('summary').notNull().default(''),
    planJson: jsonb('plan_json').$type<Record<string, unknown>>().notNull(),
    isLocked: boolean('is_locked').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('auto_editor_edit_plans_ver_uniq').on(table.projectId, table.version),
    index('auto_editor_edit_plans_project_idx').on(table.projectId, table.createdAt),
  ]
);

export const autoEditorRenderJobs = pgTable(
  'auto_editor_render_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => autoEditorProjects.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    planId: uuid('plan_id').references(() => autoEditorEditPlans.id, { onDelete: 'set null' }),
    jobType: text('job_type').notNull().default('final_render'),
    status: text('status').notNull().default('queued'),
    stage: text('stage').notNull().default('queued'),
    stageLabel: text('stage_label').notNull().default('Queued'),
    progressPct: integer('progress_pct').notNull().default(0),
    attempt: integer('attempt').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(2),
    settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull(),
    outputAssetId: uuid('output_asset_id').references(() => autoEditorAssets.id, { onDelete: 'set null' }),
    qualityReportJson: jsonb('quality_report_json').$type<Record<string, unknown> | null>(),
    workerId: text('worker_id'),
    errorMessage: text('error_message'),
    logsJson: jsonb('logs_json').$type<Array<Record<string, unknown>>>().notNull(),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('auto_editor_jobs_status_idx').on(table.status, table.createdAt),
    index('auto_editor_jobs_project_idx').on(table.projectId, table.createdAt),
    index('auto_editor_jobs_user_idx').on(table.userId, table.createdAt),
  ]
);

export const autoEditorUsageEvents = pgTable(
  'auto_editor_usage_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: uuid('project_id').references(() => autoEditorProjects.id, { onDelete: 'set null' }),
    jobId: uuid('job_id').references(() => autoEditorRenderJobs.id, { onDelete: 'set null' }),
    eventType: text('event_type').notNull(),
    secondsProcessed: integer('seconds_processed').notNull().default(0),
    planCodeSnapshot: text('plan_code_snapshot').notNull().default('FREE'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('auto_editor_usage_user_idx').on(table.userId, table.createdAt)]
);
