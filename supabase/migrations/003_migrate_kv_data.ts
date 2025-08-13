/**
 * Migration script to move data from KV store to Supabase PostgreSQL
 * 
 * This script should be run after setting up your Supabase database
 * to migrate existing data from the KV store.
 */

import { createClient } from '@supabase/supabase-js'

// Configuration
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!
const KV_API_URL = `https://${process.env.PROJECT_ID}.supabase.co/functions/v1/make-server-ff7760b0`

// Initialize Supabase client with service role key for admin access
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    persistSession: false
  }
})

// Fetch data from KV store
async function fetchFromKV(endpoint: string) {
  try {
    const response = await fetch(`${KV_API_URL}/${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`
      }
    })
    
    if (!response.ok) {
      throw new Error(`Failed to fetch ${endpoint}: ${response.statusText}`)
    }
    
    const data = await response.json()
    return data
  } catch (error) {
    console.error(`Error fetching ${endpoint}:`, error)
    return []
  }
}

// Migration functions for each entity type
async function migrateSchemas() {
  console.log('Migrating schemas...')
  const schemas = await fetchFromKV('schemas')
  
  if (schemas.length === 0) {
    console.log('No schemas to migrate')
    return
  }
  
  const { error } = await supabase
    .from('schemas')
    .insert(schemas.map((schema: any) => ({
      name: schema.name,
      description: schema.description || null,
      entities: schema.entities || {},
      created_at: schema.createdAt || new Date().toISOString(),
      updated_at: schema.updatedAt || new Date().toISOString()
    })))
  
  if (error) {
    console.error('Error migrating schemas:', error)
  } else {
    console.log(`Migrated ${schemas.length} schemas`)
  }
}

async function migrateDatasets() {
  console.log('Migrating datasets...')
  const datasets = await fetchFromKV('datasets')
  
  if (datasets.length === 0) {
    console.log('No datasets to migrate')
    return
  }
  
  // First get the schema mappings
  const { data: schemas } = await supabase
    .from('schemas')
    .select('id, name')
  
  const schemaMap = new Map(schemas?.map(s => [s.name, s.id]) || [])
  
  const { error } = await supabase
    .from('datasets')
    .insert(datasets.map((dataset: any) => ({
      name: dataset.name,
      description: dataset.description || null,
      schema_id: dataset.schemaName ? schemaMap.get(dataset.schemaName) : null,
      entry_point: dataset.entryPoint || null,
      records: dataset.records || [],
      created_at: dataset.createdAt || new Date().toISOString(),
      updated_at: dataset.updatedAt || new Date().toISOString()
    })))
  
  if (error) {
    console.error('Error migrating datasets:', error)
  } else {
    console.log(`Migrated ${datasets.length} datasets`)
  }
}

async function migrateEntities() {
  console.log('Migrating entities (portals, routes, features)...')
  const entities = await fetchFromKV('entities')
  
  if (entities.length === 0) {
    console.log('No entities to migrate')
    return
  }
  
  // Separate entities by type
  const portals = entities.filter((e: any) => e.type === 'portal')
  const routes = entities.filter((e: any) => e.type === 'route')
  const features = entities.filter((e: any) => e.type === 'feature')
  
  // Migrate portals first
  if (portals.length > 0) {
    const { error } = await supabase
      .from('portals')
      .insert(portals.map((portal: any) => ({
        name: portal.name,
        description: portal.description || null,
        status: portal.status || 'active',
        metadata: portal.metadata || {},
        environments: portal.environments || [],
        created_at: portal.createdAt || new Date().toISOString(),
        updated_at: portal.updatedAt || new Date().toISOString()
      })))
    
    if (error) {
      console.error('Error migrating portals:', error)
    } else {
      console.log(`Migrated ${portals.length} portals`)
    }
  }
  
  // Get portal mappings
  const { data: portalData } = await supabase
    .from('portals')
    .select('id, name')
  
  const portalMap = new Map(portalData?.map(p => [p.name, p.id]) || [])
  
  // Migrate routes
  if (routes.length > 0) {
    const { error } = await supabase
      .from('routes')
      .insert(routes.map((route: any) => ({
        name: route.name,
        description: route.description || null,
        status: route.status || 'active',
        metadata: route.metadata || {},
        portal_id: route.portalName ? portalMap.get(route.portalName) : null,
        created_at: route.createdAt || new Date().toISOString(),
        updated_at: route.updatedAt || new Date().toISOString()
      })))
    
    if (error) {
      console.error('Error migrating routes:', error)
    } else {
      console.log(`Migrated ${routes.length} routes`)
    }
  }
  
  // Get route mappings
  const { data: routeData } = await supabase
    .from('routes')
    .select('id, name')
  
  const routeMap = new Map(routeData?.map(r => [r.name, r.id]) || [])
  
  // Migrate features
  if (features.length > 0) {
    const { error } = await supabase
      .from('features')
      .insert(features.map((feature: any) => ({
        name: feature.name,
        description: feature.description || null,
        status: feature.status || 'active',
        metadata: feature.metadata || {},
        route_id: feature.routeName ? routeMap.get(feature.routeName) : null,
        created_at: feature.createdAt || new Date().toISOString(),
        updated_at: feature.updatedAt || new Date().toISOString()
      })))
    
    if (error) {
      console.error('Error migrating features:', error)
    } else {
      console.log(`Migrated ${features.length} features`)
    }
  }
}

async function migrateTestCases() {
  console.log('Migrating test cases...')
  const testCases = await fetchFromKV('test-cases')
  
  if (testCases.length === 0) {
    console.log('No test cases to migrate')
    return
  }
  
  // Get entity mappings
  const { data: datasets } = await supabase.from('datasets').select('id, name')
  const { data: portals } = await supabase.from('portals').select('id, name')
  const { data: routes } = await supabase.from('routes').select('id, name')
  const { data: features } = await supabase.from('features').select('id, name')
  
  const datasetMap = new Map(datasets?.map(d => [d.name, d.id]) || [])
  const portalMap = new Map(portals?.map(p => [p.name, p.id]) || [])
  const routeMap = new Map(routes?.map(r => [r.name, r.id]) || [])
  const featureMap = new Map(features?.map(f => [f.name, f.id]) || [])
  
  const { error } = await supabase
    .from('test_cases')
    .insert(testCases.map((tc: any) => ({
      name: tc.name,
      description: tc.description || null,
      dataset_id: tc.datasetName ? datasetMap.get(tc.datasetName) : null,
      steps: tc.steps || [],
      expected_results: tc.expectedResults || null,
      priority: tc.priority || 'medium',
      category: tc.category || null,
      tags: tc.tags || [],
      status: tc.status || 'draft',
      portal_id: tc.portalName ? portalMap.get(tc.portalName) : null,
      route_id: tc.routeName ? routeMap.get(tc.routeName) : null,
      feature_id: tc.featureName ? featureMap.get(tc.featureName) : null,
      last_run: tc.lastRun || null,
      last_result: tc.lastResult || null,
      created_at: tc.createdAt || new Date().toISOString(),
      updated_at: tc.updatedAt || new Date().toISOString()
    })))
  
  if (error) {
    console.error('Error migrating test cases:', error)
  } else {
    console.log(`Migrated ${testCases.length} test cases`)
  }
}

async function migrateTestExecutions() {
  console.log('Migrating test executions...')
  const executions = await fetchFromKV('test-executions')
  
  if (executions.length === 0) {
    console.log('No test executions to migrate')
    return
  }
  
  // Get test case mappings
  const { data: testCases } = await supabase.from('test_cases').select('id, name')
  const testCaseMap = new Map(testCases?.map(tc => [tc.name, tc.id]) || [])
  
  const { error } = await supabase
    .from('test_executions')
    .insert(executions.map((exec: any) => ({
      test_case_id: testCaseMap.get(exec.testCaseName) || exec.testCaseId,
      test_case_name: exec.testCaseName,
      status: exec.status,
      start_time: exec.startTime,
      end_time: exec.endTime || null,
      current_step_index: exec.currentStepIndex || 0,
      step_results: exec.stepResults || [],
      overall_result: exec.overallResult || null,
      notes: exec.notes || null,
      executed_by: exec.executedBy || null,
      created_at: exec.createdAt || new Date().toISOString(),
      updated_at: exec.updatedAt || new Date().toISOString()
    })))
  
  if (error) {
    console.error('Error migrating test executions:', error)
  } else {
    console.log(`Migrated ${executions.length} test executions`)
  }
}

async function migrateIntegrations() {
  console.log('Migrating integrations...')
  const integrations = await fetchFromKV('integrations')
  
  if (integrations.length === 0) {
    console.log('No integrations to migrate')
    return
  }
  
  const { error } = await supabase
    .from('integrations')
    .insert(integrations.map((integration: any) => ({
      name: integration.name,
      type: integration.type,
      status: integration.status || 'inactive',
      config: integration.config || {},
      sync_settings: integration.syncSettings || {},
      ai_settings: integration.aiSettings || null,
      last_used: integration.lastUsed || null,
      created_at: integration.createdAt || new Date().toISOString(),
      updated_at: integration.updatedAt || new Date().toISOString()
    })))
  
  if (error) {
    console.error('Error migrating integrations:', error)
  } else {
    console.log(`Migrated ${integrations.length} integrations`)
  }
}

// Main migration function
async function runMigration() {
  console.log('Starting KV to Supabase migration...')
  
  try {
    // Run migrations in order due to foreign key dependencies
    await migrateSchemas()
    await migrateDatasets()
    await migrateEntities()
    await migrateTestCases()
    await migrateTestExecutions()
    await migrateIntegrations()
    
    console.log('Migration completed successfully!')
  } catch (error) {
    console.error('Migration failed:', error)
    process.exit(1)
  }
}

// Run the migration
if (require.main === module) {
  runMigration()
}

export { runMigration }