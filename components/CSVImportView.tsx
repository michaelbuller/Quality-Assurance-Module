import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Badge } from './ui/badge'
import { Textarea } from './ui/textarea'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'
import { ScrollArea } from './ui/scroll-area'
import { ArrowLeft, Upload, FileText, Eye, CheckCircle, AlertCircle, Download } from 'lucide-react'
import { Alert, AlertDescription } from './ui/alert'
import { projectId, publicAnonKey } from '../utils/supabase/info'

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
  // Hierarchical organization fields
  portalId?: string
  routeId?: string
  featureId?: string
  portalName?: string
  routeName?: string
  featureName?: string
}

interface TestStep {
  id: string
  description: string
  action: string
  expected: string
  order: number
}

interface ParsedCsvRow {
  [key: string]: string
}

interface CSVImportViewProps {
  onBack: () => void
  onImportComplete: () => void
}

export function CSVImportView({ onBack, onImportComplete }: CSVImportViewProps) {
  const [dataSets, setDataSets] = useState<any[]>([])
  const [portals, setPortals] = useState<any[]>([])
  const [routes, setRoutes] = useState<any[]>([])
  const [features, setFeatures] = useState<any[]>([])
  const [importing, setImporting] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [parsedCsvData, setParsedCsvData] = useState<ParsedCsvRow[]>([])
  const [csvHeaders, setCsvHeaders] = useState<string[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const [importStep, setImportStep] = useState<'upload' | 'preview' | 'manual'>('upload')
  const [csvData, setCsvData] = useState('')
  const [parseError, setParseError] = useState<string | null>(null)

  useEffect(() => {
    fetchPortals()
    fetchRoutes()
    fetchFeatures()
    fetchDataSets()
  }, [])

  const fetchDataSets = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/datasets`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
          'Content-Type': 'application/json'
        }
      })
      if (response.ok) {
        const data = await response.json()
        setDataSets(data)
      }
    } catch (error) {
      console.error('Error fetching datasets:', error)
    }
  }

  const fetchPortals = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/portals`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
          'Content-Type': 'application/json'
        }
      })
      if (response.ok) {
        const data = await response.json()
        setPortals(data)
      }
    } catch (error) {
      console.error('Error fetching portals:', error)
    }
  }

  const fetchRoutes = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/routes`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
          'Content-Type': 'application/json'
        }
      })
      if (response.ok) {
        const data = await response.json()
        setRoutes(data)
      }
    } catch (error) {
      console.error('Error fetching routes:', error)
    }
  }

  const fetchFeatures = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/features`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
          'Content-Type': 'application/json'
        }
      })
      if (response.ok) {
        const data = await response.json()
        setFeatures(data)
      }
    } catch (error) {
      console.error('Error fetching features:', error)
    }
  }

  // Advanced CSV parser that handles quoted values with newlines
  const parseCsvContent = (csvText: string): { headers: string[], rows: ParsedCsvRow[] } => {
    const lines = []
    let currentLine = ''
    let inQuotes = false
    let quoteChar = ''
    
    // Parse character by character to handle quotes properly
    for (let i = 0; i < csvText.length; i++) {
      const char = csvText[i]
      const nextChar = csvText[i + 1]
      
      if (!inQuotes && (char === '"' || char === "'")) {
        inQuotes = true
        quoteChar = char
        currentLine += char
      } else if (inQuotes && char === quoteChar) {
        // Check for escaped quotes (double quotes)
        if (nextChar === quoteChar) {
          currentLine += char + nextChar
          i++ // Skip next character
        } else {
          inQuotes = false
          quoteChar = ''
          currentLine += char
        }
      } else if (!inQuotes && (char === '\n' || char === '\r\n')) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim())
        }
        currentLine = ''
        // Skip \n if we just processed \r\n
        if (char === '\r' && nextChar === '\n') {
          i++
        }
      } else {
        currentLine += char
      }
    }
    
    // Add the last line if it exists
    if (currentLine.trim()) {
      lines.push(currentLine.trim())
    }

    if (lines.length < 2) {
      throw new Error('CSV file must have at least a header row and one data row')
    }

    // Parse each line into fields
    const parseLineIntoFields = (line: string): string[] => {
      const fields = []
      let currentField = ''
      let inQuotes = false
      let quoteChar = ''
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i]
        const nextChar = line[i + 1]
        
        if (!inQuotes && (char === '"' || char === "'")) {
          inQuotes = true
          quoteChar = char
          // Don't include the opening quote in the field value
        } else if (inQuotes && char === quoteChar) {
          // Check for escaped quotes
          if (nextChar === quoteChar) {
            currentField += char
            i++ // Skip next character
          } else {
            inQuotes = false
            quoteChar = ''
            // Don't include the closing quote in the field value
          }
        } else if (!inQuotes && char === ',') {
          fields.push(currentField.trim())
          currentField = ''
        } else {
          currentField += char
        }
      }
      
      // Add the last field
      fields.push(currentField.trim())
      return fields
    }

    const headers = parseLineIntoFields(lines[0]).map(h => h.replace(/^["']|["']$/g, ''))
    const rows: ParsedCsvRow[] = []
    
    for (let i = 1; i < lines.length; i++) {
      const values = parseLineIntoFields(lines[i])
      const row: ParsedCsvRow = {}
      
      headers.forEach((header, index) => {
        let value = values[index] || ''
        // Clean up the value - remove surrounding quotes but preserve internal content
        value = value.replace(/^["']|["']$/g, '')
        row[header] = value
      })
      
      rows.push(row)
    }
    
    return { headers, rows }
  }

  const parseCsvFile = (file: File): Promise<ParsedCsvRow[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (event) => {
        try {
          const csvText = event.target?.result as string
          const { headers, rows } = parseCsvContent(csvText)
          setCsvHeaders(headers)
          resolve(rows)
          setParseError(null)
        } catch (error) {
          setParseError(error.message)
          reject(error)
        }
      }
      reader.onerror = () => reject(new Error('Failed to read file'))
      reader.readAsText(file)
    })
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.name.toLowerCase().endsWith('.csv')) {
      alert('Please select a CSV file')
      return
    }

    setSelectedFile(file)
    try {
      const parsed = await parseCsvFile(file)
      setParsedCsvData(parsed)
      setImportStep('preview')
      setShowPreview(true)
    } catch (error) {
      console.error('Error parsing CSV:', error)
    }
  }

  const handleManualCsvParse = () => {
    if (!csvData.trim()) {
      alert('Please paste CSV data to parse')
      return
    }

    try {
      const { headers, rows } = parseCsvContent(csvData)
      setCsvHeaders(headers)
      setParsedCsvData(rows)
      setImportStep('preview')
      setShowPreview(true)
      setParseError(null)
    } catch (error) {
      setParseError(error.message)
      console.error('Error parsing CSV:', error)
    }
  }

  const resetImport = () => {
    setSelectedFile(null)
    setParsedCsvData([])
    setCsvHeaders([])
    setShowPreview(false)
    setImportStep('upload')
    setCsvData('')
    setParseError(null)
  }

  const generateUniqueId = () => {
    return `tc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  const saveTestCaseToServer = async (testCase: TestCase) => {
    const testCaseWithId = testCase.id ? testCase : { ...testCase, id: generateUniqueId() }
    
    const url = testCase.id 
      ? `https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/testcases/${testCase.id}`
      : `https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/testcases`
    
    const response = await fetch(url, {
      method: testCase.id ? 'PUT' : 'POST',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(testCaseWithId)
    })

    if (!response.ok) {
      throw new Error(`Failed to save test case: ${await response.text()}`)
    }
    
    return await response.json()
  }

  const importFromParsedData = async (data: ParsedCsvRow[]) => {
    setImporting(true)
    try {
      let successCount = 0
      let errorCount = 0
      const errors = []

      for (let i = 0; i < data.length; i++) {
        try {
          const testCaseData = data[i]
          
          // Find or create portal, route, feature if specified
          let portalId = '', routeId = '', featureId = ''
          let portalName = '', routeName = '', featureName = ''

          if (testCaseData['Portal Name']) {
            portalName = testCaseData['Portal Name']
            const existingPortal = portals.find(p => p.name === portalName)
            if (existingPortal) {
              portalId = existingPortal.id
            } else {
              // Create new portal
              const portalResponse = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/portals`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${publicAnonKey}`,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  name: portalName,
                  description: `Auto-created from CSV import`,
                  environments: []
                })
              })
              if (portalResponse.ok) {
                const newPortal = await portalResponse.json()
                portalId = newPortal.id
                setPortals([...portals, newPortal])
              }
            }
          }

          if (testCaseData['Route Name'] && portalId) {
            routeName = testCaseData['Route Name']
            const existingRoute = routes.find(r => r.name === routeName && r.metadata?.portalId === portalId)
            if (existingRoute) {
              routeId = existingRoute.id
            } else {
              // Create new route
              const routeResponse = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/routes`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${publicAnonKey}`,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  name: routeName,
                  description: `Auto-created from CSV import`,
                  metadata: { portalId }
                })
              })
              if (routeResponse.ok) {
                const newRoute = await routeResponse.json()
                routeId = newRoute.id
                setRoutes([...routes, newRoute])
              }
            }
          }

          if (testCaseData['Feature Name'] && routeId) {
            featureName = testCaseData['Feature Name']
            const existingFeature = features.find(f => f.name === featureName && f.metadata?.routeId === routeId)
            if (existingFeature) {
              featureId = existingFeature.id
            } else {
              // Create new feature
              const featureResponse = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/features`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${publicAnonKey}`,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  name: featureName,
                  description: `Auto-created from CSV import`,
                  metadata: { routeId }
                })
              })
              if (featureResponse.ok) {
                const newFeature = await featureResponse.json()
                featureId = newFeature.id
                setFeatures([...features, newFeature])
              }
            }
          }

          // Build steps from CSV data
          const steps: TestStep[] = []
          for (let stepNum = 1; stepNum <= 5; stepNum++) {
            const description = testCaseData[`Step ${stepNum} Description`]
            const action = testCaseData[`Step ${stepNum} Action`]
            const expected = testCaseData[`Step ${stepNum} Expected`]
            
            if (description && action && expected) {
              steps.push({
                id: `step_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${stepNum}`,
                description,
                action,
                expected,
                order: stepNum
              })
            }
          }

          // Create test case
          const newTestCase: TestCase = {
            id: generateUniqueId(),
            name: testCaseData['Test Case Name'] || `Imported Test Case ${i + 1}`,
            description: testCaseData['Description'] || '',
            category: testCaseData['Category'] || '',
            priority: (['low', 'medium', 'high'].includes(testCaseData['Priority']) ? testCaseData['Priority'] : 'medium') as 'low' | 'medium' | 'high',
            status: (['draft', 'active', 'deprecated'].includes(testCaseData['Status']) ? testCaseData['Status'] : 'draft') as 'draft' | 'active' | 'deprecated',
            tags: testCaseData['Tags'] ? testCaseData['Tags'].split(';').map((t: string) => t.trim()).filter(Boolean) : [],
            expectedResults: testCaseData['Expected Results'] || '',
            steps,
            portalId: portalId || undefined,
            routeId: routeId || undefined,
            featureId: featureId || undefined,
            portalName: portalName || undefined,
            routeName: routeName || undefined,
            featureName: featureName || undefined
          }

          // Save test case
          await saveTestCaseToServer(newTestCase)
          successCount++
        } catch (error) {
          errorCount++
          errors.push(`Row ${i + 1}: ${error.message}`)
          console.error(`Error importing row ${i + 1}:`, error)
        }
      }

      if (successCount > 0) {
        alert(`Successfully imported ${successCount} test cases.${errorCount > 0 ? ` ${errorCount} failed.` : ''}`)
        onImportComplete()
      } else {
        alert(`Import failed. No test cases were created.${errors.length > 0 ? `\n\nErrors:\n${errors.slice(0, 5).join('\n')}` : ''}`)
      }
    } catch (error) {
      console.error('Error importing CSV:', error)
      alert('Error importing CSV. Please check the format and try again.')
    } finally {
      setImporting(false)
    }
  }

  const exportTemplate = () => {
    const csvHeaders = [
      'Portal Name',
      'Route Name', 
      'Feature Name',
      'Test Case Name',
      'Description',
      'Category',
      'Priority',
      'Status',
      'Tags',
      'Expected Results',
      'Step 1 Description',
      'Step 1 Action',
      'Step 1 Expected',
      'Step 2 Description',
      'Step 2 Action',
      'Step 2 Expected',
      'Step 3 Description',
      'Step 3 Action',
      'Step 3 Expected',
      'Step 4 Description',
      'Step 4 Action',
      'Step 4 Expected',
      'Step 5 Description',
      'Step 5 Action',
      'Step 5 Expected'
    ].join(',')

    const sampleRow = [
      'Example Portal',
      'Login Route',
      'Authentication Feature',
      'User Login Test',
      '"Test user authentication flow\nThis test validates that users can log in successfully\nand are redirected to the appropriate dashboard"',
      'Authentication',
      'high',
      'active',
      'login;auth;security',
      'User should be able to login successfully',
      'Navigate to login page',
      'Click on login button from homepage',
      'Login page should load',
      'Enter credentials',
      'Enter valid username and password',
      'Fields should accept input',
      'Submit login',
      'Click login submit button',
      'User should be redirected to dashboard',
      '',
      '',
      '',
      '',
      '',
      ''
    ].join(',')

    const csvContent = csvHeaders + '\n' + sampleRow
    
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'test-cases-template.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-[1800px] mx-auto p-6">
        <div className="mb-6">
          <Button 
            onClick={onBack} 
            variant="outline" 
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Test Cases
          </Button>
          <div className="flex items-center justify-between">
            <div>
              <h1>Import Test Cases from CSV</h1>
              <p className="text-gray-600">Upload a CSV file or paste CSV data to import test cases with full preview</p>
            </div>
            <Button variant="outline" onClick={exportTemplate}>
              <Download className="h-4 w-4 mr-2" />
              Download Template
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-6">
            <Tabs value={importStep} onValueChange={(value) => setImportStep(value as any)} className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-6">
                <TabsTrigger value="upload" className="flex items-center gap-2">
                  <Upload className="h-4 w-4" />
                  Upload File
                </TabsTrigger>
                <TabsTrigger value="preview" disabled={!showPreview} className="flex items-center gap-2">
                  <Eye className="h-4 w-4" />
                  Preview ({parsedCsvData.length} rows)
                </TabsTrigger>
                <TabsTrigger value="manual" className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Paste CSV
                </TabsTrigger>
              </TabsList>

              <TabsContent value="upload" className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="csv-file" className="text-base">Select CSV File</Label>
                    <p className="text-sm text-gray-600 mb-3">
                      Choose a CSV file containing test case data. The file should include column headers and support multiline descriptions.
                    </p>
                    <Input
                      id="csv-file"
                      type="file"
                      accept=".csv"
                      onChange={handleFileUpload}
                      className="text-base p-3"
                    />
                  </div>
                  
                  {selectedFile && (
                    <Alert className="border-blue-200 bg-blue-50">
                      <FileText className="h-4 w-4 text-blue-600" />
                      <AlertDescription className="text-blue-800">
                        <strong>Selected file:</strong> {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
                        <br />
                        {parsedCsvData.length > 0 && (
                          <span className="text-green-700 font-medium">
                            ✓ Successfully parsed {parsedCsvData.length} rows
                          </span>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}

                  {parseError && (
                    <Alert className="border-red-200 bg-red-50">
                      <AlertCircle className="h-4 w-4 text-red-600" />
                      <AlertDescription className="text-red-800">
                        <strong>Parse Error:</strong> {parseError}
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="preview" className="space-y-6">
                {showPreview && parsedCsvData.length > 0 && (
                  <div className="space-y-6">
                    <Alert className="border-green-200 bg-green-50">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-800 text-base">
                        Successfully parsed <strong>{parsedCsvData.length}</strong> test cases from the CSV.
                        <br />
                        <strong>Columns found:</strong> {csvHeaders.join(', ')}
                      </AlertDescription>
                    </Alert>

                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-medium">Data Preview</h3>
                        <div className="flex gap-2">
                          <Button 
                            onClick={() => importFromParsedData(parsedCsvData)}
                            disabled={importing}
                            size="lg"
                          >
                            {importing ? 'Importing...' : `Import ${parsedCsvData.length} Test Cases`}
                          </Button>
                          <Button 
                            variant="outline" 
                            onClick={resetImport}
                            size="lg"
                          >
                            Start Over
                          </Button>
                        </div>
                      </div>
                      
                      <div className="border rounded-lg bg-white">
                        <ScrollArea className="h-[600px]">
                          <Table>
                            <TableHeader className="sticky top-0 bg-white z-10">
                              <TableRow>
                                <TableHead className="w-16">#</TableHead>
                                {csvHeaders.map((header) => (
                                  <TableHead key={header} className="min-w-[150px] max-w-[300px]">
                                    {header}
                                  </TableHead>
                                ))}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {parsedCsvData.map((row, index) => (
                                <TableRow key={index} className="hover:bg-gray-50">
                                  <TableCell className="font-medium text-gray-500">
                                    {index + 1}
                                  </TableCell>
                                  {csvHeaders.map((header) => (
                                    <TableCell key={header} className="max-w-[300px]">
                                      <div className="truncate" title={row[header]}>
                                        {row[header] ? (
                                          <span className="whitespace-pre-wrap text-sm">
                                            {row[header].length > 100 
                                              ? row[header].substring(0, 100) + '...' 
                                              : row[header]
                                            }
                                          </span>
                                        ) : (
                                          <span className="text-gray-400 italic">empty</span>
                                        )}
                                      </div>
                                    </TableCell>
                                  ))}
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </ScrollArea>
                      </div>
                      
                      <p className="text-sm text-gray-600 mt-2">
                        Showing all {parsedCsvData.length} rows. Scroll horizontally to see all columns.
                      </p>
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="manual" className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="csv-data" className="text-base">Paste CSV Data</Label>
                    <p className="text-sm text-gray-600 mb-3">
                      Paste your CSV data below. Multiline descriptions should be enclosed in quotes.
                    </p>
                    <Textarea
                      id="csv-data"
                      placeholder="Portal Name,Route Name,Feature Name,Test Case Name,Description,Category,Priority,Status,Tags,Expected Results,..."
                      value={csvData}
                      onChange={(e) => setCsvData(e.target.value)}
                      rows={12}
                      className="text-sm font-mono"
                    />
                  </div>
                  
                  {parseError && (
                    <Alert className="border-red-200 bg-red-50">
                      <AlertCircle className="h-4 w-4 text-red-600" />
                      <AlertDescription className="text-red-800">
                        <strong>Parse Error:</strong> {parseError}
                      </AlertDescription>
                    </Alert>
                  )}
                  
                  <div className="flex gap-2">
                    <Button 
                      onClick={handleManualCsvParse} 
                      disabled={!csvData.trim()}
                      size="lg"
                    >
                      Parse CSV Data
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => setCsvData('')}
                      size="lg"
                    >
                      Clear
                    </Button>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}