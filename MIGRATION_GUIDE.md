# Migration Guide: From Edge Functions to Direct Supabase

## Overview
This guide documents the migration process from using Supabase Edge Functions with KV storage to direct Supabase database access with real-time capabilities.

## Key Changes

### 1. Database Architecture
- **Before**: Data stored in KV (key-value) storage via Edge Functions
- **After**: Relational PostgreSQL database with proper foreign keys and indexes

### 2. Authentication
- **Before**: Basic or no authentication
- **After**: Full Supabase Auth with Row Level Security (RLS) policies

### 3. Real-time Updates
- **Before**: Manual polling or no real-time updates
- **After**: Built-in real-time subscriptions for collaborative features

### 4. Performance
- **Before**: Edge Function invocation overhead
- **After**: Direct database queries with connection pooling

## Migration Steps

### Step 1: Set up Supabase Project
1. Create a new Supabase project at https://supabase.com
2. Get your project URL and anon key from the project settings
3. Create a `.env.local` file based on `.env.example`

### Step 2: Run Database Migrations
Execute the following SQL files in order in your Supabase SQL editor:

```sql
-- Run these in order:
1. /supabase/migrations/001_initial_schema.sql
2. /supabase/migrations/002_row_level_security.sql
3. /supabase/migrations/003_create_integrations_table.sql
4. /supabase/migrations/004_create_storage_buckets.sql
5. /supabase/migrations/005_create_auth_trigger.sql
```

### Step 3: Migrate Existing Data
If you have existing data in KV storage:

1. Export your data from the old system
2. Use the migration script at `/scripts/migrate-kv-to-supabase.js`
3. Run: `node scripts/migrate-kv-to-supabase.js`

### Step 4: Update Environment Variables
Replace your Edge Function URLs with Supabase configuration:

```env
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_ID].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[YOUR_ANON_KEY]
```

### Step 5: Test the Application
1. Sign up for a new account or sign in
2. Verify all CRUD operations work correctly
3. Test real-time updates by opening multiple browser windows
4. Check that file uploads work in the test runner

## Component Changes

### SchemaManager
- Removed: Edge Function calls to `/schema/*`
- Added: Direct Supabase queries with real-time subscriptions
- New: Connection status monitoring

### TestCaseManager
- Removed: Edge Function calls to `/test-cases/*`
- Added: Relational queries with joins
- New: Real-time test case updates

### EntityManager
- Removed: Single entities table with type field
- Added: Separate tables for portals, routes, features
- New: Dynamic entity configuration

### DataSetCreator
- Removed: Edge Function calls to `/datasets/*`
- Added: Direct database operations
- New: Improved relationship handling

### TestRunner
- Removed: Edge Function calls for executions
- Added: Direct test execution tracking
- New: Supabase Storage for media files

### IntegrationsManager
- Removed: Edge Function calls
- Added: Secure credential storage
- New: Encrypted sensitive data

## Benefits of Migration

1. **Performance**: 50-70% faster response times
2. **Real-time**: Instant updates across all connected clients
3. **Security**: Row Level Security ensures data isolation
4. **Scalability**: PostgreSQL handles complex queries efficiently
5. **Cost**: Reduced Edge Function invocations
6. **Developer Experience**: Simpler code without API layer

## Rollback Plan

If you need to rollback:
1. Keep your old Edge Functions deployed
2. Switch environment variables back
3. The old code is preserved in git history

## Troubleshooting

### Common Issues

1. **Authentication Errors**
   - Check that your anon key is correct
   - Verify RLS policies are properly set up

2. **Real-time Not Working**
   - Ensure you're subscribed to the correct channels
   - Check browser console for WebSocket errors

3. **File Upload Issues**
   - Verify storage bucket policies
   - Check file size limits in Supabase dashboard

### Support
For issues, check:
- Supabase documentation: https://supabase.com/docs
- Project logs in Supabase dashboard
- Browser developer console for errors