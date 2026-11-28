export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      booking_requests: {
        Row: {
          contact: string
          created_at: string
          dismissed_at: string | null
          duration_minutes: number
          frequency: string
          id: string
          notes: string
          session_date: string
          start_time: string
          status: string
          student_name: string
        }
        Insert: {
          contact: string
          created_at?: string
          dismissed_at?: string | null
          duration_minutes: number
          frequency: string
          id?: string
          notes?: string
          session_date: string
          start_time: string
          status?: string
          student_name: string
        }
        Update: {
          contact?: string
          created_at?: string
          dismissed_at?: string | null
          duration_minutes?: number
          frequency?: string
          id?: string
          notes?: string
          session_date?: string
          start_time?: string
          status?: string
          student_name?: string
        }
        Relationships: []
      }
      emergency_requests: {
        Row: {
          created_at: string
          dismissed_at: string | null
          id: string
          phone_country: string | null
          preferred_hours: string
          reason: string
          requested_date: string | null
          requested_day: string
          requester_timezone: string | null
          status: string
          student_name: string
          whatsapp_number: string | null
        }
        Insert: {
          created_at?: string
          dismissed_at?: string | null
          id?: string
          phone_country?: string | null
          preferred_hours: string
          reason: string
          requested_date?: string | null
          requested_day: string
          requester_timezone?: string | null
          status?: string
          student_name: string
          whatsapp_number?: string | null
        }
        Update: {
          created_at?: string
          dismissed_at?: string | null
          id?: string
          phone_country?: string | null
          preferred_hours?: string
          reason?: string
          requested_date?: string | null
          requested_day?: string
          requester_timezone?: string | null
          status?: string
          student_name?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      platforms: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          color: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          contact: string | null
          created_at: string
          end_time: string
          file_link: string | null
          grade: string | null
          id: string
          meeting_link: string | null
          next_topics: string | null
          notes: string | null
          past_topics: string | null
          platform: string
          recurrence_id: string | null
          recurrence_until: string | null
          session_date: string
          start_time: string
          student_name: string
        }
        Insert: {
          contact?: string | null
          created_at?: string
          end_time: string
          file_link?: string | null
          grade?: string | null
          id?: string
          meeting_link?: string | null
          next_topics?: string | null
          notes?: string | null
          past_topics?: string | null
          platform?: string
          recurrence_id?: string | null
          recurrence_until?: string | null
          session_date: string
          start_time: string
          student_name: string
        }
        Update: {
          contact?: string | null
          created_at?: string
          end_time?: string
          file_link?: string | null
          grade?: string | null
          id?: string
          meeting_link?: string | null
          next_topics?: string | null
          notes?: string | null
          past_topics?: string | null
          platform?: string
          recurrence_id?: string | null
          recurrence_until?: string | null
          session_date?: string
          start_time?: string
          student_name?: string
        }
        Relationships: []
      }
      time_off: {
        Row: {
          created_at: string
          end_time: string
          from_date: string
          id: string
          start_time: string
          to_date: string | null
          weekday: number
        }
        Insert: {
          created_at?: string
          end_time: string
          from_date: string
          id?: string
          start_time: string
          to_date?: string | null
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          from_date?: string
          id?: string
          start_time?: string
          to_date?: string | null
          weekday?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_ai_jobs: {
        Row: {
          attempts: number
          body: string | null
          completed_at: string | null
          error: string | null
          id: string
          kind: string
          media_id: string | null
          media_mime: string | null
          message_id: string
          next_attempt_at: string
          provider_ids: string[]
          received_at: string
          reply: string | null
          sender: string
          state: string
          worksheet_path: string | null
        }
        Insert: {
          attempts?: number
          body?: string | null
          completed_at?: string | null
          error?: string | null
          id?: string
          kind: string
          media_id?: string | null
          media_mime?: string | null
          message_id: string
          next_attempt_at?: string
          provider_ids?: string[]
          received_at?: string
          reply?: string | null
          sender: string
          state?: string
          worksheet_path?: string | null
        }
        Update: {
          attempts?: number
          body?: string | null
          completed_at?: string | null
          error?: string | null
          id?: string
          kind?: string
          media_id?: string | null
          media_mime?: string | null
          message_id?: string
          next_attempt_at?: string
          provider_ids?: string[]
          received_at?: string
          reply?: string | null
          sender?: string
          state?: string
          worksheet_path?: string | null
        }
        Relationships: []
      }
      whatsapp_connection_state: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      whatsapp_outbound: {
        Row: {
          accepted_at: string | null
          attempts: number
          created_at: string
          decision: string
          delivered_at: string | null
          error: string | null
          failed_at: string | null
          id: string
          next_attempt_at: string
          provider_id: string | null
          read_at: string | null
          recipient: string
          request_id: string
          sent_at: string | null
          state: string
          status_errors: Json | null
          template_name: string
        }
        Insert: {
          accepted_at?: string | null
          attempts?: number
          created_at?: string
          decision: string
          delivered_at?: string | null
          error?: string | null
          failed_at?: string | null
          id?: string
          next_attempt_at?: string
          provider_id?: string | null
          read_at?: string | null
          recipient: string
          request_id: string
          sent_at?: string | null
          state?: string
          status_errors?: Json | null
          template_name: string
        }
        Update: {
          accepted_at?: string | null
          attempts?: number
          created_at?: string
          decision?: string
          delivered_at?: string | null
          error?: string | null
          failed_at?: string | null
          id?: string
          next_attempt_at?: string
          provider_id?: string | null
          read_at?: string | null
          recipient?: string
          request_id?: string
          sent_at?: string | null
          state?: string
          status_errors?: Json | null
          template_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbound_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "emergency_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_status_events: {
        Row: {
          applied_at: string | null
          delivery_id: string
          errors: Json | null
          id: string
          item_index: number
          provider_at: string
          provider_id: string
          status: string
        }
        Insert: {
          applied_at?: string | null
          delivery_id: string
          errors?: Json | null
          id?: string
          item_index: number
          provider_at: string
          provider_id: string
          status: string
        }
        Update: {
          applied_at?: string | null
          delivery_id?: string
          errors?: Json | null
          id?: string
          item_index?: number
          provider_at?: string
          provider_id?: string
          status?: string
        }
        Relationships: []
      }
      whatsapp_webhook_events: {
        Row: {
          delivery_id: string
          event: string
          id: string
          next_attempt_at: string
          payload: Json
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        Insert: {
          delivery_id: string
          event: string
          id?: string
          next_attempt_at?: string
          payload: Json
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          delivery_id?: string
          event?: string
          id?: string
          next_attempt_at?: string
          payload?: Json
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      booking_last_day: {
        Args: { _date: string; _frequency: string }
        Returns: string
      }
      claim_whatsapp_ai_jobs: {
        Args: { _limit: number }
        Returns: {
          attempts: number
          body: string | null
          completed_at: string | null
          error: string | null
          id: string
          kind: string
          media_id: string | null
          media_mime: string | null
          message_id: string
          next_attempt_at: string
          provider_ids: string[]
          received_at: string
          reply: string | null
          sender: string
          state: string
          worksheet_path: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "whatsapp_ai_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_whatsapp_reply: { Args: { _id: string }; Returns: boolean }
      enqueue_whatsapp_ai: { Args: { _payload: Json }; Returns: undefined }
      get_public_schedule: {
        Args: { _from: string; _to: string }
        Returns: {
          end_time: string
          id: string
          meeting_link: string
          next_topics: string
          past_topics: string
          session_date: string
          start_time: string
        }[]
      }
      get_public_time_off: {
        Args: { _from: string; _to: string }
        Returns: {
          end_time: string
          from_date: string
          id: string
          start_time: string
          to_date: string
          weekday: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      overlaps_break: {
        Args: { _date: string; _et: string; _st: string }
        Returns: boolean
      }
      process_whatsapp_inbox: { Args: { _id: string }; Returns: undefined }
      public_slot_unavailable: {
        Args: { _date: string; _et: string; _st: string }
        Returns: boolean
      }
      reconcile_whatsapp_statuses: { Args: never; Returns: undefined }
      recover_whatsapp_inbox: { Args: never; Returns: undefined }
      review_booking_request: {
        Args: { _approve: boolean; _id: string; _platform?: string }
        Returns: undefined
      }
      save_session_series: {
        Args: {
          _id?: string
          _session: Json
          _until?: string
          _weekly?: boolean
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
