export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      schemas: {
        Row: {
          id: string
          name: string
          description: string | null
          entities: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          entities?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          entities?: Json
          created_at?: string
          updated_at?: string
        }
      }
      datasets: {
        Row: {
          id: string
          name: string
          description: string | null
          schema_id: string | null
          entry_point: string | null
          records: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          schema_id?: string | null
          entry_point?: string | null
          records?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          schema_id?: string | null
          entry_point?: string | null
          records?: Json
          created_at?: string
          updated_at?: string
        }
      }
      portals: {
        Row: {
          id: string
          name: string
          description: string | null
          status: string
          metadata: Json
          environments: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          status?: string
          metadata?: Json
          environments?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          status?: string
          metadata?: Json
          environments?: Json
          created_at?: string
          updated_at?: string
        }
      }
      routes: {
        Row: {
          id: string
          name: string
          description: string | null
          status: string
          metadata: Json
          portal_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          status?: string
          metadata?: Json
          portal_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          status?: string
          metadata?: Json
          portal_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      features: {
        Row: {
          id: string
          name: string
          description: string | null
          status: string
          metadata: Json
          route_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          status?: string
          metadata?: Json
          route_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          status?: string
          metadata?: Json
          route_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      test_cases: {
        Row: {
          id: string
          name: string
          description: string | null
          dataset_id: string | null
          steps: Json
          expected_results: string | null
          priority: string
          category: string | null
          tags: string[]
          status: string
          portal_id: string | null
          route_id: string | null
          feature_id: string | null
          last_run: string | null
          last_result: string | null
          created_at: string
          updated_at: string
          search_vector: unknown | null
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          dataset_id?: string | null
          steps?: Json
          expected_results?: string | null
          priority?: string
          category?: string | null
          tags?: string[]
          status?: string
          portal_id?: string | null
          route_id?: string | null
          feature_id?: string | null
          last_run?: string | null
          last_result?: string | null
          created_at?: string
          updated_at?: string
          search_vector?: unknown | null
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          dataset_id?: string | null
          steps?: Json
          expected_results?: string | null
          priority?: string
          category?: string | null
          tags?: string[]
          status?: string
          portal_id?: string | null
          route_id?: string | null
          feature_id?: string | null
          last_run?: string | null
          last_result?: string | null
          created_at?: string
          updated_at?: string
          search_vector?: unknown | null
        }
      }
      test_executions: {
        Row: {
          id: string
          test_case_id: string
          test_case_name: string
          status: string
          start_time: string
          end_time: string | null
          current_step_index: number
          step_results: Json
          overall_result: string | null
          notes: string | null
          executed_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          test_case_id: string
          test_case_name: string
          status: string
          start_time: string
          end_time?: string | null
          current_step_index?: number
          step_results?: Json
          overall_result?: string | null
          notes?: string | null
          executed_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          test_case_id?: string
          test_case_name?: string
          status?: string
          start_time?: string
          end_time?: string | null
          current_step_index?: number
          step_results?: Json
          overall_result?: string | null
          notes?: string | null
          executed_by?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      integrations: {
        Row: {
          id: string
          name: string
          type: string
          status: string
          config: Json
          sync_settings: Json
          ai_settings: Json | null
          last_used: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          type: string
          status?: string
          config?: Json
          sync_settings?: Json
          ai_settings?: Json | null
          last_used?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          type?: string
          status?: string
          config?: Json
          sync_settings?: Json
          ai_settings?: Json | null
          last_used?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      entity_configurations: {
        Row: {
          id: string
          entity_type: string
          config: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          entity_type: string
          config: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          entity_type?: string
          config?: Json
          created_at?: string
          updated_at?: string
        }
      }
      user_profiles: {
        Row: {
          id: string
          email: string | null
          full_name: string | null
          role: string
          permissions: Json
          created_at: string
        }
        Insert: {
          id: string
          email?: string | null
          full_name?: string | null
          role?: string
          permissions?: Json
          created_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          full_name?: string | null
          role?: string
          permissions?: Json
          created_at?: string
        }
      }
      audit_logs: {
        Row: {
          id: string
          table_name: string
          record_id: string
          action: string
          old_values: Json | null
          new_values: Json | null
          user_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          table_name: string
          record_id: string
          action: string
          old_values?: Json | null
          new_values?: Json | null
          user_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          table_name?: string
          record_id?: string
          action?: string
          old_values?: Json | null
          new_values?: Json | null
          user_id?: string | null
          created_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}