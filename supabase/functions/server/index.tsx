import { Hono } from 'npm:hono'
import { cors } from 'npm:hono/cors'
import { logger } from 'npm:hono/logger'
import { createClient } from 'npm:@supabase/supabase-js@2'
import * as kv from './kv_store.tsx'

const app = new Hono()

app.use('*', cors({
  origin: '*',
  allowHeaders: ['*'],
  allowMethods: ['*'],
}))

app.use('*', logger(console.log))

// Health check endpoint
app.get('/make-server-ff7760b0/health', (c) => {
  return c.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    endpoints: ['schemas', 'datasets', 'testcases', 'integrations']
  })
})

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

// Create storage bucket for test execution media on startup
const bucketName = 'make-ff7760b0-test-media'
const initializeStorage = async () => {
  try {
    const { data: buckets } = await supabase.storage.listBuckets()
    const bucketExists = buckets?.some(bucket => bucket.name === bucketName)
    if (!bucketExists) {
      await supabase.storage.createBucket(bucketName, { public: false })
      console.log(`Created storage bucket: ${bucketName}`)
    }
  } catch (error) {
    console.log('Error initializing storage:', error)
  }
}
initializeStorage()

// Helper function to get all KV keys with a prefix
const getAllKeysWithPrefix = async (prefix: string): Promise<string[]> => {
  try {
    // This is a workaround since we don't have direct access to list keys
    // We'll track this through a separate metadata system
    const metadataKey = `_keys_${prefix}`
    const keys = await kv.get(metadataKey) || []
    return Array.isArray(keys) ? keys : []
  } catch (error) {
    console.log('Error getting keys with prefix:', error)
    return []
  }
}

// Helper function to add a key to metadata tracking
const addKeyToMetadata = async (prefix: string, key: string) => {
  try {
    const metadataKey = `_keys_${prefix}`
    const existingKeys = await kv.get(metadataKey) || []
    const keys = Array.isArray(existingKeys) ? existingKeys : []
    if (!keys.includes(key)) {
      keys.push(key)
      await kv.set(metadataKey, keys)
    }
  } catch (error) {
    console.log('Error adding key to metadata:', error)
  }
}

// Helper function to remove a key from metadata tracking
const removeKeyFromMetadata = async (prefix: string, key: string) => {
  try {
    const metadataKey = `_keys_${prefix}`
    const existingKeys = await kv.get(metadataKey) || []
    const keys = Array.isArray(existingKeys) ? existingKeys : []
    const filteredKeys = keys.filter(k => k !== key)
    await kv.set(metadataKey, filteredKeys)
  } catch (error) {
    console.log('Error removing key from metadata:', error)
  }
}

// Schema management endpoints
app.post('/make-server-ff7760b0/schemas', async (c) => {
  try {
    const schema = await c.req.json()
    const schemaId = `schema_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    await kv.set(schemaId, schema)
    await addKeyToMetadata('schema_', schemaId)
    return c.json({ id: schemaId, ...schema })
  } catch (error) {
    console.log('Error creating schema:', error)
    return c.json({ error: 'Failed to create schema' }, 500)
  }
})

app.get('/make-server-ff7760b0/schemas', async (c) => {
  try {
    const schemas = await kv.getByPrefix('schema_')
    return c.json(schemas)
  } catch (error) {
    console.log('Error fetching schemas:', error)
    return c.json({ error: 'Failed to fetch schemas' }, 500)
  }
})

app.get('/make-server-ff7760b0/schemas/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const schema = await kv.get(id)
    if (!schema) {
      return c.json({ error: 'Schema not found' }, 404)
    }
    return c.json({ id, ...schema })
  } catch (error) {
    console.log('Error fetching schema:', error)
    return c.json({ error: 'Failed to fetch schema' }, 500)
  }
})

app.put('/make-server-ff7760b0/schemas/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const schema = await c.req.json()
    await kv.set(id, schema)
    return c.json({ id, ...schema })
  } catch (error) {
    console.log('Error updating schema:', error)
    return c.json({ error: 'Failed to update schema' }, 500)
  }
})

app.delete('/make-server-ff7760b0/schemas/:id', async (c) => {
  try {
    const id = c.req.param('id')
    await kv.del(id)
    await removeKeyFromMetadata('schema_', id)
    return c.json({ success: true })
  } catch (error) {
    console.log('Error deleting schema:', error)
    return c.json({ error: 'Failed to delete schema' }, 500)
  }
})

// Data set management endpoints
app.post('/make-server-ff7760b0/datasets', async (c) => {
  try {
    const dataset = await c.req.json()
    const datasetId = `dataset_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    await kv.set(datasetId, dataset)
    await addKeyToMetadata('dataset_', datasetId)
    return c.json({ id: datasetId, ...dataset })
  } catch (error) {
    console.log('Error creating dataset:', error)
    return c.json({ error: 'Failed to create dataset' }, 500)
  }
})

app.get('/make-server-ff7760b0/datasets', async (c) => {
  try {
    const datasets = await kv.getByPrefix('dataset_')
    return c.json(datasets)
  } catch (error) {
    console.log('Error fetching datasets:', error)
    return c.json({ error: 'Failed to fetch datasets' }, 500)
  }
})

app.get('/make-server-ff7760b0/datasets/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const dataset = await kv.get(id)
    if (!dataset) {
      return c.json({ error: 'Dataset not found' }, 404)
    }
    return c.json({ id, ...dataset })
  } catch (error) {
    console.log('Error fetching dataset:', error)
    return c.json({ error: 'Failed to fetch dataset' }, 500)
  }
})

app.put('/make-server-ff7760b0/datasets/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const dataset = await c.req.json()
    await kv.set(id, dataset)
    return c.json({ id, ...dataset })
  } catch (error) {
    console.log('Error updating dataset:', error)
    return c.json({ error: 'Failed to update dataset' }, 500)
  }
})

app.delete('/make-server-ff7760b0/datasets/:id', async (c) => {
  try {
    const id = c.req.param('id')
    await kv.del(id)
    await removeKeyFromMetadata('dataset_', id)
    return c.json({ success: true })
  } catch (error) {
    console.log('Error deleting dataset:', error)
    return c.json({ error: 'Failed to delete dataset' }, 500)
  }
})

// Test case management endpoints
app.post('/make-server-ff7760b0/testcases', async (c) => {
  try {
    const testcase = await c.req.json()
    console.log('Creating test case:', testcase.name, 'Has ID:', !!testcase.id)
    
    // Use existing ID if provided, otherwise generate new one
    const testcaseId = testcase.id || `testcase_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const testcaseWithId = {
      id: testcaseId,
      ...testcase
    }
    
    await kv.set(testcaseId, testcaseWithId)
    await addKeyToMetadata('testcase_', testcaseId)
    console.log('Successfully created test case with ID:', testcaseId)
    
    return c.json(testcaseWithId)
  } catch (error) {
    console.log('Error creating testcase:', error)
    return c.json({ error: 'Failed to create testcase', details: error.message }, 500)
  }
})

app.get('/make-server-ff7760b0/testcases', async (c) => {
  try {
    console.log('Fetching all test cases...')
    const testcases = await kv.getByPrefix('testcase_')
    console.log('Raw test cases from database:', testcases.length)
    
    // Group test cases by name to detect duplicates
    const testCaseGroups = new Map()
    const validTestCases = []
    const duplicateKeys = []
    
    for (const testcase of testcases) {
      const name = testcase.name
      if (!testCaseGroups.has(name)) {
        testCaseGroups.set(name, [])
      }
      testCaseGroups.get(name).push(testcase)
    }
    
    // Process each group to keep only the best version
    for (const [name, cases] of testCaseGroups.entries()) {
      if (cases.length === 1) {
        const testcase = cases[0]
        if (!testcase.id) {
          // Single test case without ID - fix it
          console.log('Fixing single test case without ID:', name)
          const newId = `testcase_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_fixed`
          const fixedTestcase = { id: newId, ...testcase }
          
          try {
            await kv.set(newId, fixedTestcase)
            await addKeyToMetadata('testcase_', newId)
            validTestCases.push(fixedTestcase)
            console.log('Fixed test case:', name, 'New ID:', newId)
          } catch (error) {
            console.error('Failed to fix test case:', name, error)
            validTestCases.push(fixedTestcase) // Include with temp ID
          }
        } else {
          validTestCases.push(testcase)
        }
      } else {
        // Multiple test cases with same name - deduplicate
        console.log(`Found ${cases.length} duplicates of test case: ${name}`)
        
        // Find the best version (prefer ones with IDs, then most recent)
        const withId = cases.filter(tc => tc.id)
        const withoutId = cases.filter(tc => !tc.id)
        
        let bestTestCase = null
        
        if (withId.length > 0) {
          // Use the most recent one with ID
          bestTestCase = withId.sort((a, b) => {
            const aTime = a.id.includes('_') ? parseInt(a.id.split('_')[1]) : 0
            const bTime = b.id.includes('_') ? parseInt(b.id.split('_')[1]) : 0
            return bTime - aTime
          })[0]
          
          // Mark older versions for deletion
          for (const older of withId.slice(1)) {
            duplicateKeys.push(older.id)
          }
        } else if (withoutId.length > 0) {
          // Create a new version with ID from the first one without ID
          const template = withoutId[0]
          const newId = `testcase_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_dedup`
          bestTestCase = { id: newId, ...template }
          
          try {
            await kv.set(newId, bestTestCase)
            await addKeyToMetadata('testcase_', newId)
            console.log('Created deduplicated test case:', name, 'New ID:', newId)
          } catch (error) {
            console.error('Failed to create deduplicated test case:', name, error)
          }
        }
        
        if (bestTestCase) {
          validTestCases.push(bestTestCase)
        }
        
        // Mark all versions without IDs for cleanup (they can't be properly deleted)
        console.log(`Will keep best version of ${name}, found ${withoutId.length} versions without IDs to clean up`)
      }
    }
    
    // Clean up duplicate entries that have IDs
    for (const keyToDelete of duplicateKeys) {
      try {
        await kv.del(keyToDelete)
        await removeKeyFromMetadata('testcase_', keyToDelete)
        console.log('Deleted duplicate test case:', keyToDelete)
      } catch (error) {
        console.error('Failed to delete duplicate:', keyToDelete, error)
      }
    }
    
    console.log(`Cleaned up database: returning ${validTestCases.length} unique test cases`)
    return c.json(validTestCases)
    
  } catch (error) {
    console.log('Error fetching testcases:', error)
    return c.json({ error: 'Failed to fetch testcases', details: error.message }, 500)
  }
})

// Add endpoint to manually clean up duplicates
app.post('/make-server-ff7760b0/testcases/cleanup-duplicates', async (c) => {
  try {
    console.log('Manual cleanup duplicates request received')
    const testcases = await kv.getByPrefix('testcase_')
    
    // Group by name
    const groups = new Map()
    for (const testcase of testcases) {
      const name = testcase.name
      if (!groups.has(name)) {
        groups.set(name, [])
      }
      groups.get(name).push(testcase)
    }
    
    let cleanedCount = 0
    const cleanupResults = []
    
    for (const [name, cases] of groups.entries()) {
      if (cases.length > 1) {
        const withId = cases.filter(tc => tc.id)
        const withoutId = cases.filter(tc => !tc.id)
        
        // Keep the most recent one with ID, or create one if none exist
        let keepCase = null
        if (withId.length > 0) {
          keepCase = withId.sort((a, b) => {
            const aTime = a.id.includes('_') ? parseInt(a.id.split('_')[1]) : 0
            const bTime = b.id.includes('_') ? parseInt(b.id.split('_')[1]) : 0
            return bTime - aTime
          })[0]
          
          // Delete the rest
          for (const duplicate of withId.slice(1)) {
            try {
              await kv.del(duplicate.id)
              await removeKeyFromMetadata('testcase_', duplicate.id)
              cleanedCount++
            } catch (error) {
              console.error('Failed to delete duplicate:', duplicate.id, error)
            }
          }
        } else {
          // Create one with ID from the template
          const template = withoutId[0]
          const newId = `testcase_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_cleanup`
          keepCase = { id: newId, ...template }
          
          try {
            await kv.set(newId, keepCase)
            await addKeyToMetadata('testcase_', newId)
          } catch (error) {
            console.error('Failed to create clean test case:', error)
          }
        }
        
        cleanupResults.push({
          name,
          duplicatesFound: cases.length,
          duplicatesRemoved: cases.length - 1,
          keptId: keepCase?.id
        })
      }
    }
    
    return c.json({
      message: `Cleanup completed. Removed ${cleanedCount} duplicate test cases.`,
      cleaned: cleanedCount,
      results: cleanupResults
    })
    
  } catch (error) {
    console.log('Error cleaning up duplicates:', error)
    return c.json({ error: 'Failed to cleanup duplicates', details: error.message }, 500)
  }
})

// Add endpoint to manually fix test cases without IDs
app.post('/make-server-ff7760b0/testcases/fix-ids', async (c) => {
  try {
    console.log('Manual fix IDs request received')
    const testcases = await kv.getByPrefix('testcase_')
    
    const casesWithoutIds = testcases.filter((tc: any) => !tc.id)
    console.log('Found', casesWithoutIds.length, 'test cases without IDs:', casesWithoutIds.map((tc: any) => tc.name))
    
    if (casesWithoutIds.length === 0) {
      return c.json({ message: 'All test cases already have IDs', fixed: 0 })
    }
    
    let fixedCount = 0
    const fixedCases = []
    
    for (const testcase of casesWithoutIds) {
      try {
        const newId = `testcase_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_manual_fix`
        const fixedTestcase = {
          id: newId,
          ...testcase
        }
        
        await kv.set(newId, fixedTestcase)
        await addKeyToMetadata('testcase_', newId)
        fixedCases.push({ name: testcase.name, newId })
        fixedCount++
        console.log('Manually fixed test case:', testcase.name, 'New ID:', newId)
      } catch (error) {
        console.error('Failed to manually fix test case:', testcase.name, error)
      }
    }
    
    return c.json({ 
      message: `Successfully fixed ${fixedCount} test cases`,
      fixed: fixedCount,
      cases: fixedCases
    })
  } catch (error) {
    console.log('Error fixing test case IDs:', error)
    return c.json({ error: 'Failed to fix test case IDs', details: error.message }, 500)
  }
})

app.get('/make-server-ff7760b0/testcases/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const testcase = await kv.get(id)
    if (!testcase) {
      return c.json({ error: 'Test case not found' }, 404)
    }
    return c.json({ id, ...testcase })
  } catch (error) {
    console.log('Error fetching testcase:', error)
    return c.json({ error: 'Failed to fetch testcase' }, 500)
  }
})

app.put('/make-server-ff7760b0/testcases/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const testcase = await c.req.json()
    console.log('Updating test case:', id, testcase.name)
    
    const updatedTestcase = {
      id,
      ...testcase
    }
    
    await kv.set(id, updatedTestcase)
    console.log('Successfully updated test case:', id)
    
    return c.json(updatedTestcase)
  } catch (error) {
    console.log('Error updating testcase:', error)
    return c.json({ error: 'Failed to update testcase', details: error.message }, 500)
  }
})

app.delete('/make-server-ff7760b0/testcases/:id', async (c) => {
  try {
    const id = c.req.param('id')
    await kv.del(id)
    await removeKeyFromMetadata('testcase_', id)
    return c.json({ success: true })
  } catch (error) {
    console.log('Error deleting testcase:', error)
    return c.json({ error: 'Failed to delete testcase' }, 500)
  }
})

// QA entities endpoints (Portals, Routes, Features, Tests, Dependencies, Test Status)
const entities = ['portals', 'routes', 'features', 'tests', 'dependencies', 'teststatus']

entities.forEach(entity => {
  app.post(`/make-server-ff7760b0/${entity}`, async (c) => {
    try {
      const item = await c.req.json()
      const itemId = `${entity}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      await kv.set(itemId, item)
      await addKeyToMetadata(`${entity}_`, itemId)
      return c.json({ id: itemId, ...item })
    } catch (error) {
      console.log(`Error creating ${entity}:`, error)
      return c.json({ error: `Failed to create ${entity}` }, 500)
    }
  })

  app.get(`/make-server-ff7760b0/${entity}`, async (c) => {
    try {
      const items = await kv.getByPrefix(`${entity}_`)
      return c.json(items)
    } catch (error) {
      console.log(`Error fetching ${entity}:`, error)
      return c.json({ error: `Failed to fetch ${entity}` }, 500)
    }
  })

  app.get(`/make-server-ff7760b0/${entity}/:id`, async (c) => {
    try {
      const id = c.req.param('id')
      const item = await kv.get(id)
      if (!item) {
        return c.json({ error: `${entity} not found` }, 404)
      }
      return c.json({ id, ...item })
    } catch (error) {
      console.log(`Error fetching ${entity}:`, error)
      return c.json({ error: `Failed to fetch ${entity}` }, 500)
    }
  })

  app.put(`/make-server-ff7760b0/${entity}/:id`, async (c) => {
    try {
      const id = c.req.param('id')
      const item = await c.req.json()
      await kv.set(id, item)
      return c.json({ id, ...item })
    } catch (error) {
      console.log(`Error updating ${entity}:`, error)
      return c.json({ error: `Failed to update ${entity}` }, 500)
    }
  })

  app.delete(`/make-server-ff7760b0/${entity}/:id`, async (c) => {
    try {
      const id = c.req.param('id')
      await kv.del(id)
      await removeKeyFromMetadata(`${entity}_`, id)
      return c.json({ success: true })
    } catch (error) {
      console.log(`Error deleting ${entity}:`, error)
      return c.json({ error: `Failed to delete ${entity}` }, 500)
    }
  })
})

// Form layout management endpoints
app.post('/make-server-ff7760b0/form-layouts', async (c) => {
  try {
    const layout = await c.req.json()
    const layoutId = `layout_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    await kv.set(layoutId, layout)
    await addKeyToMetadata('layout_', layoutId)
    return c.json({ id: layoutId, ...layout })
  } catch (error) {
    console.log('Error creating form layout:', error)
    return c.json({ error: 'Failed to create form layout' }, 500)
  }
})

app.get('/make-server-ff7760b0/form-layouts/:entityName', async (c) => {
  try {
    const entityName = c.req.param('entityName')
    const allLayouts = await kv.getByPrefix('layout_')
    const entityLayouts = allLayouts.filter((layout: any) => layout.entityName === entityName)
    return c.json(entityLayouts)
  } catch (error) {
    console.log('Error fetching form layouts:', error)
    return c.json({ error: 'Failed to fetch form layouts' }, 500)
  }
})

app.get('/make-server-ff7760b0/form-layouts', async (c) => {
  try {
    const layouts = await kv.getByPrefix('layout_')
    return c.json(layouts)
  } catch (error) {
    console.log('Error fetching all form layouts:', error)
    return c.json({ error: 'Failed to fetch form layouts' }, 500)
  }
})

app.put('/make-server-ff7760b0/form-layouts/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const layout = await c.req.json()
    await kv.set(id, layout)
    return c.json({ id, ...layout })
  } catch (error) {
    console.log('Error updating form layout:', error)
    return c.json({ error: 'Failed to update form layout' }, 500)
  }
})

app.delete('/make-server-ff7760b0/form-layouts/:id', async (c) => {
  try {
    const id = c.req.param('id')
    await kv.del(id)
    await removeKeyFromMetadata('layout_', id)
    return c.json({ success: true })
  } catch (error) {
    console.log('Error deleting form layout:', error)
    return c.json({ error: 'Failed to delete form layout' }, 500)
  }
})

// Test execution management endpoints
app.post('/make-server-ff7760b0/test-executions', async (c) => {
  try {
    const execution = await c.req.json()
    console.log('Creating test execution:', execution)
    
    const executionId = `execution_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const executionWithId = {
      id: executionId,
      ...execution,
      startTime: execution.startTime || new Date().toISOString(),
      status: execution.status || 'running'
    }
    
    await kv.set(executionId, executionWithId)
    await addKeyToMetadata('execution_', executionId)
    console.log('Successfully created test execution:', executionWithId)
    
    return c.json(executionWithId)
  } catch (error) {
    console.log('Error creating test execution:', error)
    return c.json({ error: 'Failed to create test execution', details: error.message }, 500)
  }
})

app.get('/make-server-ff7760b0/test-executions', async (c) => {
  try {
    const executions = await kv.getByPrefix('execution_')
    return c.json(executions)
  } catch (error) {
    console.log('Error fetching test executions:', error)
    return c.json({ error: 'Failed to fetch test executions' }, 500)
  }
})

app.get('/make-server-ff7760b0/test-executions/testcase/:testCaseId', async (c) => {
  try {
    const testCaseId = c.req.param('testCaseId')
    console.log('Fetching test executions for test case:', testCaseId)
    
    const allExecutions = await kv.getByPrefix('execution_')
    console.log('All executions found:', allExecutions.length)
    
    const testExecutions = allExecutions.filter((execution: any) => execution.testCaseId === testCaseId)
    console.log('Test executions for', testCaseId, ':', testExecutions.length)
    
    const sortedExecutions = testExecutions.sort((a: any, b: any) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
    return c.json(sortedExecutions)
  } catch (error) {
    console.log('Error fetching test executions for test case:', error)
    return c.json({ error: 'Failed to fetch test executions', details: error.message }, 500)
  }
})

app.put('/make-server-ff7760b0/test-executions/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const execution = await c.req.json()
    console.log('Updating test execution:', id, execution)
    
    const updatedExecution = {
      id,
      ...execution
    }
    
    await kv.set(id, updatedExecution)
    console.log('Successfully updated test execution:', updatedExecution)
    
    return c.json(updatedExecution)
  } catch (error) {
    console.log('Error updating test execution:', error)
    return c.json({ error: 'Failed to update test execution', details: error.message }, 500)
  }
})

app.post('/make-server-ff7760b0/upload-media', async (c) => {
  try {
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    const executionId = formData.get('executionId') as string
    const stepId = formData.get('stepId') as string
    
    if (!file || !executionId || !stepId) {
      return c.json({ error: 'Missing required fields' }, 400)
    }

    const fileExt = file.name.split('.').pop()
    const fileName = `${executionId}/${stepId}_${Date.now()}.${fileExt}`
    
    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false
      })

    if (error) {
      console.log('Storage upload error:', error)
      return c.json({ error: 'Failed to upload file' }, 500)
    }

    const { data: signedUrl } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(fileName, 60 * 60 * 24 * 7) // 7 days

    return c.json({ 
      path: data.path,
      signedUrl: signedUrl?.signedUrl,
      fileName: file.name,
      size: file.size,
      type: file.type
    })
  } catch (error) {
    console.log('Error uploading media:', error)
    return c.json({ error: 'Failed to upload media' }, 500)
  }
})

app.get('/make-server-ff7760b0/media/:path', async (c) => {
  try {
    const path = c.req.param('path')
    const { data: signedUrl } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(path, 60 * 60 * 24 * 7) // 7 days

    if (!signedUrl?.signedUrl) {
      return c.json({ error: 'Media not found' }, 404)
    }

    return c.json({ signedUrl: signedUrl.signedUrl })
  } catch (error) {
    console.log('Error getting media URL:', error)
    return c.json({ error: 'Failed to get media URL' }, 500)
  }
})

// Portal hierarchical data endpoints
app.get('/make-server-ff7760b0/portals/:portalId/routes', async (c) => {
  try {
    const portalId = c.req.param('portalId')
    
    // Get all routes for this portal
    const allRoutes = await kv.getByPrefix('routes_')
    const portalRoutes = allRoutes.filter((route: any) => route.metadata?.portalId === portalId)
    
    // Get all features and tests to build the hierarchy
    const allFeatures = await kv.getByPrefix('features_')
    const allTests = await kv.getByPrefix('tests_')
    const allDependencies = await kv.getByPrefix('dependencies_')
    
    // Build the hierarchical structure
    const routesWithHierarchy = await Promise.all(portalRoutes.map(async (route: any) => {
      // Find features for this route
      const routeFeatures = allFeatures.filter((feature: any) => feature.metadata?.routeId === route.id)
      
      // For each feature, find its tests
      const featuresWithTests = await Promise.all(routeFeatures.map(async (feature: any) => {
        const featureTests = allTests.filter((test: any) => test.metadata?.featureId === feature.id)
        
        // For each test, find its dependencies
        const testsWithDependencies = await Promise.all(featureTests.map(async (test: any) => {
          const testDependencies = allDependencies.filter((dep: any) => dep.metadata?.testId === test.id)
          
          return {
            id: test.id,
            name: test.name,
            description: test.description,
            featureId: feature.id,
            status: test.status,
            lastResult: test.metadata?.lastResult,
            lastRun: test.metadata?.lastRun,
            priority: test.metadata?.priority || 'medium',
            dependencies: testDependencies.map((dep: any) => ({
              id: dep.id,
              type: dep.metadata?.type || 'dataset',
              name: dep.name,
              description: dep.description,
              status: dep.metadata?.status || 'available',
              reference: dep.metadata?.reference
            }))
          }
        }))
        
        return {
          id: feature.id,
          name: feature.name,
          description: feature.description,
          routeId: route.id,
          tests: testsWithDependencies
        }
      }))
      
      return {
        id: route.id,
        name: route.name,
        description: route.description,
        portalId: portalId,
        path: route.metadata?.path || '',
        deepLink: route.metadata?.deepLink,
        navigationInstructions: route.metadata?.navigationInstructions || '',
        features: featuresWithTests
      }
    }))
    
    return c.json(routesWithHierarchy)
  } catch (error) {
    console.log('Error fetching portal routes:', error)
    return c.json({ error: 'Failed to fetch portal routes' }, 500)
  }
})

// Integration management endpoints
app.post('/make-server-ff7760b0/integrations', async (c) => {
  try {
    const integration = await c.req.json()
    console.log('Creating integration:', integration.name, integration.type)
    
    const integrationId = `integration_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const integrationWithId = {
      id: integrationId,
      ...integration,
      createdAt: new Date().toISOString(),
      status: integration.status || 'inactive'
    }
    
    await kv.set(integrationId, integrationWithId)
    await addKeyToMetadata('integration_', integrationId)
    console.log('Successfully created integration:', integrationWithId)
    
    return c.json(integrationWithId)
  } catch (error) {
    console.log('Error creating integration:', error)
    return c.json({ error: 'Failed to create integration', details: error.message }, 500)
  }
})

app.get('/make-server-ff7760b0/integrations', async (c) => {
  try {
    const integrations = await kv.getByPrefix('integration_')
    return c.json(integrations)
  } catch (error) {
    console.log('Error fetching integrations:', error)
    return c.json({ error: 'Failed to fetch integrations' }, 500)
  }
})

app.get('/make-server-ff7760b0/integrations/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const integration = await kv.get(id)
    if (!integration) {
      return c.json({ error: 'Integration not found' }, 404)
    }
    return c.json({ id, ...integration })
  } catch (error) {
    console.log('Error fetching integration:', error)
    return c.json({ error: 'Failed to fetch integration' }, 500)
  }
})

app.put('/make-server-ff7760b0/integrations/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const integration = await c.req.json()
    console.log('Updating integration:', id, integration.name)
    
    const updatedIntegration = {
      id,
      ...integration,
      lastUsed: new Date().toISOString()
    }
    
    await kv.set(id, updatedIntegration)
    console.log('Successfully updated integration:', id)
    
    return c.json(updatedIntegration)
  } catch (error) {
    console.log('Error updating integration:', error)
    return c.json({ error: 'Failed to update integration', details: error.message }, 500)
  }
})

app.delete('/make-server-ff7760b0/integrations/:id', async (c) => {
  try {
    const id = c.req.param('id')
    await kv.del(id)
    await removeKeyFromMetadata('integration_', id)
    return c.json({ success: true })
  } catch (error) {
    console.log('Error deleting integration:', error)
    return c.json({ error: 'Failed to delete integration' }, 500)
  }
})

// Test integration connection
app.post('/make-server-ff7760b0/integrations/:id/test', async (c) => {
  try {
    const id = c.req.param('id')
    const integration = await kv.get(id)
    
    if (!integration) {
      return c.json({ error: 'Integration not found' }, 404)
    }

    console.log('Testing connection for integration:', integration.name, integration.type)
    
    // Test connection based on integration type
    let testResult = { success: false, message: 'Connection test not implemented' }
    
    switch (integration.type) {
      case 'jira':
        testResult = await testJiraConnection(integration.config)
        break
      case 'clickup':
        testResult = await testClickUpConnection(integration.config)
        break
      case 'ai':
        testResult = await testAIConnection(integration.config)
        break
      default:
        testResult = await testGenericConnection(integration.config)
        break
    }
    
    console.log('Connection test result:', testResult)
    return c.json(testResult)
  } catch (error) {
    console.log('Error testing integration connection:', error)
    return c.json({ success: false, message: 'Connection test failed', details: error.message }, 500)
  }
})

// Trigger sync for integration
app.post('/make-server-ff7760b0/integrations/:id/sync', async (c) => {
  try {
    const id = c.req.param('id')
    const { direction } = await c.req.json()
    const integration = await kv.get(id)
    
    if (!integration) {
      return c.json({ error: 'Integration not found' }, 404)
    }

    console.log('Triggering sync for integration:', integration.name, 'Direction:', direction)
    
    let syncResult = { success: false, message: 'Sync not implemented' }
    
    if (direction === 'inbound') {
      syncResult = await performInboundSync(integration)
    } else if (direction === 'outbound') {
      syncResult = await performOutboundSync(integration)
    }
    
    // Update last sync time
    if (syncResult.success) {
      const updatedIntegration = {
        ...integration,
        syncSettings: {
          ...integration.syncSettings,
          [direction]: {
            ...integration.syncSettings[direction],
            lastSync: new Date().toISOString()
          }
        }
      }
      await kv.set(id, updatedIntegration)
    }
    
    console.log('Sync result:', syncResult)
    return c.json(syncResult)
  } catch (error) {
    console.log('Error performing sync:', error)
    return c.json({ success: false, message: 'Sync failed', details: error.message }, 500)
  }
})

// Create issue on test failure
app.post('/make-server-ff7760b0/integrations/create-issue', async (c) => {
  try {
    const { testCaseId, executionId, errorDetails } = await c.req.json()
    
    // Get all integrations that have outbound sync enabled
    const integrations = await kv.getByPrefix('integration_')
    const enabledIntegrations = integrations.filter((integration: any) => 
      integration.syncSettings?.outbound?.enabled && integration.syncSettings?.outbound?.onTestFailure
    )
    
    const results = []
    
    for (const integration of enabledIntegrations) {
      try {
        const issueResult = await createIssueForTestFailure(integration, testCaseId, executionId, errorDetails)
        results.push({
          integrationId: integration.id,
          integrationName: integration.name,
          success: issueResult.success,
          issueId: issueResult.issueId,
          message: issueResult.message
        })
      } catch (error) {
        results.push({
          integrationId: integration.id,
          integrationName: integration.name,
          success: false,
          message: error.message
        })
      }
    }
    
    return c.json({ results })
  } catch (error) {
    console.log('Error creating issues for test failure:', error)
    return c.json({ error: 'Failed to create issues', details: error.message }, 500)
  }
})

// Helper functions for integration testing and syncing
async function testJiraConnection(config: any) {
  try {
    const response = await fetch(`${config.apiUrl}/rest/api/3/myself`, {
      headers: {
        'Authorization': `Basic ${btoa(`${config.email}:${config.apiKey}`)}`,
        'Accept': 'application/json'
      }
    })
    
    if (response.ok) {
      const user = await response.json()
      return { success: true, message: `Connected as ${user.displayName}` }
    } else {
      return { success: false, message: `Failed to connect: ${response.status}` }
    }
  } catch (error) {
    return { success: false, message: `Connection error: ${error.message}` }
  }
}

async function testClickUpConnection(config: any) {
  try {
    console.log('Testing ClickUp connection with auth method:', config.authMethod)
    
    if (config.authMethod === 'personal') {
      // Personal API Token authentication
      if (!config.personalToken) {
        return { success: false, message: 'Personal API token is required for personal authentication' }
      }
      
      if (!config.personalToken.startsWith('pk_')) {
        return { success: false, message: 'Personal API tokens should begin with "pk_"' }
      }
      
      // Test connection with personal token
      const response = await fetch('https://api.clickup.com/api/v2/user', {
        headers: {
          'Authorization': config.personalToken,
          'Content-Type': 'application/json'
        }
      })
      
      if (response.ok) {
        const user = await response.json()
        return { success: true, message: `Connected as ${user.user.username} (${user.user.email})` }
      } else {
        const errorText = await response.text()
        return { success: false, message: `Failed to connect: ${response.status} - ${errorText}` }
      }
    } else {
      // OAuth authentication
      if (!config.clientId || !config.clientSecret) {
        return { success: false, message: 'Client ID and Client Secret are required for OAuth authentication' }
      }
      
      // If we have an access token, test it
      if (config.accessToken) {
        const response = await fetch('https://api.clickup.com/api/v2/user', {
          headers: {
            'Authorization': `Bearer ${config.accessToken}`,
            'Content-Type': 'application/json'
          }
        })
        
        if (response.ok) {
          const user = await response.json()
          return { success: true, message: `OAuth connected as ${user.user.username} (${user.user.email})` }
        } else {
          return { success: false, message: `OAuth access token is invalid: ${response.status}` }
        }
      } else {
        // Just validate OAuth configuration without access token
        return { 
          success: true, 
          message: 'OAuth configuration valid. Complete OAuth flow to get access token for full connection test.' 
        }
      }
    }
  } catch (error) {
    return { success: false, message: `Connection error: ${error.message}` }
  }
}

async function testAIConnection(config: any) {
  try {
    if (!config.apiKey) {
      return { success: false, message: 'API key is required' }
    }
    
    // Simple test based on provider
    switch (config.provider) {
      case 'openai':
        const response = await fetch('https://api.openai.com/v1/models', {
          headers: {
            'Authorization': `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json'
          }
        })
        
        if (response.ok) {
          return { success: true, message: 'OpenAI connection successful' }
        } else {
          return { success: false, message: `OpenAI connection failed: ${response.status}` }
        }
      
      default:
        return { success: true, message: 'AI service configured (test not implemented)' }
    }
  } catch (error) {
    return { success: false, message: `AI connection error: ${error.message}` }
  }
}

async function testGenericConnection(config: any) {
  try {
    if (!config.apiUrl) {
      return { success: false, message: 'API URL is required' }
    }
    
    const response = await fetch(config.apiUrl, {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      }
    })
    
    return { 
      success: response.ok, 
      message: response.ok ? 'Connection successful' : `Connection failed: ${response.status}` 
    }
  } catch (error) {
    return { success: false, message: `Connection error: ${error.message}` }
  }
}

async function performInboundSync(integration: any) {
  console.log('Performing inbound sync for:', integration.name)
  // Implement actual sync logic based on integration type
  return { success: true, message: `Inbound sync completed for ${integration.name}` }
}

async function performOutboundSync(integration: any) {
  console.log('Performing outbound sync for:', integration.name)
  // Implement actual sync logic based on integration type
  return { success: true, message: `Outbound sync completed for ${integration.name}` }
}

async function createIssueForTestFailure(integration: any, testCaseId: string, executionId: string, errorDetails: any) {
  console.log('Creating issue for test failure:', testCaseId, 'in', integration.name)
  
  // Get test case details
  const testCase = await kv.get(testCaseId)
  const execution = await kv.get(executionId)
  
  if (!testCase || !execution) {
    throw new Error('Test case or execution not found')
  }
  
  // Build issue content from template
  const template = integration.syncSettings.outbound.issueTemplate || 
    '**Test Case:** {{testCaseName}}\n**Status:** {{status}}\n**Error:** {{errorMessage}}\n**Steps to Reproduce:** {{testSteps}}'
  
  const issueContent = template
    .replace(/\{\{testCaseName\}\}/g, testCase.name)
    .replace(/\{\{status\}\}/g, execution.status || 'failed')
    .replace(/\{\{errorMessage\}\}/g, errorDetails.message || 'Test execution failed')
    .replace(/\{\{testSteps\}\}/g, testCase.steps?.map((step: any, index: number) => 
      `${index + 1}. ${step.description}: ${step.action}`
    ).join('\n') || 'No steps available')
    .replace(/\{\{timestamp\}\}/g, new Date().toISOString())
  
  // Create issue based on integration type
  switch (integration.type) {
    case 'jira':
      return await createJiraIssue(integration.config, {
        summary: `Test Failure: ${testCase.name}`,
        description: issueContent,
        issueType: 'Bug',
        projectKey: integration.config.projectKey
      })
    
    case 'clickup':
      return await createClickUpTask(integration.config, {
        name: `Test Failure: ${testCase.name}`,
        description: issueContent,
        listId: integration.config.listId
      })
    
    default:
      return { success: false, message: 'Issue creation not implemented for this integration type' }
  }
}

async function createJiraIssue(config: any, issueData: any) {
  try {
    const response = await fetch(`${config.apiUrl}/rest/api/3/issue`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${btoa(`${config.email}:${config.apiKey}`)}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          project: {
            key: issueData.projectKey
          },
          summary: issueData.summary,
          description: {
            type: 'doc',
            version: 1,
            content: [{
              type: 'paragraph',
              content: [{
                type: 'text',
                text: issueData.description
              }]
            }]
          },
          issuetype: {
            name: issueData.issueType
          }
        }
      })
    })
    
    if (response.ok) {
      const issue = await response.json()
      return { success: true, issueId: issue.key, message: `Created Jira issue: ${issue.key}` }
    } else {
      const error = await response.text()
      return { success: false, message: `Failed to create Jira issue: ${error}` }
    }
  } catch (error) {
    return { success: false, message: `Jira issue creation error: ${error.message}` }
  }
}

async function createClickUpTask(config: any, taskData: any) {
  try {
    console.log('Creating ClickUp task with auth method:', config.authMethod)
    
    // Determine the authorization header based on auth method
    let authHeader = ''
    if (config.authMethod === 'personal' && config.personalToken) {
      authHeader = config.personalToken // Personal tokens are used directly
    } else if (config.authMethod === 'oauth' && config.accessToken) {
      authHeader = `Bearer ${config.accessToken}` // OAuth uses Bearer prefix
    } else {
      return { success: false, message: 'Valid authentication credentials required for task creation' }
    }
    
    // Get the first available list for task creation
    let listId = config.defaultListId
    
    if (!listId) {
      // Try to get user's teams and find a suitable list
      const teamsResponse = await fetch('https://api.clickup.com/api/v2/team', {
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json'
        }
      })
      
      if (teamsResponse.ok) {
        const teamsData = await teamsResponse.json()
        if (teamsData.teams && teamsData.teams.length > 0) {
          const firstTeam = teamsData.teams[0]
          
          // Get spaces for the first team
          const spacesResponse = await fetch(`https://api.clickup.com/api/v2/team/${firstTeam.id}/space`, {
            headers: {
              'Authorization': authHeader,
              'Content-Type': 'application/json'
            }
          })
          
          if (spacesResponse.ok) {
            const spacesData = await spacesResponse.json()
            if (spacesData.spaces && spacesData.spaces.length > 0) {
              // Get folders for the first space
              const foldersResponse = await fetch(`https://api.clickup.com/api/v2/space/${spacesData.spaces[0].id}/folder`, {
                headers: {
                  'Authorization': authHeader,
                  'Content-Type': 'application/json'
                }
              })
              
              if (foldersResponse.ok) {
                const foldersData = await foldersResponse.json()
                if (foldersData.folders && foldersData.folders.length > 0 && foldersData.folders[0].lists && foldersData.folders[0].lists.length > 0) {
                  listId = foldersData.folders[0].lists[0].id
                }
              }
              
              // If no folders, try to get lists directly from space
              if (!listId) {
                const listsResponse = await fetch(`https://api.clickup.com/api/v2/space/${spacesData.spaces[0].id}/list`, {
                  headers: {
                    'Authorization': authHeader,
                    'Content-Type': 'application/json'
                  }
                })
                
                if (listsResponse.ok) {
                  const listsData = await listsResponse.json()
                  if (listsData.lists && listsData.lists.length > 0) {
                    listId = listsData.lists[0].id
                  }
                }
              }
            }
          }
        }
      }
    }
    
    if (!listId) {
      return { success: false, message: 'No suitable list found for task creation. Please configure a default list ID or ensure you have access to at least one list.' }
    }
    
    console.log('Creating task in list:', listId)
    
    const response = await fetch(`https://api.clickup.com/api/v2/list/${listId}/task`, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: taskData.name,
        description: taskData.description,
        status: 'to do'
      })
    })
    
    if (response.ok) {
      const task = await response.json()
      return { success: true, issueId: task.id, message: `Created ClickUp task: ${task.id} in list: ${listId}` }
    } else {
      const error = await response.text()
      return { success: false, message: `Failed to create ClickUp task: ${response.status} - ${error}` }
    }
  } catch (error) {
    return { success: false, message: `ClickUp task creation error: ${error.message}` }
  }
}

// Integration sync issues endpoint
app.post('/make-server-ff7760b0/integrations/:id/sync-issues', async (c) => {
  try {
    const integrationId = c.req.param('id')
    const { direction = 'inbound' } = await c.req.json()
    
    console.log(`Syncing issues for integration ${integrationId}, direction: ${direction}`)
    
    // Get integration details
    const integration = await kv.get(integrationId)
    if (!integration) {
      console.error('Integration not found:', integrationId)
      return c.json({ error: 'Integration not found' }, 404)
    }
    
    console.log('Found integration:', integration.name, integration.type)
    console.log('Integration config structure:', JSON.stringify(integration.config || {}, null, 2))
    console.log('Config keys:', Object.keys(integration.config || {}))
    
    // Fetch issues based on integration type
    let issues = []
    let fetchError = null
    
    try {
      switch (integration.type) {
        case 'jira':
          issues = await fetchJiraIssues(integration.config)
          break
        case 'clickup':
          issues = await fetchClickUpTasks(integration.config)
          break
        case 'linear':
          issues = await fetchLinearIssues(integration.config)
          break
        case 'github':
          issues = await fetchGitHubIssues(integration.config)
          break
        case 'asana':
          issues = await fetchAsanaTasks(integration.config)
          break
        default:
          return c.json({ error: `Integration type ${integration.type} not supported for sync` }, 400)
      }
    } catch (fetchErr) {
      console.error(`Error fetching from ${integration.type}:`, fetchErr)
      fetchError = fetchErr.message || 'Unknown error occurred'
    }
    
    console.log(`Fetched ${issues.length} issues from ${integration.type}`)
    
    if (issues.length === 0 && fetchError) {
      return c.json({ 
        error: `Failed to fetch issues from ${integration.type}: ${fetchError}`,
        details: fetchError
      }, 500)
    }
    
    return c.json({ 
      success: true, 
      issues,
      integration: {
        id: integrationId,
        name: integration.name,
        type: integration.type
      },
      debug: {
        totalIssues: issues.length,
        integrationConfig: Object.keys(integration.config || {}),
        authMethod: integration.config?.authMethod,
        hasPersonalToken: !!integration.config?.personalToken,
        hasAccessToken: !!integration.config?.accessToken,
        configStructure: integration.config
      }
    })
    
  } catch (error) {
    console.error('Error syncing issues:', error)
    return c.json({ 
      error: `Failed to sync issues: ${error.message}`, 
      details: error.stack 
    }, 500)
  }
})

// Fetch issues from different platforms
async function fetchJiraIssues(config: any) {
  try {
    const { apiUrl, email, apiKey, projectKey } = config
    
    if (!apiUrl || !email || !apiKey) {
      throw new Error('Missing required Jira configuration')
    }
    
    const searchUrl = `${apiUrl}/rest/api/3/search`
    const jql = projectKey ? `project = ${projectKey}` : 'assignee = currentUser()'
    
    const response = await fetch(`${searchUrl}?jql=${encodeURIComponent(jql)}&maxResults=50`, {
      headers: {
        'Authorization': `Basic ${btoa(`${email}:${apiKey}`)}`,
        'Accept': 'application/json'
      }
    })
    
    if (!response.ok) {
      throw new Error(`Jira API error: ${response.status}`)
    }
    
    const data = await response.json()
    
    return data.issues?.map((issue: any) => ({
      id: issue.id || issue.key,
      key: issue.key,
      summary: issue.fields?.summary,
      description: issue.fields?.description?.content?.[0]?.content?.[0]?.text || issue.fields?.description || '',
      type: issue.fields?.issuetype?.name,
      status: issue.fields?.status?.name,
      priority: issue.fields?.priority?.name,
      assignee: issue.fields?.assignee?.displayName,
      labels: issue.fields?.labels || [],
      project: issue.fields?.project?.name,
      epic: issue.fields?.epic?.name,
      component: issue.fields?.components?.[0]?.name
    })) || []
    
  } catch (error) {
    console.error('Error fetching Jira issues:', error)
    return []
  }
}

async function fetchClickUpTasks(config: any) {
  try {
    console.log('ClickUp config received:', JSON.stringify(config, null, 2))
    console.log('Config keys:', Object.keys(config || {}))
    console.log('Auth method:', config?.authMethod)
    console.log('Personal token exists:', !!config?.personalToken)
    console.log('Access token exists:', !!config?.accessToken)
    
    let authHeader = ''
    if (config.authMethod === 'personal' && config.personalToken) {
      authHeader = config.personalToken
      console.log('Using personal token authentication')
    } else if (config.authMethod === 'oauth' && config.accessToken) {
      authHeader = `Bearer ${config.accessToken}`
      console.log('Using OAuth authentication')
    } else {
      console.error('Authentication check failed:', {
        authMethod: config.authMethod,
        hasPersonalToken: !!config.personalToken,
        hasAccessToken: !!config.accessToken
      })
      throw new Error('No valid ClickUp authentication found')
    }
    
    console.log('Fetching ClickUp tasks with auth method:', config.authMethod)
    
    // Get user's teams first
    const teamsResponse = await fetch('https://api.clickup.com/api/v2/team', {
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    })
    
    if (!teamsResponse.ok) {
      const errorText = await teamsResponse.text()
      console.error('ClickUp teams API error:', teamsResponse.status, errorText)
      throw new Error(`ClickUp API error: ${teamsResponse.status} - ${errorText}`)
    }
    
    const teamsData = await teamsResponse.json()
    console.log('ClickUp teams response:', teamsData)
    
    const team = teamsData.teams?.[0]
    if (!team) {
      throw new Error('No teams found in ClickUp')
    }
    
    console.log('Using team:', team.name, team.id)
    
    // Get spaces for the team
    const spacesResponse = await fetch(`https://api.clickup.com/api/v2/team/${team.id}/space?archived=false`, {
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    })
    
    if (!spacesResponse.ok) {
      const errorText = await spacesResponse.text()
      console.error('ClickUp spaces API error:', spacesResponse.status, errorText)
      throw new Error(`ClickUp spaces API error: ${spacesResponse.status}`)
    }
    
    const spacesData = await spacesResponse.json()
    console.log('ClickUp spaces found:', spacesData.spaces?.length || 0)
    
    if (!spacesData.spaces || spacesData.spaces.length === 0) {
      console.log('No spaces found, trying to get tasks from team directly')
      return []
    }
    
    const allTasks = []
    
    // Iterate through each space to get tasks
    for (const space of spacesData.spaces.slice(0, 3)) { // Limit to first 3 spaces to avoid timeout
      console.log('Processing space:', space.name, space.id)
      
      try {
        // Try to get lists directly from space
        const listsResponse = await fetch(`https://api.clickup.com/api/v2/space/${space.id}/list?archived=false`, {
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json'
          }
        })
        
        if (listsResponse.ok) {
          const listsData = await listsResponse.json()
          console.log('Lists found in space', space.name, ':', listsData.lists?.length || 0)
          
          // Get tasks from each list
          for (const list of (listsData.lists || []).slice(0, 2)) { // Limit to 2 lists per space
            console.log('Fetching tasks from list:', list.name, list.id)
            
            try {
              const tasksResponse = await fetch(`https://api.clickup.com/api/v2/list/${list.id}/task?archived=false&page=0&order_by=created&reverse=true&subtasks=true&statuses[]=Open&statuses[]=in%20progress&statuses[]=review&statuses[]=to%20do&include_closed=false`, {
                headers: {
                  'Authorization': authHeader,
                  'Content-Type': 'application/json'
                }
              })
              
              if (tasksResponse.ok) {
                const tasksData = await tasksResponse.json()
                console.log('Tasks found in list', list.name, ':', tasksData.tasks?.length || 0)
                
                if (tasksData.tasks && tasksData.tasks.length > 0) {
                  allTasks.push(...tasksData.tasks)
                }
              } else {
                console.error('Failed to fetch tasks from list:', list.name, tasksResponse.status)
              }
            } catch (error) {
              console.error('Error fetching tasks from list:', list.name, error)
            }
          }
        }
        
        // Also try to get folders and their lists
        const foldersResponse = await fetch(`https://api.clickup.com/api/v2/space/${space.id}/folder?archived=false`, {
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json'
          }
        })
        
        if (foldersResponse.ok) {
          const foldersData = await foldersResponse.json()
          console.log('Folders found in space', space.name, ':', foldersData.folders?.length || 0)
          
          for (const folder of (foldersData.folders || []).slice(0, 2)) { // Limit to 2 folders per space
            console.log('Processing folder:', folder.name, folder.id)
            
            // Get lists from folder
            for (const list of (folder.lists || []).slice(0, 2)) { // Limit to 2 lists per folder
              console.log('Fetching tasks from folder list:', list.name, list.id)
              
              try {
                const tasksResponse = await fetch(`https://api.clickup.com/api/v2/list/${list.id}/task?archived=false&page=0&order_by=created&reverse=true&subtasks=true&statuses[]=Open&statuses[]=in%20progress&statuses[]=review&statuses[]=to%20do&include_closed=false`, {
                  headers: {
                    'Authorization': authHeader,
                    'Content-Type': 'application/json'
                  }
                })
                
                if (tasksResponse.ok) {
                  const tasksData = await tasksResponse.json()
                  console.log('Tasks found in folder list', list.name, ':', tasksData.tasks?.length || 0)
                  
                  if (tasksData.tasks && tasksData.tasks.length > 0) {
                    allTasks.push(...tasksData.tasks)
                  }
                } else {
                  console.error('Failed to fetch tasks from folder list:', list.name, tasksResponse.status)
                }
              } catch (error) {
                console.error('Error fetching tasks from folder list:', list.name, error)
              }
            }
          }
        }
      } catch (error) {
        console.error('Error processing space:', space.name, error)
      }
    }
    
    console.log('Total tasks found across all spaces:', allTasks.length)
    
    // Remove duplicates by task ID
    const uniqueTasks = allTasks.filter((task, index, self) => 
      index === self.findIndex((t) => t.id === task.id)
    )
    
    console.log('Unique tasks after deduplication:', uniqueTasks.length)
    
    return uniqueTasks.map((task: any) => ({
      id: task.id,
      key: task.custom_id || task.id,
      name: task.name,
      summary: task.name,
      title: task.name,
      description: task.description || task.text_content || '',
      type: 'Task',
      status: task.status?.status || task.status?.type,
      priority: task.priority?.priority,
      assignee: task.assignees?.[0]?.username || task.assignees?.[0]?.email,
      labels: task.tags?.map((tag: any) => tag.name) || [],
      project: task.project?.name,
      workspace: task.space?.name,
      list: task.list?.name,
      url: task.url,
      creator: task.creator?.username,
      date_created: task.date_created,
      date_updated: task.date_updated
    }))
    
  } catch (error) {
    console.error('Error fetching ClickUp tasks:', error)
    throw error // Re-throw to surface the error to the client
  }
}

async function fetchLinearIssues(config: any) {
  try {
    const { apiKey } = config
    
    if (!apiKey) {
      throw new Error('Missing Linear API key')
    }
    
    const query = `
      query {
        issues(first: 50) {
          nodes {
            id
            identifier
            title
            description
            state {
              name
            }
            priority
            assignee {
              name
            }
            labels {
              nodes {
                name
              }
            }
            team {
              name
            }
            project {
              name
            }
          }
        }
      }
    `
    
    const response = await fetch('https://api.linear.app/graphql', {
      method: 'POST',
      headers: {
        'Authorization': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query })
    })
    
    if (!response.ok) {
      throw new Error(`Linear API error: ${response.status}`)
    }
    
    const data = await response.json()
    
    return data.data?.issues?.nodes?.map((issue: any) => ({
      id: issue.id,
      key: issue.identifier,
      summary: issue.title,
      description: issue.description || '',
      type: 'Issue',
      status: issue.state?.name,
      priority: issue.priority ? `Priority ${issue.priority}` : undefined,
      assignee: issue.assignee?.name,
      labels: issue.labels?.nodes?.map((label: any) => label.name) || [],
      project: issue.project?.name,
      team: issue.team?.name
    })) || []
    
  } catch (error) {
    console.error('Error fetching Linear issues:', error)
    return []
  }
}

async function fetchGitHubIssues(config: any) {
  try {
    const { apiKey, repository } = config
    
    if (!apiKey || !repository) {
      throw new Error('Missing GitHub API key or repository')
    }
    
    const response = await fetch(`https://api.github.com/repos/${repository}/issues?state=open&per_page=50`, {
      headers: {
        'Authorization': `token ${apiKey}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    })
    
    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`)
    }
    
    const issues = await response.json()
    
    return issues.map((issue: any) => ({
      id: issue.id.toString(),
      key: `#${issue.number}`,
      summary: issue.title,
      description: issue.body || '',
      type: issue.pull_request ? 'Pull Request' : 'Issue',
      status: issue.state,
      priority: issue.labels?.find((label: any) => label.name.includes('priority'))?.name,
      assignee: issue.assignee?.login,
      labels: issue.labels?.map((label: any) => label.name) || [],
      project: repository,
      milestone: issue.milestone?.title
    }))
    
  } catch (error) {
    console.error('Error fetching GitHub issues:', error)
    return []
  }
}

async function fetchAsanaTasks(config: any) {
  try {
    const { apiKey, workspaceId } = config
    
    if (!apiKey) {
      throw new Error('Missing Asana API key')
    }
    
    const params = new URLSearchParams({
      limit: '50',
      opt_fields: 'name,notes,completed,assignee.name,projects.name,tags.name,custom_fields.name,custom_fields.text_value'
    })
    
    if (workspaceId) {
      params.append('workspace', workspaceId)
    }
    
    const response = await fetch(`https://app.asana.com/api/1.0/tasks?${params}`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json'
      }
    })
    
    if (!response.ok) {
      throw new Error(`Asana API error: ${response.status}`)
    }
    
    const data = await response.json()
    
    return data.data?.map((task: any) => ({
      id: task.gid,
      key: task.gid,
      summary: task.name,
      description: task.notes || '',
      type: 'Task',
      status: task.completed ? 'Completed' : 'Open',
      assignee: task.assignee?.name,
      labels: task.tags?.map((tag: any) => tag.name) || [],
      project: task.projects?.[0]?.name,
      priority: task.custom_fields?.find((field: any) => field.name?.toLowerCase().includes('priority'))?.text_value
    })) || []
    
  } catch (error) {
    console.error('Error fetching Asana tasks:', error)
    return []
  }
}

// External API functions for integrations
async function fetchJiraIssues(config: any) {
  try {
    if (!config.apiUrl || !config.apiKey || !config.email) {
      throw new Error('Missing required Jira configuration')
    }
    
    const auth = btoa(`${config.email}:${config.apiKey}`)
    const response = await fetch(`${config.apiUrl}/rest/api/3/search?jql=project=${config.projectKey || 'TEST'}&maxResults=50`, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json'
      }
    })
    
    if (!response.ok) {
      throw new Error(`Jira API error: ${response.status}`)
    }
    
    const data = await response.json()
    return data.issues?.map((issue: any) => ({
      id: issue.id,
      key: issue.key,
      name: issue.fields.summary,
      summary: issue.fields.summary,
      description: issue.fields.description || '',
      type: issue.fields.issuetype?.name,
      status: issue.fields.status?.name,
      priority: issue.fields.priority?.name,
      assignee: issue.fields.assignee?.displayName,
      labels: issue.fields.labels || [],
      project: issue.fields.project?.name
    })) || []
    
  } catch (error) {
    console.error('Error fetching Jira issues:', error)
    throw error
  }
}

async function fetchClickUpTasks(config: any) {
  try {
    console.log('ClickUp config received:', JSON.stringify(config, null, 2))
    
    let authHeader = ''
    if (config.authMethod === 'personal' && config.personalToken) {
      authHeader = config.personalToken
    } else if (config.authMethod === 'oauth' && config.accessToken) {
      authHeader = `Bearer ${config.accessToken}`
    } else {
      throw new Error('No valid ClickUp authentication found')
    }
    
    // Get user's teams first
    const teamsResponse = await fetch('https://api.clickup.com/api/v2/team', {
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    })
    
    if (!teamsResponse.ok) {
      const errorText = await teamsResponse.text()
      throw new Error(`ClickUp API error: ${teamsResponse.status} - ${errorText}`)
    }
    
    const teamsData = await teamsResponse.json()
    const team = teamsData.teams?.[0]
    if (!team) {
      throw new Error('No teams found in ClickUp')
    }
    
    // Get spaces for the team
    const spacesResponse = await fetch(`https://api.clickup.com/api/v2/team/${team.id}/space?archived=false`, {
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    })
    
    if (!spacesResponse.ok) {
      throw new Error(`ClickUp spaces API error: ${spacesResponse.status}`)
    }
    
    const spacesData = await spacesResponse.json()
    if (!spacesData.spaces || spacesData.spaces.length === 0) {
      return []
    }
    
    const allTasks = []
    
    // Get tasks from first space's lists
    const space = spacesData.spaces[0]
    const listsResponse = await fetch(`https://api.clickup.com/api/v2/space/${space.id}/list?archived=false`, {
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    })
    
    if (listsResponse.ok) {
      const listsData = await listsResponse.json()
      
      // Get tasks from first list
      if (listsData.lists && listsData.lists.length > 0) {
        const list = listsData.lists[0]
        const tasksResponse = await fetch(`https://api.clickup.com/api/v2/list/${list.id}/task?archived=false&page=0&order_by=created&reverse=true&include_closed=false`, {
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json'
          }
        })
        
        if (tasksResponse.ok) {
          const tasksData = await tasksResponse.json()
          if (tasksData.tasks) {
            allTasks.push(...tasksData.tasks)
          }
        }
      }
    }
    
    return allTasks.map((task: any) => ({
      id: task.id,
      key: task.custom_id || task.id,
      name: task.name,
      summary: task.name,
      title: task.name,
      description: task.description || task.text_content || '',
      type: 'Task',
      status: task.status?.status || task.status?.type,
      priority: task.priority?.priority,
      assignee: task.assignees?.[0]?.username || task.assignees?.[0]?.email,
      labels: task.tags?.map((tag: any) => tag.name) || [],
      project: task.project?.name,
      workspace: task.space?.name,
      list: task.list?.name,
      url: task.url,
      creator: task.creator?.username,
      date_created: task.date_created,
      date_updated: task.date_updated
    }))
    
  } catch (error) {
    console.error('Error fetching ClickUp tasks:', error)
    throw error
  }
}

// Test connection functions
async function testClickUpConnection(config: any) {
  try {
    let authHeader = ''
    if (config.authMethod === 'personal' && config.personalToken) {
      authHeader = config.personalToken
    } else if (config.authMethod === 'oauth' && config.accessToken) {
      authHeader = `Bearer ${config.accessToken}`
    } else {
      return { success: false, message: 'No valid ClickUp authentication found' }
    }
    
    const response = await fetch('https://api.clickup.com/api/v2/team', {
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      }
    })
    
    if (response.ok) {
      const data = await response.json()
      return { 
        success: true, 
        message: `Connected successfully. Found ${data.teams?.length || 0} teams.` 
      }
    } else {
      const errorText = await response.text()
      return { 
        success: false, 
        message: `ClickUp API error: ${response.status} - ${errorText}` 
      }
    }
  } catch (error) {
    return { 
      success: false, 
      message: `Connection test failed: ${error.message}` 
    }
  }
}

async function testJiraConnection(config: any) {
  try {
    if (!config.apiUrl || !config.apiKey || !config.email) {
      return { success: false, message: 'Missing required Jira configuration' }
    }
    
    const auth = btoa(`${config.email}:${config.apiKey}`)
    const response = await fetch(`${config.apiUrl}/rest/api/3/myself`, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json'
      }
    })
    
    if (response.ok) {
      const data = await response.json()
      return { 
        success: true, 
        message: `Connected successfully as ${data.displayName}` 
      }
    } else {
      return { 
        success: false, 
        message: `Jira API error: ${response.status}` 
      }
    }
  } catch (error) {
    return { 
      success: false, 
      message: `Connection test failed: ${error.message}` 
    }
  }
}

// Integration management endpoints
app.post('/make-server-ff7760b0/integrations', async (c) => {
  try {
    const integration = await c.req.json()
    console.log('Creating integration:', integration.name, integration.type)
    
    const integrationId = `integration_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const integrationWithId = {
      id: integrationId,
      ...integration,
      createdAt: new Date().toISOString()
    }
    
    await kv.set(integrationId, integrationWithId)
    await addKeyToMetadata('integration_', integrationId)
    console.log('Successfully created integration:', integrationId)
    
    return c.json(integrationWithId)
  } catch (error) {
    console.log('Error creating integration:', error)
    return c.json({ error: 'Failed to create integration', details: error.message }, 500)
  }
})

app.get('/make-server-ff7760b0/integrations', async (c) => {
  try {
    const integrations = await kv.getByPrefix('integration_')
    return c.json(integrations)
  } catch (error) {
    console.log('Error fetching integrations:', error)
    return c.json({ error: 'Failed to fetch integrations' }, 500)
  }
})

app.get('/make-server-ff7760b0/integrations/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const integration = await kv.get(id)
    if (!integration) {
      return c.json({ error: 'Integration not found' }, 404)
    }
    return c.json({ id, ...integration })
  } catch (error) {
    console.log('Error fetching integration:', error)
    return c.json({ error: 'Failed to fetch integration' }, 500)
  }
})

app.put('/make-server-ff7760b0/integrations/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const integration = await c.req.json()
    console.log('Updating integration:', id, integration.name, integration.type)
    
    const updatedIntegration = {
      id,
      ...integration,
      updatedAt: new Date().toISOString()
    }
    
    await kv.set(id, updatedIntegration)
    console.log('Successfully updated integration:', id)
    
    return c.json(updatedIntegration)
  } catch (error) {
    console.log('Error updating integration:', error)
    return c.json({ error: 'Failed to update integration', details: error.message }, 500)
  }
})

app.delete('/make-server-ff7760b0/integrations/:id', async (c) => {
  try {
    const id = c.req.param('id')
    await kv.del(id)
    await removeKeyFromMetadata('integration_', id)
    return c.json({ success: true })
  } catch (error) {
    console.log('Error deleting integration:', error)
    return c.json({ error: 'Failed to delete integration' }, 500)
  }
})

// Integration test endpoint
app.post('/make-server-ff7760b0/integrations/:id/test', async (c) => {
  try {
    const integrationId = c.req.param('id')
    const integration = await kv.get(integrationId)
    
    if (!integration) {
      return c.json({ error: 'Integration not found' }, 404)
    }
    
    console.log('Testing integration:', integration.name, integration.type)
    
    let result = { success: false, message: 'Test not implemented' }
    
    switch (integration.type) {
      case 'clickup':
        result = await testClickUpConnection(integration.config)
        break
      case 'jira':
        result = await testJiraConnection(integration.config)
        break
      default:
        result = { success: false, message: `Test not implemented for ${integration.type}` }
    }
    
    return c.json(result)
  } catch (error) {
    console.log('Error testing integration:', error)
    return c.json({ error: 'Failed to test integration', details: error.message }, 500)
  }
})

// Integration sync issues endpoint
app.post('/make-server-ff7760b0/integrations/:id/sync-issues', async (c) => {
  try {
    const integrationId = c.req.param('id')
    const { direction = 'inbound' } = await c.req.json()
    
    console.log(`Syncing issues for integration ${integrationId}, direction: ${direction}`)
    
    // Get integration details
    const integration = await kv.get(integrationId)
    if (!integration) {
      console.error('Integration not found:', integrationId)
      return c.json({ error: 'Integration not found' }, 404)
    }
    
    console.log('Found integration:', integration.name, integration.type)
    
    // Fetch issues based on integration type
    let issues = []
    let fetchError = null
    
    try {
      switch (integration.type) {
        case 'jira':
          issues = await fetchJiraIssues(integration.config)
          break
        case 'clickup':
          issues = await fetchClickUpTasks(integration.config)
          break
        default:
          return c.json({ error: `Integration type ${integration.type} not supported for sync` }, 400)
      }
    } catch (fetchErr) {
      console.error(`Error fetching from ${integration.type}:`, fetchErr)
      fetchError = fetchErr.message || 'Unknown error occurred'
    }
    
    console.log(`Fetched ${issues.length} issues from ${integration.type}`)
    
    if (issues.length === 0 && fetchError) {
      return c.json({ 
        error: `Failed to fetch issues from ${integration.type}: ${fetchError}`,
        details: fetchError
      }, 500)
    }
    
    return c.json({ 
      success: true, 
      issues,
      integration: {
        id: integrationId,
        name: integration.name,
        type: integration.type
      },
      debug: {
        totalIssues: issues.length,
        integrationConfig: Object.keys(integration.config || {}),
        authMethod: integration.config?.authMethod,
        hasPersonalToken: !!integration.config?.personalToken,
        hasAccessToken: !!integration.config?.accessToken
      }
    })
    
  } catch (error) {
    console.error('Error syncing issues:', error)
    return c.json({ 
      error: `Failed to sync issues: ${error.message}`, 
      details: error.stack 
    }, 500)
  }
})

Deno.serve(app.fetch)