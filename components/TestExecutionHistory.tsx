import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { ScrollArea } from './ui/scroll-area'
import { 
  Clock, 
  CheckCircle, 
  XCircle, 
  Play, 
  Pause, 
  StopCircle,
  Calendar,
  User,
  FileText,
  Camera,
  Video,
  Eye,
  Download,
  History,
  Activity,
  RefreshCw
} from 'lucide-react'
import { projectId, publicAnonKey } from '../utils/supabase/info'

interface TestExecution {
  id?: string
  testCaseId: string
  testCaseName: string
  status: 'running' | 'completed' | 'failed' | 'paused'
  startTime: string
  endTime?: string
  currentStepIndex: number
  stepResults: StepResult[]
  overallResult?: 'pass' | 'fail'
  notes?: string
  executedBy?: string
}

interface StepResult {
  stepId: string
  status: 'pending' | 'running' | 'pass' | 'fail' | 'skipped'
  startTime?: string
  endTime?: string
  actualResult?: string
  notes?: string
  media: MediaFile[]
}

interface MediaFile {
  id: string
  fileName: string
  fileType: 'screenshot' | 'video' | 'document'
  filePath: string
  signedUrl?: string
  uploadTime: string
  size: number
}

interface TestStep {
  id: string
  description: string
  action: string
  expected: string
  order: number
}

interface TestExecutionHistoryProps {
  testCaseId: string
  testCaseName: string
  testSteps: TestStep[]
  onBack: () => void
}

export function TestExecutionHistory({ 
  testCaseId, 
  testCaseName, 
  testSteps, 
  onBack 
}: TestExecutionHistoryProps) {
  const [executions, setExecutions] = useState<TestExecution[]>([])
  const [selectedExecution, setSelectedExecution] = useState<TestExecution | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchExecutions()
  }, [testCaseId])

  const fetchExecutions = async () => {
    setLoading(true)
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/test-executions/testcase/${testCaseId}`,
        {
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`,
            'Content-Type': 'application/json'
          }
        }
      )

      if (response.ok) {
        const data = await response.json()
        console.log('Fetched test executions:', data)
        setExecutions(data)
        if (data.length > 0 && !selectedExecution) {
          setSelectedExecution(data[0]) // Auto-select most recent execution
        }
      } else {
        const errorText = await response.text()
        console.error('Failed to fetch test executions:', response.status, errorText)
      }
    } catch (error) {
      console.error('Error fetching test executions:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800'
      case 'failed': return 'bg-red-100 text-red-800'
      case 'running': return 'bg-blue-100 text-blue-800'
      case 'paused': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getResultColor = (result?: string) => {
    switch (result) {
      case 'pass': return 'bg-green-100 text-green-800'
      case 'fail': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStepStatusIcon = (status: string) => {
    switch (status) {
      case 'pass': return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'fail': return <XCircle className="h-4 w-4 text-red-600" />
      case 'running': return <Play className="h-4 w-4 text-blue-600" />
      case 'pending': return <Clock className="h-4 w-4 text-gray-600" />
      case 'skipped': return <StopCircle className="h-4 w-4 text-yellow-600" />
      default: return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const formatDuration = (startTime: string, endTime?: string) => {
    const start = new Date(startTime)
    const end = endTime ? new Date(endTime) : new Date()
    const duration = end.getTime() - start.getTime()
    const minutes = Math.floor(duration / 60000)
    const seconds = Math.floor((duration % 60000) / 1000)
    return `${minutes}m ${seconds}s`
  }

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString()
  }

  const getExecutionStats = (execution: TestExecution) => {
    const passCount = execution.stepResults.filter(r => r.status === 'pass').length
    const failCount = execution.stepResults.filter(r => r.status === 'fail').length
    const totalSteps = execution.stepResults.length
    
    return { passCount, failCount, totalSteps }
  }

  const refreshMediaUrl = async (mediaFile: MediaFile) => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/media/${mediaFile.filePath}`,
        {
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`,
          }
        }
      )

      if (response.ok) {
        const data = await response.json()
        return data.signedUrl
      }
    } catch (error) {
      console.error('Error refreshing media URL:', error)
    }
    return null
  }

  const handleMediaView = async (mediaFile: MediaFile) => {
    let url = mediaFile.signedUrl
    
    // If URL is not available or might be expired, refresh it
    if (!url) {
      url = await refreshMediaUrl(mediaFile)
    }
    
    if (url) {
      window.open(url, '_blank')
    }
  }

  const getOverallStats = () => {
    const totalExecutions = executions.length
    const completedExecutions = executions.filter(e => e.status === 'completed').length
    const passedExecutions = executions.filter(e => e.overallResult === 'pass').length
    const failedExecutions = executions.filter(e => e.overallResult === 'fail').length
    const passRate = totalExecutions > 0 ? Math.round((passedExecutions / totalExecutions) * 100) : 0

    return { totalExecutions, completedExecutions, passedExecutions, failedExecutions, passRate }
  }

  const overallStats = getOverallStats()

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-blue-600" />
              <div>
                <p className="text-sm font-medium">Total Runs</p>
                <p className="text-2xl font-bold">{overallStats.totalExecutions}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <div>
                <p className="text-sm font-medium">Passed</p>
                <p className="text-2xl font-bold">{overallStats.passedExecutions}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600" />
              <div>
                <p className="text-sm font-medium">Failed</p>
                <p className="text-2xl font-bold">{overallStats.failedExecutions}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-purple-600" />
              <div>
                <p className="text-sm font-medium">Pass Rate</p>
                <p className="text-2xl font-bold">{overallStats.passRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-gray-600" />
              <div>
                <Button onClick={fetchExecutions} size="sm" variant="outline" disabled={loading}>
                  {loading ? 'Loading...' : 'Refresh'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-6 h-[calc(100vh-20rem)]">
        {/* Left Panel - Execution List */}
        <div className="col-span-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Execution History</CardTitle>
                <Badge variant="outline">{executions.length} runs</Badge>
              </div>
            </CardHeader>
          </Card>

          <Card>
            <CardContent className="p-0">
              <ScrollArea className="h-[calc(100vh-28rem)]">
                {loading ? (
                  <div className="flex items-center justify-center p-8">
                    <div className="text-center">
                      <Clock className="h-8 w-8 animate-spin mx-auto mb-2" />
                      <p className="text-sm text-gray-600">Loading executions...</p>
                    </div>
                  </div>
                ) : executions.length === 0 ? (
                  <div className="flex items-center justify-center p-8">
                    <div className="text-center">
                      <Activity className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm text-gray-600">No executions found</p>
                      <p className="text-xs text-gray-500">Run this test case to see execution history</p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 space-y-3 m-1">
                    {executions.map((execution) => {
                      const stats = getExecutionStats(execution)
                      return (
                        <Card 
                          key={execution.id} 
                          className={`cursor-pointer transition-all hover:bg-gray-50 ${
                            selectedExecution?.id === execution.id ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                          }`}
                          onClick={() => setSelectedExecution(execution)}
                        >
                          <CardContent className="p-4">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <Badge className={getStatusColor(execution.status)}>
                                  {execution.status}
                                </Badge>
                                {execution.overallResult && (
                                  <Badge className={getResultColor(execution.overallResult)}>
                                    {execution.overallResult}
                                  </Badge>
                                )}
                              </div>
                              
                              <div className="text-sm space-y-1">
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-3 w-3" />
                                  {formatDateTime(execution.startTime)}
                                </div>
                                
                                <div className="flex items-center gap-2">
                                  <Clock className="h-3 w-3" />
                                  {formatDuration(execution.startTime, execution.endTime)}
                                </div>
                                
                                <div className="text-xs text-gray-600">
                                  Steps: {stats.passCount} passed, {stats.failCount} failed
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Right Panel - Execution Details */}
        <div className="col-span-8">
          {selectedExecution ? (
            <Tabs defaultValue="overview" className="h-full">
              <TabsList className="mb-4">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="steps">Step Details</TabsTrigger>
                <TabsTrigger value="media">Media Evidence</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Execution Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <h5 className="text-sm font-medium mb-2">Status</h5>
                        <Badge className={getStatusColor(selectedExecution.status)}>
                          {selectedExecution.status}
                        </Badge>
                      </div>
                      
                      {selectedExecution.overallResult && (
                        <div>
                          <h5 className="text-sm font-medium mb-2">Result</h5>
                          <Badge className={getResultColor(selectedExecution.overallResult)}>
                            {selectedExecution.overallResult}
                          </Badge>
                        </div>
                      )}

                      <div>
                        <h5 className="text-sm font-medium mb-2">Duration</h5>
                        <p className="text-sm text-gray-600">
                          {formatDuration(selectedExecution.startTime, selectedExecution.endTime)}
                        </p>
                      </div>

                      <div>
                        <h5 className="text-sm font-medium mb-2">Steps Progress</h5>
                        <p className="text-sm text-gray-600">
                          {getExecutionStats(selectedExecution).passCount} / {getExecutionStats(selectedExecution).totalSteps} passed
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <h5 className="text-sm font-medium mb-2">Start Time</h5>
                        <p className="text-sm text-gray-600">
                          {formatDateTime(selectedExecution.startTime)}
                        </p>
                      </div>
                      
                      {selectedExecution.endTime && (
                        <div>
                          <h5 className="text-sm font-medium mb-2">End Time</h5>
                          <p className="text-sm text-gray-600">
                            {formatDateTime(selectedExecution.endTime)}
                          </p>
                        </div>
                      )}
                    </div>

                    {selectedExecution.notes && (
                      <div>
                        <h5 className="text-sm font-medium mb-2">Notes</h5>
                        <div className="p-4 bg-gray-50 rounded-lg border text-sm">
                          {selectedExecution.notes}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Step Results Summary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {selectedExecution.stepResults.map((result, index) => {
                        const step = testSteps.find(s => s.id === result.stepId)
                        return (
                          <div key={result.stepId} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
                            <div className="flex items-center gap-3">
                              {getStepStatusIcon(result.status)}
                              <div>
                                <p className="text-sm font-medium">
                                  Step {step?.order || index + 1}: {step?.description || 'Unknown Step'}
                                </p>
                                {result.startTime && (
                                  <p className="text-xs text-gray-500">
                                    Duration: {formatDuration(result.startTime, result.endTime)}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {result.media.length > 0 && (
                                <Badge variant="secondary" className="text-xs">
                                  {result.media.length} file{result.media.length !== 1 ? 's' : ''}
                                </Badge>
                              )}
                              <Badge className={getStepStatusColor(result.status)}>
                                {result.status}
                              </Badge>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="steps" className="space-y-4">
                <ScrollArea className="h-[calc(100vh-18rem)]">
                  <div className="space-y-4">
                    {selectedExecution.stepResults.map((result, index) => {
                      const step = testSteps.find(s => s.id === result.stepId)
                      return (
                        <Card key={result.stepId}>
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-base">
                                Step {step?.order || index + 1}: {step?.description}
                              </CardTitle>
                              <Badge className={getStepStatusColor(result.status)}>
                                {result.status}
                              </Badge>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            {step && (
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <h6 className="text-sm font-medium mb-2">Expected Action</h6>
                                  <p className="text-sm text-gray-600 p-3 bg-blue-50 rounded-lg">
                                    {step.action}
                                  </p>
                                </div>
                                
                                <div>
                                  <h6 className="text-sm font-medium mb-2">Expected Result</h6>
                                  <p className="text-sm text-gray-600 p-3 bg-green-50 rounded-lg">
                                    {step.expected}
                                  </p>
                                </div>
                              </div>
                            )}

                            {result.actualResult && (
                              <div>
                                <h6 className="text-sm font-medium mb-2">Actual Result</h6>
                                <p className="text-sm text-gray-600 p-3 bg-gray-50 rounded-lg">
                                  {result.actualResult}
                                </p>
                              </div>
                            )}

                            {result.notes && (
                              <div>
                                <h6 className="text-sm font-medium mb-2">Notes</h6>
                                <p className="text-sm text-gray-600 p-3 bg-yellow-50 rounded-lg">
                                  {result.notes}
                                </p>
                              </div>
                            )}

                            {result.startTime && (
                              <div className="text-xs text-gray-500 pt-2 border-t">
                                Duration: {formatDuration(result.startTime, result.endTime)}
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="media" className="space-y-4">
                <ScrollArea className="h-[calc(100vh-18rem)]">
                  <div className="space-y-4">
                    {selectedExecution.stepResults.map((result, index) => {
                      const step = testSteps.find(s => s.id === result.stepId)
                      if (result.media.length === 0) return null
                      
                      return (
                        <Card key={result.stepId}>
                          <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                              Step {step?.order || index + 1}: {step?.description}
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="grid grid-cols-2 gap-4">
                              {result.media.map((media) => (
                                <div key={media.id} className="flex items-center justify-between p-4 border rounded-lg bg-gray-50">
                                  <div className="flex items-center gap-3">
                                    {media.fileType === 'screenshot' && <Camera className="h-5 w-5 text-blue-600" />}
                                    {media.fileType === 'video' && <Video className="h-5 w-5 text-purple-600" />}
                                    {media.fileType === 'document' && <FileText className="h-5 w-5 text-green-600" />}
                                    
                                    <div>
                                      <p className="text-sm font-medium">{media.fileName}</p>
                                      <div className="flex items-center gap-2 text-xs text-gray-500">
                                        <span>{(media.size / 1024).toFixed(1)} KB</span>
                                        <span>•</span>
                                        <span>{formatDateTime(media.uploadTime)}</span>
                                      </div>
                                    </div>
                                  </div>
                                  
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    onClick={() => handleMediaView(media)}
                                  >
                                    <Eye className="h-3 w-3 mr-1" />
                                    View
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                    
                    {selectedExecution.stepResults.every(result => result.media.length === 0) && (
                      <div className="flex items-center justify-center p-12">
                        <div className="text-center">
                          <Camera className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                          <h4 className="text-lg font-medium mb-2">No Media Evidence</h4>
                          <p className="text-sm text-gray-600">No files were uploaded during this execution</p>
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <History className="h-16 w-16 mx-auto mb-6 text-gray-400" />
                <h4 className="text-xl font-medium mb-2">Select an Execution</h4>
                <p className="text-sm text-gray-600">
                  Choose an execution from the list to view detailed results
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )

  function getStepStatusColor(status: string) {
    switch (status) {
      case 'pass': return 'bg-green-100 text-green-800'
      case 'fail': return 'bg-red-100 text-red-800'
      case 'running': return 'bg-blue-100 text-blue-800'
      case 'pending': return 'bg-gray-100 text-gray-800'
      case 'skipped': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }
}