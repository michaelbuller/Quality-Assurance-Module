import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Checkbox } from './ui/checkbox'
import { Textarea } from './ui/textarea'
import { Plus, Save, Trash2, ArrowRight, Database, Edit3, Layout, Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { FormLayoutDesigner } from './FormLayoutDesigner'
import { supabase, getConnectionStatus } from '../utils/supabase/client'
import { toast } from './ui/use-toast'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface DataSetCreatorProps {
  selectedSchema: any
}

interface DataRecord {
  id: string
  entityName: string
  data: any
  relationships: { [key: string]: string[] }
}

interface DataSet {
  id?: string
  name: string
  description: string
  schemaId: string
  entryPoint: string
  records: DataRecord[]
}

export function DataSetCreator({ selectedSchema }: DataSetCreatorProps) {
  const [dataSets, setDataSets] = useState<DataSet[]>([])
  const [currentDataSet, setCurrentDataSet] = useState<DataSet | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [selectedEntity, setSelectedEntity] = useState('')
  const [currentRecord, setCurrentRecord] = useState<any>({})
  const [relationshipData, setRelationshipData] = useState<Record<string, any[]>>({})
  const [availableSchemas, setAvailableSchemas] = useState<any[]>([])
  const [editingRecord, setEditingRecord] = useState<DataRecord | null>(null)
  const [creatingRelatedEntity, setCreatingRelatedEntity] = useState<string | null>(null)
  const [newRelatedRecord, setNewRelatedRecord] = useState<any>({})
  const [useFormLayout, setUseFormLayout] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [datasetsChannel, setDatasetsChannel] = useState<RealtimeChannel | null>(null)
  const [connectionStatus, setConnectionStatus] = useState('connecting')

  useEffect(() => {
    if (selectedSchema) {
      fetchDataSets()
    }
    fetchSchemas()
    
    // Set up real-time subscription
    const channel = supabase
      .channel('datasets_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'datasets' },
        (payload) => {
          handleRealtimeUpdate(payload)
        }
      )
      .subscribe()
    
    setDatasetsChannel(channel)
    
    // Monitor connection status
    const interval = setInterval(() => {
      setConnectionStatus(getConnectionStatus())
    }, 1000)
    
    return () => {
      clearInterval(interval)
      if (channel) {
        supabase.removeChannel(channel)
      }
    }
  }, [selectedSchema])

  const fetchDataSets = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('datasets')
        .select('*')
        .order('created_at', { ascending: false })
      
      if (error) throw error
      
      // Parse records JSON field
      const parsedData = data.map(ds => ({
        ...ds,
        schemaId: ds.schema_id,
        entryPoint: ds.entry_point,
        records: ds.records || []
      }))
      
      setDataSets(parsedData)
    } catch (error: any) {
      console.error('Error fetching datasets:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch datasets',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchSchemas = async () => {
    try {
      const { data, error } = await supabase
        .from('schemas')
        .select('*')
        .order('created_at', { ascending: false })
      
      if (error) throw error
      
      setAvailableSchemas(data || [])
    } catch (error: any) {
      console.error('Error fetching schemas:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch schemas',
        variant: 'destructive'
      })
    }
  }

  const saveDataSet = async (dataSet: DataSet) => {
    try {
      setSaving(true)
      console.log('Saving dataset:', dataSet)
      
      const dataToSave = {
        name: dataSet.name,
        description: dataSet.description,
        schema_id: dataSet.schemaId,
        entry_point: dataSet.entryPoint,
        records: dataSet.records
      }
      
      if (dataSet.id) {
        // Update existing dataset
        const { data, error } = await supabase
          .from('datasets')
          .update(dataToSave)
          .eq('id', dataSet.id)
          .select()
          .single()
        
        if (error) throw error
        
        const savedDataSet = {
          ...data,
          schemaId: data.schema_id,
          entryPoint: data.entry_point
        }
        
        console.log('Dataset updated successfully:', savedDataSet)
        setDataSets(dataSets.map(ds => ds.id === dataSet.id ? savedDataSet : ds))
        setCurrentDataSet(savedDataSet)
        
        toast({
          title: 'Success',
          description: 'Dataset updated successfully'
        })
      } else {
        // Create new dataset
        const { data, error } = await supabase
          .from('datasets')
          .insert(dataToSave)
          .select()
          .single()
        
        if (error) throw error
        
        const savedDataSet = {
          ...data,
          schemaId: data.schema_id,
          entryPoint: data.entry_point
        }
        
        console.log('Dataset created successfully:', savedDataSet)
        setDataSets([...dataSets, savedDataSet])
        setCurrentDataSet(savedDataSet)
        
        toast({
          title: 'Success',
          description: 'Dataset created successfully'
        })
      }
    } catch (error: any) {
      console.error('Error saving dataset:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to save dataset',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  const deleteDataSet = async (id: string) => {
    try {
      const { error } = await supabase
        .from('datasets')
        .delete()
        .eq('id', id)
      
      if (error) throw error
      
      setDataSets(dataSets.filter(ds => ds.id !== id))
      
      toast({
        title: 'Success',
        description: 'Dataset deleted successfully'
      })
    } catch (error: any) {
      console.error('Error deleting dataset:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete dataset',
        variant: 'destructive'
      })
    }
  }

  const handleRealtimeUpdate = (payload: any) => {
    console.log('Real-time update:', payload)
    
    switch (payload.eventType) {
      case 'INSERT':
        const newDataSet = {
          ...payload.new,
          schemaId: payload.new.schema_id,
          entryPoint: payload.new.entry_point,
          records: payload.new.records || []
        }
        setDataSets(prev => [...prev, newDataSet])
        break
      
      case 'UPDATE':
        const updatedDataSet = {
          ...payload.new,
          schemaId: payload.new.schema_id,
          entryPoint: payload.new.entry_point,
          records: payload.new.records || []
        }
        setDataSets(prev => prev.map(ds => 
          ds.id === payload.new.id ? updatedDataSet : ds
        ))
        break
      
      case 'DELETE':
        setDataSets(prev => prev.filter(ds => ds.id !== payload.old.id))
        break
    }
  }

  const createNewDataSet = () => {
    setCurrentDataSet({
      name: '',
      description: '',
      schemaId: selectedSchema.id,
      entryPoint: '',
      records: []
    })
    setIsCreating(true)
  }

  const editDataSet = (dataSet: DataSet) => {
    setCurrentDataSet(dataSet)
    setIsCreating(true)
  }

  const addRecord = () => {
    if (!selectedEntity || !currentDataSet) return

    const entity = selectedSchema.entities.find((e: any) => e.name === selectedEntity)
    if (!entity) return

    let recordToAdd = { ...currentRecord }
    
    // Apply formulas
    entity.fields.forEach((field: any) => {
      if (field.formula) {
        switch (field.formula) {
          case 'uuid':
            recordToAdd[field.name] = crypto.randomUUID()
            break
          case 'timestamp':
            recordToAdd[field.name] = new Date().toISOString()
            break
          case 'custom':
            if (field.customFormula) {
              recordToAdd[field.name] = field.customFormula
            }
            break
        }
      } else if (field.defaultValue !== undefined) {
        recordToAdd[field.name] = field.defaultValue
      }
    })

    // Handle relationships by adding foreign keys where needed
    const relationshipFields = entity.fields.filter((f: any) => f.relationship)
    relationshipFields.forEach((field: any) => {
      if (field.relationship.type === '1:N') {
        const foreignKeyFieldName = field.relationship.foreignKey || 
          `${field.relationship.targetEntity.toLowerCase()}Id`
        const selectedIds = relationshipData[field.name] || []
        if (selectedIds.length > 0) {
          recordToAdd[foreignKeyFieldName] = selectedIds[0]
        }
      }
    })

    const newRecord: DataRecord = {
      id: editingRecord?.id || crypto.randomUUID(),
      entityName: selectedEntity,
      data: recordToAdd,
      relationships: relationshipData
    }

    let updatedRecords: DataRecord[]
    if (editingRecord) {
      updatedRecords = currentDataSet.records.map(r => 
        r.id === editingRecord.id ? newRecord : r
      )
    } else {
      updatedRecords = [...currentDataSet.records, newRecord]
    }

    setCurrentDataSet({
      ...currentDataSet,
      records: updatedRecords
    })

    // Reset form
    setCurrentRecord({})
    setRelationshipData({})
    setSelectedEntity('')
    setEditingRecord(null)
  }

  const removeRecord = (id: string) => {
    if (!currentDataSet) return

    setCurrentDataSet({
      ...currentDataSet,
      records: currentDataSet.records.filter(r => r.id !== id)
    })
  }

  const editRecord = (record: DataRecord) => {
    setSelectedEntity(record.entityName)
    setCurrentRecord(record.data)
    setRelationshipData(record.relationships)
    setEditingRecord(record)
  }

  const createRelatedEntity = (entityName: string, fieldName: string, isMultiSelect: boolean) => {
    if (!currentDataSet) return

    const entity = selectedSchema.entities.find((e: any) => e.name === entityName)
    if (!entity) return

    let recordToAdd = { ...newRelatedRecord }
    
    // Apply formulas
    entity.fields.forEach((field: any) => {
      if (field.formula) {
        switch (field.formula) {
          case 'uuid':
            recordToAdd[field.name] = crypto.randomUUID()
            break
          case 'timestamp':
            recordToAdd[field.name] = new Date().toISOString()
            break
          case 'custom':
            if (field.customFormula) {
              recordToAdd[field.name] = field.customFormula
            }
            break
        }
      } else if (field.defaultValue !== undefined) {
        recordToAdd[field.name] = field.defaultValue
      }
    })

    const recordId = crypto.randomUUID()
    const newRecord: DataRecord = {
      id: recordId,
      entityName: entityName,
      data: recordToAdd,
      relationships: {}
    }

    const updatedDataSet = {
      ...currentDataSet,
      records: [...currentDataSet.records, newRecord]
    }
    setCurrentDataSet(updatedDataSet)
    
    // Update the relationship data to select the new record
    if (isMultiSelect) {
      const currentSelection = relationshipData[fieldName] || []
      setRelationshipData({
        ...relationshipData,
        [fieldName]: [...currentSelection, recordId]
      })
    } else {
      setRelationshipData({
        ...relationshipData,
        [fieldName]: [recordId]
      })
    }

    console.log('Updated relationship data:', {
      fieldName,
      selectedRecordId: recordId,
      isMultiSelect,
      totalRecordsInDataSet: updatedDataSet.records.length
    })

    // Auto-save the dataset if it has an ID to ensure related entities are persisted
    if (updatedDataSet.id && updatedDataSet.name && updatedDataSet.entryPoint) {
      console.log('Auto-saving dataset after creating related entity')
      saveDataSet(updatedDataSet)
    }

    // Reset state
    setCreatingRelatedEntity(null)
    setNewRelatedRecord({})
  }

  const fillWithSampleData = () => {
    if (!selectedEntity) return

    const entity = selectedSchema.entities.find((e: any) => e.name === selectedEntity)
    if (!entity) return

    const sampleData: any = {}
    getVisibleFields(selectedEntity).forEach((field: any) => {
      sampleData[field.name] = generateFieldValue(field)
    })

    setCurrentRecord(sampleData)
  }

  const getEntityByName = (name: string) => {
    return selectedSchema?.entities.find((e: any) => e.name === name)
  }

  const getRelationshipFields = (entityName: string) => {
    const entity = getEntityByName(entityName)
    return entity?.fields.filter((f: any) => f.relationship) || []
  }

  const getAvailableRecords = (entityName: string) => {
    if (!currentDataSet) {
      console.log('No current dataset available for entity:', entityName)
      return []
    }
    
    // Get records from the current dataset
    const datasetRecords = currentDataSet.records.filter(r => r.entityName === entityName)
    
    console.log('Available records for', entityName, ':', {
      totalRecords: currentDataSet.records.length,
      filteredRecords: datasetRecords.length,
      records: datasetRecords.map(r => ({ id: r.id, data: r.data }))
    })
    
    return datasetRecords
  }

  const getRelationshipDisplayValue = (record: DataRecord) => {
    // Find a display field (typically 'name', 'title', etc.)
    const displayFields = ['name', 'title', 'label', 'displayName']
    for (const field of displayFields) {
      if (record.data[field]) {
        return record.data[field]
      }
    }
    // Fall back to first string field or ID
    const firstStringField = Object.entries(record.data).find(([key, value]) => 
      typeof value === 'string' && value.trim() !== ''
    )
    return firstStringField ? firstStringField[1] : record.id
  }

  const isForeignKeyField = (fieldName: string, entityName: string) => {
    const entity = getEntityByName(entityName)
    if (!entity) return false
    
    // Check if this field is a foreign key for any relationship
    return entity.fields.some((f: any) => 
      f.relationship && 
      (f.relationship.foreignKey === fieldName || `${f.relationship.targetEntity.toLowerCase()}Id` === fieldName)
    )
  }

  const getVisibleFields = (entityName: string) => {
    const entity = getEntityByName(entityName)
    if (!entity) return []
    
    return entity.fields.filter((field: any) => 
      !field.relationship && // Not a relationship field
      !field.formula && // Not auto-generated by formula
      field.defaultValue === undefined && // Not a default value field
      !isForeignKeyField(field.name, entityName) // Not a foreign key field
    )
  }

  const generateFieldValue = (field: any) => {
    switch (field.type) {
      case 'string':
        return field.name === 'email' ? 'test@example.com' : `Sample ${field.name}`
      case 'number':
        return Math.floor(Math.random() * 100)
      case 'boolean':
        return true
      case 'date':
        return new Date().toISOString().split('T')[0]
      case 'array':
        return []
      case 'object':
        return {}
      default:
        return ''
    }
  }

  const renderRelationshipField = (field: any) => {
    const targetRecords = getAvailableRecords(field.relationship.targetEntity)
    
    console.log('Rendering relationship field:', {
      fieldName: field.name,
      targetEntity: field.relationship.targetEntity,
      availableRecords: targetRecords.length,
      currentSelection: relationshipData[field.name]
    })
    
    if (field.relationship.type === '1:1') {
      // Owned entity - create inline
      return (
        <Card className="p-4 bg-blue-50">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline">1:1 Owned</Badge>
            <span>{field.name} → {field.relationship.targetEntity}</span>
          </div>
          <p className="text-sm text-gray-600">
            This will create an owned {field.relationship.targetEntity} record inline
          </p>
        </Card>
      )
    }

    if (field.relationship.type === '1:N') {
      // One to many - traverse boundary
      return (
        <Card className="p-4 bg-green-50">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline">1:N Traversal</Badge>
            <span>{field.name} → {field.relationship.targetEntity}</span>
          </div>
          <div className="space-y-2">
            <Select
              key={`${field.name}-${targetRecords.length}-${currentDataSet?.records.length}`}
              value={relationshipData[field.name]?.[0] || ''}
              onValueChange={(value) => {
                console.log('Select value changed:', { field: field.name, value })
                if (value === '__create_new__') {
                  setCreatingRelatedEntity(field.relationship.targetEntity)
                } else {
                  setRelationshipData({
                    ...relationshipData,
                    [field.name]: value ? [value] : []
                  })
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={`Select ${field.relationship.targetEntity}`} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__create_new__" className="text-blue-600 font-medium">
                  <Plus className="h-4 w-4 inline mr-2" />
                  Create New {field.relationship.targetEntity}
                </SelectItem>
                {targetRecords.length > 0 && <div className="border-t my-1"></div>}
                {targetRecords.map((record) => (
                  <SelectItem key={record.id} value={record.id}>
                    {getRelationshipDisplayValue(record)}
                  </SelectItem>
                ))}
                {targetRecords.length === 0 && (
                  <div className="px-2 py-1 text-sm text-gray-500">
                    No {field.relationship.targetEntity} records available
                  </div>
                )}
              </SelectContent>
            </Select>

            {creatingRelatedEntity === field.relationship.targetEntity && (
              <Dialog open={true} onOpenChange={(open) => {
                if (!open) {
                  setCreatingRelatedEntity(null)
                  setNewRelatedRecord({})
                }
              }}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New {field.relationship.targetEntity}</DialogTitle>
                    <DialogDescription>
                      Add a new {field.relationship.targetEntity} record that will be available for selection.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    {getVisibleFields(field.relationship.targetEntity).map((targetField: any) => (
                      <div key={targetField.name}>
                        <Label htmlFor={`new-${targetField.name}`}>
                          {targetField.name} ({targetField.type})
                          {targetField.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <Input
                          id={`new-${targetField.name}`}
                          value={newRelatedRecord[targetField.name] || ''}
                          onChange={(e) => setNewRelatedRecord({
                            ...newRelatedRecord,
                            [targetField.name]: e.target.value
                          })}
                          placeholder={`Enter ${targetField.name}`}
                        />
                      </div>
                    ))}
                    
                    {getEntityByName(field.relationship.targetEntity)?.fields
                      .filter((f: any) => !f.relationship && (f.formula || f.defaultValue !== undefined))
                      .length > 0 && (
                      <div className="p-3 bg-gray-50 rounded border">
                        <h6 className="text-sm font-medium text-gray-700 mb-2">Auto-Generated Fields</h6>
                        <div className="space-y-1 text-sm text-gray-600">
                          {getEntityByName(field.relationship.targetEntity)?.fields
                            .filter((f: any) => !f.relationship && (f.formula || f.defaultValue !== undefined))
                            .map((targetField: any) => (
                              <div key={targetField.name} className="flex items-center justify-between">
                                <span className="font-mono">{targetField.name}</span>
                                <span className="text-xs">
                                  {targetField.formula && (
                                    <Badge variant="outline" className="bg-green-50 text-green-700">
                                      {targetField.formula === 'custom' ? targetField.customFormula : `${targetField.formula}()`}
                                    </Badge>
                                  )}
                                  {targetField.defaultValue !== undefined && (
                                    <Badge variant="outline" className="bg-blue-50 text-blue-700">
                                      = {targetField.defaultValue}
                                    </Badge>
                                  )}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2 pt-4">
                      <Button 
                        onClick={() => createRelatedEntity(field.relationship.targetEntity, field.name, false)}
                        disabled={(() => {
                          const requiredFields = getVisibleFields(field.relationship.targetEntity).filter((f: any) => f.required) || []
                          return requiredFields.some((f: any) => !newRelatedRecord[f.name]?.trim())
                        })()}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Create & Select
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setCreatingRelatedEntity(null)
                          setNewRelatedRecord({})
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </Card>
      )
    }

    if (field.relationship.type === 'M:M') {
      // Many to many - multiselect
      return (
        <Card className="p-4 bg-purple-50">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline">M:M Multiselect</Badge>
            <span>{field.name} → {field.relationship.targetEntity}</span>
          </div>
          <div className="space-y-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCreatingRelatedEntity(field.relationship.targetEntity)}
              className="w-full text-blue-600"
              disabled={creatingRelatedEntity !== null}
            >
              <Plus className="h-4 w-4 mr-2" />
              Create New {field.relationship.targetEntity}
            </Button>
            
            {targetRecords.length > 0 && (
              <div className="space-y-2 max-h-32 overflow-y-auto border-t pt-2">
                {targetRecords.map((record) => (
                  <div key={record.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={record.id}
                      checked={relationshipData[field.name]?.includes(record.id) || false}
                      onCheckedChange={(checked) => {
                        const currentSelection = relationshipData[field.name] || []
                        if (checked) {
                          setRelationshipData({
                            ...relationshipData,
                            [field.name]: [...currentSelection, record.id]
                          })
                        } else {
                          setRelationshipData({
                            ...relationshipData,
                            [field.name]: currentSelection.filter(id => id !== record.id)
                          })
                        }
                      }}
                    />
                    <Label htmlFor={record.id} className="text-sm">
                      {getRelationshipDisplayValue(record)}
                    </Label>
                  </div>
                ))}
              </div>
            )}
            
            {targetRecords.length === 0 && (
              <div className="text-center py-4 text-sm text-gray-500">
                No {field.relationship.targetEntity} records available
              </div>
            )}

            {creatingRelatedEntity === field.relationship.targetEntity && (
              <Dialog open={true} onOpenChange={(open) => {
                if (!open) {
                  setCreatingRelatedEntity(null)
                  setNewRelatedRecord({})
                }
              }}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New {field.relationship.targetEntity}</DialogTitle>
                    <DialogDescription>
                      Add a new {field.relationship.targetEntity} record that will be available for selection.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    {getVisibleFields(field.relationship.targetEntity).map((targetField: any) => (
                      <div key={targetField.name}>
                        <Label htmlFor={`new-mm-${targetField.name}`}>
                          {targetField.name} ({targetField.type})
                          {targetField.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <Input
                          id={`new-mm-${targetField.name}`}
                          value={newRelatedRecord[targetField.name] || ''}
                          onChange={(e) => setNewRelatedRecord({
                            ...newRelatedRecord,
                            [targetField.name]: e.target.value
                          })}
                          placeholder={`Enter ${targetField.name}`}
                        />
                      </div>
                    ))}
                    
                    {getEntityByName(field.relationship.targetEntity)?.fields
                      .filter((f: any) => !f.relationship && (f.formula || f.defaultValue !== undefined))
                      .length > 0 && (
                      <div className="p-3 bg-gray-50 rounded border">
                        <h6 className="text-sm font-medium text-gray-700 mb-2">Auto-Generated Fields</h6>
                        <div className="space-y-1 text-sm text-gray-600">
                          {getEntityByName(field.relationship.targetEntity)?.fields
                            .filter((f: any) => !f.relationship && (f.formula || f.defaultValue !== undefined))
                            .map((targetField: any) => (
                              <div key={targetField.name} className="flex items-center justify-between">
                                <span className="font-mono">{targetField.name}</span>
                                <span className="text-xs">
                                  {targetField.formula && (
                                    <Badge variant="outline" className="bg-green-50 text-green-700">
                                      {targetField.formula === 'custom' ? targetField.customFormula : `${targetField.formula}()`}
                                    </Badge>
                                  )}
                                  {targetField.defaultValue !== undefined && (
                                    <Badge variant="outline" className="bg-blue-50 text-blue-700">
                                      = {targetField.defaultValue}
                                    </Badge>
                                  )}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2 pt-4">
                      <Button 
                        onClick={() => createRelatedEntity(field.relationship.targetEntity, field.name, true)}
                        disabled={(() => {
                          const requiredFields = getVisibleFields(field.relationship.targetEntity).filter((f: any) => f.required) || []
                          return requiredFields.some((f: any) => !newRelatedRecord[f.name]?.trim())
                        })()}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Create & Select
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setCreatingRelatedEntity(null)
                          setNewRelatedRecord({})
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </Card>
      )
    }

    return null
  }

  if (!selectedSchema) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <Database className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <div>
              <h3 className="text-lg">No Schema Selected</h3>
              <p className="text-gray-600">Please select a schema from the Schema Management tab to create data sets.</p>
            </div>
            
            {availableSchemas.length > 0 && (
              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Available Schemas ({availableSchemas.length}):</h4>
                <div className="space-y-2">
                  {availableSchemas.map((schema) => (
                    <div key={schema.id} className="text-sm text-gray-600 flex items-center justify-between p-2 bg-white rounded border">
                      <span>
                        <strong>{schema.name}</strong> - {schema.entities?.length || 0} entities
                      </span>
                      <span className="text-xs text-gray-400">{schema.description}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-3">
                  👆 Go to Schema Management tab and click on any schema to select it for data set creation.
                </p>
              </div>
            )}
            
            {availableSchemas.length === 0 && (
              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  No schemas found. Create a schema first in the Schema Management tab, then return here to create data sets.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg">Data Sets for: {selectedSchema.name}</h3>
          <p className="text-gray-600">Create dynamic test data following domain relationships</p>
        </div>
        <Button onClick={createNewDataSet} disabled={loading}>
          <Plus className="h-4 w-4 mr-2" />
          New Data Set
        </Button>
      </div>

      {isCreating && currentDataSet && (
        <Card>
          <CardHeader>
            <CardTitle>{currentDataSet.id ? 'Edit Data Set' : 'Create Data Set'}</CardTitle>
            <CardDescription>
              {currentDataSet.id ? 'Modify your data set and update records with relationships' : 'Define your data set and create records with relationships'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="dataset-name">Data Set Name</Label>
                <Input
                  id="dataset-name"
                  value={currentDataSet.name}
                  onChange={(e) => setCurrentDataSet({ ...currentDataSet, name: e.target.value })}
                  placeholder="e.g., User Test Data"
                />
              </div>
              <div>
                <Label htmlFor="entry-point">Entry Point Entity</Label>
                <Select
                  value={currentDataSet.entryPoint}
                  onValueChange={(value) => setCurrentDataSet({ ...currentDataSet, entryPoint: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select entry point" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedSchema.entities.map((entity: any) => (
                      <SelectItem key={entity.name} value={entity.name}>
                        {entity.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="dataset-description">Description</Label>
              <Textarea
                id="dataset-description"
                value={currentDataSet.description}
                onChange={(e) => setCurrentDataSet({ ...currentDataSet, description: e.target.value })}
                placeholder="Describe this data set and its purpose"
              />
            </div>

            <div className="border-t pt-6">
              <div className="flex items-center justify-between mb-4">
                <h4>Records</h4>
                <div className="flex items-center gap-2">
                  <Select
                    value={selectedEntity}
                    onValueChange={setSelectedEntity}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select entity" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedSchema.entities.map((entity: any) => (
                        <SelectItem key={entity.name} value={entity.name}>
                          {entity.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button size="sm" onClick={fillWithSampleData} disabled={!selectedEntity}>
                    Fill Sample
                  </Button>
                </div>
              </div>

              {selectedEntity && (
                <Card className="mb-4">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">
                          {editingRecord ? `Edit ${selectedEntity} Record` : `Add ${selectedEntity} Record`}
                          {editingRecord && (
                            <Badge variant="outline" className="ml-2">Editing</Badge>
                          )}
                        </CardTitle>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setUseFormLayout(!useFormLayout)}
                        >
                          <Layout className="h-4 w-4 mr-2" />
                          {useFormLayout ? 'Basic View' : 'Layout View'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            console.log('Current Dataset Debug Info:', {
                              currentDataSet,
                              selectedEntity,
                              relationshipData,
                              currentRecord,
                              editingRecord
                            })
                          }}
                        >
                          Debug
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {useFormLayout ? (
                      <FormLayoutDesigner
                        entityName={selectedEntity}
                        entityFields={getVisibleFields(selectedEntity)}
                        currentRecord={currentRecord}
                        setCurrentRecord={setCurrentRecord}
                      />
                    ) : (
                      <div className="space-y-4">
                        {getVisibleFields(selectedEntity).map((field: any) => (
                          <div key={field.name}>
                            <Label htmlFor={field.name}>{field.name} ({field.type})</Label>
                            <Input
                              id={field.name}
                              value={currentRecord[field.name] || ''}
                              onChange={(e) => setCurrentRecord({
                                ...currentRecord,
                                [field.name]: e.target.value
                              })}
                              placeholder={`Enter ${field.name}`}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {getEntityByName(selectedEntity)?.fields
                      .filter((f: any) => !f.relationship && (f.formula || f.defaultValue !== undefined))
                      .length > 0 && (
                      <div className="p-3 bg-gray-50 rounded border mt-4">
                        <h6 className="text-sm font-medium text-gray-700 mb-2">Auto-Generated Fields</h6>
                        <div className="space-y-1 text-sm text-gray-600">
                          {getEntityByName(selectedEntity)?.fields
                            .filter((f: any) => !f.relationship && (f.formula || f.defaultValue !== undefined))
                            .map((field: any) => (
                              <div key={field.name} className="flex items-center justify-between">
                                <span className="font-mono">{field.name}</span>
                                <span className="text-xs">
                                  {field.formula && (
                                    <Badge variant="outline" className="bg-green-50 text-green-700">
                                      {field.formula === 'custom' ? field.customFormula : `${field.formula}()`}
                                    </Badge>
                                  )}
                                  {field.defaultValue !== undefined && (
                                    <Badge variant="outline" className="bg-blue-50 text-blue-700">
                                      = {field.defaultValue}
                                    </Badge>
                                  )}
                                </span>
                              </div>
                            ))}
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                          These fields will be automatically populated when the record is saved.
                        </p>
                      </div>
                    )}

                    {getRelationshipFields(selectedEntity).length > 0 && (
                      <div className="space-y-3 mt-4">
                        <h6>Relationships</h6>
                        {getRelationshipFields(selectedEntity).map((field: any) => {
                          console.log('Rendering relationship field in main form:', {
                            fieldName: field.name,
                            targetEntity: field.relationship.targetEntity,
                            currentDataSetRecords: currentDataSet?.records.length || 0
                          })
                          return (
                            <div key={field.name}>
                              <Label>{field.name}</Label>
                              {renderRelationshipField(field)}
                            </div>
                          )
                        })}
                      </div>
                    )}

                    <div className="flex gap-2 pt-4">
                      <Button onClick={addRecord} disabled={!selectedEntity}>
                        {editingRecord ? (
                          <>
                            <Save className="h-4 w-4 mr-2" />
                            Update Record
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 mr-2" />
                            Add Record
                          </>
                        )}
                      </Button>
                      {editingRecord && (
                        <Button 
                          variant="outline" 
                          onClick={() => {
                            setCurrentRecord({})
                            setRelationshipData({})
                            setSelectedEntity('')
                            setEditingRecord(null)
                            setCreatingRelatedEntity(null)
                            setNewRelatedRecord({})
                          }}
                        >
                          Cancel Edit
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="space-y-3">
                {currentDataSet.records.map((record) => (
                  <Card key={record.id} className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge>{record.entityName}</Badge>
                        <span className="text-sm text-gray-600">{record.id}</span>
                      </div>
                      <div className="flex gap-1">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => editRecord(record)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="destructive"
                          onClick={() => removeRecord(record.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="text-sm space-y-1">
                      {Object.entries(record.data)
                        .filter(([key]) => !isForeignKeyField(key, record.entityName)) // Hide foreign key fields
                        .map(([key, value]) => {
                        const entity = selectedSchema.entities.find((e: any) => e.name === record.entityName)
                        const field = entity?.fields.find((f: any) => f.name === key)
                        const isAutoGenerated = field && (field.formula || field.defaultValue !== undefined)
                        
                        return (
                          <div key={key} className={isAutoGenerated ? "flex items-center justify-between" : ""}>
                            <span>
                              <strong>{key}:</strong> {String(value)}
                            </span>
                            {isAutoGenerated && (
                              <div className="flex gap-1">
                                {field.formula && (
                                  <Badge variant="outline" className="text-xs bg-green-50 text-green-700">
                                    {field.formula === 'custom' ? field.customFormula : `${field.formula}()`}
                                  </Badge>
                                )}
                                {field.defaultValue !== undefined && (
                                  <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">
                                    default
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                      {/* Show relationship connections */}
                      {(() => {
                        const entity = selectedSchema.entities.find((e: any) => e.name === record.entityName)
                        const relationshipFields = entity?.fields.filter((f: any) => f.relationship) || []
                        const hasRelationships = relationshipFields.length > 0
                        
                        if (!hasRelationships) return null
                        
                        return (
                          <div className="pt-2 border-t">
                            <strong>Relationships:</strong>
                            {relationshipFields.map((relationshipField: any) => {
                              let relatedValues: string[] = []
                              
                              if (relationshipField.relationship.type === '1:N') {
                                // For 1:N, get value from foreign key field
                                const foreignKeyFieldName = relationshipField.relationship.foreignKey || 
                                  `${relationshipField.relationship.targetEntity.toLowerCase()}Id`
                                const foreignKeyValue = record.data[foreignKeyFieldName]
                                if (foreignKeyValue) {
                                  const relatedRecord = currentDataSet?.records.find(r => r.id === foreignKeyValue)
                                  if (relatedRecord) {
                                    relatedValues = [getRelationshipDisplayValue(relatedRecord)]
                                  } else {
                                    relatedValues = [foreignKeyValue]
                                  }
                                }
                              } else {
                                // For M:M and 1:1, get from relationship data
                                const relationshipData = record.relationships[relationshipField.name] || []
                                relatedValues = relationshipData.map((id: string) => {
                                  const relatedRecord = currentDataSet?.records.find(r => r.id === id)
                                  return relatedRecord ? getRelationshipDisplayValue(relatedRecord) : id
                                })
                              }
                              
                              if (relatedValues.length === 0) return null
                              
                              return (
                                <div key={relationshipField.name} className="ml-2 flex items-center gap-2">
                                  <span className="text-sm">
                                    <strong>{relationshipField.name}:</strong> {relatedValues.join(', ')}
                                  </span>
                                  <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">
                                    → {relationshipField.relationship.targetEntity}
                                  </Badge>
                                </div>
                              )
                            })}
                          </div>
                        )
                      })()}
                    </div>
                  </Card>
                ))}
              </div>

              <div className="flex gap-2 pt-4">
                <Button 
                  onClick={() => saveDataSet(currentDataSet)}
                  disabled={!currentDataSet.name || !currentDataSet.entryPoint || saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      {currentDataSet.id ? 'Update Data Set' : 'Save Data Set'}
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setCurrentDataSet(null)
                    setIsCreating(false)
                    setSelectedEntity('')
                    setCurrentRecord({})
                    setRelationshipData({})
                    setEditingRecord(null)
                    setCreatingRelatedEntity(null)
                    setNewRelatedRecord({})
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {loading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      )}
      
      <div className="grid gap-4">
        {dataSets
          .filter(ds => ds.schemaId === selectedSchema.id)
          .map((dataSet) => (
            <Card key={dataSet.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">{dataSet.name}</CardTitle>
                    <CardDescription>{dataSet.description}</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">
                      {dataSet.records.length} records
                    </Badge>
                    <Badge variant="secondary">
                      Entry: {dataSet.entryPoint}
                    </Badge>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => editDataSet(dataSet)}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="destructive"
                      onClick={() => deleteDataSet(dataSet.id!)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {dataSet.records.slice(0, 3).map((record) => (
                    <div key={record.id} className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">{record.entityName}</Badge>
                        <span>{Object.values(record.data).slice(0, 2).join(', ')}</span>
                      </div>
                      {Object.keys(record.relationships).length > 0 && (
                        <div className="flex items-center gap-1">
                          <ArrowRight className="h-3 w-3" />
                          <span className="text-xs text-gray-600">
                            {Object.keys(record.relationships).length} relationships
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                  {dataSet.records.length > 3 && (
                    <p className="text-sm text-gray-500">
                      ... and {dataSet.records.length - 3} more records
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
      </div>
    </div>
  )
}