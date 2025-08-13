import React, { useState, useEffect, useRef } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Badge } from './ui/badge'
import { Textarea } from './ui/textarea'
import { Trash2, Plus, Edit3, Upload, FileText, AlertCircle, CheckCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Alert, AlertDescription } from './ui/alert'
import { supabase } from '../utils/supabase/client'
import { RealtimeChannel } from '@supabase/supabase-js'

interface Field {
  name: string
  type: string
  required: boolean
  defaultValue?: string
  formula?: 'cuid' | 'now' | 'autoincrement' | 'uuid' | 'custom'
  customFormula?: string
  relationship?: {
    type: '1:1' | '1:N' | 'M:M'
    targetEntity: string
    owned?: boolean
  }
}

interface Entity {
  name: string
  fields: Field[]
}

interface Schema {
  id?: string
  name: string
  description: string
  entities: Entity[]
  created_at?: string
  updated_at?: string
}

interface SchemaManagerProps {
  onSchemaSelect: (schema: Schema) => void
}

export function SchemaManager({ onSchemaSelect }: SchemaManagerProps) {
  const [schemas, setSchemas] = useState<Schema[]>([])
  const [selectedSchema, setSelectedSchema] = useState<Schema | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'online' | 'offline'>('checking')
  const [connectionError, setConnectionError] = useState<string>('')
  const [isLoading, setIsLoading] = useState(false)
  const [newSchema, setNewSchema] = useState<Schema>({
    name: '',
    description: '',
    entities: []
  })
  const [newEntity, setNewEntity] = useState<Entity>({
    name: '',
    fields: []
  })
  const [newField, setNewField] = useState<Field>({
    name: '',
    type: 'string',
    required: false
  })
  const [prismaSchema, setPrismaSchema] = useState('')
  const [importError, setImportError] = useState('')
  const [importSuccess, setImportSuccess] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [realtimeChannel, setRealtimeChannel] = useState<RealtimeChannel | null>(null)

  useEffect(() => {
    checkConnection()
    fetchSchemas()
    setupRealtimeSubscription()

    return () => {
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel)
      }
    }
  }, [])

  const checkConnection = async () => {
    try {
      setConnectionStatus('checking')
      const { error } = await supabase.from('schemas').select('count', { count: 'exact', head: true })
      
      if (error) {
        console.error('Connection check failed:', error)
        setConnectionStatus('offline')
        setConnectionError(error.message)
      } else {
        setConnectionStatus('online')
        setConnectionError('')
      }
    } catch (error) {
      console.error('Connection error:', error)
      setConnectionStatus('offline')
      setConnectionError('Failed to connect to Supabase')
    }
  }

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('schemas_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'schemas' },
        (payload) => {
          console.log('Schema change received:', payload)
          
          if (payload.eventType === 'INSERT') {
            setSchemas(prev => [...prev, payload.new as Schema])
          } else if (payload.eventType === 'UPDATE') {
            setSchemas(prev => prev.map(s => s.id === payload.new.id ? payload.new as Schema : s))
          } else if (payload.eventType === 'DELETE') {
            setSchemas(prev => prev.filter(s => s.id !== payload.old.id))
            if (selectedSchema?.id === payload.old.id) {
              setSelectedSchema(null)
            }
          }
        }
      )
      .subscribe()

    setRealtimeChannel(channel)
  }

  const fetchSchemas = async () => {
    try {
      setIsLoading(true)
      const { data, error } = await supabase
        .from('schemas')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching schemas:', error)
        setConnectionStatus('offline')
        setConnectionError(`Failed to fetch schemas: ${error.message}`)
        return
      }

      if (data) {
        const schemasWithParsedEntities = data.map(schema => ({
          ...schema,
          entities: schema.entities as Entity[]
        }))
        setSchemas(schemasWithParsedEntities)
      }
    } catch (error) {
      console.error('Error fetching schemas:', error)
      setConnectionStatus('offline')
      setConnectionError(`Network error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const saveSchema = async (schema: Schema) => {
    try {
      setIsLoading(true)
      
      const schemaData = {
        name: schema.name,
        description: schema.description,
        entities: schema.entities
      }

      let savedSchema;
      
      if (schema.id) {
        // Update existing schema
        const { data, error } = await supabase
          .from('schemas')
          .update(schemaData)
          .eq('id', schema.id)
          .select()
          .single()

        if (error) throw error
        savedSchema = data
      } else {
        // Create new schema
        const { data, error } = await supabase
          .from('schemas')
          .insert(schemaData)
          .select()
          .single()

        if (error) throw error
        savedSchema = data
      }

      // Update local state if realtime subscription didn't handle it
      if (savedSchema) {
        if (schema.id) {
          setSchemas(schemas.map(s => s.id === schema.id ? savedSchema : s))
        } else {
          setSchemas([...schemas, savedSchema])
        }
      }

      setIsEditing(false)
      setNewSchema({ name: '', description: '', entities: [] })
      alert('Schema saved successfully!')
    } catch (error) {
      console.error('Error saving schema:', error)
      alert(`Failed to save schema: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const deleteSchema = async (schemaId: string) => {
    if (!confirm('Are you sure you want to delete this schema? This action cannot be undone.')) {
      return
    }
    
    try {
      setIsLoading(true)
      const { error } = await supabase
        .from('schemas')
        .delete()
        .eq('id', schemaId)

      if (error) throw error

      // Update local state if realtime subscription didn't handle it
      setSchemas(schemas.filter(s => s.id !== schemaId))
      if (selectedSchema?.id === schemaId) {
        setSelectedSchema(null)
      }

      alert('Schema deleted successfully!')
    } catch (error) {
      console.error('Error deleting schema:', error)
      alert(`Failed to delete schema: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const addField = () => {
    setNewEntity({
      ...newEntity,
      fields: [...newEntity.fields, { ...newField }]
    })
    setNewField({ name: '', type: 'string', required: false })
  }

  const addEntity = () => {
    setNewSchema({
      ...newSchema,
      entities: [...newSchema.entities, { ...newEntity }]
    })
    setNewEntity({ name: '', fields: [] })
  }

  const removeField = (entityIndex: number, fieldIndex: number) => {
    const updatedEntities = [...newSchema.entities]
    updatedEntities[entityIndex].fields.splice(fieldIndex, 1)
    setNewSchema({ ...newSchema, entities: updatedEntities })
  }

  const removeEntity = (entityIndex: number) => {
    const updatedEntities = [...newSchema.entities]
    updatedEntities.splice(entityIndex, 1)
    setNewSchema({ ...newSchema, entities: updatedEntities })
  }

  const selectSchema = (schema: Schema) => {
    setSelectedSchema(schema)
    onSchemaSelect(schema)
  }

  const startEditing = (schema: Schema) => {
    setNewSchema({ ...schema })
    setIsEditing(true)
  }

  const parsePrismaSchema = (content: string): Schema => {
    const lines = content.split('\n').map(line => line.trim()).filter(line => line)
    const entities: Entity[] = []
    let currentModel: Entity | null = null
    let inModel = false

    for (const line of lines) {
      // Start of model
      if (line.startsWith('model ')) {
        if (currentModel) {
          entities.push(currentModel)
        }
        const modelName = line.replace('model ', '').replace('{', '').trim()
        currentModel = {
          name: modelName,
          fields: []
        }
        inModel = true
        continue
      }

      // End of model
      if (line === '}' && inModel) {
        if (currentModel) {
          entities.push(currentModel)
          currentModel = null
        }
        inModel = false
        continue
      }

      // Field within model
      if (inModel && currentModel && !line.startsWith('//') && !line.startsWith('@@')) {
        const field = parseField(line)
        if (field) {
          currentModel.fields.push(field)
        }
      }
    }

    return {
      name: 'Imported Prisma Schema',
      description: 'Schema imported from Prisma file',
      entities
    }
  }

  const parseField = (line: string): Field | null => {
    // Remove inline comments
    const cleanLine = line.split('//')[0].trim()
    if (!cleanLine) return null

    // Skip directives and attributes
    if (cleanLine.startsWith('@@') || cleanLine.startsWith('@')) return null

    // Parse field definition: fieldName Type modifiers
    const parts = cleanLine.split(/\s+/)
    if (parts.length < 2) return null

    const fieldName = parts[0]
    let fieldType = parts[1]
    const modifiers = parts.slice(2)

    // Determine if field is required (no ? modifier)
    const isOptional = fieldType.endsWith('?')
    const isArray = fieldType.endsWith('[]')
    
    if (isOptional) {
      fieldType = fieldType.slice(0, -1)
    }
    if (isArray) {
      fieldType = fieldType.slice(0, -2)
    }

    // Parse default values and formulas from modifiers
    let formula: Field['formula'] | undefined
    let defaultValue: string | undefined
    let customFormula: string | undefined

    // Check for @default() attribute
    const defaultMatch = cleanLine.match(/@default\(([^)]+)\)/)
    if (defaultMatch) {
      const defaultExpr = defaultMatch[1]
      
      if (defaultExpr === 'autoincrement()') {
        formula = 'autoincrement'
      } else if (defaultExpr === 'cuid()') {
        formula = 'cuid'
      } else if (defaultExpr === 'now()') {
        formula = 'now'
      } else if (defaultExpr === 'uuid()') {
        formula = 'uuid'
      } else if (defaultExpr.startsWith('"') || defaultExpr.startsWith("'")) {
        // String literal default value
        defaultValue = defaultExpr.slice(1, -1)
      } else if (!isNaN(Number(defaultExpr))) {
        // Numeric default value
        defaultValue = defaultExpr
      } else {
        // Custom formula
        formula = 'custom'
        customFormula = defaultExpr
      }
    }

    // Map Prisma types to our types
    const typeMapping: Record<string, string> = {
      'String': 'string',
      'Int': 'number',
      'Float': 'number',
      'Boolean': 'boolean',
      'DateTime': 'date',
      'Json': 'string',
      'Bytes': 'string'
    }

    let mappedType = typeMapping[fieldType] || 'string'
    let relationship: Field['relationship'] | undefined

    // Check if this is a relationship field (not a primitive type)
    if (!typeMapping[fieldType] && fieldType !== 'String' && fieldType !== 'Int' && fieldType !== 'Float' && fieldType !== 'Boolean' && fieldType !== 'DateTime' && fieldType !== 'Json' && fieldType !== 'Bytes') {
      // This is likely a relationship
      if (isArray) {
        relationship = {
          type: 'M:M',
          targetEntity: fieldType
        }
      } else {
        relationship = {
          type: '1:N',
          targetEntity: fieldType
        }
      }
      mappedType = 'string' // Use string as base type for relationships
    }

    return {
      name: fieldName,
      type: mappedType,
      required: !isOptional,
      defaultValue,
      formula,
      customFormula,
      relationship
    }
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.name.endsWith('.prisma') && !file.name.endsWith('.txt')) {
      setImportError('Please select a .prisma file or .txt file containing Prisma schema')
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      setPrismaSchema(content)
      setImportError('')
    }
    reader.onerror = () => {
      setImportError('Error reading file')
    }
    reader.readAsText(file)
  }

  const importPrismaSchema = () => {
    try {
      setImportError('')
      setImportSuccess(false)
      
      if (!prismaSchema.trim()) {
        setImportError('Please provide a Prisma schema')
        return
      }

      const parsed = parsePrismaSchema(prismaSchema)
      
      if (parsed.entities.length === 0) {
        setImportError('No models found in the schema. Make sure your schema contains valid model definitions.')
        return
      }

      setNewSchema(parsed)
      setImportSuccess(true)
      setPrismaSchema('')
      
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error) {
      setImportError(`Error parsing schema: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const resetImport = () => {
    setPrismaSchema('')
    setImportError('')
    setImportSuccess(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-6">
      {/* Connection Status Indicator */}
      <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${
            connectionStatus === 'online' ? 'bg-green-500' : 
            connectionStatus === 'offline' ? 'bg-red-500' : 
            'bg-yellow-500 animate-pulse'
          }`}></div>
          <span className="text-sm font-medium">
            Database Status: {
              connectionStatus === 'online' ? 'Connected' :
              connectionStatus === 'offline' ? 'Disconnected' :
              'Checking...'
            }
          </span>
          {connectionError && (
            <span className="text-sm text-red-600">({connectionError})</span>
          )}
        </div>
        <Button 
          size="sm" 
          variant="outline" 
          onClick={checkConnection}
          disabled={connectionStatus === 'checking' || isLoading}
        >
          Test Connection
        </Button>
      </div>

      {connectionStatus === 'online' && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            <strong>Supabase Connected</strong><br />
            Your schema manager is now using direct Supabase database connections with real-time updates.
          </AlertDescription>
        </Alert>
      )}

      {connectionStatus === 'offline' && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>Database Connection Failed</strong><br />
            Unable to connect to Supabase. Please check:
            <ul className="list-disc list-inside mt-2">
              <li>Your Supabase project is active</li>
              <li>Environment variables are correctly set</li>
              <li>Database migrations have been run</li>
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="list" className="w-full">
        <TabsList>
          <TabsTrigger value="list">Schema List</TabsTrigger>
          <TabsTrigger value="create">Create Schema</TabsTrigger>
          <TabsTrigger value="import">Import Prisma</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          {isLoading && (
            <div className="text-center py-8">
              <div className="inline-flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                <span>Loading schemas...</span>
              </div>
            </div>
          )}

          {!isLoading && schemas.length === 0 && (
            <Card className="p-8 text-center">
              <CardDescription>
                No schemas found. Create your first schema to get started.
              </CardDescription>
            </Card>
          )}

          <div className="grid gap-4">
            {schemas.map((schema) => (
              <Card key={schema.id} className={`cursor-pointer transition-colors ${selectedSchema?.id === schema.id ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div onClick={() => selectSchema(schema)} className="flex-1">
                      <CardTitle className="text-lg">{schema.name}</CardTitle>
                      <CardDescription>{schema.description}</CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => startEditing(schema)}
                        disabled={isLoading}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => deleteSchema(schema.id!)}
                        disabled={isLoading}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex flex-wrap gap-2">
                    {schema.entities.map((entity, idx) => (
                      <Badge key={idx} variant="secondary">
                        {entity.name} ({entity.fields.length} fields)
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="create" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{isEditing ? 'Edit Schema' : 'Create New Schema'}</CardTitle>
              <CardDescription>
                Define entities and their relationships for your database schema
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="schema-name">Schema Name</Label>
                  <Input
                    id="schema-name"
                    value={newSchema.name}
                    onChange={(e) => setNewSchema({ ...newSchema, name: e.target.value })}
                    placeholder="e.g., User Management Schema"
                  />
                </div>
                <div>
                  <Label htmlFor="schema-description">Description</Label>
                  <Input
                    id="schema-description"
                    value={newSchema.description}
                    onChange={(e) => setNewSchema({ ...newSchema, description: e.target.value })}
                    placeholder="Brief description of the schema"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg">Entities</h3>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Add Entity
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Add New Entity</DialogTitle>
                        <DialogDescription>
                          Define an entity and its fields
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="entity-name">Entity Name</Label>
                          <Input
                            id="entity-name"
                            value={newEntity.name}
                            onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
                            placeholder="e.g., User, Order, Product"
                          />
                        </div>

                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4>Fields</h4>
                            <Button size="sm" onClick={addField}>
                              <Plus className="h-4 w-4 mr-2" />
                              Add Field
                            </Button>
                          </div>

                          <div className="grid grid-cols-4 gap-2">
                            <Input
                              placeholder="Field name"
                              value={newField.name}
                              onChange={(e) => setNewField({ ...newField, name: e.target.value })}
                            />
                            <Select
                              value={newField.type}
                              onValueChange={(value) => setNewField({ ...newField, type: value })}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="string">String</SelectItem>
                                <SelectItem value="number">Number</SelectItem>
                                <SelectItem value="boolean">Boolean</SelectItem>
                                <SelectItem value="date">Date</SelectItem>
                                <SelectItem value="email">Email</SelectItem>
                                <SelectItem value="url">URL</SelectItem>
                              </SelectContent>
                            </Select>
                            <Select
                              value={newField.relationship?.type || 'none'}
                              onValueChange={(value) => {
                                if (value === 'none') {
                                  const { relationship, ...fieldWithoutRelationship } = newField
                                  setNewField(fieldWithoutRelationship)
                                } else {
                                  setNewField({
                                    ...newField,
                                    relationship: {
                                      type: value as '1:1' | '1:N' | 'M:M',
                                      targetEntity: '',
                                      owned: value === '1:1'
                                    }
                                  })
                                }
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Relationship" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">No Relationship</SelectItem>
                                <SelectItem value="1:1">1:1 (Owned)</SelectItem>
                                <SelectItem value="1:N">1:N</SelectItem>
                                <SelectItem value="M:M">M:M</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button size="sm" onClick={addField}>Add</Button>
                          </div>

                          {newField.relationship && (
                            <Input
                              placeholder="Target entity name"
                              value={newField.relationship.targetEntity}
                              onChange={(e) => setNewField({
                                ...newField,
                                relationship: {
                                  ...newField.relationship!,
                                  targetEntity: e.target.value
                                }
                              })}
                            />
                          )}

                          <div className="space-y-2">
                            <Label>Default Value Configuration</Label>
                            <div className="grid grid-cols-2 gap-2">
                              <Select
                                value={newField.formula || 'none'}
                                onValueChange={(value) => {
                                  if (value === 'none') {
                                    const { formula, customFormula, ...fieldWithoutFormula } = newField
                                    setNewField(fieldWithoutFormula)
                                  } else if (value === 'custom') {
                                    setNewField({
                                      ...newField,
                                      formula: 'custom',
                                      customFormula: ''
                                    })
                                  } else {
                                    setNewField({
                                      ...newField,
                                      formula: value as 'cuid' | 'now' | 'autoincrement' | 'uuid',
                                      customFormula: undefined
                                    })
                                  }
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Formula" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">No Formula</SelectItem>
                                  <SelectItem value="cuid">cuid() - Generate CUID</SelectItem>
                                  <SelectItem value="uuid">uuid() - Generate UUID</SelectItem>
                                  <SelectItem value="now">now() - Current timestamp</SelectItem>
                                  <SelectItem value="autoincrement">autoincrement() - Auto increment</SelectItem>
                                  <SelectItem value="custom">Custom Formula</SelectItem>
                                </SelectContent>
                              </Select>
                              
                              <Input
                                placeholder="Static default value"
                                value={newField.defaultValue || ''}
                                onChange={(e) => setNewField({
                                  ...newField,
                                  defaultValue: e.target.value || undefined
                                })}
                              />
                            </div>
                            
                            {newField.formula === 'custom' && (
                              <Input
                                placeholder="Custom formula expression"
                                value={newField.customFormula || ''}
                                onChange={(e) => setNewField({
                                  ...newField,
                                  customFormula: e.target.value
                                })}
                              />
                            )}
                            
                            {(newField.formula || newField.defaultValue) && (
                              <p className="text-xs text-gray-500">
                                Fields with default values will be hidden from data entry and auto-populated when saving records.
                              </p>
                            )}
                          </div>

                          <div className="space-y-2">
                            {newEntity.fields.map((field, idx) => (
                              <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                <span>
                                  <strong>{field.name}</strong> ({field.type})
                                  {field.relationship && (
                                    <Badge variant="outline" className="ml-2">
                                      {field.relationship.type} → {field.relationship.targetEntity}
                                    </Badge>
                                  )}
                                  {field.formula && (
                                    <Badge variant="outline" className="ml-2 bg-green-50 text-green-700">
                                      {field.formula === 'custom' ? field.customFormula : `${field.formula}()`}
                                    </Badge>
                                  )}
                                  {field.defaultValue && (
                                    <Badge variant="outline" className="ml-2 bg-blue-50 text-blue-700">
                                      = {field.defaultValue}
                                    </Badge>
                                  )}
                                </span>
                                <Button size="sm" variant="destructive" onClick={() => {
                                  const updatedFields = [...newEntity.fields]
                                  updatedFields.splice(idx, 1)
                                  setNewEntity({ ...newEntity, fields: updatedFields })
                                }}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <Button onClick={addEntity} disabled={!newEntity.name || newEntity.fields.length === 0}>
                          Add Entity to Schema
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid gap-4">
                  {newSchema.entities.map((entity, entityIdx) => (
                    <Card key={entityIdx}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base">{entity.name}</CardTitle>
                          <Button 
                            size="sm" 
                            variant="destructive"
                            onClick={() => removeEntity(entityIdx)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {entity.fields.map((field, fieldIdx) => (
                            <div key={fieldIdx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                              <span>
                                <strong>{field.name}</strong> ({field.type})
                                {field.relationship && (
                                  <Badge variant="outline" className="ml-2">
                                    {field.relationship.type} → {field.relationship.targetEntity}
                                    {field.relationship.owned && ' (Owned)'}
                                  </Badge>
                                )}
                                {field.formula && (
                                  <Badge variant="outline" className="ml-2 bg-green-50 text-green-700">
                                    {field.formula === 'custom' ? field.customFormula : `${field.formula}()`}
                                  </Badge>
                                )}
                                {field.defaultValue && (
                                  <Badge variant="outline" className="ml-2 bg-blue-50 text-blue-700">
                                    = {field.defaultValue}
                                  </Badge>
                                )}
                              </span>
                              <Button 
                                size="sm" 
                                variant="destructive"
                                onClick={() => removeField(entityIdx, fieldIdx)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <Button 
                  onClick={() => saveSchema(newSchema)}
                  disabled={!newSchema.name || newSchema.entities.length === 0 || isLoading}
                  className="w-full"
                >
                  {isLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Saving...</span>
                    </div>
                  ) : (
                    isEditing ? 'Update Schema' : 'Save Schema'
                  )}
                </Button>

                {isEditing && (
                  <Button 
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false)
                      setNewSchema({ name: '', description: '', entities: [] })
                    }}
                    className="w-full"
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="import" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Import Prisma Schema
              </CardTitle>
              <CardDescription>
                Upload a .prisma file or paste your Prisma schema to automatically generate entities and relationships
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {importError && (
                <Alert variant="destructive">
                  <AlertDescription>{importError}</AlertDescription>
                </Alert>
              )}

              {importSuccess && (
                <Alert>
                  <AlertDescription className="text-green-600">
                    Schema imported successfully! {newSchema.entities.length} entities found. Review the schema in the "Create Schema" tab and save it.
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-4">
                <div>
                  <Label htmlFor="file-upload">Upload Prisma File</Label>
                  <div className="flex items-center gap-4 mt-2">
                    <Input
                      ref={fileInputRef}
                      id="file-upload"
                      type="file"
                      accept=".prisma,.txt"
                      onChange={handleFileUpload}
                      className="flex-1"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={resetImport}
                    >
                      Clear
                    </Button>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    Accepts .prisma files or .txt files containing Prisma schema
                  </p>
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">Or paste schema</span>
                  </div>
                </div>

                <div>
                  <Label htmlFor="schema-content">Prisma Schema Content</Label>
                  <Textarea
                    id="schema-content"
                    value={prismaSchema}
                    onChange={(e) => setPrismaSchema(e.target.value)}
                    placeholder={`Paste your Prisma schema here...

Example:
model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  name      String?
  posts     Post[]
  createdAt DateTime @default(now())
}

model Post {
  id       Int    @id @default(autoincrement())
  title    String
  content  String?
  authorId Int
  author   User   @relation(fields: [authorId], references: [id])
}`}
                    className="min-h-[300px] font-mono text-sm"
                  />
                </div>

                <div className="flex gap-4">
                  <Button 
                    onClick={importPrismaSchema}
                    disabled={!prismaSchema.trim()}
                    className="flex-1"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Import Schema
                  </Button>
                </div>

                {newSchema.entities.length > 0 && (
                  <div className="space-y-4">
                    <div className="border-t pt-4">
                      <h4>Preview - Imported Entities ({newSchema.entities.length})</h4>
                      <p className="text-sm text-gray-600 mb-4">
                        The following entities will be created. You can review and modify them in the "Create Schema" tab.
                      </p>
                      
                      <div className="grid gap-3">
                        {newSchema.entities.map((entity, idx) => (
                          <Card key={idx} className="p-3">
                            <div className="flex items-center justify-between mb-2">
                              <h5 className="font-medium">{entity.name}</h5>
                              <Badge variant="secondary">{entity.fields.length} fields</Badge>
                            </div>
                            <div className="space-y-1">
                              {entity.fields.map((field, fieldIdx) => (
                                <div key={fieldIdx} className="text-sm flex items-center gap-2">
                                  <span className="font-mono text-blue-600">{field.name}</span>
                                  <span className="text-gray-500">({field.type})</span>
                                  {field.required && <Badge variant="outline" className="text-xs">Required</Badge>}
                                  {field.relationship && (
                                    <Badge variant="outline" className="text-xs">
                                      {field.relationship.type} → {field.relationship.targetEntity}
                                    </Badge>
                                  )}
                                  {field.formula && (
                                    <Badge variant="outline" className="text-xs bg-green-50 text-green-700">
                                      {field.formula === 'custom' ? field.customFormula : `${field.formula}()`}
                                    </Badge>
                                  )}
                                  {field.defaultValue && (
                                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">
                                      = {field.defaultValue}
                                    </Badge>
                                  )}
                                </div>
                              ))}
                            </div>
                          </Card>
                        ))}
                      </div>
                      
                      <div className="flex gap-4 mt-4">
                        <Button 
                          onClick={() => saveSchema(newSchema)}
                          disabled={!newSchema.name || newSchema.entities.length === 0 || isLoading}
                        >
                          Save Imported Schema
                        </Button>
                        <Button 
                          variant="outline"
                          onClick={() => {
                            // Switch to create tab to allow editing
                            document.querySelector('[value="create"]')?.click()
                          }}
                        >
                          Review & Edit Schema
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}