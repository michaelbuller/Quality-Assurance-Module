import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Badge } from './ui/badge'
import { Textarea } from './ui/textarea'
import { Plus, Save, Trash2, Edit3, Globe, Route, Zap, TestTube, Link, CheckCircle, AlertCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Alert, AlertDescription } from './ui/alert'
import { supabase } from '../utils/supabase/client'
import { RealtimeChannel } from '@supabase/supabase-js'

interface Portal {
  id?: string
  name: string
  description: string
  status: string
  metadata: Record<string, any>
  environments: Environment[]
  created_at?: string
  updated_at?: string
}

interface Route {
  id?: string
  name: string
  description: string
  status: string
  metadata: Record<string, any>
  portal_id?: string
  portal?: { name: string }
  created_at?: string
  updated_at?: string
}

interface Feature {
  id?: string
  name: string
  description: string
  status: string
  metadata: Record<string, any>
  route_id?: string
  route?: { name: string }
  created_at?: string
  updated_at?: string
}

interface Environment {
  id: string
  name: string
  url: string
  loginInstructions: string
}

interface EntityConfig {
  title: string
  icon: any
  description: string
  fields: Array<{
    name: string
    label: string
    type: string
    required?: boolean
    options?: string[]
  }>
  statuses: string[]
  hasEnvironments?: boolean
}

type EntityType = 'portals' | 'routes' | 'features'

export function EntityManager() {
  const [portals, setPortals] = useState<Portal[]>([])
  const [routes, setRoutes] = useState<Route[]>([])
  const [features, setFeatures] = useState<Feature[]>([])
  const [selectedEntityType, setSelectedEntityType] = useState<EntityType>('portals')
  const [isEditing, setIsEditing] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'online' | 'offline'>('online')
  const [entityConfigs, setEntityConfigs] = useState<Record<string, EntityConfig>>({})
  const [realtimeChannels, setRealtimeChannels] = useState<RealtimeChannel[]>([])
  
  const [newPortal, setNewPortal] = useState<Portal>({
    name: '',
    description: '',
    status: 'active',
    metadata: {},
    environments: []
  })
  
  const [newRoute, setNewRoute] = useState<Route>({
    name: '',
    description: '',
    status: 'active',
    metadata: {}
  })
  
  const [newFeature, setNewFeature] = useState<Feature>({
    name: '',
    description: '',
    status: 'active',
    metadata: {}
  })
  
  const [newEnvironment, setNewEnvironment] = useState<Environment>({
    id: '',
    name: '',
    url: '',
    loginInstructions: ''
  })

  useEffect(() => {
    fetchEntityConfigurations()
    fetchAllEntities()
    setupRealtimeSubscriptions()

    return () => {
      realtimeChannels.forEach(channel => {
        supabase.removeChannel(channel)
      })
    }
  }, [])

  const fetchEntityConfigurations = async () => {
    try {
      const { data, error } = await supabase
        .from('entity_configurations')
        .select('*')

      if (error) {
        console.error('Error fetching entity configurations:', error)
        // Use default configurations if database fetch fails
        setEntityConfigs(getDefaultEntityConfigs())
        return
      }

      if (data && data.length > 0) {
        const configs = data.reduce((acc, config) => {
          acc[config.entity_type] = config.config
          return acc
        }, {} as Record<string, EntityConfig>)
        setEntityConfigs(configs)
      } else {
        setEntityConfigs(getDefaultEntityConfigs())
      }
    } catch (error) {
      console.error('Error fetching entity configurations:', error)
      setEntityConfigs(getDefaultEntityConfigs())
    }
  }

  const getDefaultEntityConfigs = (): Record<string, EntityConfig> => ({
    portal: {
      title: 'Portals',
      icon: Globe,
      description: 'Manage application portals and entry points',
      fields: [
        { name: 'owner', label: 'Owner', type: 'text', required: false }
      ],
      statuses: ['active', 'inactive', 'maintenance'],
      hasEnvironments: true
    },
    route: {
      title: 'Routes',
      icon: Route,
      description: 'Manage application routes and endpoints',
      fields: [
        { name: 'path', label: 'Path', type: 'text', required: true },
        { name: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PUT', 'DELETE'], required: true }
      ],
      statuses: ['active', 'deprecated', 'planned']
    },
    feature: {
      title: 'Features',
      icon: Zap,
      description: 'Manage application features and functionality',
      fields: [
        { name: 'version', label: 'Version', type: 'text', required: false },
        { name: 'category', label: 'Category', type: 'text', required: false },
        { name: 'priority', label: 'Priority', type: 'select', options: ['low', 'medium', 'high'], required: true }
      ],
      statuses: ['development', 'testing', 'released', 'deprecated']
    }
  })

  const setupRealtimeSubscriptions = () => {
    const channels: RealtimeChannel[] = []

    // Subscribe to portals changes
    const portalsChannel = supabase
      .channel('portals_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'portals' },
        (payload) => {
          handleRealtimeUpdate('portals', payload)
        }
      )
      .subscribe()
    channels.push(portalsChannel)

    // Subscribe to routes changes
    const routesChannel = supabase
      .channel('routes_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'routes' },
        (payload) => {
          handleRealtimeUpdate('routes', payload)
        }
      )
      .subscribe()
    channels.push(routesChannel)

    // Subscribe to features changes
    const featuresChannel = supabase
      .channel('features_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'features' },
        (payload) => {
          handleRealtimeUpdate('features', payload)
        }
      )
      .subscribe()
    channels.push(featuresChannel)

    setRealtimeChannels(channels)
  }

  const handleRealtimeUpdate = async (table: string, payload: any) => {
    console.log(`${table} change received:`, payload)
    
    if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
      // Refetch to get related data
      if (table === 'portals') {
        await fetchPortals()
      } else if (table === 'routes') {
        await fetchRoutes()
      } else if (table === 'features') {
        await fetchFeatures()
      }
    } else if (payload.eventType === 'DELETE') {
      if (table === 'portals') {
        setPortals(prev => prev.filter(p => p.id !== payload.old.id))
      } else if (table === 'routes') {
        setRoutes(prev => prev.filter(r => r.id !== payload.old.id))
      } else if (table === 'features') {
        setFeatures(prev => prev.filter(f => f.id !== payload.old.id))
      }
    }
  }

  const fetchAllEntities = async () => {
    await Promise.all([
      fetchPortals(),
      fetchRoutes(),
      fetchFeatures()
    ])
  }

  const fetchPortals = async () => {
    try {
      setIsLoading(true)
      const { data, error } = await supabase
        .from('portals')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching portals:', error)
        setConnectionStatus('offline')
        return
      }

      setPortals(data || [])
      setConnectionStatus('online')
    } catch (error) {
      console.error('Error fetching portals:', error)
      setConnectionStatus('offline')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchRoutes = async () => {
    try {
      const { data, error } = await supabase
        .from('routes')
        .select(`
          *,
          portal:portals(name)
        `)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching routes:', error)
        return
      }

      setRoutes(data || [])
    } catch (error) {
      console.error('Error fetching routes:', error)
    }
  }

  const fetchFeatures = async () => {
    try {
      const { data, error } = await supabase
        .from('features')
        .select(`
          *,
          route:routes(name)
        `)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching features:', error)
        return
      }

      setFeatures(data || [])
    } catch (error) {
      console.error('Error fetching features:', error)
    }
  }

  const savePortal = async (portal: Portal) => {
    try {
      setIsLoading(true)
      
      const portalData = {
        name: portal.name,
        description: portal.description,
        status: portal.status,
        metadata: portal.metadata,
        environments: portal.environments
      }

      if (portal.id) {
        // Update existing portal
        const { error } = await supabase
          .from('portals')
          .update(portalData)
          .eq('id', portal.id)

        if (error) throw error
      } else {
        // Create new portal
        const { error } = await supabase
          .from('portals')
          .insert(portalData)

        if (error) throw error
      }

      await fetchPortals()
      resetForms()
      setIsEditing(false)
      alert('Portal saved successfully!')
    } catch (error) {
      console.error('Error saving portal:', error)
      alert(`Failed to save portal: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const saveRoute = async (route: Route) => {
    try {
      setIsLoading(true)
      
      const routeData = {
        name: route.name,
        description: route.description,
        status: route.status,
        metadata: route.metadata,
        portal_id: route.portal_id || null
      }

      if (route.id) {
        // Update existing route
        const { error } = await supabase
          .from('routes')
          .update(routeData)
          .eq('id', route.id)

        if (error) throw error
      } else {
        // Create new route
        const { error } = await supabase
          .from('routes')
          .insert(routeData)

        if (error) throw error
      }

      await fetchRoutes()
      resetForms()
      setIsEditing(false)
      alert('Route saved successfully!')
    } catch (error) {
      console.error('Error saving route:', error)
      alert(`Failed to save route: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const saveFeature = async (feature: Feature) => {
    try {
      setIsLoading(true)
      
      const featureData = {
        name: feature.name,
        description: feature.description,
        status: feature.status,
        metadata: feature.metadata,
        route_id: feature.route_id || null
      }

      if (feature.id) {
        // Update existing feature
        const { error } = await supabase
          .from('features')
          .update(featureData)
          .eq('id', feature.id)

        if (error) throw error
      } else {
        // Create new feature
        const { error } = await supabase
          .from('features')
          .insert(featureData)

        if (error) throw error
      }

      await fetchFeatures()
      resetForms()
      setIsEditing(false)
      alert('Feature saved successfully!')
    } catch (error) {
      console.error('Error saving feature:', error)
      alert(`Failed to save feature: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const deleteEntity = async (entityType: EntityType, itemId: string) => {
    if (!confirm('Are you sure you want to delete this item? This action cannot be undone.')) {
      return
    }

    try {
      setIsLoading(true)
      const { error } = await supabase
        .from(entityType)
        .delete()
        .eq('id', itemId)

      if (error) throw error

      // Refresh the appropriate list
      if (entityType === 'portals') await fetchPortals()
      else if (entityType === 'routes') await fetchRoutes()
      else if (entityType === 'features') await fetchFeatures()

      alert(`${entityType.slice(0, -1)} deleted successfully!`)
    } catch (error) {
      console.error(`Error deleting ${entityType}:`, error)
      alert(`Failed to delete ${entityType}: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const resetForms = () => {
    setNewPortal({
      name: '',
      description: '',
      status: 'active',
      metadata: {},
      environments: []
    })
    setNewRoute({
      name: '',
      description: '',
      status: 'active',
      metadata: {}
    })
    setNewFeature({
      name: '',
      description: '',
      status: 'active',
      metadata: {}
    })
    setNewEnvironment({
      id: '',
      name: '',
      url: '',
      loginInstructions: ''
    })
  }

  const startEditingPortal = (portal: Portal) => {
    setNewPortal(portal)
    setIsEditing(true)
    setSelectedEntityType('portals')
  }

  const startEditingRoute = (route: Route) => {
    setNewRoute(route)
    setIsEditing(true)
    setSelectedEntityType('routes')
  }

  const startEditingFeature = (feature: Feature) => {
    setNewFeature(feature)
    setIsEditing(true)
    setSelectedEntityType('features')
  }

  const getStatusColor = (status: string) => {
    const statusColors: Record<string, string> = {
      active: 'bg-green-100 text-green-800',
      inactive: 'bg-red-100 text-red-800',
      maintenance: 'bg-yellow-100 text-yellow-800',
      deprecated: 'bg-gray-100 text-gray-800',
      planned: 'bg-blue-100 text-blue-800',
      development: 'bg-purple-100 text-purple-800',
      testing: 'bg-orange-100 text-orange-800',
      released: 'bg-green-100 text-green-800',
      draft: 'bg-gray-100 text-gray-800',
      disabled: 'bg-red-100 text-red-800',
      failed: 'bg-red-100 text-red-800'
    }
    return statusColors[status] || 'bg-gray-100 text-gray-800'
  }

  const addEnvironment = () => {
    if (!newEnvironment.name || !newEnvironment.url) return
    
    const envId = `env_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const environment = { ...newEnvironment, id: envId }
    
    setNewPortal({
      ...newPortal,
      environments: [...(newPortal.environments || []), environment]
    })
    
    setNewEnvironment({
      id: '',
      name: '',
      url: '',
      loginInstructions: ''
    })
  }

  const removeEnvironment = (envId: string) => {
    setNewPortal({
      ...newPortal,
      environments: (newPortal.environments || []).filter(env => env.id !== envId)
    })
  }

  const renderField = (field: any, value: any, onChange: (value: any) => void) => {
    switch (field.type) {
      case 'select':
        return (
          <Select value={value || ''} onValueChange={onChange}>
            <SelectTrigger>
              <SelectValue placeholder={`Select ${field.label.toLowerCase()}`} />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map((option: string) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      case 'boolean':
        return (
          <Select value={value?.toString() || 'false'} onValueChange={(v) => onChange(v === 'true')}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Yes</SelectItem>
              <SelectItem value="false">No</SelectItem>
            </SelectContent>
          </Select>
        )
      case 'number':
        return (
          <Input
            type="number"
            value={value || ''}
            onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}
          />
        )
      case 'datetime-local':
        return (
          <Input
            type="datetime-local"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
          />
        )
      default:
        return (
          <Input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
          />
        )
    }
  }

  const getEntityIcon = (entityType: string) => {
    const icons = {
      portal: Globe,
      route: Route,
      feature: Zap
    }
    return icons[entityType as keyof typeof icons] || Globe
  }

  return (
    <div className="space-y-6">
      {/* Connection Status */}
      {connectionStatus === 'offline' && (
        <Alert className="border-red-200 bg-red-50">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">
            <strong>Connection Lost</strong> - Unable to connect to database. Changes may not be saved.
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={selectedEntityType} onValueChange={(value) => setSelectedEntityType(value as EntityType)}>
        <TabsList className="grid grid-cols-3 w-full max-w-2xl">
          <TabsTrigger value="portals" className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            Portals
          </TabsTrigger>
          <TabsTrigger value="routes" className="flex items-center gap-2">
            <Route className="h-4 w-4" />
            Routes
          </TabsTrigger>
          <TabsTrigger value="features" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Features
          </TabsTrigger>
        </TabsList>

        {/* Portals Tab */}
        <TabsContent value="portals" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Portals</h2>
              <p className="text-gray-600">Manage application portals and entry points</p>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Portal
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>{isEditing ? 'Edit Portal' : 'Create New Portal'}</DialogTitle>
                  <DialogDescription>
                    Define portal details and environments
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="portal-name">Name</Label>
                    <Input
                      id="portal-name"
                      value={newPortal.name}
                      onChange={(e) => setNewPortal({ ...newPortal, name: e.target.value })}
                      placeholder="Portal name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="portal-description">Description</Label>
                    <Textarea
                      id="portal-description"
                      value={newPortal.description}
                      onChange={(e) => setNewPortal({ ...newPortal, description: e.target.value })}
                      placeholder="Portal description"
                    />
                  </div>
                  <div>
                    <Label htmlFor="portal-status">Status</Label>
                    <Select 
                      value={newPortal.status} 
                      onValueChange={(value) => setNewPortal({ ...newPortal, status: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="maintenance">Maintenance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="portal-owner">Owner</Label>
                    <Input
                      id="portal-owner"
                      value={newPortal.metadata.owner || ''}
                      onChange={(e) => setNewPortal({ 
                        ...newPortal, 
                        metadata: { ...newPortal.metadata, owner: e.target.value }
                      })}
                      placeholder="Portal owner"
                    />
                  </div>

                  {/* Environments */}
                  <div>
                    <Label>Environments</Label>
                    <div className="space-y-2 mt-2">
                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          placeholder="Environment name"
                          value={newEnvironment.name}
                          onChange={(e) => setNewEnvironment({ ...newEnvironment, name: e.target.value })}
                        />
                        <Input
                          placeholder="URL"
                          value={newEnvironment.url}
                          onChange={(e) => setNewEnvironment({ ...newEnvironment, url: e.target.value })}
                        />
                        <div className="flex gap-2">
                          <Input
                            placeholder="Login instructions"
                            value={newEnvironment.loginInstructions}
                            onChange={(e) => setNewEnvironment({ ...newEnvironment, loginInstructions: e.target.value })}
                          />
                          <Button type="button" onClick={addEnvironment} size="sm">
                            Add
                          </Button>
                        </div>
                      </div>
                      {newPortal.environments.map((env) => (
                        <Card key={env.id} className="p-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{env.name}</p>
                              <p className="text-sm text-gray-600">{env.url}</p>
                              {env.loginInstructions && (
                                <p className="text-sm text-gray-500">Login: {env.loginInstructions}</p>
                              )}
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => removeEnvironment(env.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        resetForms()
                        setIsEditing(false)
                      }}
                    >
                      Cancel
                    </Button>
                    <Button 
                      onClick={() => savePortal(newPortal)}
                      disabled={!newPortal.name || isLoading}
                    >
                      {isLoading ? 'Saving...' : (isEditing ? 'Update Portal' : 'Create Portal')}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {isLoading && portals.length === 0 ? (
            <div className="text-center py-8">Loading portals...</div>
          ) : (
            <div className="grid gap-4">
              {portals.map((portal) => (
                <Card key={portal.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          {portal.name}
                          <Badge className={getStatusColor(portal.status)}>
                            {portal.status}
                          </Badge>
                        </CardTitle>
                        <CardDescription>{portal.description}</CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingPortal(portal)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteEntity('portals', portal.id!)}
                          disabled={isLoading}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  {(portal.metadata.owner || portal.environments.length > 0) && (
                    <CardContent>
                      {portal.metadata.owner && (
                        <p className="text-sm text-gray-600 mb-2">
                          <strong>Owner:</strong> {portal.metadata.owner}
                        </p>
                      )}
                      {portal.environments.length > 0 && (
                        <div>
                          <p className="text-sm font-medium mb-2">Environments:</p>
                          <div className="flex flex-wrap gap-2">
                            {portal.environments.map((env) => (
                              <Badge key={env.id} variant="secondary">
                                {env.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Routes Tab */}
        <TabsContent value="routes" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Routes</h2>
              <p className="text-gray-600">Manage application routes and endpoints</p>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Route
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{isEditing ? 'Edit Route' : 'Create New Route'}</DialogTitle>
                  <DialogDescription>
                    Define route details and configuration
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="route-name">Name</Label>
                    <Input
                      id="route-name"
                      value={newRoute.name}
                      onChange={(e) => setNewRoute({ ...newRoute, name: e.target.value })}
                      placeholder="Route name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="route-description">Description</Label>
                    <Textarea
                      id="route-description"
                      value={newRoute.description}
                      onChange={(e) => setNewRoute({ ...newRoute, description: e.target.value })}
                      placeholder="Route description"
                    />
                  </div>
                  <div>
                    <Label htmlFor="route-status">Status</Label>
                    <Select 
                      value={newRoute.status} 
                      onValueChange={(value) => setNewRoute({ ...newRoute, status: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="deprecated">Deprecated</SelectItem>
                        <SelectItem value="planned">Planned</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="route-portal">Portal</Label>
                    <Select 
                      value={newRoute.portal_id || ''} 
                      onValueChange={(value) => setNewRoute({ ...newRoute, portal_id: value || undefined })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a portal" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">None</SelectItem>
                        {portals.map((portal) => (
                          <SelectItem key={portal.id} value={portal.id!}>
                            {portal.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="route-path">Path</Label>
                    <Input
                      id="route-path"
                      value={newRoute.metadata.path || ''}
                      onChange={(e) => setNewRoute({ 
                        ...newRoute, 
                        metadata: { ...newRoute.metadata, path: e.target.value }
                      })}
                      placeholder="/api/users"
                    />
                  </div>
                  <div>
                    <Label htmlFor="route-method">Method</Label>
                    <Select 
                      value={newRoute.metadata.method || 'GET'} 
                      onValueChange={(value) => setNewRoute({ 
                        ...newRoute, 
                        metadata: { ...newRoute.metadata, method: value }
                      })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GET">GET</SelectItem>
                        <SelectItem value="POST">POST</SelectItem>
                        <SelectItem value="PUT">PUT</SelectItem>
                        <SelectItem value="DELETE">DELETE</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        resetForms()
                        setIsEditing(false)
                      }}
                    >
                      Cancel
                    </Button>
                    <Button 
                      onClick={() => saveRoute(newRoute)}
                      disabled={!newRoute.name || isLoading}
                    >
                      {isLoading ? 'Saving...' : (isEditing ? 'Update Route' : 'Create Route')}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {isLoading && routes.length === 0 ? (
            <div className="text-center py-8">Loading routes...</div>
          ) : (
            <div className="grid gap-4">
              {routes.map((route) => (
                <Card key={route.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          {route.name}
                          <Badge className={getStatusColor(route.status)}>
                            {route.status}
                          </Badge>
                        </CardTitle>
                        <CardDescription>{route.description}</CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingRoute(route)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteEntity('routes', route.id!)}
                          disabled={isLoading}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-4 text-sm">
                      {route.portal?.name && (
                        <div>
                          <strong>Portal:</strong> {route.portal.name}
                        </div>
                      )}
                      {route.metadata.path && (
                        <div>
                          <strong>Path:</strong> <code>{route.metadata.path}</code>
                        </div>
                      )}
                      {route.metadata.method && (
                        <div>
                          <strong>Method:</strong> <Badge variant="outline">{route.metadata.method}</Badge>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Features Tab */}
        <TabsContent value="features" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Features</h2>
              <p className="text-gray-600">Manage application features and functionality</p>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Feature
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{isEditing ? 'Edit Feature' : 'Create New Feature'}</DialogTitle>
                  <DialogDescription>
                    Define feature details and properties
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="feature-name">Name</Label>
                    <Input
                      id="feature-name"
                      value={newFeature.name}
                      onChange={(e) => setNewFeature({ ...newFeature, name: e.target.value })}
                      placeholder="Feature name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="feature-description">Description</Label>
                    <Textarea
                      id="feature-description"
                      value={newFeature.description}
                      onChange={(e) => setNewFeature({ ...newFeature, description: e.target.value })}
                      placeholder="Feature description"
                    />
                  </div>
                  <div>
                    <Label htmlFor="feature-status">Status</Label>
                    <Select 
                      value={newFeature.status} 
                      onValueChange={(value) => setNewFeature({ ...newFeature, status: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="development">Development</SelectItem>
                        <SelectItem value="testing">Testing</SelectItem>
                        <SelectItem value="released">Released</SelectItem>
                        <SelectItem value="deprecated">Deprecated</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="feature-route">Route</Label>
                    <Select 
                      value={newFeature.route_id || ''} 
                      onValueChange={(value) => setNewFeature({ ...newFeature, route_id: value || undefined })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a route" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">None</SelectItem>
                        {routes.map((route) => (
                          <SelectItem key={route.id} value={route.id!}>
                            {route.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="feature-version">Version</Label>
                    <Input
                      id="feature-version"
                      value={newFeature.metadata.version || ''}
                      onChange={(e) => setNewFeature({ 
                        ...newFeature, 
                        metadata: { ...newFeature.metadata, version: e.target.value }
                      })}
                      placeholder="1.0.0"
                    />
                  </div>
                  <div>
                    <Label htmlFor="feature-category">Category</Label>
                    <Input
                      id="feature-category"
                      value={newFeature.metadata.category || ''}
                      onChange={(e) => setNewFeature({ 
                        ...newFeature, 
                        metadata: { ...newFeature.metadata, category: e.target.value }
                      })}
                      placeholder="Authentication"
                    />
                  </div>
                  <div>
                    <Label htmlFor="feature-priority">Priority</Label>
                    <Select 
                      value={newFeature.metadata.priority || 'medium'} 
                      onValueChange={(value) => setNewFeature({ 
                        ...newFeature, 
                        metadata: { ...newFeature.metadata, priority: value }
                      })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        resetForms()
                        setIsEditing(false)
                      }}
                    >
                      Cancel
                    </Button>
                    <Button 
                      onClick={() => saveFeature(newFeature)}
                      disabled={!newFeature.name || isLoading}
                    >
                      {isLoading ? 'Saving...' : (isEditing ? 'Update Feature' : 'Create Feature')}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {isLoading && features.length === 0 ? (
            <div className="text-center py-8">Loading features...</div>
          ) : (
            <div className="grid gap-4">
              {features.map((feature) => (
                <Card key={feature.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          {feature.name}
                          <Badge className={getStatusColor(feature.status)}>
                            {feature.status}
                          </Badge>
                        </CardTitle>
                        <CardDescription>{feature.description}</CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingFeature(feature)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteEntity('features', feature.id!)}
                          disabled={isLoading}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-4 text-sm">
                      {feature.route?.name && (
                        <div>
                          <strong>Route:</strong> {feature.route.name}
                        </div>
                      )}
                      {feature.metadata.version && (
                        <div>
                          <strong>Version:</strong> {feature.metadata.version}
                        </div>
                      )}
                      {feature.metadata.category && (
                        <div>
                          <strong>Category:</strong> {feature.metadata.category}
                        </div>
                      )}
                      {feature.metadata.priority && (
                        <div>
                          <strong>Priority:</strong> 
                          <Badge 
                            variant="outline" 
                            className={
                              feature.metadata.priority === 'high' ? 'border-red-500 text-red-700' :
                              feature.metadata.priority === 'medium' ? 'border-yellow-500 text-yellow-700' :
                              'border-green-500 text-green-700'
                            }
                          >
                            {feature.metadata.priority}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}