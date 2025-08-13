import React, { useState, useEffect } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs'
import { SchemaManager } from './components/SchemaManager'
import { DataSetCreator } from './components/DataSetCreator'
import { TestCaseManager } from './components/TestCaseManager'
import { TestRunner } from './components/TestRunner'
import { TestExecutionHistory } from './components/TestExecutionHistory'
import { EntityManager } from './components/EntityManager'
import { PortalDetail } from './components/PortalDetail'
import { CSVImportView } from './components/CSVImportView'
import { IntegrationsManager } from './components/IntegrationsManager'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card'
import { Button } from './components/ui/button'
import { ArrowLeft, LogOut, User } from 'lucide-react'
import { supabase, getUserProfile } from './utils/supabase/client'
import { toast } from './components/ui/use-toast'

interface TestCase {
  id?: string
  name: string
  description: string
  dataSetId?: string
  steps: TestStep[]
  expectedResults: string
  priority: 'low' | 'medium' | 'high'
  category: string
  tags: string[]
  status: 'draft' | 'active' | 'deprecated'
  lastRun?: string
  lastResult?: 'pass' | 'fail' | 'pending'
}

interface TestStep {
  id: string
  description: string
  action: string
  expected: string
  order: number
}

interface Portal {
  id?: string
  name: string
  description: string
  environments: Environment[]
}

interface Environment {
  id: string
  name: string
  url: string
  loginInstructions: string
}

type ViewType = 'main' | 'test-runner' | 'test-history' | 'portal-detail' | 'csv-import'

export default function App() {
  const [selectedSchema, setSelectedSchema] = useState<any>(null)
  const [currentView, setCurrentView] = useState<ViewType>('main')
  const [currentTestCase, setCurrentTestCase] = useState<TestCase | null>(null)
  const [selectedPortal, setSelectedPortal] = useState<Portal | null>(null)
  const [user, setUser] = useState<any>(null)
  const [userProfile, setUserProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkUser()
    
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN') {
        checkUser()
      } else if (event === 'SIGNED_OUT') {
        setUser(null)
        setUserProfile(null)
      }
    })

    return () => {
      authListener?.subscription.unsubscribe()
    }
  }, [])

  const checkUser = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)
      
      if (user) {
        const profile = await getUserProfile()
        setUserProfile(profile)
      }
    } catch (error) {
      console.error('Error checking user:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      window.location.reload()
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to sign out',
        variant: 'destructive'
      })
    }
  }

  const handleRunTest = (testCase: TestCase) => {
    if (!testCase.id) {
      console.error('Cannot run test: Test case has no ID', testCase)
      alert('This test case cannot be run because it has no ID. Please refresh the page and try again.')
      return
    }
    console.log('Running test case:', testCase)
    setCurrentTestCase(testCase)
    setCurrentView('test-runner')
  }

  const handleViewHistory = (testCase: TestCase) => {
    if (!testCase.id) {
      console.error('Cannot view history: Test case has no ID', testCase)
      alert('Cannot view execution history for this test case because it has no ID. Please refresh the page and try again.')
      return
    }
    console.log('Viewing history for test case:', testCase)
    setCurrentTestCase(testCase)
    setCurrentView('test-history')
  }

  const handlePortalClick = (portal: Portal) => {
    setSelectedPortal(portal)
    setCurrentView('portal-detail')
  }

  const handleImportCSV = () => {
    setCurrentView('csv-import')
  }

  const handleTestExecutionComplete = (execution: any) => {
    // Navigate back to main view after test completion
    setCurrentView('main')
    setCurrentTestCase(null)
  }

  const handleBackToMain = () => {
    setCurrentView('main')
    setCurrentTestCase(null)
    setSelectedPortal(null)
  }

  const handleImportComplete = () => {
    // Navigate back to main view after import completion
    setCurrentView('main')
  }

  // CSV Import View
  if (currentView === 'csv-import') {
    return (
      <CSVImportView
        onBack={handleBackToMain}
        onImportComplete={handleImportComplete}
      />
    )
  }

  // Test Runner View
  if (currentView === 'test-runner' && currentTestCase) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-[1400px] mx-auto p-6">
          <div className="mb-6">
            <Button 
              onClick={handleBackToMain} 
              variant="outline" 
              className="mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Test Cases
            </Button>
            <div>
              <h1>Test Execution</h1>
              <p className="text-gray-600">Running: {currentTestCase.name}</p>
            </div>
          </div>
          
          <TestRunner
            testCase={currentTestCase}
            onExecutionComplete={handleTestExecutionComplete}
            onBack={handleBackToMain}
          />
        </div>
      </div>
    )
  }

  // Test History View
  if (currentView === 'test-history' && currentTestCase) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-[1400px] mx-auto p-6">
          <div className="mb-6">
            <Button 
              onClick={handleBackToMain} 
              variant="outline" 
              className="mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Test Cases
            </Button>
            <div>
              <h1>Test Execution History</h1>
              <p className="text-gray-600">History for: {currentTestCase.name}</p>
            </div>
          </div>
          
          <TestExecutionHistory
            testCaseId={currentTestCase.id!}
            testCaseName={currentTestCase.name}
            testSteps={currentTestCase.steps}
            onBack={handleBackToMain}
          />
        </div>
      </div>
    )
  }

  // Portal Detail View
  if (currentView === 'portal-detail' && selectedPortal) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-[1600px] mx-auto p-6">
          <div className="mb-6">
            <Button 
              onClick={handleBackToMain} 
              variant="outline" 
              className="mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to QA Entities
            </Button>
            <div>
              <h1>Portal: {selectedPortal.name}</h1>
              <p className="text-gray-600">{selectedPortal.description}</p>
            </div>
          </div>
          
          <PortalDetail
            portal={selectedPortal}
            onBack={handleBackToMain}
            onRunTest={handleRunTest}
            onViewHistory={handleViewHistory}
          />
        </div>
      </div>
    )
  }

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  // Show auth screen if not logged in
  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Sign In Required</CardTitle>
            <CardDescription>
              Please sign in to access the Quality Assurance Module
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => window.location.href = '/login'}
              className="w-full"
            >
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Main QA Module View
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-[1600px] mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1>Quality Assurance Module</h1>
            <p className="text-gray-600">Manage schemas, create dynamic data sets, and handle test cases</p>
          </div>
          <div className="flex items-center gap-4">
            {userProfile && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <User className="h-4 w-4" />
                <span>{userProfile.full_name || user.email}</span>
                {userProfile.role && (
                  <Badge variant="outline">{userProfile.role}</Badge>
                )}
              </div>
            )}
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>

        {selectedSchema && (
          <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-blue-900">Selected Schema: {selectedSchema.name}</h3>
                <p className="text-sm text-blue-700">{selectedSchema.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-blue-600">{selectedSchema.entities?.length || 0} entities</span>
                <button 
                  onClick={() => setSelectedSchema(null)}
                  className="text-blue-600 hover:text-blue-800 text-sm underline"
                >
                  Clear Selection
                </button>
              </div>
            </div>
          </div>
        )}

        <Tabs defaultValue="schemas" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="schemas">Schema Management</TabsTrigger>
            <TabsTrigger value="datasets" className={selectedSchema ? "relative" : ""}>
              Data Set Creator
              {selectedSchema && (
                <span className="absolute -top-1 -right-1 h-2 w-2 bg-blue-500 rounded-full"></span>
              )}
            </TabsTrigger>
            <TabsTrigger value="testcases">Test Cases</TabsTrigger>
            <TabsTrigger value="entities">QA Entities</TabsTrigger>
            <TabsTrigger value="integrations">Integrations</TabsTrigger>
          </TabsList>

          <TabsContent value="schemas">
            <Card>
              <CardHeader>
                <CardTitle>Database Schema Management</CardTitle>
                <CardDescription>
                  Define and manage database entities and their relationships
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SchemaManager onSchemaSelect={setSelectedSchema} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="datasets">
            <Card>
              <CardHeader>
                <CardTitle>Dynamic Data Set Creator</CardTitle>
                <CardDescription>
                  Create test data sets following domain relationships (1:N, M:M, 1:1)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DataSetCreator selectedSchema={selectedSchema} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="testcases">
            <Card>
              <CardHeader>
                <CardTitle>Test Case Management</CardTitle>
                <CardDescription>
                  Manage test cases and associate them with data sets
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TestCaseManager 
                  onRunTest={handleRunTest}
                  onViewHistory={handleViewHistory}
                  onImportCSV={handleImportCSV}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="entities">
            <Card>
              <CardHeader>
                <CardTitle>QA Entities Management</CardTitle>
                <CardDescription>
                  Manage Portals, Routes, Features, Tests, Dependencies, and Test Status
                </CardDescription>
              </CardHeader>
              <CardContent>
                <EntityManager onPortalClick={handlePortalClick} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="integrations">
            <Card>
              <CardHeader>
                <CardTitle>External Integrations</CardTitle>
                <CardDescription>
                  Configure integrations with external systems like Jira, ClickUp, and AI services
                </CardDescription>
              </CardHeader>
              <CardContent>
                <IntegrationsManager />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}