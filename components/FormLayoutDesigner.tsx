import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Textarea } from './ui/textarea'
import { Plus, Save, Edit3, Trash2, GripVertical, Layout, Type, CreditCard, Minus, Settings } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
// Using HTML5 drag and drop API instead of react-beautiful-dnd
import { projectId, publicAnonKey } from '../utils/supabase/info'

interface FormLayoutDesignerProps {
  entityName: string
  entityFields: any[]
  currentRecord: any
  setCurrentRecord: (record: any) => void
  onLayoutChange?: (layout: FormLayout) => void
}

interface LayoutElement {
  id: string
  type: 'field' | 'title' | 'card' | 'section' | 'separator'
  fieldName?: string
  title?: string
  subtitle?: string
  gridPosition: {
    row: number
    col: number
    rowSpan: number
    colSpan: number
  }
  config?: {
    required?: boolean
    placeholder?: string
    helpText?: string
    variant?: string
  }
}

interface FormLayout {
  id?: string
  entityName: string
  name: string
  description: string
  gridCols: number
  gridRows: number
  elements: LayoutElement[]
}

export function FormLayoutDesigner({ 
  entityName, 
  entityFields, 
  currentRecord, 
  setCurrentRecord,
  onLayoutChange 
}: FormLayoutDesignerProps) {
  const [isDesignMode, setIsDesignMode] = useState(false)
  const [currentLayout, setCurrentLayout] = useState<FormLayout | null>(null)
  const [savedLayouts, setSavedLayouts] = useState<FormLayout[]>([])
  const [selectedElement, setSelectedElement] = useState<string | null>(null)
  const [gridSize, setGridSize] = useState({ cols: 12, rows: 8 })
  const [draggedElement, setDraggedElement] = useState<LayoutElement | null>(null)
  const [draggedElementType, setDraggedElementType] = useState<string | null>(null)
  
  useEffect(() => {
    if (entityName) {
      fetchLayouts()
      loadDefaultLayout()
    }
  }, [entityName])

  const fetchLayouts = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/form-layouts/${entityName}`, {
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
          'Content-Type': 'application/json'
        }
      })
      if (response.ok) {
        const layouts = await response.json()
        setSavedLayouts(layouts)
        if (layouts.length > 0) {
          setCurrentLayout(layouts[0]) // Load first layout by default
        }
      }
    } catch (error) {
      console.error('Error fetching layouts:', error)
    }
  }

  const saveLayout = async (layout: FormLayout) => {
    try {
      const url = layout.id 
        ? `https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/form-layouts/${layout.id}`
        : `https://${projectId}.supabase.co/functions/v1/make-server-ff7760b0/form-layouts`
      
      const response = await fetch(url, {
        method: layout.id ? 'PUT' : 'POST',
        headers: {
          'Authorization': `Bearer ${publicAnonKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(layout)
      })

      if (response.ok) {
        const savedLayout = await response.json()
        if (layout.id) {
          setSavedLayouts(layouts => layouts.map(l => l.id === layout.id ? savedLayout : l))
        } else {
          setSavedLayouts(layouts => [...layouts, savedLayout])
        }
        setCurrentLayout(savedLayout)
        onLayoutChange?.(savedLayout)
      }
    } catch (error) {
      console.error('Error saving layout:', error)
    }
  }

  const loadDefaultLayout = () => {
    if (!currentLayout && entityFields.length > 0) {
      const defaultLayout: FormLayout = {
        entityName,
        name: `${entityName} Default Layout`,
        description: 'Auto-generated default layout',
        gridCols: 12,
        gridRows: Math.ceil(entityFields.length / 2) + 2,
        elements: [
          {
            id: 'title-1',
            type: 'title',
            title: `Add ${entityName}`,
            gridPosition: { row: 1, col: 1, rowSpan: 1, colSpan: 12 }
          },
          ...entityFields
            .filter(field => !field.relationship && !field.formula && field.defaultValue === undefined)
            .map((field, index) => ({
              id: `field-${field.name}`,
              type: 'field' as const,
              fieldName: field.name,
              gridPosition: {
                row: Math.floor(index / 2) + 2,
                col: (index % 2) * 6 + 1,
                rowSpan: 1,
                colSpan: 6
              },
              config: {
                required: field.required,
                placeholder: `Enter ${field.name}`
              }
            }))
        ]
      }
      setCurrentLayout(defaultLayout)
      setGridSize({ cols: defaultLayout.gridCols, rows: defaultLayout.gridRows })
    }
  }

  const addElement = (type: LayoutElement['type']) => {
    if (!currentLayout) return

    const newElement: LayoutElement = {
      id: `${type}-${Date.now()}`,
      type,
      gridPosition: { row: 1, col: 1, rowSpan: 1, colSpan: type === 'title' ? 12 : 6 },
      ...(type === 'title' && { title: 'New Title' }),
      ...(type === 'field' && entityFields[0] && { fieldName: entityFields[0].name })
    }

    setCurrentLayout({
      ...currentLayout,
      elements: [...currentLayout.elements, newElement]
    })
  }

  const updateElement = (elementId: string, updates: Partial<LayoutElement>) => {
    if (!currentLayout) return

    setCurrentLayout({
      ...currentLayout,
      elements: currentLayout.elements.map(el => 
        el.id === elementId ? { ...el, ...updates } : el
      )
    })
  }

  const removeElement = (elementId: string) => {
    if (!currentLayout) return

    setCurrentLayout({
      ...currentLayout,
      elements: currentLayout.elements.filter(el => el.id !== elementId)
    })
  }

  const handleDragStart = (e: React.DragEvent, element: LayoutElement) => {
    setDraggedElement(element)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragStartNewElement = (e: React.DragEvent, elementType: string) => {
    setDraggedElementType(elementType)
    e.dataTransfer.effectAllowed = 'copy'
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = draggedElement ? 'move' : 'copy'
  }

  const handleDrop = (e: React.DragEvent, targetRow: number, targetCol: number) => {
    e.preventDefault()
    
    if (!currentLayout) return

    if (draggedElement) {
      // Moving existing element
      const updatedElements = currentLayout.elements.map(el => 
        el.id === draggedElement.id 
          ? { ...el, gridPosition: { ...el.gridPosition, row: targetRow, col: targetCol } }
          : el
      )
      setCurrentLayout({ ...currentLayout, elements: updatedElements })
      setDraggedElement(null)
    } else if (draggedElementType) {
      // Adding new element
      const newElement: LayoutElement = {
        id: `${draggedElementType}-${Date.now()}`,
        type: draggedElementType as LayoutElement['type'],
        gridPosition: { row: targetRow, col: targetCol, rowSpan: 1, colSpan: draggedElementType === 'title' ? 12 : 6 },
        ...(draggedElementType === 'title' && { title: 'New Title' }),
        ...(draggedElementType === 'field' && entityFields[0] && { fieldName: entityFields[0].name })
      }
      setCurrentLayout({ ...currentLayout, elements: [...currentLayout.elements, newElement] })
      setDraggedElementType(null)
    }
  }

  const canDropAt = (row: number, col: number, elementSpan: { rowSpan: number, colSpan: number } = { rowSpan: 1, colSpan: 1 }) => {
    if (!currentLayout) return false
    
    // Check if the target area is free
    for (let r = row; r < row + elementSpan.rowSpan; r++) {
      for (let c = col; c < col + elementSpan.colSpan; c++) {
        const hasElement = currentLayout.elements.some(el => 
          el.id !== draggedElement?.id && // Exclude the element being dragged
          el.gridPosition.row <= r && 
          r < el.gridPosition.row + el.gridPosition.rowSpan &&
          el.gridPosition.col <= c && 
          c < el.gridPosition.col + el.gridPosition.colSpan
        )
        if (hasElement) return false
      }
    }
    return true
  }

  const renderElement = (element: LayoutElement) => {
    const gridStyle = {
      gridColumnStart: element.gridPosition.col,
      gridColumnEnd: element.gridPosition.col + element.gridPosition.colSpan,
      gridRowStart: element.gridPosition.row,
      gridRowEnd: element.gridPosition.row + element.gridPosition.rowSpan,
    }

    const isSelected = selectedElement === element.id
    const baseClasses = `${isDesignMode ? 'cursor-move border-2 border-dashed hover:border-blue-400' : ''} ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-transparent'}`

    switch (element.type) {
      case 'title':
        return (
          <div 
            key={element.id}
            style={gridStyle}
            className={`${baseClasses} p-2 rounded-lg`}
            draggable={isDesignMode}
            onDragStart={(e) => isDesignMode && handleDragStart(e, element)}
            onClick={() => isDesignMode && setSelectedElement(element.id)}
          >
            <div className="flex items-center gap-2">
              {isDesignMode && <GripVertical className="h-4 w-4 text-gray-400" />}
              <div>
                <h3 className="text-lg font-medium">{element.title}</h3>
                {element.subtitle && <p className="text-sm text-gray-600">{element.subtitle}</p>}
              </div>
            </div>
          </div>
        )

      case 'field':
        const field = entityFields.find(f => f.name === element.fieldName)
        if (!field) return null

        return (
          <div 
            key={element.id}
            style={gridStyle}
            className={`${baseClasses} p-2 rounded-lg`}
            draggable={isDesignMode}
            onDragStart={(e) => isDesignMode && handleDragStart(e, element)}
            onClick={() => isDesignMode && setSelectedElement(element.id)}
          >
            <div className="space-y-2">
              {isDesignMode && (
                <div className="flex items-center justify-between">
                  <GripVertical className="h-4 w-4 text-gray-400" />
                  <Badge variant="outline" className="text-xs">{field.type}</Badge>
                </div>
              )}
              <div>
                <Label htmlFor={`field-${element.fieldName}`}>
                  {element.fieldName} ({field.type})
                  {element.config?.required && <span className="text-red-500 ml-1">*</span>}
                </Label>
                <Input
                  id={`field-${element.fieldName}`}
                  value={currentRecord[element.fieldName] || ''}
                  onChange={(e) => setCurrentRecord({
                    ...currentRecord,
                    [element.fieldName]: e.target.value
                  })}
                  placeholder={element.config?.placeholder || `Enter ${element.fieldName}`}
                  disabled={isDesignMode}
                />
                {element.config?.helpText && (
                  <p className="text-xs text-gray-500 mt-1">{element.config.helpText}</p>
                )}
              </div>
            </div>
          </div>
        )

      case 'card':
        return (
          <Card 
            key={element.id}
            style={gridStyle}
            className={`${baseClasses}`}
            draggable={isDesignMode}
            onDragStart={(e) => isDesignMode && handleDragStart(e, element)}
            onClick={() => isDesignMode && setSelectedElement(element.id)}
          >
            <CardHeader className="pb-2">
              {isDesignMode && <GripVertical className="h-4 w-4 text-gray-400 mb-2" />}
              <CardTitle className="text-base">{element.title || 'Card Title'}</CardTitle>
              {element.subtitle && <CardDescription>{element.subtitle}</CardDescription>}
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">Card content area</p>
            </CardContent>
          </Card>
        )

      case 'separator':
        return (
          <div 
            key={element.id}
            style={gridStyle}
            className={`${baseClasses} flex items-center`}
            draggable={isDesignMode}
            onDragStart={(e) => isDesignMode && handleDragStart(e, element)}
            onClick={() => isDesignMode && setSelectedElement(element.id)}
          >
            {isDesignMode && <GripVertical className="h-4 w-4 text-gray-400 mr-2" />}
            <hr className="flex-1 border-gray-300" />
          </div>
        )

      default:
        return null
    }
  }

  const renderElementProperties = () => {
    if (!selectedElement || !currentLayout) return null

    const element = currentLayout.elements.find(el => el.id === selectedElement)
    if (!element) return null

    return (
      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-sm">Element Properties</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-4 gap-2">
            <div>
              <Label className="text-xs">Row</Label>
              <Input
                type="number"
                value={element.gridPosition.row}
                onChange={(e) => updateElement(element.id, {
                  gridPosition: { ...element.gridPosition, row: parseInt(e.target.value) || 1 }
                })}
                min="1"
                max={gridSize.rows}
              />
            </div>
            <div>
              <Label className="text-xs">Col</Label>
              <Input
                type="number"
                value={element.gridPosition.col}
                onChange={(e) => updateElement(element.id, {
                  gridPosition: { ...element.gridPosition, col: parseInt(e.target.value) || 1 }
                })}
                min="1"
                max={gridSize.cols}
              />
            </div>
            <div>
              <Label className="text-xs">Rows</Label>
              <Input
                type="number"
                value={element.gridPosition.rowSpan}
                onChange={(e) => updateElement(element.id, {
                  gridPosition: { ...element.gridPosition, rowSpan: parseInt(e.target.value) || 1 }
                })}
                min="1"
                max="3"
              />
            </div>
            <div>
              <Label className="text-xs">Cols</Label>
              <Input
                type="number"
                value={element.gridPosition.colSpan}
                onChange={(e) => updateElement(element.id, {
                  gridPosition: { ...element.gridPosition, colSpan: parseInt(e.target.value) || 1 }
                })}
                min="1"
                max={gridSize.cols}
              />
            </div>
          </div>

          {(element.type === 'title' || element.type === 'card') && (
            <>
              <div>
                <Label className="text-xs">Title</Label>
                <Input
                  value={element.title || ''}
                  onChange={(e) => updateElement(element.id, { title: e.target.value })}
                  placeholder="Enter title"
                />
              </div>
              <div>
                <Label className="text-xs">Subtitle</Label>
                <Input
                  value={element.subtitle || ''}
                  onChange={(e) => updateElement(element.id, { subtitle: e.target.value })}
                  placeholder="Enter subtitle"
                />
              </div>
            </>
          )}

          {element.type === 'field' && (
            <>
              <div>
                <Label className="text-xs">Field</Label>
                <Select
                  value={element.fieldName || ''}
                  onValueChange={(value) => updateElement(element.id, { fieldName: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select field" />
                  </SelectTrigger>
                  <SelectContent>
                    {entityFields
                      .filter(field => !field.relationship && !field.formula && field.defaultValue === undefined)
                      .map(field => (
                        <SelectItem key={field.name} value={field.name}>
                          {field.name} ({field.type})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Placeholder</Label>
                <Input
                  value={element.config?.placeholder || ''}
                  onChange={(e) => updateElement(element.id, {
                    config: { ...element.config, placeholder: e.target.value }
                  })}
                  placeholder="Enter placeholder text"
                />
              </div>
              <div>
                <Label className="text-xs">Help Text</Label>
                <Input
                  value={element.config?.helpText || ''}
                  onChange={(e) => updateElement(element.id, {
                    config: { ...element.config, helpText: e.target.value }
                  })}
                  placeholder="Enter help text"
                />
              </div>
            </>
          )}

          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              removeElement(element.id)
              setSelectedElement(null)
            }}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Remove Element
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!currentLayout) {
    return (
      <div className="text-center py-8">
        <Layout className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <h3 className="text-lg font-medium">No Layout Available</h3>
        <p className="text-gray-600 mb-4">Create a custom form layout for {entityName}</p>
        <Button onClick={loadDefaultLayout}>
          <Plus className="h-4 w-4 mr-2" />
          Create Default Layout
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-lg font-medium">{currentLayout.name}</h4>
          <p className="text-sm text-gray-600">{currentLayout.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={isDesignMode ? "default" : "outline"}
            onClick={() => setIsDesignMode(!isDesignMode)}
          >
            <Edit3 className="h-4 w-4 mr-2" />
            {isDesignMode ? 'Exit Design' : 'Design Mode'}
          </Button>
          {isDesignMode && (
            <Button
              size="sm"
              onClick={() => saveLayout(currentLayout)}
            >
              <Save className="h-4 w-4 mr-2" />
              Save Layout
            </Button>
          )}
        </div>
      </div>

      {isDesignMode && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Add Elements</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 flex-wrap">
              <Button 
                size="sm" 
                variant="outline" 
                draggable
                onDragStart={(e) => handleDragStartNewElement(e, 'title')}
                onClick={() => addElement('title')}
              >
                <Type className="h-4 w-4 mr-2" />
                Title
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                draggable
                onDragStart={(e) => handleDragStartNewElement(e, 'field')}
                onClick={() => addElement('field')}
              >
                <Settings className="h-4 w-4 mr-2" />
                Field
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                draggable
                onDragStart={(e) => handleDragStartNewElement(e, 'card')}
                onClick={() => addElement('card')}
              >
                <CreditCard className="h-4 w-4 mr-2" />
                Card
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                draggable
                onDragStart={(e) => handleDragStartNewElement(e, 'separator')}
                onClick={() => addElement('separator')}
              >
                <Minus className="h-4 w-4 mr-2" />
                Separator
              </Button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              💡 Tip: Click to add at position (1,1) or drag to specific grid location
            </p>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-6">
        <div className="flex-1">
          <div 
            className={`grid gap-4 p-4 border rounded-lg ${isDesignMode ? 'bg-gray-50' : 'bg-white'}`}
            style={{
              gridTemplateColumns: `repeat(${gridSize.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${gridSize.rows}, minmax(3rem, auto))`
            }}
          >
            {currentLayout.elements.map(element => renderElement(element))}
            {isDesignMode && Array.from({ length: gridSize.rows * gridSize.cols }, (_, i) => {
              const row = Math.floor(i / gridSize.cols) + 1
              const col = (i % gridSize.cols) + 1
              const hasElement = currentLayout.elements.some(el => 
                el.gridPosition.row <= row && 
                row < el.gridPosition.row + el.gridPosition.rowSpan &&
                el.gridPosition.col <= col && 
                col < el.gridPosition.col + el.gridPosition.colSpan
              )
              
              return !hasElement ? (
                <div
                  key={i}
                  className="border border-dashed border-gray-200 rounded min-h-12 flex items-center justify-center text-xs text-gray-400 hover:border-blue-400 hover:bg-blue-50 transition-colors"
                  style={{
                    gridColumn: col,
                    gridRow: row
                  }}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, row, col)}
                >
                  {row},{col}
                </div>
              ) : null
            })}
          </div>
        </div>

        {isDesignMode && (
          <div className="w-80">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Grid Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Columns</Label>
                    <Input
                      type="number"
                      value={gridSize.cols}
                      onChange={(e) => {
                        const cols = parseInt(e.target.value) || 12
                        setGridSize(prev => ({ ...prev, cols }))
                        if (currentLayout) {
                          setCurrentLayout({ ...currentLayout, gridCols: cols })
                        }
                      }}
                      min="1"
                      max="24"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Rows</Label>
                    <Input
                      type="number"
                      value={gridSize.rows}
                      onChange={(e) => {
                        const rows = parseInt(e.target.value) || 8
                        setGridSize(prev => ({ ...prev, rows }))
                        if (currentLayout) {
                          setCurrentLayout({ ...currentLayout, gridRows: rows })
                        }
                      }}
                      min="1"
                      max="50"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {renderElementProperties()}
          </div>
        )}
      </div>
    </div>
  )
}