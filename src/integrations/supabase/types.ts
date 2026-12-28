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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      admin_emails: {
        Row: {
          email: string
        }
        ComputedFields: never
        Insert: {
          email: string
        }
        Update: {
          email?: string
        }
        Relationships: []
      }
      bingo_activities: {
        Row: {
          bingo_id: string
          created_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          bingo_id: string
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          bingo_id?: string
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "bingo_activities_bingo_id_fkey"
            columns: ["bingo_id"]
            isOneToOne: false
            referencedRelation: "bingos"
            referencedColumns: ["id"]
          },
        ]
      }
      bingo_invites: {
        Row: {
          bingo_id: string
          created_at: string
          id: string
          revoked_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          bingo_id: string
          created_at?: string
          id?: string
          revoked_at?: string | null
          token?: string
        }
        Update: {
          bingo_id?: string
          created_at?: string
          id?: string
          revoked_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "bingo_invites_bingo_id_fkey"
            columns: ["bingo_id"]
            isOneToOne: false
            referencedRelation: "bingos"
            referencedColumns: ["id"]
          },
        ]
      }
      bingos: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          size: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          size?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          size?: number
        }
        Relationships: []
      }
      card_cells: {
        Row: {
          activity_id: string
          card_id: string
          frozen: boolean
          id: string
          marked_at: string | null
          position: number
          status: Database["public"]["Enums"]["cell_status"]
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          card_id: string
          frozen?: boolean
          id?: string
          marked_at?: string | null
          position: number
          status?: Database["public"]["Enums"]["cell_status"]
        }
        Update: {
          activity_id?: string
          card_id?: string
          frozen?: boolean
          id?: string
          marked_at?: string | null
          position?: number
          status?: Database["public"]["Enums"]["cell_status"]
        }
        Relationships: [
          {
            foreignKeyName: "card_cells_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "bingo_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_cells_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "card_scores"
            referencedColumns: ["card_id"]
          },
          {
            foreignKeyName: "card_cells_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          bingo_id: string
          created_at: string
          frozen: boolean
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bingo_id: string
          created_at?: string
          frozen?: boolean
          id?: string
          user_id: string
        }
        Update: {
          bingo_id?: string
          created_at?: string
          frozen?: boolean
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_bingo_id_fkey"
            columns: ["bingo_id"]
            isOneToOne: false
            referencedRelation: "bingos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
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
      card_scores: {
        Row: {
          card_id: string | null
          done: number | null
          lines: number | null
          pending: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard: {
        Row: {
          cards_count: number | null
          display_name: string | null
          done: number | null
          lines: number | null
          pending: number | null
          score: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_invite: { Args: { _token: string }; Returns: string }
      create_card: {
        Args: { _bingo_id: string; _user_id: string }
        Returns: string
      }
      enroll_all_participants: { Args: { _bingo_id: string }; Returns: number }
      enroll_participant: {
        Args: { _bingo_id: string; _user_id: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_info: {
        Args: { _token: string }
        Returns: {
          bingo_description: string
          bingo_name: string
          size: number
        }[]
      }
      mark_cell: {
        Args: {
          _cell_id: string
          _status: Database["public"]["Enums"]["cell_status"]
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
      cell_status: "empty" | "pending" | "done"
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
      cell_status: ["empty", "pending", "done"],
    },
  },
} as const
