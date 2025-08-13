import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { ScrollArea } from './ui/scroll-area'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible'
import { 
  ChevronDown, 
  ChevronRight, 
  Globe, 
  Route, 
  Star, 
  TestTube, 
  Play, 
  History, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle,
  Database,
  Link,
  Settings,
  ExternalLink
} from 'lucide-react'
import { projectId, publicAnonKey } from '../utils/supabase/info'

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

interface Route {
  id: string
  name: string
  description: string
  portalId: string
  path: string
  deepLink?: string
  navigationInstructions: string
  features: Feature[]
}

interface Feature {
  id: string
  name: string
  description: string
  routeId: string
  tests: Test[]
}

interface Test {
  id: string
  name: string
  description: string
  featureId: string
  status: 'draft' | 'active' | 'deprecated'
  lastResult?: 'pass' | 'fail' | 'pending'
  lastRun?: string
  priority: 'low' | 'medium' | 'high'
  dependencies: Dependency[]
}

interface Dependency {
  id: string
  type: 'dataset' | 'test'
  name: string
  description: string
  status: 'available' | 'missing' | 'error'
  reference?: string
}

interface PortalDetailProps {
  portal: Portal
  onBack: () => void
  onRunTest: (test: any) => void
  onViewHistory: (test: any) => void
}

export function PortalDetail({ portal, onBack, onRunTest, onViewHistory }: PortalDetailProps) {
  const [routes, setRoutes] = useState<Route[]>([])
  const [loading, setLoading] = useState(false)
  const [expandedRoutes, setExpandedRoutes] = useState<Set<string>>(new Set())
  const [expandedFeatures, setExpandedFeatures] = useState<Set<string>>(new Set())
  const [selectedEnvironment, setSelectedEnvironment] = useState<Environment | null>(
    portal.environments && portal.environments.length > 0 ? portal.environments[0] : null
  )

  useEffect(() => {
    if (portal.id) {
      fetchPortalRoutes()
    }
  }, [portal.id])

  const fetchPortalRoutes = async () => {
    setLoading(true)
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/portals/${portal.id}/routes`,
        {
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`,
            'Content-Type': 'application/json'
          }
        }
      )

      if (response.ok) {
        const data = await response.json()
        setRoutes(data)
      } else {
        console.error('Failed to fetch portal routes:', await response.text())
      }
    } catch (error) {
      console.error('Error fetching portal routes:', error)
    } finally {
      setLoading(false)
    }
  }

  const toggleRouteExpansion = (routeId: string) => {
    const newExpanded = new Set(expandedRoutes)
    if (newExpanded.has(routeId)) {
      newExpanded.delete(routeId)
    } else {
      newExpanded.add(routeId)
    }
    setExpandedRoutes(newExpanded)
  }

  const toggleFeatureExpansion = (featureId: string) => {
    const newExpanded = new Set(expandedFeatures)
    if (newExpanded.has(featureId)) {
      newExpanded.delete(featureId)
    } else {
      newExpanded.add(featureId)
    }
    setExpandedFeatures(newExpanded)
  }

  const getTestStatusColor = (status?: string) => {
    switch (status) {
      case 'pass': return 'bg-green-100 text-green-800'
      case 'fail': return 'bg-red-100 text-red-800'
      case 'pending': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getTestStatusIcon = (status?: string) => {
    switch (status) {
      case 'pass': return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'fail': return <XCircle className="h-4 w-4 text-red-600" />
      case 'pending': return <Clock className="h-4 w-4 text-yellow-600" />
      default: return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800'
      case 'medium': return 'bg-yellow-100 text-yellow-800'
      case 'low': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getDependencyStatusColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-green-100 text-green-800'
      case 'missing': return 'bg-red-100 text-red-800'
      case 'error': return 'bg-orange-100 text-orange-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getDependencyIcon = (type: string) => {
    switch (type) {
      case 'dataset': return <Database className="h-4 w-4" />
      case 'test': return <TestTube className="h-4 w-4" />
      default: return <Link className="h-4 w-4" />
    }
  }

  const getPortalStats = () => {
    const totalRoutes = routes.length
    const totalFeatures = routes.reduce((sum, route) => sum + (route.features?.length || 0), 0)
    const totalTests = routes.reduce((sum, route) => 
      sum + (route.features || []).reduce((featureSum, feature) => featureSum + (feature.tests?.length || 0), 0), 0
    )
    const passedTests = routes.reduce((sum, route) => 
      sum + (route.features || []).reduce((featureSum, feature) => 
        featureSum + (feature.tests || []).filter(test => test.lastResult === 'pass').length, 0
      ), 0
    )
    const failedTests = routes.reduce((sum, route) => 
      sum + (route.features || []).reduce((featureSum, feature) => 
        featureSum + (feature.tests || []).filter(test => test.lastResult === 'fail').length, 0
      ), 0
    )

    return { totalRoutes, totalFeatures, totalTests, passedTests, failedTests }
  }

  const stats = getPortalStats()

  return (
    <div className="space-y-6">
      {/* Portal Overview */}
      <div className="grid grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-blue-600" />
              <div>
                <p className="text-sm font-medium">Routes</p>
                <p className="text-2xl font-bold">{stats.totalRoutes}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-purple-600" />
              <div>
                <p className="text-sm font-medium">Features</p>
                <p className="text-2xl font-bold">{stats.totalFeatures}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <TestTube className="h-4 w-4 text-orange-600" />
              <div>
                <p className="text-sm font-medium">Total Tests</p>
                <p className="text-2xl font-bold">{stats.totalTests}</p>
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
                <p className="text-2xl font-bold">{stats.passedTests}</p>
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
                <p className="text-2xl font-bold">{stats.failedTests}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Left Panel - Environments */}
        <div className="col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Environments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {portal.environments && portal.environments.length > 0 ? (
                portal.environments.map((env) => (
                  <Card 
                    key={env.id}
                    className={`cursor-pointer transition-all hover:bg-gray-50 ${
                      selectedEnvironment?.id === env.id ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                    }`}
                    onClick={() => setSelectedEnvironment(env)}
                  >
                    <CardContent className="p-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline">{env.name}</Badge>
                          <Button size="sm" variant="ghost" onClick={(e) => {
                            e.stopPropagation()
                            window.open(env.url, '_blank')
                          }}>
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="text-sm text-gray-600 truncate" title={env.url}>
                          {env.url}
                        </p>
                        {env.loginInstructions && (
                          <p className="text-xs text-gray-500 line-clamp-2">
                            {env.loginInstructions}
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <div className="text-center p-4 text-gray-500">
                  <Globe className="h-6 w-6 mx-auto mb-2 text-gray-400" />
                  <p className="text-xs">No environments configured</p>
                  <p className="text-xs text-gray-400">Add environments to this portal</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Panel - Routes, Features, Tests */}
        <div className="col-span-9">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Routes & Features</CardTitle>
                {selectedEnvironment && (
                  <Badge variant="outline">
                    <Globe className="h-3 w-3 mr-1" />
                    {selectedEnvironment.name}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[calc(100vh-24rem)]">
                {loading ? (
                  <div className="flex items-center justify-center p-8">
                    <div className="text-center">
                      <Clock className="h-8 w-8 animate-spin mx-auto mb-2" />
                      <p className="text-sm text-gray-600">Loading routes...</p>
                    </div>
                  </div>
                ) : routes.length === 0 ? (
                  <div className="flex items-center justify-center p-8">
                    <div className="text-center">
                      <Route className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm text-gray-600">No routes found</p>
                      <p className="text-xs text-gray-500">Add routes to this portal to see them here</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 p-1">
                    {routes.map((route) => (
                      <Card key={route.id} className="border border-gray-200">
                        <Collapsible 
                          open={expandedRoutes.has(route.id)}
                          onOpenChange={() => toggleRouteExpansion(route.id)}
                        >
                          <CollapsibleTrigger className="w-full">
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3 text-left">
                                  {expandedRoutes.has(route.id) ? 
                                    <ChevronDown className="h-4 w-4" /> : 
                                    <ChevronRight className="h-4 w-4" />
                                  }
                                  <Route className="h-5 w-5 text-blue-600" />
                                  <div>
                                    <h4 className="font-medium">{route.name}</h4>
                                    <p className="text-sm text-gray-600">{route.description}</p>
                                    <p className="text-xs text-gray-500">{route.path}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge variant="secondary">
                                    {route.features?.length || 0} feature{(route.features?.length || 0) !== 1 ? 's' : ''}
                                  </Badge>
                                  <Badge variant="outline">
                                    {(route.features || []).reduce((sum, f) => sum + (f.tests?.length || 0), 0)} test{(route.features || []).reduce((sum, f) => sum + (f.tests?.length || 0), 0) !== 1 ? 's' : ''}
                                  </Badge>
                                </div>
                              </div>
                            </CardContent>
                          </CollapsibleTrigger>
                          
                          <CollapsibleContent>
                            <div className="px-4 pb-4">
                              {route.navigationInstructions && (
                                <div className="mb-4 p-3 bg-blue-50 rounded-lg border">
                                  <h6 className="text-sm font-medium mb-1">Navigation Instructions</h6>
                                  <p className="text-sm text-gray-700">{route.navigationInstructions}</p>
                                  {route.deepLink && selectedEnvironment && (
                                    <div className="mt-2">
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => window.open(selectedEnvironment.url + route.deepLink, '_blank')}
                                      >
                                        <ExternalLink className="h-3 w-3 mr-1" />
                                        Open Deep Link
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="space-y-3">
                                {route.features && route.features.length > 0 ? (
                                  route.features.map((feature) => (
                                    <Card key={feature.id} className="border border-gray-100 bg-gray-50">
                                      <Collapsible 
                                        open={expandedFeatures.has(feature.id)}
                                        onOpenChange={() => toggleFeatureExpansion(feature.id)}
                                      >
                                        <CollapsibleTrigger className="w-full">
                                          <CardContent className="p-3">
                                            <div className="flex items-center justify-between">
                                              <div className="flex items-center gap-3 text-left">
                                                {expandedFeatures.has(feature.id) ? 
                                                  <ChevronDown className="h-3 w-3" /> : 
                                                  <ChevronRight className="h-3 w-3" />
                                                }
                                                <Star className="h-4 w-4 text-purple-600" />
                                                <div>
                                                  <h5 className="text-sm font-medium">{feature.name}</h5>
                                                  <p className="text-xs text-gray-600">{feature.description}</p>
                                                </div>
                                              </div>
                                              <Badge variant="secondary" className="text-xs">
                                                {feature.tests?.length || 0} test{(feature.tests?.length || 0) !== 1 ? 's' : ''}
                                              </Badge>
                                            </div>
                                          </CardContent>
                                        </CollapsibleTrigger>
                                        
                                        <CollapsibleContent>
                                          <div className="px-3 pb-3">
                                            <div className="space-y-2">
                                              {feature.tests && feature.tests.length > 0 ? (
                                                feature.tests.map((test) => (
                                                  <Card key={test.id} className="border border-gray-200 bg-white">
                                                    <CardContent className="p-3">
                                                      <div className="space-y-3">
                                                        <div className="flex items-center justify-between">
                                                          <div className="flex items-center gap-2">
                                                            {getTestStatusIcon(test.lastResult)}
                                                            <div>
                                                              <h6 className="text-sm font-medium">{test.name}</h6>
                                                              <p className="text-xs text-gray-600">{test.description}</p>
                                                            </div>
                                                          </div>
                                                          <div className="flex items-center gap-2">
                                                            <Badge className={getPriorityColor(test.priority)} variant="secondary">
                                                              {test.priority}
                                                            </Badge>
                                                            {test.lastResult && (
                                                              <Badge className={getTestStatusColor(test.lastResult)}>
                                                                {test.lastResult}
                                                              </Badge>
                                                            )}
                                                            <Button 
                                                              size="sm" 
                                                              variant="outline"
                                                              onClick={() => onRunTest(test)}
                                                            >
                                                              <Play className="h-3 w-3" />
                                                            </Button>
                                                            <Button 
                                                              size="sm" 
                                                              variant="outline"
                                                              onClick={() => onViewHistory(test)}
                                                            >
                                                              <History className="h-3 w-3" />
                                                            </Button>
                                                          </div>
                                                        </div>

                                                        {test.dependencies && test.dependencies.length > 0 && (
                                                          <div>
                                                            <h6 className="text-xs font-medium mb-2 text-gray-700">Dependencies</h6>
                                                            <div className="space-y-1">
                                                              {test.dependencies.map((dep) => (
                                                                <div key={dep.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border">
                                                                  <div className="flex items-center gap-2">
                                                                    {getDependencyIcon(dep.type)}
                                                                    <div>
                                                                      <p className="text-xs font-medium">{dep.name}</p>
                                                                      <p className="text-xs text-gray-500">{dep.description}</p>
                                                                    </div>
                                                                  </div>
                                                                  <Badge className={getDependencyStatusColor(dep.status)} variant="secondary">
                                                                    {dep.status}
                                                                  </Badge>
                                                                </div>
                                                              ))}
                                                            </div>
                                                          </div>
                                                        )}

                                                        {test.lastRun && (
                                                          <div className="text-xs text-gray-500 pt-2 border-t">
                                                            Last run: {new Date(test.lastRun).toLocaleString()}
                                                          </div>
                                                        )}
                                                      </div>
                                                    </CardContent>
                                                  </Card>
                                                ))
                                              ) : (
                                                <div className="text-center p-4 text-gray-500">
                                                  <TestTube className="h-6 w-6 mx-auto mb-2 text-gray-400" />
                                                  <p className="text-xs">No tests defined for this feature</p>
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        </CollapsibleContent>
                                      </Collapsible>
                                    </Card>
                                  ))
                                ) : (
                                  <div className="text-center p-4 text-gray-500">
                                    <Star className="h-6 w-6 mx-auto mb-2 text-gray-400" />
                                    <p className="text-xs">No features defined for this route</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </Card>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}