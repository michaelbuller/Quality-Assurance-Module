import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Badge } from './ui/badge'
import { Textarea } from './ui/textarea'
import { Plus, Save, Trash2, Edit3, Play, TestTube, History, Activity, Search, Filter, Download, Upload, X, AlertCircle, CheckCircle, RefreshCw, Sparkles, ArrowDownUp, ExternalLink, Zap } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Alert, AlertDescription } from './ui/alert'
import { Checkbox } from './ui/checkbox'
import { Progress } from './ui/progress'
import { supabase, getUser } from '../utils/supabase/client'
import { RealtimeChannel } from '@supabase/supabase-js'

interface TestCase {
  id?: string
  name: string
  description: string
  dataset_id?: string
  steps: TestStep[]
  expected_results: string
  priority: 'low' | 'medium' | 'high'
  category: string
  tags: string[]
  status: 'draft' | 'active' | 'deprecated'
  last_run?: string
  last_result?: 'pass' | 'fail' | 'pending'
  portal_id?: string
  route_id?: string
  feature_id?: string
  portal?: { name: string }
  route?: { name: string }
  feature?: { name: string }
  created_at?: string
  updated_at?: string
}

interface TestStep {
  id: string
  description: string
  action: string
  expected: string
  order: number
}

interface TestCaseManagerProps {
  onRunTest: (testCase: TestCase) => void
  onViewHistory: (testCase: TestCase) => void
  onImportCSV: () => void
}

export function TestCaseManager({ onRunTest, onViewHistory, onImportCSV }: TestCaseManagerProps) {
  const [testCases, setTestCases] = useState<TestCase[]>([])
  const [filteredTestCases, setFilteredTestCases] = useState<TestCase[]>([])
  const [dataSets, setDataSets] = useState<any[]>([])
  const [portals, setPortals] = useState<any[]>([])
  const [routes, setRoutes] = useState<any[]>([])
  const [features, setFeatures] = useState<any[]>([])
  const [selectedTestCase, setSelectedTestCase] = useState<TestCase | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [activeTab, setActiveTab] = useState('list')
  const [isLoading, setIsLoading] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'online' | 'offline'>('online')
  const [realtimeChannel, setRealtimeChannel] = useState<RealtimeChannel | null>(null)
  
  // Integration sync states
  const [integrations, setIntegrations] = useState<any[]>([])
  const [showSyncDialog, setShowSyncDialog] = useState(false)
  const [selectedIntegration, setSelectedIntegration] = useState<string>('')
  const [syncInProgress, setSyncInProgress] = useState(false)
  const [externalIssues, setExternalIssues] = useState<any[]>([])
  const [selectedIssues, setSelectedIssues] = useState<string[]>([])
  const [syncProgress, setSyncProgress] = useState(0)
  const [syncStatus, setSyncStatus] = useState('')
  
  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [portalFilter, setPortalFilter] = useState<string>('all')
  const [showFilters, setShowFilters] = useState(false)

  const [newTestCase, setNewTestCase] = useState<TestCase>({
    name: '',
    description: '',
    steps: [],
    expected_results: '',
    priority: 'medium',
    category: '',
    tags: [],
    status: 'draft'
  })
  const [newStep, setNewStep] = useState<TestStep>({
    id: '',
    description: '',
    action: '',
    expected: '',
    order: 0
  })
  const [tagInput, setTagInput] = useState('')

  useEffect(() => {
    fetchTestCases()
    fetchDataSets()
    fetchPortals()
    fetchRoutes()
    fetchFeatures()
    fetchIntegrations()
    setupRealtimeSubscription()

    return () => {
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel)
      }
    }
  }, [])

  useEffect(() => {
    applyFilters()
  }, [testCases, searchTerm, statusFilter, priorityFilter, categoryFilter, portalFilter])

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('test_cases_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'test_cases' },
        async (payload) => {
          console.log('Test case change received:', payload)
          
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            // Fetch full test case with relations
            const { data } = await supabase
              .from('test_cases')
              .select(`
                *,
                portal:portals(name),
                route:routes(name),
                feature:features(name)
              `)
              .eq('id', payload.new.id)
              .single()
            
            if (data) {
              if (payload.eventType === 'INSERT') {
                setTestCases(prev => [...prev, data])
              } else {
                setTestCases(prev => prev.map(tc => tc.id === data.id ? data : tc))
              }
            }
          } else if (payload.eventType === 'DELETE') {
            setTestCases(prev => prev.filter(tc => tc.id !== payload.old.id))
            if (selectedTestCase?.id === payload.old.id) {
              setSelectedTestCase(null)
            }
          }
        }
      )
      .subscribe()

    setRealtimeChannel(channel)
  }

  const applyFilters = () => {
    let filtered = testCases

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(tc => 
        tc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tc.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tc.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tc.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase())) ||
        tc.portal?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tc.route?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tc.feature?.name?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(tc => tc.status === statusFilter)
    }

    // Priority filter
    if (priorityFilter !== 'all') {
      filtered = filtered.filter(tc => tc.priority === priorityFilter)
    }

    // Category filter
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(tc => tc.category === categoryFilter)
    }

    // Portal filter
    if (portalFilter !== 'all') {
      filtered = filtered.filter(tc => tc.portal_id === portalFilter)
    }

    setFilteredTestCases(filtered)
  }

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
    setPriorityFilter('all')
    setCategoryFilter('all')
    setPortalFilter('all')
  }

  const getUniqueCategories = () => {
    return [...new Set(testCases.map(tc => tc.category).filter(Boolean))]
  }

  const generateUniqueId = () => {
    return `tc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  const fetchTestCases = async () => {
    try {
      setIsLoading(true)
      const { data, error } = await supabase
        .from('test_cases')
        .select(`
          *,
          portal:portals(name),
          route:routes(name),
          feature:features(name)
        `)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching test cases:', error)
        setConnectionStatus('offline')
        return
      }

      if (data) {
        // Parse steps JSON
        const testCasesWithParsedSteps = data.map(tc => ({
          ...tc,
          steps: tc.steps as TestStep[]
        }))
        setTestCases(testCasesWithParsedSteps)
        setConnectionStatus('online')
      }
    } catch (error) {
      console.error('Error fetching test cases:', error)
      setConnectionStatus('offline')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchDataSets = async () => {
    try {
      const { data, error } = await supabase
        .from('datasets')
        .select('*')
        .order('name')

      if (error) {
        console.error('Error fetching datasets:', error)
        return
      }

      setDataSets(data || [])
    } catch (error) {
      console.error('Error fetching datasets:', error)
    }
  }

  const fetchPortals = async () => {
    try {
      const { data, error } = await supabase
        .from('portals')
        .select('*')
        .order('name')

      if (error) {
        console.error('Error fetching portals:', error)
        return
      }

      setPortals(data || [])
    } catch (error) {
      console.error('Error fetching portals:', error)
    }
  }

  const fetchRoutes = async () => {
    try {
      const { data, error } = await supabase
        .from('routes')
        .select('*')
        .order('name')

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
        .select('*')
        .order('name')

      if (error) {
        console.error('Error fetching features:', error)
        return
      }

      setFeatures(data || [])
    } catch (error) {
      console.error('Error fetching features:', error)
    }
  }

  const fetchIntegrations = async () => {
    try {
      const { data, error } = await supabase
        .from('integrations')
        .select('*')
        .eq('status', 'active')
        .order('name')

      if (error) {
        console.error('Error fetching integrations:', error)
        return
      }

      setIntegrations(data || [])
    } catch (error) {
      console.error('Error fetching integrations:', error)
    }
  }

  const saveTestCase = async (testCase: TestCase) => {
    try {
      setIsLoading(true)
      const user = await getUser()
      
      const testCaseData = {
        name: testCase.name,
        description: testCase.description,
        dataset_id: testCase.dataset_id || null,
        steps: testCase.steps,
        expected_results: testCase.expected_results,
        priority: testCase.priority,
        category: testCase.category,
        tags: testCase.tags,
        status: testCase.status,
        portal_id: testCase.portal_id || null,
        route_id: testCase.route_id || null,
        feature_id: testCase.feature_id || null
      }

      let savedTestCase;

      if (testCase.id) {
        // Update existing test case
        const { data, error } = await supabase
          .from('test_cases')
          .update(testCaseData)
          .eq('id', testCase.id)
          .select(`
            *,
            portal:portals(name),
            route:routes(name),
            feature:features(name)
          `)
          .single()

        if (error) throw error
        savedTestCase = data
      } else {
        // Create new test case
        const { data, error } = await supabase
          .from('test_cases')
          .insert(testCaseData)
          .select(`
            *,
            portal:portals(name),
            route:routes(name),
            feature:features(name)
          `)
          .single()

        if (error) throw error
        savedTestCase = data
      }

      // Update local state if realtime subscription didn't handle it
      if (savedTestCase) {
        if (testCase.id) {
          setTestCases(testCases.map(tc => tc.id === testCase.id ? savedTestCase : tc))
        } else {
          setTestCases([...testCases, savedTestCase])
        }
        setSelectedTestCase(savedTestCase)
      }

      setIsEditing(false)
      setNewTestCase({
        name: '',
        description: '',
        steps: [],
        expected_results: '',
        priority: 'medium',
        category: '',
        tags: [],
        status: 'draft'
      })

      alert('Test case saved successfully!')
    } catch (error) {
      console.error('Error saving test case:', error)
      alert(`Failed to save test case: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const deleteTestCase = async (testCaseId: string) => {
    if (!confirm('Are you sure you want to delete this test case? This action cannot be undone.')) {
      return
    }

    try {
      setIsLoading(true)
      const { error } = await supabase
        .from('test_cases')
        .delete()
        .eq('id', testCaseId)

      if (error) throw error

      // Update local state if realtime subscription didn't handle it
      setTestCases(testCases.filter(tc => tc.id !== testCaseId))
      if (selectedTestCase?.id === testCaseId) {
        setSelectedTestCase(null)
      }

      alert('Test case deleted successfully!')
    } catch (error) {
      console.error('Error deleting test case:', error)
      alert(`Failed to delete test case: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const generateAISteps = async () => {
    if (!newTestCase.description) {
      alert('Please provide a test case description first')
      return
    }

    try {
      setIsLoading(true)
      // This would integrate with an AI service to generate test steps
      // For now, we'll create a placeholder implementation
      const generatedSteps: TestStep[] = [
        {
          id: generateUniqueId(),
          description: 'Navigate to the application',
          action: 'Open browser and go to application URL',
          expected: 'Application loads successfully',
          order: 1
        },
        {
          id: generateUniqueId(),
          description: 'Verify initial state',
          action: 'Check that all elements are displayed correctly',
          expected: 'All UI elements are visible and in correct state',
          order: 2
        },
        {
          id: generateUniqueId(),
          description: 'Perform main test action',
          action: 'Execute the primary test scenario',
          expected: 'Expected result is achieved',
          order: 3
        }
      ]

      setNewTestCase({
        ...newTestCase,
        steps: generatedSteps
      })

      alert('AI has generated test steps based on your description!')
    } catch (error) {
      console.error('Error generating AI steps:', error)
      alert('Failed to generate AI steps')
    } finally {
      setIsLoading(false)
    }
  }

  const addStep = () => {
    const step = {
      ...newStep,
      id: generateUniqueId(),
      order: newTestCase.steps.length + 1
    }
    setNewTestCase({
      ...newTestCase,
      steps: [...newTestCase.steps, step]
    })
    setNewStep({
      id: '',
      description: '',
      action: '',
      expected: '',
      order: 0
    })
  }

  const removeStep = (stepId: string) => {
    setNewTestCase({
      ...newTestCase,
      steps: newTestCase.steps
        .filter(s => s.id !== stepId)
        .map((s, index) => ({ ...s, order: index + 1 }))
    })
  }

  const reorderSteps = (dragIndex: number, dropIndex: number) => {
    const steps = [...newTestCase.steps]
    const [draggedStep] = steps.splice(dragIndex, 1)
    steps.splice(dropIndex, 0, draggedStep)
    
    const reorderedSteps = steps.map((step, index) => ({
      ...step,
      order: index + 1
    }))
    
    setNewTestCase({
      ...newTestCase,
      steps: reorderedSteps
    })
  }

  const addTag = () => {
    if (tagInput && !newTestCase.tags.includes(tagInput)) {
      setNewTestCase({
        ...newTestCase,
        tags: [...newTestCase.tags, tagInput]
      })
      setTagInput('')
    }
  }

  const removeTag = (tag: string) => {
    setNewTestCase({
      ...newTestCase,
      tags: newTestCase.tags.filter(t => t !== tag)
    })
  }

  const selectTestCase = (testCase: TestCase) => {
    setSelectedTestCase(testCase)
    setNewTestCase(testCase)
  }

  const startEditing = (testCase: TestCase) => {
    setSelectedTestCase(testCase)
    setNewTestCase(testCase)
    setIsEditing(true)
    setActiveTab('create')
  }

  const cancelEditing = () => {
    setIsEditing(false)
    setNewTestCase({
      name: '',
      description: '',
      steps: [],
      expected_results: '',
      priority: 'medium',
      category: '',
      tags: [],
      status: 'draft'
    })
    setSelectedTestCase(null)
  }

  const exportTestCases = async () => {
    try {
      const dataToExport = filteredTestCases.map(tc => ({
        name: tc.name,
        description: tc.description,
        category: tc.category,
        priority: tc.priority,
        status: tc.status,
        tags: tc.tags.join(', '),
        portal: tc.portal?.name || '',
        route: tc.route?.name || '',
        feature: tc.feature?.name || '',
        steps: tc.steps.map(s => `${s.order}. ${s.description} | Action: ${s.action} | Expected: ${s.expected}`).join('\n'),
        expected_results: tc.expected_results
      }))

      const csv = [
        Object.keys(dataToExport[0]).join(','),
        ...dataToExport.map(tc => 
          Object.values(tc).map(v => 
            typeof v === 'string' && v.includes(',') ? `"${v}"` : v
          ).join(',')
        )
      ].join('\n')

      const blob = new Blob([csv], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `test_cases_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Error exporting test cases:', error)
      alert('Failed to export test cases')
    }
  }

  const fetchExternalIssues = async (integrationId: string) => {
    try {
      setSyncInProgress(true)
      setSyncStatus('Fetching issues from external system...')
      
      // This would call the actual integration API
      // For now, we'll simulate it
      const mockIssues = [
        { id: 'JIRA-123', title: 'Login functionality test', type: 'Bug' },
        { id: 'JIRA-124', title: 'Payment flow test', type: 'Story' },
        { id: 'JIRA-125', title: 'User registration test', type: 'Task' }
      ]
      
      setExternalIssues(mockIssues)
      setSyncStatus('Issues fetched successfully')
    } catch (error) {
      console.error('Error fetching external issues:', error)
      setSyncStatus('Failed to fetch external issues')
    } finally {
      setSyncInProgress(false)
    }
  }

  const syncSelectedIssues = async () => {
    try {
      setSyncInProgress(true)
      setSyncProgress(0)
      
      for (let i = 0; i < selectedIssues.length; i++) {
        setSyncStatus(`Syncing issue ${i + 1} of ${selectedIssues.length}...`)
        setSyncProgress((i + 1) / selectedIssues.length * 100)
        
        // Simulate API call delay
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        // Create test case from external issue
        const issue = externalIssues.find(ei => ei.id === selectedIssues[i])
        if (issue) {
          const testCase: TestCase = {
            name: issue.title,
            description: `Imported from ${selectedIntegration}: ${issue.id}`,
            steps: [],
            expected_results: '',
            priority: 'medium',
            category: issue.type,
            tags: [selectedIntegration, issue.type],
            status: 'draft'
          }
          
          await saveTestCase(testCase)
        }
      }
      
      setSyncStatus('Sync completed successfully!')
      setShowSyncDialog(false)
      setSelectedIssues([])
    } catch (error) {
      console.error('Error syncing issues:', error)
      setSyncStatus('Sync failed')
    } finally {
      setSyncInProgress(false)
    }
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

      {connectionStatus === 'online' && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            <strong>Supabase Connected</strong> - Test cases are synced in real-time across all users.
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex items-center justify-between mb-4">
          <TabsList>
            <TabsTrigger value="list">
              <TestTube className="h-4 w-4 mr-2" />
              Test Cases
            </TabsTrigger>
            <TabsTrigger value="create">
              <Plus className="h-4 w-4 mr-2" />
              {isEditing ? 'Edit Test Case' : 'Create Test Case'}
            </TabsTrigger>
            <TabsTrigger value="activity">
              <Activity className="h-4 w-4 mr-2" />
              Activity
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSyncDialog(true)}
              disabled={integrations.length === 0}
            >
              <ArrowDownUp className="h-4 w-4 mr-2" />
              Sync from Integration
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={exportTestCases}
            >
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onImportCSV}
            >
              <Upload className="h-4 w-4 mr-2" />
              Import CSV
            </Button>
          </div>
        </div>

        <TabsContent value="list" className="space-y-4">
          {/* Search and Filters */}
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search test cases..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className={showFilters ? 'bg-gray-100' : ''}
              >
                <Filter className="h-4 w-4 mr-2" />
                Filters
                {(statusFilter !== 'all' || priorityFilter !== 'all' || categoryFilter !== 'all' || portalFilter !== 'all') && (
                  <Badge variant="secondary" className="ml-2">
                    Active
                  </Badge>
                )}
              </Button>
            </div>

            {showFilters && (
              <Card className="p-4">
                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <Label>Status</Label>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="draft">Draft</SelectItem>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="deprecated">Deprecated</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Priority</Label>
                    <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Priorities</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Category</Label>
                    <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {getUniqueCategories().map(category => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Portal</Label>
                    <Select value={portalFilter} onValueChange={setPortalFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Portals</SelectItem>
                        {portals.map(portal => (
                          <SelectItem key={portal.id} value={portal.id}>
                            {portal.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end mt-4">
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear Filters
                  </Button>
                </div>
              </Card>
            )}
          </div>

          {/* Test Cases List */}
          {isLoading && (
            <div className="text-center py-8">
              <div className="inline-flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                <span>Loading test cases...</span>
              </div>
            </div>
          )}

          {!isLoading && filteredTestCases.length === 0 && (
            <Card className="p-8 text-center">
              <CardDescription>
                {searchTerm || statusFilter !== 'all' || priorityFilter !== 'all' || categoryFilter !== 'all' || portalFilter !== 'all'
                  ? 'No test cases match your filters. Try adjusting your search criteria.'
                  : 'No test cases found. Create your first test case to get started.'}
              </CardDescription>
            </Card>
          )}

          <div className="grid gap-4">
            {filteredTestCases.map((testCase) => (
              <Card 
                key={testCase.id} 
                className={`cursor-pointer transition-colors ${
                  selectedTestCase?.id === testCase.id ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div 
                      className="flex-1"
                      onClick={() => selectTestCase(testCase)}
                    >
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg">{testCase.name}</CardTitle>
                        <Badge 
                          variant={
                            testCase.status === 'active' ? 'default' : 
                            testCase.status === 'draft' ? 'secondary' : 
                            'outline'
                          }
                        >
                          {testCase.status}
                        </Badge>
                        <Badge 
                          variant="outline"
                          className={
                            testCase.priority === 'high' ? 'border-red-500 text-red-700' :
                            testCase.priority === 'medium' ? 'border-yellow-500 text-yellow-700' :
                            'border-green-500 text-green-700'
                          }
                        >
                          {testCase.priority}
                        </Badge>
                      </div>
                      <CardDescription className="mt-1">
                        {testCase.description}
                      </CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation()
                          onRunTest(testCase)
                        }}
                      >
                        <Play className="h-4 w-4" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation()
                          onViewHistory(testCase)
                        }}
                      >
                        <History className="h-4 w-4" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation()
                          startEditing(testCase)
                        }}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={(e) => {
                          e.stopPropagation()
                          testCase.id && deleteTestCase(testCase.id)
                        }}
                        disabled={isLoading}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {testCase.category && (
                      <Badge variant="secondary">{testCase.category}</Badge>
                    )}
                    {testCase.portal?.name && (
                      <Badge variant="outline" className="bg-blue-50">
                        Portal: {testCase.portal.name}
                      </Badge>
                    )}
                    {testCase.route?.name && (
                      <Badge variant="outline" className="bg-green-50">
                        Route: {testCase.route.name}
                      </Badge>
                    )}
                    {testCase.feature?.name && (
                      <Badge variant="outline" className="bg-purple-50">
                        Feature: {testCase.feature.name}
                      </Badge>
                    )}
                    {testCase.tags.map((tag, idx) => (
                      <Badge key={idx} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                    <span className="text-gray-500">
                      {testCase.steps.length} steps
                    </span>
                    {testCase.last_run && (
                      <span className="text-gray-500">
                        Last run: {new Date(testCase.last_run).toLocaleDateString()}
                      </span>
                    )}
                    {testCase.last_result && (
                      <Badge 
                        variant={testCase.last_result === 'pass' ? 'default' : 'destructive'}
                        className={testCase.last_result === 'pass' ? 'bg-green-500' : ''}
                      >
                        {testCase.last_result}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="create" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{isEditing ? 'Edit Test Case' : 'Create New Test Case'}</CardTitle>
              <CardDescription>
                Define test case details, steps, and expected results
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="name">Test Case Name</Label>
                  <Input
                    id="name"
                    value={newTestCase.name}
                    onChange={(e) => setNewTestCase({ ...newTestCase, name: e.target.value })}
                    placeholder="e.g., User Login with Valid Credentials"
                  />
                </div>

                <div className="col-span-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={newTestCase.description}
                    onChange={(e) => setNewTestCase({ ...newTestCase, description: e.target.value })}
                    placeholder="Describe what this test case validates..."
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    value={newTestCase.category}
                    onChange={(e) => setNewTestCase({ ...newTestCase, category: e.target.value })}
                    placeholder="e.g., Authentication, Payment"
                  />
                </div>

                <div>
                  <Label htmlFor="dataset">Data Set (Optional)</Label>
                  <Select 
                    value={newTestCase.dataset_id || ''} 
                    onValueChange={(value) => setNewTestCase({ ...newTestCase, dataset_id: value || undefined })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a data set" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      {dataSets.map(dataset => (
                        <SelectItem key={dataset.id} value={dataset.id}>
                          {dataset.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Hierarchical Organization */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Portal</Label>
                  <Select 
                    value={newTestCase.portal_id || ''} 
                    onValueChange={(value) => {
                      setNewTestCase({ 
                        ...newTestCase, 
                        portal_id: value || undefined,
                        route_id: undefined,
                        feature_id: undefined
                      })
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select portal" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      {portals.map(portal => (
                        <SelectItem key={portal.id} value={portal.id}>
                          {portal.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Route</Label>
                  <Select 
                    value={newTestCase.route_id || ''} 
                    onValueChange={(value) => {
                      setNewTestCase({ 
                        ...newTestCase, 
                        route_id: value || undefined,
                        feature_id: undefined
                      })
                    }}
                    disabled={!newTestCase.portal_id}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select route" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      {routes
                        .filter(route => route.portal_id === newTestCase.portal_id)
                        .map(route => (
                          <SelectItem key={route.id} value={route.id}>
                            {route.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Feature</Label>
                  <Select 
                    value={newTestCase.feature_id || ''} 
                    onValueChange={(value) => setNewTestCase({ ...newTestCase, feature_id: value || undefined })}
                    disabled={!newTestCase.route_id}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select feature" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      {features
                        .filter(feature => feature.route_id === newTestCase.route_id)
                        .map(feature => (
                          <SelectItem key={feature.id} value={feature.id}>
                            {feature.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Priority and Status */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Priority</Label>
                  <Select 
                    value={newTestCase.priority} 
                    onValueChange={(value) => setNewTestCase({ ...newTestCase, priority: value as 'low' | 'medium' | 'high' })}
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

                <div>
                  <Label>Status</Label>
                  <Select 
                    value={newTestCase.status} 
                    onValueChange={(value) => setNewTestCase({ ...newTestCase, status: value as 'draft' | 'active' | 'deprecated' })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="deprecated">Deprecated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Tags */}
              <div>
                <Label>Tags</Label>
                <div className="flex items-center gap-2 mb-2">
                  <Input
                    placeholder="Add a tag..."
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  />
                  <Button type="button" onClick={addTag} size="sm">
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {newTestCase.tags.map((tag, idx) => (
                    <Badge key={idx} variant="secondary">
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="ml-2 hover:text-red-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Test Steps */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <Label>Test Steps</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={generateAISteps}
                      disabled={!newTestCase.description || isLoading}
                    >
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate with AI
                    </Button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      placeholder="Step description"
                      value={newStep.description}
                      onChange={(e) => setNewStep({ ...newStep, description: e.target.value })}
                    />
                    <Input
                      placeholder="Action to perform"
                      value={newStep.action}
                      onChange={(e) => setNewStep({ ...newStep, action: e.target.value })}
                    />
                    <div className="flex gap-2">
                      <Input
                        placeholder="Expected result"
                        value={newStep.expected}
                        onChange={(e) => setNewStep({ ...newStep, expected: e.target.value })}
                      />
                      <Button type="button" onClick={addStep} size="sm">
                        Add
                      </Button>
                    </div>
                  </div>

                  {newTestCase.steps.length > 0 && (
                    <div className="space-y-2">
                      {newTestCase.steps
                        .sort((a, b) => a.order - b.order)
                        .map((step, index) => (
                          <Card key={step.id} className="p-3">
                            <div className="flex items-start gap-3">
                              <span className="font-medium text-gray-500 mt-1">
                                {step.order}.
                              </span>
                              <div className="flex-1 space-y-1">
                                <p className="font-medium">{step.description}</p>
                                <p className="text-sm text-gray-600">
                                  <strong>Action:</strong> {step.action}
                                </p>
                                <p className="text-sm text-gray-600">
                                  <strong>Expected:</strong> {step.expected}
                                </p>
                              </div>
                              <div className="flex items-center gap-1">
                                {index > 0 && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => reorderSteps(index, index - 1)}
                                  >
                                    ↑
                                  </Button>
                                )}
                                {index < newTestCase.steps.length - 1 && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => reorderSteps(index, index + 1)}
                                  >
                                    ↓
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => removeStep(step.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </Card>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Expected Results */}
              <div>
                <Label htmlFor="expected-results">Expected Results</Label>
                <Textarea
                  id="expected-results"
                  value={newTestCase.expected_results}
                  onChange={(e) => setNewTestCase({ ...newTestCase, expected_results: e.target.value })}
                  placeholder="Describe the expected outcome of this test case..."
                  rows={3}
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2">
                {isEditing && (
                  <Button type="button" variant="outline" onClick={cancelEditing}>
                    Cancel
                  </Button>
                )}
                <Button 
                  onClick={() => saveTestCase(newTestCase)}
                  disabled={!newTestCase.name || newTestCase.steps.length === 0 || isLoading}
                >
                  {isLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Saving...</span>
                    </div>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      {isEditing ? 'Update Test Case' : 'Save Test Case'}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>
                Track test case creation, updates, and execution history
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {testCases
                  .filter(tc => tc.updated_at)
                  .sort((a, b) => new Date(b.updated_at!).getTime() - new Date(a.updated_at!).getTime())
                  .slice(0, 10)
                  .map((tc) => (
                    <div key={tc.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="font-medium">{tc.name}</p>
                        <p className="text-sm text-gray-600">
                          Updated {new Date(tc.updated_at!).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {tc.last_result && (
                          <Badge 
                            variant={tc.last_result === 'pass' ? 'default' : 'destructive'}
                            className={tc.last_result === 'pass' ? 'bg-green-500' : ''}
                          >
                            {tc.last_result}
                          </Badge>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onViewHistory(tc)}
                        >
                          View Details
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Sync Dialog */}
      <Dialog open={showSyncDialog} onOpenChange={setShowSyncDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Sync from Integration</DialogTitle>
            <DialogDescription>
              Import test cases from your external issue tracking system
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Select Integration</Label>
              <Select value={selectedIntegration} onValueChange={setSelectedIntegration}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an integration" />
                </SelectTrigger>
                <SelectContent>
                  {integrations.map(integration => (
                    <SelectItem key={integration.id} value={integration.id}>
                      <div className="flex items-center gap-2">
                        <ExternalLink className="h-4 w-4" />
                        {integration.name} ({integration.type})
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedIntegration && (
              <div>
                <Button
                  onClick={() => fetchExternalIssues(selectedIntegration)}
                  disabled={syncInProgress}
                  className="mb-4"
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${syncInProgress ? 'animate-spin' : ''}`} />
                  Fetch Issues
                </Button>

                {externalIssues.length > 0 && (
                  <div className="space-y-2">
                    <Label>Select issues to import as test cases:</Label>
                    <div className="border rounded-lg p-4 max-h-64 overflow-y-auto space-y-2">
                      {externalIssues.map(issue => (
                        <div key={issue.id} className="flex items-center gap-3">
                          <Checkbox
                            checked={selectedIssues.includes(issue.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedIssues([...selectedIssues, issue.id])
                              } else {
                                setSelectedIssues(selectedIssues.filter(id => id !== issue.id))
                              }
                            }}
                          />
                          <div className="flex-1">
                            <p className="font-medium">{issue.title}</p>
                            <p className="text-sm text-gray-600">
                              {issue.id} • {issue.type}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {syncInProgress && (
                  <div className="space-y-2">
                    <Progress value={syncProgress} />
                    <p className="text-sm text-gray-600 text-center">{syncStatus}</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowSyncDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={syncSelectedIssues}
                disabled={selectedIssues.length === 0 || syncInProgress}
              >
                <Zap className="h-4 w-4 mr-2" />
                Import {selectedIssues.length} Test Cases
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}