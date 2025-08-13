# Supabase Migration Guide

This guide will help you migrate your Quality Assurance Module from using KV storage to Supabase PostgreSQL.

## Prerequisites

1. A Supabase project (create one at https://supabase.com)
2. Your Supabase project URL and keys

## Setup Steps

### 1. Configure Environment Variables

Copy `.env.local.example` to `.env.local` and add your Supabase credentials:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your Supabase project details:
- `NEXT_PUBLIC_SUPABASE_URL`: Your project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your anon key (safe for browser)
- `SUPABASE_SERVICE_ROLE_KEY`: Your service role key (keep secret)

### 2. Run Database Migrations

1. Go to your Supabase project SQL Editor
2. Run the migrations in order:
   - `migrations/001_initial_schema.sql` - Creates all tables
   - `migrations/002_row_level_security.sql` - Sets up RLS policies

### 3. Migrate Existing Data (Optional)

If you have existing data in KV storage:

```bash
# Install dependencies
npm install

# Run the migration script
npx tsx supabase/migrations/003_migrate_kv_data.ts
```

### 4. Enable Authentication

1. In Supabase Dashboard, go to Authentication → Providers
2. Enable your preferred auth providers (Email, Google, etc.)
3. Configure redirect URLs for your app

## Database Schema

### Main Tables

- **schemas**: Data model definitions
- **datasets**: Test data collections
- **portals**: Top-level QA entities
- **routes**: Portal sub-entities
- **features**: Route sub-entities
- **test_cases**: Test definitions
- **test_executions**: Test run history
- **integrations**: External service configs
- **entity_configurations**: Dynamic entity settings
- **user_profiles**: User roles and permissions
- **audit_logs**: Change tracking

### User Roles

- **admin**: Full access to all features
- **lead**: Can manage integrations and team features
- **tester**: Standard user access

## Security

All tables have Row Level Security (RLS) enabled:
- Authenticated users can read all data
- Users can create and update most entities
- Only admins can delete data
- Test executions can only be edited by creator or leads/admins

## Real-time Features

The migration enables real-time subscriptions for:
- Collaborative test case editing
- Live test execution updates
- Entity changes across the app

## Next Steps

After setup, the components will be refactored to:
1. Use direct Supabase client instead of Edge Functions
2. Add real-time subscriptions for collaboration
3. Implement proper authentication flows
4. Enable advanced features like search and audit logs