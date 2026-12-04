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
      lessons: {
        Row: {
          created_at: string
          date: string
          end_time: string
          homework: string
          homework_done: boolean
          id: string
          kind: string
          original_date: string | null
          original_end_time: string | null
          original_start_time: string | null
          pay: string
          start_time: string
          status: string
          student_id: string
          title: string
          tutor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_time: string
          homework?: string
          homework_done?: boolean
          id?: string
          kind?: string
          original_date?: string | null
          original_end_time?: string | null
          original_start_time?: string | null
          pay?: string
          start_time: string
          status?: string
          student_id: string
          title?: string
          tutor_id?: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string
          homework?: string
          homework_done?: boolean
          id?: string
          kind?: string
          original_date?: string | null
          original_end_time?: string | null
          original_start_time?: string | null
          pay?: string
          start_time?: string
          status?: string
          student_id?: string
          title?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          created_at: string
          file_path: string
          id: string
          kind: string
          size_bytes: number
          student_id: string
          title: string
          tutor_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_path?: string
          id?: string
          kind?: string
          size_bytes?: number
          student_id: string
          title: string
          tutor_id?: string
          url?: string
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          kind?: string
          size_bytes?: number
          student_id?: string
          title?: string
          tutor_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "materials_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          sender_name: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          sender_name?: string
          student_id: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          sender_name?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: string
          created_at: string
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          created_at?: string
          full_name?: string
          id: string
        }
        Update: {
          avatar?: string
          created_at?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          color: string
          created_at: string
          id: string
          invite_code: string
          name: string
          parent_phone: string
          parent_user_id: string | null
          pay_scheme: string
          phone: string
          price: number
          student_user_id: string | null
          subject: string
          topics_done: number
          topics_total: number
          tutor_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          invite_code?: string
          name: string
          parent_phone?: string
          parent_user_id?: string | null
          pay_scheme?: string
          phone?: string
          price?: number
          student_user_id?: string | null
          subject?: string
          topics_done?: number
          topics_total?: number
          tutor_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          invite_code?: string
          name?: string
          parent_phone?: string
          parent_user_id?: string | null
          pay_scheme?: string
          phone?: string
          price?: number
          student_user_id?: string | null
          subject?: string
          topics_done?: number
          topics_total?: number
          tutor_id?: string
        }
        Relationships: []
      }
      topics: {
        Row: {
          created_at: string
          done: boolean
          id: string
          student_id: string
          title: string
          tutor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done?: boolean
          id?: string
          student_id: string
          title: string
          tutor_id?: string
        }
        Update: {
          created_at?: string
          done?: boolean
          id?: string
          student_id?: string
          title?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topics_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_settings: {
        Row: {
          bank: string
          cancel_hours: number
          card: string
          default_minutes: number
          pay_comment: string
          pay_phone: string
          qr_path: string
          telegram: string
          tutor_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank?: string
          cancel_hours?: number
          card?: string
          default_minutes?: number
          pay_comment?: string
          pay_phone?: string
          qr_path?: string
          telegram?: string
          tutor_id?: string
          updated_at?: string
        }
        Update: {
          bank?: string
          cancel_hours?: number
          card?: string
          default_minutes?: number
          pay_comment?: string
          pay_phone?: string
          qr_path?: string
          telegram?: string
          tutor_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_conversation: {
        Args: { _channel: string; _sid: string }
        Returns: boolean
      }
      can_access_student: { Args: { _sid: string }; Returns: boolean }
      claim_invite: { Args: { _code: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_messages_read: { Args: { _ids: string[] }; Returns: undefined }
      parent_mark_paid: { Args: { _lesson: string }; Returns: undefined }
      set_my_account_type: { Args: { _type: string }; Returns: undefined }
      student_mark_homework: {
        Args: { _done: boolean; _lesson: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "tutor" | "student" | "parent"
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
      app_role: ["tutor", "student", "parent"],
    },
  },
} as const
