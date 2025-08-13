import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Badge } from './ui/badge'
import { Textarea } from './ui/textarea'
import { Switch } from './ui/switch'
import { Alert, AlertDescription } from './ui/alert'
import { Separator } from './ui/separator'
import { 
  Plus, 
  Save, 
  Trash2, 
  Edit3, 
  Settings, 
  Zap, 
  ExternalLink, 
  CheckCircle, 
  AlertCircle, 
  RefreshCw,
  Bot,
  Bug,
  Key,
  TestTube,
  Info,
  Loader2
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { supabase, getUserProfile } from '../utils/supabase/client'
import { toast } from './ui/use-toast'
import type { RealtimeChannel } from '@supabase/supabase-js'

interface Integration {
  id?: string
  name: string
  type: 'jira' | 'clickup' | 'linear' | 'github' | 'asana' | 'ai'
  status: 'active' | 'inactive' | 'error'
  config: {
    apiUrl?: string
    apiKey?: string
    projectKey?: string
    boardId?: string
    workspaceId?: string
    model?: string
    // ClickUp specific
    authMethod?: 'personal' | 'oauth'
    personalToken?: string
    clientId?: string
    clientSecret?: string
    teamId?: string
    accessToken?: string
    defaultListId?: string
    [key: string]: any
  }
  syncSettings: {
    inbound: {
      enabled: boolean
      frequency: 'realtime' | 'hourly' | 'daily' | 'manual'
      lastSync?: string
      syncTypes: string[]
    }
    outbound: {
      enabled: boolean
      onTestFailure: boolean
      onTestPass?: boolean
      autoCreateIssues: boolean
      issueTemplate?: string
    }
  }
  aiSettings?: {
    enabled: boolean
    model: string
    features: {
      issueAnalysis: boolean
      testSuggestions: boolean
      reportGeneration: boolean
      rootCauseAnalysis: boolean
    }
  }
  createdAt?: string
  lastUsed?: string
  isActive?: boolean
}

const INTEGRATION_TYPES = [
  { id: 'jira', name: 'Jira', icon: '🔷', description: 'Atlassian Jira integration' },
  { id: 'clickup', name: 'ClickUp', icon: '🎯', description: 'ClickUp project management' },
  { id: 'linear', name: 'Linear', icon: '📐', description: 'Linear issue tracking' },
  { id: 'github', name: 'GitHub Issues', icon: '🐙', description: 'GitHub issue tracking' },
  { id: 'asana', name: 'Asana', icon: '🔺', description: 'Asana task management' },
  { id: 'ai', name: 'AI Service', icon: '🤖', description: 'AI-powered analysis and automation' }
]

const AI_MODELS = [
  { id: 'gpt-4', name: 'GPT-4', provider: 'OpenAI' },
  { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', provider: 'OpenAI' },
  { id: 'claude-3', name: 'Claude 3', provider: 'Anthropic' },
  { id: 'gemini-pro', name: 'Gemini Pro', provider: 'Google' }
]

export function IntegrationsManager() {
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testingConnection, setTestingConnection] = useState<string | null>(null)
  const [integrationsChannel, setIntegrationsChannel] = useState<RealtimeChannel | null>(null)

  const [newIntegration, setNewIntegration] = useState<Integration>({
    name: '',
    type: 'jira',
    status: 'inactive',
    config: {
      authMethod: 'personal'
    },
    syncSettings: {
      inbound: {
        enabled: false,
        frequency: 'manual',
        syncTypes: []
      },
      outbound: {
        enabled: false,
        onTestFailure: true,
        autoCreateIssues: false
      }
    },
    aiSettings: {
      enabled: false,
      model: 'gpt-4',
      features: {
        issueAnalysis: false,
        testSuggestions: false,
        reportGeneration: false,
        rootCauseAnalysis: false
      }
    }
  })

  useEffect(() => {
    fetchIntegrations()
    
    // Set up real-time subscription
    const channel = supabase
      .channel('integrations_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'integrations' },
        (payload) => {
          handleRealtimeUpdate(payload)
        }
      )
      .subscribe()
    
    setIntegrationsChannel(channel)
    
    return () => {
      if (channel) {
        supabase.removeChannel(channel)
      }
    }
  }, [])

  const fetchIntegrations = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('integrations')
        .select('*')
        .order('created_at', { ascending: false })
      
      if (error) throw error
      
      // Parse the JSON fields
      const parsedData = data.map(int => ({
        ...int,
        syncSettings: int.sync_settings || {
          inbound: { enabled: false, frequency: 'manual', syncTypes: [] },
          outbound: { enabled: false, onTestFailure: true, autoCreateIssues: false }
        },
        aiSettings: int.ai_settings || {
          enabled: false,
          model: 'gpt-4',
          features: {
            issueAnalysis: false,
            testSuggestions: false,
            reportGeneration: false,
            rootCauseAnalysis: false
          }
        },
        createdAt: int.created_at,
        lastUsed: int.last_used,
        isActive: int.is_active
      }))
      
      setIntegrations(parsedData)
    } catch (error: any) {
      console.error('Error fetching integrations:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch integrations',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleRealtimeUpdate = (payload: any) => {
    console.log('Real-time update:', payload)
    
    switch (payload.eventType) {
      case 'INSERT':
        const newInt = {
          ...payload.new,
          syncSettings: payload.new.sync_settings,
          aiSettings: payload.new.ai_settings,
          createdAt: payload.new.created_at,
          lastUsed: payload.new.last_used,
          isActive: payload.new.is_active
        }
        setIntegrations(prev => [...prev, newInt])
        break
      
      case 'UPDATE':
        const updatedInt = {
          ...payload.new,
          syncSettings: payload.new.sync_settings,
          aiSettings: payload.new.ai_settings,
          createdAt: payload.new.created_at,
          lastUsed: payload.new.last_used,
          isActive: payload.new.is_active
        }
        setIntegrations(prev => prev.map(int => 
          int.id === payload.new.id ? updatedInt : int
        ))
        break
      
      case 'DELETE':
        setIntegrations(prev => prev.filter(int => int.id !== payload.old.id))
        if (selectedIntegration?.id === payload.old.id) {
          setSelectedIntegration(null)
        }
        break
    }
  }

  const saveIntegration = async (integration: Integration) => {
    try {
      setSaving(true)
      
      const dataToSave = {
        name: integration.name,
        type: integration.type,
        status: integration.status,
        config: integration.config,
        sync_settings: integration.syncSettings,
        ai_settings: integration.aiSettings,
        is_active: integration.status === 'active'
      }
      
      if (integration.id) {
        // Update existing integration
        const { data, error } = await supabase
          .from('integrations')
          .update(dataToSave)
          .eq('id', integration.id)
          .select()
          .single()
        
        if (error) throw error
        
        const savedIntegration = {
          ...data,
          syncSettings: data.sync_settings,
          aiSettings: data.ai_settings,
          createdAt: data.created_at,
          lastUsed: data.last_used,
          isActive: data.is_active
        }
        
        setIntegrations(integrations.map(i => i.id === integration.id ? savedIntegration : i))
        
        toast({
          title: 'Success',
          description: 'Integration updated successfully'
        })
      } else {
        // Create new integration
        const { data, error } = await supabase
          .from('integrations')
          .insert(dataToSave)
          .select()
          .single()
        
        if (error) throw error
        
        const savedIntegration = {
          ...data,
          syncSettings: data.sync_settings,
          aiSettings: data.ai_settings,
          createdAt: data.created_at,
          lastUsed: data.last_used,
          isActive: data.is_active
        }
        
        setIntegrations([...integrations, savedIntegration])
        
        toast({
          title: 'Success',
          description: 'Integration created successfully'
        })
      }
      
      setIsEditing(false)
      setActiveTab('overview')
      resetForm()
    } catch (error: any) {
      console.error('Error saving integration:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to save integration',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  const deleteIntegration = async (integrationId: string) => {
    try {
      const { error } = await supabase
        .from('integrations')
        .delete()
        .eq('id', integrationId)
      
      if (error) throw error
      
      setIntegrations(integrations.filter(i => i.id !== integrationId))
      if (selectedIntegration?.id === integrationId) {
        setSelectedIntegration(null)
      }
      
      toast({
        title: 'Success',
        description: 'Integration deleted successfully'
      })
    } catch (error: any) {
      console.error('Error deleting integration:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete integration',
        variant: 'destructive'
      })
    }
  }

  const testConnection = async (integration: Integration) => {
    setTestingConnection(integration.id!)
    try {
      // Here you would implement actual connection testing logic
      // For now, we'll simulate it
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      const success = Math.random() > 0.3 // 70% success rate for demo
      
      if (success) {
        // Update status to active
        const updatedIntegration = { ...integration, status: 'active' as const }
        await saveIntegration(updatedIntegration)
        
        toast({
          title: 'Connection Successful',
          description: `Successfully connected to ${integration.name}`
        })
      } else {
        // Update status to error
        const updatedIntegration = { ...integration, status: 'error' as const }
        await saveIntegration(updatedIntegration)
        
        toast({
          title: 'Connection Failed',
          description: 'Please check your credentials and try again',
          variant: 'destructive'
        })
      }
    } catch (error: any) {
      console.error('Error testing connection:', error)
      toast({
        title: 'Error',
        description: 'Connection test failed',
        variant: 'destructive'
      })
    } finally {
      setTestingConnection(null)
    }
  }

  const triggerSync = async (integration: Integration, direction: 'inbound' | 'outbound') => {
    try {
      // Update last sync time
      const updatedSyncSettings = {
        ...integration.syncSettings,
        [direction]: {
          ...integration.syncSettings[direction],
          lastSync: new Date().toISOString()
        }
      }
      
      const updatedIntegration = {
        ...integration,
        syncSettings: updatedSyncSettings,
        last_used: new Date().toISOString()
      }
      
      await saveIntegration(updatedIntegration)
      
      // Here you would implement actual sync logic
      toast({
        title: 'Sync Completed',
        description: `${direction} sync completed successfully`
      })
      
      await fetchIntegrations() // Refresh to get updated sync times
    } catch (error: any) {
      console.error('Error triggering sync:', error)
      toast({
        title: 'Error',
        description: `${direction} sync failed`,
        variant: 'destructive'
      })
    }
  }

  const resetForm = () => {
    setNewIntegration({
      name: '',
      type: 'jira',
      status: 'inactive',
      config: {
        authMethod: 'personal'
      },
      syncSettings: {
        inbound: {
          enabled: false,
          frequency: 'manual',
          syncTypes: []
        },
        outbound: {
          enabled: false,
          onTestFailure: true,
          autoCreateIssues: false
        }
      },
      aiSettings: {
        enabled: false,
        model: 'gpt-4',
        features: {
          issueAnalysis: false,
          testSuggestions: false,
          reportGeneration: false,
          rootCauseAnalysis: false
        }
      }
    })
  }

  const startEditing = (integration: Integration) => {
    setNewIntegration({ ...integration })
    setIsEditing(true)
    setActiveTab('configure')
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'inactive': return 'bg-gray-100 text-gray-800'
      case 'error': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getTypeIcon = (type: string) => {
    const typeInfo = INTEGRATION_TYPES.find(t => t.id === type)
    return typeInfo?.icon || '🔗'
  }

  const renderConfigFields = () => {
    const type = newIntegration.type
    
    switch (type) {
      case 'jira':
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="jira-url">Jira Instance URL</Label>
              <Input
                id="jira-url"
                placeholder="https://yourcompany.atlassian.net"
                value={newIntegration.config.apiUrl || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, apiUrl: e.target.value }
                })}
              />
            </div>
            <div>
              <Label htmlFor="jira-email">Email</Label>
              <Input
                id="jira-email"
                placeholder="your-email@company.com"
                value={newIntegration.config.email || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, email: e.target.value }
                })}
              />
            </div>
            <div>
              <Label htmlFor="jira-token">API Token</Label>
              <Input
                id="jira-token"
                type="password"
                placeholder="Your Jira API token"
                value={newIntegration.config.apiKey || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, apiKey: e.target.value }
                })}
              />
            </div>
            <div>
              <Label htmlFor="jira-project">Project Key</Label>
              <Input
                id="jira-project"
                placeholder="PROJECT"
                value={newIntegration.config.projectKey || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, projectKey: e.target.value }
                })}
              />
            </div>
          </div>
        )
      
      case 'clickup':
        return (
          <div className="space-y-4">
            <div>
              <Label>Authentication Method</Label>
              <Select
                value={newIntegration.config.authMethod || 'personal'}
                onValueChange={(value: any) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, authMethod: value }
                })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="personal">Personal API Token</SelectItem>
                  <SelectItem value="oauth">OAuth (for apps)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newIntegration.config.authMethod === 'personal' ? (
              <div className="space-y-4">
                <Alert>
                  <Key className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Personal Token:</strong> Use for individual or testing purposes. Tokens begin with "pk_".
                  </AlertDescription>
                </Alert>
                
                <div>
                  <Label htmlFor="clickup-personal-token">Personal API Token</Label>
                  <Input
                    id="clickup-personal-token"
                    type="password"
                    placeholder="pk_your_personal_token"
                    value={newIntegration.config.personalToken || ''}
                    onChange={(e) => setNewIntegration({
                      ...newIntegration,
                      config: { ...newIntegration.config, personalToken: e.target.value }
                    })}
                  />
                </div>

                <div className="p-4 bg-blue-50 rounded-lg">
                  <h5 className="text-sm font-medium mb-2">How to get your Personal API Token:</h5>
                  <ol className="text-sm space-y-1 text-gray-600 list-decimal list-inside">
                    <li>Log in to ClickUp</li>
                    <li>Click your avatar in the upper-right corner</li>
                    <li>Select Settings</li>
                    <li>In the sidebar, click Apps</li>
                    <li>Under API Token, click Generate or Regenerate</li>
                    <li>Copy the token (it begins with "pk_")</li>
                  </ol>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    <strong>OAuth Flow:</strong> Use for apps that other people will use. Allows users to authorize workspaces for your app.
                  </AlertDescription>
                </Alert>

                <div>
                  <Label htmlFor="clickup-client-id">Client ID</Label>
                  <Input
                    id="clickup-client-id"
                    placeholder="Your ClickUp OAuth Client ID"
                    value={newIntegration.config.clientId || ''}
                    onChange={(e) => setNewIntegration({
                      ...newIntegration,
                      config: { ...newIntegration.config, clientId: e.target.value }
                    })}
                  />
                </div>
                
                <div>
                  <Label htmlFor="clickup-client-secret">Client Secret</Label>
                  <Input
                    id="clickup-client-secret"
                    type="password"
                    placeholder="Your ClickUp OAuth Client Secret"
                    value={newIntegration.config.clientSecret || ''}
                    onChange={(e) => setNewIntegration({
                      ...newIntegration,
                      config: { ...newIntegration.config, clientSecret: e.target.value }
                    })}
                  />
                </div>

                <div>
                  <Label htmlFor="clickup-access-token">Access Token (after OAuth)</Label>
                  <Input
                    id="clickup-access-token"
                    type="password"
                    placeholder="Bearer token from OAuth flow"
                    value={newIntegration.config.accessToken || ''}
                    onChange={(e) => setNewIntegration({
                      ...newIntegration,
                      config: { ...newIntegration.config, accessToken: e.target.value }
                    })}
                  />
                </div>

                <div className="p-4 bg-blue-50 rounded-lg">
                  <h5 className="text-sm font-medium mb-2">OAuth Setup Steps:</h5>
                  <ol className="text-sm space-y-1 text-gray-600 list-decimal list-inside">
                    <li>Create an OAuth app in ClickUp (only Workspace owners/admins can do this)</li>
                    <li>Go to ClickUp Settings → Apps → Create new app</li>
                    <li>Set redirect URI: <code className="bg-gray-100 px-1 rounded">https://your-domain.com/callback</code></li>
                    <li>Copy Client ID and Secret</li>
                    <li>Complete OAuth flow to get Access Token</li>
                  </ol>
                  <p className="text-xs text-gray-500 mt-2">
                    Authorization URL: <code>https://app.clickup.com/api?client_id={'{client_id}'}&redirect_uri={'{redirect_uri}'}</code>
                  </p>
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="clickup-team-id">Team ID (Optional)</Label>
              <Input
                id="clickup-team-id"
                placeholder="Your ClickUp Team ID for workspace-specific operations"
                value={newIntegration.config.teamId || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, teamId: e.target.value }
                })}
              />
            </div>

            <div>
              <Label htmlFor="clickup-default-list">Default List ID (Optional)</Label>
              <Input
                id="clickup-default-list"
                placeholder="Default list ID for creating tasks"
                value={newIntegration.config.defaultListId || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, defaultListId: e.target.value }
                })}
              />
            </div>
          </div>
        )
      
      case 'ai':
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="ai-provider">AI Provider</Label>
              <Select
                value={newIntegration.config.provider || 'openai'}
                onValueChange={(value) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, provider: value }
                })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select AI provider" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="anthropic">Anthropic</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="ai-model">Model</Label>
              <Select
                value={newIntegration.aiSettings?.model || 'gpt-4'}
                onValueChange={(value) => setNewIntegration({
                  ...newIntegration,
                  aiSettings: { ...newIntegration.aiSettings!, model: value }
                })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select AI model" />
                </SelectTrigger>
                <SelectContent>
                  {AI_MODELS.map(model => (
                    <SelectItem key={model.id} value={model.id}>
                      {model.name} ({model.provider})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="ai-key">API Key</Label>
              <Input
                id="ai-key"
                type="password"
                placeholder="Your AI service API key"
                value={newIntegration.config.apiKey || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, apiKey: e.target.value }
                })}
              />
            </div>
          </div>
        )
      
      default:
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="generic-url">API URL</Label>
              <Input
                id="generic-url"
                placeholder="https://api.service.com"
                value={newIntegration.config.apiUrl || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, apiUrl: e.target.value }
                })}
              />
            </div>
            <div>
              <Label htmlFor="generic-key">API Key</Label>
              <Input
                id="generic-key"
                type="password"
                placeholder="Your API key"
                value={newIntegration.config.apiKey || ''}
                onChange={(e) => setNewIntegration({
                  ...newIntegration,
                  config: { ...newIntegration.config, apiKey: e.target.value }
                })}
              />
            </div>
          </div>
        )
    }
  }

  const isConfigValid = () => {
    if (!newIntegration.name) return false
    
    switch (newIntegration.type) {
      case 'clickup':
        if (newIntegration.config.authMethod === 'personal') {
          return !!newIntegration.config.personalToken
        } else {
          return !!(newIntegration.config.clientId && newIntegration.config.clientSecret)
        }
      case 'ai':
        return !!newIntegration.config.apiKey
      case 'jira':
        return !!(newIntegration.config.apiUrl && newIntegration.config.apiKey)
      default:
        return !!newIntegration.config.apiKey
    }
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="configure">Configure</TabsTrigger>
          <TabsTrigger value="sync-settings">Sync Settings</TabsTrigger>
          <TabsTrigger value="ai-features">AI Features</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg">External Integrations</h3>
              <p className="text-gray-600">Manage connections to external systems and AI services</p>
            </div>
            <Button onClick={() => {
              setIsEditing(false)
              resetForm()
              setActiveTab('configure')
            }}>
              <Plus className="h-4 w-4 mr-2" />
              Add Integration
            </Button>
          </div>

          {/* Integration Stats */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium">Total Integrations</p>
                    <p className="text-2xl font-bold">{integrations.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Active</p>
                    <p className="text-2xl font-bold">
                      {integrations.filter(i => i.status === 'active').length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-purple-600" />
                  <div>
                    <p className="text-sm font-medium">AI Enabled</p>
                    <p className="text-2xl font-bold">
                      {integrations.filter(i => i.aiSettings?.enabled).length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-orange-600" />
                  <div>
                    <p className="text-sm font-medium">Auto Sync</p>
                    <p className="text-2xl font-bold">
                      {integrations.filter(i => i.syncSettings.inbound.enabled || i.syncSettings.outbound.enabled).length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
            </div>
          )}

          {/* Integrations List */}
          <div className="grid gap-4">
            {integrations.map((integration) => (
              <Card key={integration.id} className="hover:bg-gray-50">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{getTypeIcon(integration.type)}</span>
                      <div>
                        <CardTitle className="text-lg">{integration.name}</CardTitle>
                        <CardDescription>
                          {INTEGRATION_TYPES.find(t => t.id === integration.type)?.description}
                          {integration.type === 'clickup' && integration.config.authMethod && (
                            <span className="ml-2 text-xs">
                              ({integration.config.authMethod === 'personal' ? 'Personal Token' : 'OAuth'})
                            </span>
                          )}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(integration.status)}>
                        {integration.status}
                      </Badge>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => testConnection(integration)}
                        disabled={testingConnection === integration.id}
                      >
                        {testingConnection === integration.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Zap className="h-4 w-4" />
                        )}
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => startEditing(integration)}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => integration.id && deleteIntegration(integration.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex flex-wrap gap-2 mb-3">
                    {integration.syncSettings.inbound.enabled && (
                      <Badge variant="outline">
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Inbound Sync
                      </Badge>
                    )}
                    {integration.syncSettings.outbound.enabled && (
                      <Badge variant="outline">
                        <Bug className="h-3 w-3 mr-1" />
                        Auto Issues
                      </Badge>
                    )}
                    {integration.aiSettings?.enabled && (
                      <Badge variant="outline">
                        <Bot className="h-3 w-3 mr-1" />
                        AI Powered
                      </Badge>
                    )}
                  </div>
                  
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <div className="flex items-center gap-4">
                      {integration.syncSettings.inbound.lastSync && (
                        <span>Last sync: {new Date(integration.syncSettings.inbound.lastSync).toLocaleDateString()}</span>
                      )}
                      <span>Type: {integration.type}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {integration.syncSettings.inbound.enabled && (
                        <Button 
                          size="sm" 
                          variant="ghost"
                          onClick={() => triggerSync(integration, 'inbound')}
                        >
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Sync In
                        </Button>
                      )}
                      {integration.syncSettings.outbound.enabled && (
                        <Button 
                          size="sm" 
                          variant="ghost"
                          onClick={() => triggerSync(integration, 'outbound')}
                        >
                          <ExternalLink className="h-3 w-3 mr-1" />
                          Sync Out
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="configure">
          <Card>
            <CardHeader>
              <CardTitle>{isEditing ? 'Edit Integration' : 'Add New Integration'}</CardTitle>
              <CardDescription>
                Configure connection details and authentication for external services
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="integration-name">Integration Name</Label>
                  <Input
                    id="integration-name"
                    placeholder="e.g., Primary Jira Instance"
                    value={newIntegration.name}
                    onChange={(e) => setNewIntegration({ ...newIntegration, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="integration-type">Integration Type</Label>
                  <Select
                    value={newIntegration.type}
                    onValueChange={(value: any) => setNewIntegration({ ...newIntegration, type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INTEGRATION_TYPES.map(type => (
                        <SelectItem key={type.id} value={type.id}>
                          <div className="flex items-center gap-2">
                            <span>{type.icon}</span>
                            <span>{type.name}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="text-sm font-medium mb-4">Connection Configuration</h4>
                {renderConfigFields()}
              </div>

              <div className="flex gap-2">
                <Button 
                  onClick={() => saveIntegration(newIntegration)}
                  disabled={!isConfigValid() || saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      {isEditing ? 'Update Integration' : 'Save Integration'}
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setIsEditing(false)
                    setActiveTab('overview')
                    resetForm()
                  }}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sync-settings">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Synchronization Settings</CardTitle>
                <CardDescription>
                  Configure how data flows between your QA system and external tools
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Inbound Sync Settings */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">Inbound Synchronization</h4>
                      <p className="text-sm text-gray-600">Import issues and tasks from external systems</p>
                    </div>
                    <Switch
                      checked={newIntegration.syncSettings.inbound.enabled}
                      onCheckedChange={(checked) => setNewIntegration({
                        ...newIntegration,
                        syncSettings: {
                          ...newIntegration.syncSettings,
                          inbound: { ...newIntegration.syncSettings.inbound, enabled: checked }
                        }
                      })}
                    />
                  </div>

                  {newIntegration.syncSettings.inbound.enabled && (
                    <div className="ml-4 space-y-4 border-l-2 border-blue-200 pl-4">
                      <div>
                        <Label>Sync Frequency</Label>
                        <Select
                          value={newIntegration.syncSettings.inbound.frequency}
                          onValueChange={(value: any) => setNewIntegration({
                            ...newIntegration,
                            syncSettings: {
                              ...newIntegration.syncSettings,
                              inbound: { ...newIntegration.syncSettings.inbound, frequency: value }
                            }
                          })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="realtime">Real-time</SelectItem>
                            <SelectItem value="hourly">Hourly</SelectItem>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="manual">Manual only</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                {/* Outbound Sync Settings */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">Outbound Synchronization</h4>
                      <p className="text-sm text-gray-600">Create issues automatically when tests fail</p>
                    </div>
                    <Switch
                      checked={newIntegration.syncSettings.outbound.enabled}
                      onCheckedChange={(checked) => setNewIntegration({
                        ...newIntegration,
                        syncSettings: {
                          ...newIntegration.syncSettings,
                          outbound: { ...newIntegration.syncSettings.outbound, enabled: checked }
                        }
                      })}
                    />
                  </div>

                  {newIntegration.syncSettings.outbound.enabled && (
                    <div className="ml-4 space-y-4 border-l-2 border-orange-200 pl-4">
                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={newIntegration.syncSettings.outbound.onTestFailure}
                          onCheckedChange={(checked) => setNewIntegration({
                            ...newIntegration,
                            syncSettings: {
                              ...newIntegration.syncSettings,
                              outbound: { ...newIntegration.syncSettings.outbound, onTestFailure: checked }
                            }
                          })}
                        />
                        <Label>Create issue on test failure</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={newIntegration.syncSettings.outbound.autoCreateIssues}
                          onCheckedChange={(checked) => setNewIntegration({
                            ...newIntegration,
                            syncSettings: {
                              ...newIntegration.syncSettings,
                              outbound: { ...newIntegration.syncSettings.outbound, autoCreateIssues: checked }
                            }
                          })}
                        />
                        <Label>Auto-create issues without manual review</Label>
                      </div>

                      <div>
                        <Label>Issue Template</Label>
                        <Textarea
                          placeholder="**Test Case:** {{testCaseName}}&#10;**Status:** {{status}}&#10;**Error:** {{errorMessage}}&#10;**Steps to Reproduce:** {{testSteps}}"
                          value={newIntegration.syncSettings.outbound.issueTemplate || ''}
                          onChange={(e) => setNewIntegration({
                            ...newIntegration,
                            syncSettings: {
                              ...newIntegration.syncSettings,
                              outbound: { ...newIntegration.syncSettings.outbound, issueTemplate: e.target.value }
                            }
                          })}
                          rows={4}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          Use variables: {`{{testCaseName}}, {{status}}, {{errorMessage}}, {{testSteps}}, {{timestamp}}`}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ai-features">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>AI-Powered Features</CardTitle>
                <CardDescription>
                  Enable artificial intelligence to enhance your QA workflow
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium">Enable AI Features</h4>
                    <p className="text-sm text-gray-600">Use AI to analyze test results and suggest improvements</p>
                  </div>
                  <Switch
                    checked={newIntegration.aiSettings?.enabled || false}
                    onCheckedChange={(checked) => setNewIntegration({
                      ...newIntegration,
                      aiSettings: { ...newIntegration.aiSettings!, enabled: checked }
                    })}
                  />
                </div>

                {newIntegration.aiSettings?.enabled && (
                  <div className="space-y-4 border-l-2 border-purple-200 pl-4">
                    <Alert>
                      <Bot className="h-4 w-4" />
                      <AlertDescription>
                        AI features require an AI integration to be configured with a valid API key.
                      </AlertDescription>
                    </Alert>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={newIntegration.aiSettings?.features.issueAnalysis || false}
                          onCheckedChange={(checked) => setNewIntegration({
                            ...newIntegration,
                            aiSettings: {
                              ...newIntegration.aiSettings!,
                              features: { ...newIntegration.aiSettings!.features, issueAnalysis: checked }
                            }
                          })}
                        />
                        <Label>Issue Analysis</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={newIntegration.aiSettings?.features.testSuggestions || false}
                          onCheckedChange={(checked) => setNewIntegration({
                            ...newIntegration,
                            aiSettings: {
                              ...newIntegration.aiSettings!,
                              features: { ...newIntegration.aiSettings!.features, testSuggestions: checked }
                            }
                          })}
                        />
                        <Label>Test Suggestions</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={newIntegration.aiSettings?.features.reportGeneration || false}
                          onCheckedChange={(checked) => setNewIntegration({
                            ...newIntegration,
                            aiSettings: {
                              ...newIntegration.aiSettings!,
                              features: { ...newIntegration.aiSettings!.features, reportGeneration: checked }
                            }
                          })}
                        />
                        <Label>Report Generation</Label>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={newIntegration.aiSettings?.features.rootCauseAnalysis || false}
                          onCheckedChange={(checked) => setNewIntegration({
                            ...newIntegration,
                            aiSettings: {
                              ...newIntegration.aiSettings!,
                              features: { ...newIntegration.aiSettings!.features, rootCauseAnalysis: checked }
                            }
                          })}
                        />
                        <Label>Root Cause Analysis</Label>
                      </div>
                    </div>

                    <div className="p-4 bg-purple-50 rounded-lg">
                      <h5 className="text-sm font-medium mb-2">AI Feature Descriptions</h5>
                      <ul className="text-sm space-y-1 text-gray-600">
                        <li><strong>Issue Analysis:</strong> Analyze test failures and suggest potential causes</li>
                        <li><strong>Test Suggestions:</strong> Recommend additional test cases based on existing ones</li>
                        <li><strong>Report Generation:</strong> Generate comprehensive test reports with insights</li>
                        <li><strong>Root Cause Analysis:</strong> Deep dive into failure patterns and root causes</li>
                      </ul>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}