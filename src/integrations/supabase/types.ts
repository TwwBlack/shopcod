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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      ai_agents: {
        Row: {
          limit_reached_message: string | null;
          adaptive_enabled: boolean
          avatar_url: string | null
          created_at: string
          custom_instructions: string | null
          greeting: string | null
          handoff_rules: string | null
          id: string
          is_active: boolean
          name: string
          objective: string
          organization_id: string
          personality: string
          role_title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          limit_reached_message?: string | null;
          adaptive_enabled?: boolean
          avatar_url?: string | null
          created_at?: string
          custom_instructions?: string | null
          greeting?: string | null
          handoff_rules?: string | null
          id?: string
          is_active?: boolean
          name?: string
          objective?: string
          organization_id: string
          personality?: string
          role_title?: string
          updated_at?: string
        }
        Update: {
          limit_reached_message?: string | null;
          adaptive_enabled?: boolean
          avatar_url?: string | null
          created_at?: string
          custom_instructions?: string | null
          greeting?: string | null
          handoff_rules?: string | null
          id?: string
          is_active?: boolean
          name?: string
          objective?: string
          organization_id?: string
          personality?: string
          role_title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_agents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string | null
          props: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id?: string | null
          props?: Json | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string | null
          props?: Json | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          context: Json | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          organization_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          context?: Json | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          organization_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          context?: Json | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          organization_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automations: {
        Row: {
          created_at: string
          delay_minutes: number
          id: string
          is_active: boolean
          message: string
          name: string
          organization_id: string
          requires_consent: boolean
          trigger_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delay_minutes?: number
          id?: string
          is_active?: boolean
          message: string
          name: string
          organization_id: string
          requires_consent?: boolean
          trigger_type: string
        }
        Update: {
          created_at?: string
          delay_minutes?: number
          id?: string
          is_active?: boolean
          message?: string
          name?: string
          organization_id?: string
          requires_consent?: boolean
          trigger_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "automations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_events: {
        Row: {
          billing_period: string | null
          created_at: string
          customer_email: string | null
          error: string | null
          event_type: string
          external_id: string | null
          id: string
          organization_id: string | null
          payload: Json | null
          plan_code: string | null
          processed_at: string | null
          provider: string
          status: string
        }
        ComputedFields: never
        Insert: {
          billing_period?: string | null
          created_at?: string
          customer_email?: string | null
          error?: string | null
          event_type: string
          external_id?: string | null
          id?: string
          organization_id?: string | null
          payload?: Json | null
          plan_code?: string | null
          processed_at?: string | null
          provider?: string
          status?: string
        }
        Update: {
          billing_period?: string | null
          created_at?: string
          customer_email?: string | null
          error?: string | null
          event_type?: string
          external_id?: string | null
          id?: string
          organization_id?: string | null
          payload?: Json | null
          plan_code?: string | null
          processed_at?: string | null
          provider?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      business_profiles: {
        Row: {
          category: string | null
          delivery_info: string | null
          description: string | null
          location: string | null
          opening_hours: string | null
          organization_id: string
          payment_info: string | null
          policies: string | null
          updated_at: string
          warranty_info: string | null
          what_we_sell: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          delivery_info?: string | null
          description?: string | null
          location?: string | null
          opening_hours?: string | null
          organization_id: string
          payment_info?: string | null
          policies?: string | null
          updated_at?: string
          warranty_info?: string | null
          what_we_sell?: string | null
        }
        Update: {
          category?: string | null
          delivery_info?: string | null
          description?: string | null
          location?: string | null
          opening_hours?: string | null
          organization_id?: string
          payment_info?: string | null
          policies?: string | null
          updated_at?: string
          warranty_info?: string | null
          what_we_sell?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_messages: {
        Row: {
          agent_id: string | null
          author: Database["public"]["Enums"]["message_author"]
          content: string
          conversation_id: string
          created_at: string
          direction: string
          external_id: string | null
          id: string
          is_simulated: boolean
          lead_id: string | null
          media_metadata: NonNullable<Json>
          media_mime_type: string | null
          media_path: string | null
          media_size_bytes: number | null
          message_type: string
          organization_id: string
          processing_error: string | null
          processing_status: string
          provider_status: string | null
          response_message_id: string | null
          status_updated_at: string | null
          transcription: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          author: Database["public"]["Enums"]["message_author"]
          content: string
          conversation_id: string
          created_at?: string
          direction?: string
          external_id?: string | null
          id?: string
          is_simulated?: boolean
          lead_id?: string | null
          media_metadata?: NonNullable<Json>
          media_mime_type?: string | null
          media_path?: string | null
          media_size_bytes?: number | null
          message_type?: string
          organization_id: string
          processing_error?: string | null
          processing_status?: string
          provider_status?: string | null
          response_message_id?: string | null
          status_updated_at?: string | null
          transcription?: string | null
        }
        Update: {
          agent_id?: string | null
          author?: Database["public"]["Enums"]["message_author"]
          content?: string
          conversation_id?: string
          created_at?: string
          direction?: string
          external_id?: string | null
          id?: string
          is_simulated?: boolean
          lead_id?: string | null
          media_metadata?: NonNullable<Json>
          media_mime_type?: string | null
          media_path?: string | null
          media_size_bytes?: number | null
          message_type?: string
          organization_id?: string
          processing_error?: string | null
          processing_status?: string
          provider_status?: string | null
          response_message_id?: string | null
          status_updated_at?: string | null
          transcription?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_response_message_id_fkey"
            columns: ["response_message_id"]
            isOneToOne: false
            referencedRelation: "conversation_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          limit_notice_at: string | null;
          agent_id: string | null
          channel: string
          communication_preferences: NonNullable<Json>
          created_at: string
          id: string
          is_simulation: boolean
          last_message_at: string
          lead_id: string | null
          memory: NonNullable<Json>
          mode: Database["public"]["Enums"]["conversation_mode"]
          organization_id: string
          processing_token: string | null
          processing_until: string | null
          summary: string | null
          summary_message_count: number
          title: string | null
        }
        ComputedFields: never
        Insert: {
          limit_notice_at?: string | null;
          agent_id?: string | null
          channel?: string
          communication_preferences?: NonNullable<Json>
          created_at?: string
          id?: string
          is_simulation?: boolean
          last_message_at?: string
          lead_id?: string | null
          memory?: NonNullable<Json>
          mode?: Database["public"]["Enums"]["conversation_mode"]
          organization_id: string
          processing_token?: string | null
          processing_until?: string | null
          summary?: string | null
          summary_message_count?: number
          title?: string | null
        }
        Update: {
          limit_notice_at?: string | null;
          agent_id?: string | null
          channel?: string
          communication_preferences?: NonNullable<Json>
          created_at?: string
          id?: string
          is_simulation?: boolean
          last_message_at?: string
          lead_id?: string | null
          memory?: NonNullable<Json>
          mode?: Database["public"]["Enums"]["conversation_mode"]
          organization_id?: string
          processing_token?: string | null
          processing_until?: string | null
          summary?: string | null
          summary_message_count?: number
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_logs: {
        Row: {
          context: Json | null
          created_at: string
          id: string
          integration: string
          level: string
          message: string
          organization_id: string | null
        }
        ComputedFields: never
        Insert: {
          context?: Json | null
          created_at?: string
          id?: string
          integration: string
          level?: string
          message: string
          organization_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          id?: string
          integration?: string
          level?: string
          message?: string
          organization_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_entries: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          organization_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          kind?: string
          organization_id: string
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          organization_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          organization_id: string
          phone: string | null
          source: string
          status: Database["public"]["Enums"]["lead_status"]
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          organization_id: string
          phone?: string | null
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          tags?: string[]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          organization_id?: string
          phone?: string | null
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          channel: string
          enabled: boolean
          event_type: string
          id: string
          scope: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          enabled?: boolean
          event_type: string
          id?: string
          scope: string
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          enabled?: boolean
          event_type?: string
          id?: string
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          organization_id: string
          read_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          organization_id: string
          read_at?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          organization_id?: string
          read_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          blocked_at: string | null
          blocked_reason: string | null
          created_at: string
          id: string
          name: string
          onboarding_completed_at: string | null
          onboarding_step: number
          owner_id: string
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          id?: string
          name: string
          onboarding_completed_at?: string | null
          onboarding_step?: number
          owner_id: string
          slug?: string | null
        }
        Update: {
          blocked_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          id?: string
          name?: string
          onboarding_completed_at?: string | null
          onboarding_step?: number
          owner_id?: string
          slug?: string | null
        }
        Relationships: []
      }
      plan_grants: {
        Row: {
          created_at: string
          custom_limits: Json | null
          ends_at: string
          granted_by: string
          id: string
          organization_id: string
          plan_code: string
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_limits?: Json | null
          ends_at: string
          granted_by: string
          id?: string
          organization_id: string
          plan_code: string
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_limits?: Json | null
          ends_at?: string
          granted_by?: string
          id?: string
          organization_id?: string
          plan_code?: string
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_grants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_grants_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
      plans: {
        Row: {
          cakto_checkout_url_monthly: string | null
          cakto_checkout_url_yearly: string | null
          capabilities: NonNullable<Json>
          code: string
          description: string | null
          features: NonNullable<Json>
          is_active: boolean
          is_recommended: boolean
          limits: NonNullable<Json>
          name: string
          price_month_cents: number
          price_year_cents: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cakto_checkout_url_monthly?: string | null
          cakto_checkout_url_yearly?: string | null
          capabilities?: NonNullable<Json>
          code: string
          description?: string | null
          features?: NonNullable<Json>
          is_active?: boolean
          is_recommended?: boolean
          limits?: NonNullable<Json>
          name: string
          price_month_cents: number
          price_year_cents: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          cakto_checkout_url_monthly?: string | null
          cakto_checkout_url_yearly?: string | null
          capabilities?: NonNullable<Json>
          code?: string
          description?: string | null
          features?: NonNullable<Json>
          is_active?: boolean
          is_recommended?: boolean
          limits?: NonNullable<Json>
          name?: string
          price_month_cents?: number
          price_year_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_media: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          kind: string
          mime_type: string
          organization_id: string
          product_id: string | null
          size_bytes: number
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind: string
          mime_type: string
          organization_id: string
          product_id?: string | null
          size_bytes: number
          sort_order?: number
          storage_path: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          mime_type?: string
          organization_id?: string
          product_id?: string | null
          size_bytes?: number
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_media_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_media_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          extra_info: string | null
          id: string
          image_url: string | null
          is_available: boolean
          name: string
          organization_id: string
          payment_link: string | null
          price_cents: number
          price_options: Json
          promo_price_cents: number | null
          sku: string | null
          status: Database["public"]["Enums"]["product_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          extra_info?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          name: string
          organization_id: string
          payment_link?: string | null
          price_cents?: number
          price_options?: Json
          promo_price_cents?: number | null
          sku?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          extra_info?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          name?: string
          organization_id?: string
          payment_link?: string | null
          price_cents?: number
          price_options?: Json
          promo_price_cents?: number | null
          sku?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          last_login_at: string | null
          phone: string | null
          theme_preference: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          last_login_at?: string | null
          phone?: string | null
          theme_preference?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          last_login_at?: string | null
          phone?: string | null
          theme_preference?: string
          updated_at?: string
        }
        Relationships: []
      }
      sales: {
        Row: {
          amount_cents: number
          confirmed_at: string
          confirmed_by: string | null
          conversation_id: string | null
          created_at: string
          id: string
          lead_id: string | null
          organization_id: string
          product_id: string | null
          product_name: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          confirmed_at?: string
          confirmed_by?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          organization_id: string
          product_id?: string | null
          product_name?: string | null
          source?: string
        }
        Update: {
          amount_cents?: number
          confirmed_at?: string
          confirmed_by?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          organization_id?: string
          product_id?: string | null
          product_name?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          billing_period: string
          cancel_reason: string | null
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          id: string
          last_event_at: string | null
          organization_id: string
          plan_code: string
          provider: string
          provider_customer_id: string | null
          provider_subscription_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_period?: string
          cancel_reason?: string | null
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          id?: string
          last_event_at?: string | null
          organization_id: string
          plan_code: string
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Update: {
          billing_period?: string
          cancel_reason?: string | null
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          id?: string
          last_event_at?: string | null
          organization_id?: string
          plan_code?: string
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          from_staff: boolean
          id: string
          is_internal: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          from_staff?: boolean
          id?: string
          is_internal?: boolean
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          from_staff?: boolean
          id?: string
          is_internal?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          admin_reply: string | null
          attachment_path: string | null
          category: string | null
          created_at: string
          id: string
          kind: string
          message: string
          organization_id: string | null
          rating: number | null
          replied_at: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          attachment_path?: string | null
          category?: string | null
          created_at?: string
          id?: string
          kind: string
          message: string
          organization_id?: string | null
          rating?: number | null
          replied_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_reply?: string | null
          attachment_path?: string | null
          category?: string | null
          created_at?: string
          id?: string
          kind?: string
          message?: string
          organization_id?: string | null
          rating?: number | null
          replied_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_records: {
        Row: {
          created_at: string
          id: string
          metric: string
          organization_id: string
          period_month: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metric: string
          organization_id: string
          period_month?: string
          quantity?: number
        }
        Update: {
          created_at?: string
          id?: string
          metric?: string
          organization_id?: string
          period_month?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "usage_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string | null
          metadata: NonNullable<Json>
          organization_id: string | null
          read_at: string | null
          recipient_user_id: string
          related_entity_id: string | null
          related_entity_type: string | null
          scope: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          metadata?: NonNullable<Json>
          organization_id?: string | null
          read_at?: string | null
          recipient_user_id: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          scope?: string
          title: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          metadata?: NonNullable<Json>
          organization_id?: string | null
          read_at?: string | null
          recipient_user_id?: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          scope?: string
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_connections: {
        Row: {
          created_at: string
          id: string
          label: string
          last_checked_at: string | null
          last_error: string | null
          organization_id: string
          phone_number: string | null
          provider: string
          provider_instance_id: string | null
          provider_instance_name: string | null
          provider_token: string | null
          status: Database["public"]["Enums"]["integration_status"]
          updated_at: string
          webhook_secret: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string
          last_checked_at?: string | null
          last_error?: string | null
          organization_id: string
          phone_number?: string | null
          provider?: string
          provider_instance_id?: string | null
          provider_instance_name?: string | null
          provider_token?: string | null
          status?: Database["public"]["Enums"]["integration_status"]
          updated_at?: string
          webhook_secret?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          last_checked_at?: string | null
          last_error?: string | null
          organization_id?: string
          phone_number?: string | null
          provider?: string
          provider_instance_id?: string | null
          provider_instance_name?: string | null
          provider_token?: string | null
          status?: Database["public"]["Enums"]["integration_status"]
          updated_at?: string
          webhook_secret?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_seller_conversation: {
        Args: {
          p_conversation_id: string
          p_organization_id: string
          p_token: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_org_admin: { Args: { _org: string }; Returns: boolean }
      is_org_member: { Args: { _org: string }; Returns: boolean }
      notify_admins: {
        Args: {
          _entity_id: string
          _entity_type: string
          _link: string
          _message: string
          _metadata?: Json
          _title: string
          _type: string
        }
        Returns: undefined
      }
      org_has_active_access: { Args: { _org: string }; Returns: boolean }
      release_seller_conversation: {
        Args: {
          p_conversation_id: string
          p_organization_id: string
          p_token: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
      conversation_mode: "ai" | "human" | "paused"
      integration_status:
        | "not_configured"
        | "awaiting_credentials"
        | "connecting"
        | "connected"
        | "error"
        | "disconnected"
      lead_status:
        | "novo"
        | "em_atendimento"
        | "interessado"
        | "quente"
        | "aguardando_pagamento"
        | "cliente"
        | "perdido"
      message_author: "customer" | "ai" | "human" | "system"
      org_member_role: "owner" | "admin" | "member"
      product_status: "active" | "draft" | "archived"
      subscription_status:
        | "trial"
        | "active"
        | "past_due"
        | "canceled"
        | "expired"
        | "payment_pending"
        | "suspended"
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
      conversation_mode: ["ai", "human", "paused"],
      integration_status: [
        "not_configured",
        "awaiting_credentials",
        "connecting",
        "connected",
        "error",
        "disconnected",
      ],
      lead_status: [
        "novo",
        "em_atendimento",
        "interessado",
        "quente",
        "aguardando_pagamento",
        "cliente",
        "perdido",
      ],
      message_author: ["customer", "ai", "human", "system"],
      org_member_role: ["owner", "admin", "member"],
      product_status: ["active", "draft", "archived"],
      subscription_status: [
        "trial",
        "active",
        "past_due",
        "canceled",
        "expired",
        "payment_pending",
        "suspended",
      ],
    },
  },
} as const
