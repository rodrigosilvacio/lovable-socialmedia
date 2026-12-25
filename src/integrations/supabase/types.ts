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
      candidate_analyses: {
        Row: {
          candidate_id: string
          created_at: string
          error: string | null
          id: string
          input_hash: string
          job_id: string
          result: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          error?: string | null
          id?: string
          input_hash: string
          job_id: string
          result?: Json | null
          status?: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          error?: string | null
          id?: string
          input_hash?: string
          job_id?: string
          result?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_analyses_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_analyses_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_mentions: {
        Row: {
          comment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          user_id: string
        }
        Update: {
          comment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_mentions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "job_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_mentions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          author_id: string
          candidate_id: string
          created_at: string
          id: string
          job_id: string | null
          job_title: string
          last_message: string | null
          last_message_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          candidate_id: string
          created_at?: string
          id?: string
          job_id?: string | null
          job_title: string
          last_message?: string | null
          last_message_at?: string
        }
        Update: {
          author_id?: string
          candidate_id?: string
          created_at?: string
          id?: string
          job_id?: string | null
          job_title?: string
          last_message?: string | null
          last_message_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id?: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_id_fkey"
            columns: ["followed_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          job_id: string
          moderation_status: Database["public"]["Enums"]["moderation_status"]
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          job_id: string
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          job_id?: string
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "job_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_comments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_matches: {
        Row: {
          analysis_consent: boolean
          created_at: string
          job_id: string
          linkedin_url: string | null
          resume_name: string | null
          resume_path: string | null
          share_profile_resume: boolean
          status: string
          status_updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_consent?: boolean
          created_at?: string
          job_id: string
          linkedin_url?: string | null
          resume_name?: string | null
          resume_path?: string | null
          share_profile_resume?: boolean
          status?: string
          status_updated_at?: string | null
          user_id?: string
        }
        Update: {
          analysis_consent?: boolean
          created_at?: string
          job_id?: string
          linkedin_url?: string | null
          resume_name?: string | null
          resume_path?: string | null
          share_profile_resume?: boolean
          status?: string
          status_updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_matches_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          author_id: string
          closed_at: string | null
          company: string
          contact: string | null
          contract_type: string | null
          created_at: string
          description: string
          expires_at: string
          id: string
          is_remote: boolean
          location: string
          moderation_status: Database["public"]["Enums"]["moderation_status"]
          salary_max: number | null
          salary_min: number | null
          seniority: string | null
          status: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at: string
          work_model: string
          job_search_text: string | null
        }
        ComputedFields: "job_search_text"
        Insert: {
          author_id?: string
          closed_at?: string | null
          company: string
          contact?: string | null
          contract_type?: string | null
          created_at?: string
          description: string
          expires_at?: string
          id?: string
          is_remote?: boolean
          location: string
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          salary_max?: number | null
          salary_min?: number | null
          seniority?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at?: string
          work_model?: string
        }
        Update: {
          author_id?: string
          closed_at?: string | null
          company?: string
          contact?: string | null
          contract_type?: string | null
          created_at?: string
          description?: string
          expires_at?: string
          id?: string
          is_remote?: boolean
          location?: string
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          salary_max?: number | null
          salary_min?: number | null
          seniority?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          updated_at?: string
          work_model?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: Database["public"]["Enums"]["moderation_action"]
          comment_id: string | null
          created_at: string
          id: string
          job_id: string | null
          moderator_id: string | null
          reason: string | null
          target_author_id: string | null
          target_summary: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["moderation_action"]
          comment_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          moderator_id?: string | null
          reason?: string | null
          target_author_id?: string | null
          target_summary: string
          target_type: string
        }
        Update: {
          action?: Database["public"]["Enums"]["moderation_action"]
          comment_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          moderator_id?: string | null
          reason?: string | null
          target_author_id?: string | null
          target_summary?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "job_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_moderator_id_fkey"
            columns: ["moderator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_target_author_id_fkey"
            columns: ["target_author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          comment_id: string | null
          conversation_id: string | null
          created_at: string
          id: string
          job_id: string | null
          message: string | null
          read_at: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          comment_id?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          message?: string | null
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          comment_id?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          message?: string | null
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "job_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_resumes: {
        Row: {
          experiences: NonNullable<Json>
          skills: string[]
          summary: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          experiences?: NonNullable<Json>
          skills?: string[]
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          experiences?: NonNullable<Json>
          skills?: string[]
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_resumes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          city: string
          created_at: string
          full_name: string
          id: string
          job_title: string
          rules_accepted_at: string
          rules_version: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          city: string
          created_at?: string
          full_name: string
          id: string
          job_title: string
          rules_accepted_at?: string
          rules_version?: number
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          city?: string
          created_at?: string
          full_name?: string
          id?: string
          job_title?: string
          rules_accepted_at?: string
          rules_version?: number
          updated_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          comment_id: string | null
          created_at: string
          details: string | null
          id: string
          job_id: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          job_id?: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
          resolved_at?: string | null
        }
        Update: {
          comment_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          job_id?: string | null
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "job_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_jobs: {
        Row: {
          created_at: string
          job_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          job_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          job_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_jobs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_cleanup_queue: {
        Row: {
          bucket: string
          created_at: string
          id: number
          path: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          id?: never
          path: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: never
          path?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id?: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_moderation: {
        Row: {
          removals_count: number
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
          user_id: string
          warned_at: string | null
        }
        ComputedFields: never
        Insert: {
          removals_count?: number
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
          user_id: string
          warned_at?: string | null
        }
        Update: {
          removals_count?: number
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
          user_id?: string
          warned_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_moderation_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      add_comment: {
        Args: { _body: string; _job_id: string; _mentions?: string[] }
        Returns: string
      }
      blocked_me_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      blocked_with: { Args: { _other: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_suspended: { Args: { _user_id: string }; Returns: boolean }
      job_search_text: {
        Args: { "": Database["public"]["Tables"]["jobs"]["Row"] }
        Returns: {
          error: true
        } & "the function public.job_search_text with parameter or with a single unnamed json/jsonb parameter, but no matches were found in the schema cache"
      }
      moderate_item: {
        Args: {
          _action: Database["public"]["Enums"]["moderation_action"]
          _reason?: string
          _target_id: string
          _target_type: string
        }
        Returns: undefined
      }
      report_reason_label: {
        Args: { _reason: Database["public"]["Enums"]["report_reason"] }
        Returns: string
      }
      review_account: {
        Args: {
          _action: Database["public"]["Enums"]["moderation_action"]
          _reason: string
          _user_id: string
        }
        Returns: undefined
      }
      run_daily_maintenance: { Args: Record<PropertyKey, never>; Returns: Json }
      set_match_status: {
        Args: { _candidate_id: string; _job_id: string; _status: string }
        Returns: undefined
      }
      start_match_conversation: {
        Args: { _candidate_id: string; _job_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      job_status: "open" | "closed"
      moderation_action:
        | "keep"
        | "remove"
        | "suspend"
        | "reinstate"
        | "clear_warning"
      moderation_status: "visible" | "under_review" | "removed"
      report_reason:
        | "fake_or_scam"
        | "charges_candidate"
        | "offensive"
        | "spam"
        | "other"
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
      app_role: ["admin", "moderator", "user"],
      job_status: ["open", "closed"],
      moderation_action: [
        "keep",
        "remove",
        "suspend",
        "reinstate",
        "clear_warning",
      ],
      moderation_status: ["visible", "under_review", "removed"],
      report_reason: [
        "fake_or_scam",
        "charges_candidate",
        "offensive",
        "spam",
        "other",
      ],
    },
  },
} as const
