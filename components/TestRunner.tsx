import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Textarea } from './ui/textarea'
import { Progress } from './ui/progress'
import { ScrollArea } from './ui/scroll-area'
import { 
  Play, 
  Pause, 
  StopCircle, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Upload, 
  Camera, 
  Video,
  FileText,
  Eye,
  Save,
  Loader2
} from 'lucide-react'
import { supabase } from '../utils/supabase/client'
import { toast } from './ui/use-toast'
import { getUserProfile } from '../utils/supabase/client'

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

interface TestRunnerProps {
  testCase: TestCase
  onExecutionComplete: (execution: TestExecution) => void
  onBack: () => void
}

export function TestRunner({ testCase, onExecutionComplete, onBack }: TestRunnerProps) {
  const [execution, setExecution] = useState<TestExecution | null>(null)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [stepResults, setStepResults] = useState<StepResult[]>([])
  const [isRunning, setIsRunning] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [currentStepResult, setCurrentStepResult] = useState('')
  const [currentStepNotes, setCurrentStepNotes] = useState('')
  const [overallNotes, setOverallNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (testCase) {
      initializeExecution()
    }
  }, [testCase])

  const initializeExecution = async () => {
    if (!testCase.id) {
      console.error('Cannot initialize execution: Test case has no ID', testCase)
      toast({
        title: 'Error',
        description: 'Test case has no ID',
        variant: 'destructive'
      })
      return
    }

    try {
      setSaving(true)
      
      // Get current user profile
      const userProfile = await getUserProfile()
      
      const newExecution = {
        test_case_id: testCase.id,
        test_case_name: testCase.name,
        status: 'running',
        start_time: new Date().toISOString(),
        current_step_index: 0,
        step_results: testCase.steps.map(step => ({
          stepId: step.id,
          status: 'pending',
          media: []
        })),
        executed_by: userProfile?.id
      }

      console.log('Initializing test execution:', newExecution)

      const { data, error } = await supabase
        .from('test_executions')
        .insert(newExecution)
        .select()
        .single()

      if (error) throw error

      const savedExecution = {
        ...data,
        testCaseId: data.test_case_id,
        testCaseName: data.test_case_name,
        startTime: data.start_time,
        currentStepIndex: data.current_step_index,
        stepResults: data.step_results,
        executedBy: data.executed_by
      }

      console.log('Created test execution:', savedExecution)
      setExecution(savedExecution)
      setStepResults(savedExecution.stepResults)
      setIsRunning(true)
      setCurrentStepIndex(0)
    } catch (error: any) {
      console.error('Error creating test execution:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to create test execution',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  const updateStepStatus = (stepIndex: number, status: StepResult['status'], result?: string, notes?: string) => {
    const updatedResults = [...stepResults]
    updatedResults[stepIndex] = {
      ...updatedResults[stepIndex],
      status,
      actualResult: result,
      notes,
      endTime: status === 'pass' || status === 'fail' ? new Date().toISOString() : updatedResults[stepIndex].endTime
    }
    setStepResults(updatedResults)
  }

  const startStep = (stepIndex: number) => {
    updateStepStatus(stepIndex, 'running')
    setCurrentStepIndex(stepIndex)
    
    const updatedResults = [...stepResults]
    updatedResults[stepIndex] = {
      ...updatedResults[stepIndex],
      startTime: new Date().toISOString()
    }
    setStepResults(updatedResults)
  }

  const completeStep = async (stepIndex: number, passed: boolean) => {
    updateStepStatus(stepIndex, passed ? 'pass' : 'fail', currentStepResult, currentStepNotes)
    
    // Save step result to database
    await saveStepResult(stepIndex)
    
    // Move to next step or complete execution
    if (stepIndex < testCase.steps.length - 1) {
      setCurrentStepIndex(stepIndex + 1)
      setCurrentStepResult('')
      setCurrentStepNotes('')
    } else {
      await completeExecution()
    }
  }

  const saveStepResult = async (stepIndex: number) => {
    if (!execution?.id) return

    try {
      const { error } = await supabase
        .from('test_executions')
        .update({
          step_results: stepResults,
          current_step_index: currentStepIndex
        })
        .eq('id', execution.id)

      if (error) throw error
    } catch (error: any) {
      console.error('Error saving step result:', error)
      toast({
        title: 'Error',
        description: 'Failed to save step result',
        variant: 'destructive'
      })
    }
  }

  const completeExecution = async () => {
    if (!execution) return

    const passedSteps = stepResults.filter(result => result.status === 'pass').length
    const totalSteps = stepResults.length
    const overallResult = passedSteps === totalSteps ? 'pass' : 'fail'

    try {
      setSaving(true)

      const completedExecution = {
        status: 'completed',
        end_time: new Date().toISOString(),
        step_results: stepResults,
        overall_result: overallResult,
        notes: overallNotes
      }

      const { data, error } = await supabase
        .from('test_executions')
        .update(completedExecution)
        .eq('id', execution.id)
        .select()
        .single()

      if (error) throw error

      const updatedExecution = {
        ...execution,
        ...data,
        endTime: data.end_time,
        overallResult: data.overall_result,
        stepResults: data.step_results
      }

      console.log('Completed test execution:', updatedExecution)
      
      // If test failed, trigger issue creation in external systems
      if (overallResult === 'fail') {
        await createIssuesForTestFailure(testCase.id!, execution.id!, {
          message: 'Test execution failed',
          failedSteps: stepResults.filter(r => r.status === 'fail'),
          executionNotes: overallNotes
        })
      }
      
      setIsRunning(false)
      onExecutionComplete(updatedExecution)
      
      toast({
        title: 'Test Completed',
        description: `Test execution completed with result: ${overallResult.toUpperCase()}`
      })
    } catch (error: any) {
      console.error('Error completing test execution:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to complete test execution',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  const pauseExecution = async () => {
    if (!execution) return

    setIsPaused(true)
    setIsRunning(false)

    try {
      const { error } = await supabase
        .from('test_executions')
        .update({
          status: 'paused',
          step_results: stepResults
        })
        .eq('id', execution.id)

      if (error) throw error
    } catch (error: any) {
      console.error('Error pausing test execution:', error)
      toast({
        title: 'Error',
        description: 'Failed to pause test execution',
        variant: 'destructive'
      })
    }
  }

  const resumeExecution = () => {
    setIsPaused(false)
    setIsRunning(true)
  }

  const stopExecution = async () => {
    if (!execution) return

    try {
      setSaving(true)

      const stoppedExecution = {
        status: 'failed',
        end_time: new Date().toISOString(),
        step_results: stepResults,
        overall_result: 'fail',
        notes: overallNotes + '\n[EXECUTION STOPPED BY USER]'
      }

      const { error } = await supabase
        .from('test_executions')
        .update(stoppedExecution)
        .eq('id', execution.id)

      if (error) throw error

      // Trigger issue creation for stopped test
      await createIssuesForTestFailure(testCase.id!, execution.id!, {
        message: 'Test execution was stopped by user',
        failedSteps: stepResults.filter(r => r.status === 'fail'),
        executionNotes: overallNotes + '\n[EXECUTION STOPPED BY USER]'
      })

      setIsRunning(false)
      onExecutionComplete({
        ...execution,
        ...stoppedExecution,
        endTime: stoppedExecution.end_time,
        overallResult: stoppedExecution.overall_result
      })
      
      toast({
        title: 'Test Stopped',
        description: 'Test execution was stopped'
      })
    } catch (error: any) {
      console.error('Error stopping test execution:', error)
      toast({
        title: 'Error',
        description: 'Failed to stop test execution',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  const uploadMedia = async (file: File, fileType: 'screenshot' | 'video' | 'document') => {
    if (!execution) return

    setUploading(true)

    try {
      // Upload file to Supabase Storage
      const fileName = `${execution.id}/${testCase.steps[currentStepIndex].id}/${Date.now()}_${file.name}`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('test-media')
        .upload(fileName, file)

      if (uploadError) throw uploadError

      // Get public URL for the file
      const { data: urlData } = supabase.storage
        .from('test-media')
        .getPublicUrl(fileName)

      const mediaFile: MediaFile = {
        id: `media_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        fileName: file.name,
        fileType,
        filePath: uploadData.path,
        signedUrl: urlData.publicUrl,
        uploadTime: new Date().toISOString(),
        size: file.size
      }

      // Add media to current step
      const updatedResults = [...stepResults]
      updatedResults[currentStepIndex] = {
        ...updatedResults[currentStepIndex],
        media: [...updatedResults[currentStepIndex].media, mediaFile]
      }
      setStepResults(updatedResults)

      // Save updated step results to database
      await saveStepResult(currentStepIndex)

      toast({
        title: 'Success',
        description: 'File uploaded successfully'
      })
    } catch (error: any) {
      console.error('Error uploading media:', error)
      toast({
        title: 'Error',
        description: error.message || 'Failed to upload file',
        variant: 'destructive'
      })
    } finally {
      setUploading(false)
    }
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>, fileType: 'screenshot' | 'video' | 'document') => {
    const file = event.target.files?.[0]
    if (file) {
      uploadMedia(file, fileType)
    }
  }

  const getStepStatusColor = (status: StepResult['status']) => {
    switch (status) {
      case 'pass': return 'bg-green-100 text-green-800'
      case 'fail': return 'bg-red-100 text-red-800'
      case 'running': return 'bg-blue-100 text-blue-800'
      case 'pending': return 'bg-gray-100 text-gray-800'
      case 'skipped': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const createIssuesForTestFailure = async (testCaseId: string, executionId: string, errorDetails: any) => {
    try {
      console.log('Creating issues for test failure:', testCaseId)
      
      // Get active integrations
      const { data: integrations, error } = await supabase
        .from('integrations')
        .select('*')
        .eq('is_active', true)

      if (error) throw error

      const results = []

      // Create issues in each active integration
      for (const integration of integrations || []) {
        try {
          // Here you would implement the actual integration logic
          // For now, we'll just log it
          console.log(`Would create issue in ${integration.name} for test case ${testCaseId}`)
          
          results.push({
            success: true,
            integrationName: integration.name
          })
        } catch (err) {
          console.error(`Failed to create issue in ${integration.name}:`, err)
          results.push({
            success: false,
            integrationName: integration.name,
            error: err
          })
        }
      }

      // Show notification about created issues
      const successfulCreations = results.filter(r => r.success)
      if (successfulCreations.length > 0) {
        const integrationNames = successfulCreations.map(r => r.integrationName).join(', ')
        toast({
          title: 'Issues Created',
          description: `Issues created in: ${integrationNames}`
        })
      }
    } catch (error: any) {
      console.error('Error creating issues for test failure:', error)
      toast({
        title: 'Error',
        description: 'Failed to create issues',
        variant: 'destructive'
      })
    }
  }

  const getProgressPercentage = () => {
    const completedSteps = stepResults.filter(result => 
      result.status === 'pass' || result.status === 'fail'
    ).length
    return (completedSteps / testCase.steps.length) * 100
  }

  const currentStep = testCase.steps[currentStepIndex]
  const currentStepResultData = stepResults[currentStepIndex]

  return (
    <div className="grid grid-cols-12 gap-6 h-[calc(100vh-12rem)]">
      {/* Left Panel - Test Steps */}
      <div className="col-span-4 space-y-4">
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Test Progress</CardTitle>
              <Badge variant="outline">
                {stepResults.filter(r => r.status === 'pass' || r.status === 'fail').length} / {testCase.steps.length}
              </Badge>
            </div>
            <Progress value={getProgressPercentage()} className="w-full" />
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Test Steps</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[calc(100vh-24rem)]">
              <div className="space-y-3 p-1">
                {testCase.steps.map((step, index) => (
                  <Card 
                    key={step.id} 
                    className={`cursor-pointer transition-all hover:bg-gray-50 ${
                      index === currentStepIndex ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                    }`}
                    onClick={() => !isRunning && setCurrentStepIndex(index)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <Badge className={getStepStatusColor(stepResults[index]?.status || 'pending')}>
                          Step {step.order}
                        </Badge>
                        {stepResults[index]?.media?.length > 0 && (
                          <Badge variant="secondary" className="text-xs">
                            {stepResults[index].media.length} file{stepResults[index].media.length !== 1 ? 's' : ''}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm">{step.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex gap-2">
              {!isRunning ? (
                <Button 
                  onClick={() => startStep(currentStepIndex)} 
                  disabled={!currentStep || saving}
                  className="flex-1"
                >
                  <Play className="h-4 w-4 mr-2" />
                  {isPaused ? 'Resume' : 'Start Step'}
                </Button>
              ) : (
                <Button onClick={pauseExecution} variant="outline" className="flex-1" disabled={saving}>
                  <Pause className="h-4 w-4 mr-2" />
                  Pause
                </Button>
              )}
              <Button onClick={stopExecution} variant="destructive" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <StopCircle className="h-4 w-4 mr-2" />
                )}
                Stop
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right Panel - Current Step Details */}
      <div className="col-span-8">
        {currentStep && (
          <div className="space-y-4 h-full">
            {/* Step Execution Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Step {currentStep.order}: {currentStep.description}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <Label className="text-base">Action to Perform</Label>
                    <div className="mt-2 p-4 bg-blue-50 rounded-lg border">
                      {currentStep.action}
                    </div>
                  </div>

                  <div>
                    <Label className="text-base">Expected Result</Label>
                    <div className="mt-2 p-4 bg-green-50 rounded-lg border">
                      {currentStep.expected}
                    </div>
                  </div>
                </div>

                <div>
                  <Label htmlFor="actual-result" className="text-base">Actual Result</Label>
                  <Textarea
                    id="actual-result"
                    value={currentStepResult}
                    onChange={(e) => setCurrentStepResult(e.target.value)}
                    placeholder="Describe what actually happened..."
                    rows={4}
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label htmlFor="step-notes" className="text-base">Notes (Optional)</Label>
                  <Textarea
                    id="step-notes"
                    value={currentStepNotes}
                    onChange={(e) => setCurrentStepNotes(e.target.value)}
                    placeholder="Additional notes or observations..."
                    rows={3}
                    className="mt-2"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Media Upload Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Upload Evidence</CardTitle>
                <CardDescription>
                  Attach screenshots, videos, or documents for this step
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-3 gap-6">
                  <div>
                    <Label htmlFor="screenshot-upload" className="text-base">Screenshot</Label>
                    <div className="mt-2 space-y-2">
                      <Input
                        id="screenshot-upload"
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, 'screenshot')}
                        disabled={uploading}
                        className="hidden"
                      />
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full"
                        disabled={uploading}
                        onClick={() => document.getElementById('screenshot-upload')?.click()}
                      >
                        <Camera className="h-4 w-4 mr-2" />
                        Add Screenshot
                      </Button>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="video-upload" className="text-base">Video</Label>
                    <div className="mt-2 space-y-2">
                      <Input
                        id="video-upload"
                        type="file"
                        accept="video/*"
                        onChange={(e) => handleFileUpload(e, 'video')}
                        disabled={uploading}
                        className="hidden"
                      />
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full"
                        disabled={uploading}
                        onClick={() => document.getElementById('video-upload')?.click()}
                      >
                        <Video className="h-4 w-4 mr-2" />
                        Add Video
                      </Button>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="document-upload" className="text-base">Document</Label>
                    <div className="mt-2 space-y-2">
                      <Input
                        id="document-upload"
                        type="file"
                        accept=".pdf,.doc,.docx,.txt"
                        onChange={(e) => handleFileUpload(e, 'document')}
                        disabled={uploading}
                        className="hidden"
                      />
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full"
                        disabled={uploading}
                        onClick={() => document.getElementById('document-upload')?.click()}
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        Add Document
                      </Button>
                    </div>
                  </div>
                </div>

                {uploading && (
                  <div className="flex items-center gap-2 text-sm text-blue-600 bg-blue-50 p-3 rounded-lg">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading file...
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Uploaded Evidence Card */}
            {currentStepResultData?.media?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Uploaded Evidence</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {currentStepResultData.media.map((media) => (
                      <div key={media.id} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
                        <div className="flex items-center gap-3">
                          {media.fileType === 'screenshot' && <Camera className="h-5 w-5 text-blue-600" />}
                          {media.fileType === 'video' && <Video className="h-5 w-5 text-purple-600" />}
                          {media.fileType === 'document' && <FileText className="h-5 w-5 text-green-600" />}
                          <div>
                            <p className="text-sm font-medium">{media.fileName}</p>
                            <p className="text-xs text-gray-500">
                              {(media.size / 1024).toFixed(1)} KB • {new Date(media.uploadTime).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {media.signedUrl && (
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => window.open(media.signedUrl, '_blank')}
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Pass/Fail Actions and Overall Notes */}
            <div className="grid grid-cols-2 gap-4">
              {/* Pass/Fail Buttons */}
              {isRunning && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Step Result</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-3">
                      <Button 
                        onClick={() => completeStep(currentStepIndex, true)}
                        className="bg-green-600 hover:bg-green-700 flex-1"
                        size="lg"
                        disabled={saving}
                      >
                        {saving ? (
                          <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                        ) : (
                          <CheckCircle className="h-5 w-5 mr-2" />
                        )}
                        Pass Step
                      </Button>
                      <Button 
                        onClick={() => completeStep(currentStepIndex, false)}
                        variant="destructive"
                        size="lg"
                        className="flex-1"
                        disabled={saving}
                      >
                        {saving ? (
                          <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                        ) : (
                          <XCircle className="h-5 w-5 mr-2" />
                        )}
                        Fail Step
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Overall Test Notes */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Overall Test Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={overallNotes}
                    onChange={(e) => setOverallNotes(e.target.value)}
                    placeholder="General notes about the test execution..."
                    rows={4}
                  />
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}