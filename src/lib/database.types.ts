// Tipi scritti a mano nel formato di `supabase gen types typescript`.
// Quando il progetto Supabase è attivo, rigenerali con `npm run db:types`.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Row<T> = T
type Insert<T, Optional extends keyof T> = Omit<T, Optional> & Partial<Pick<T, Optional>>

type AdminRow = { user_id: string; created_at: string }

type CatalogItemRow = {
  id: string
  kind: Database['public']['Enums']['catalog_kind']
  name: string
  image_url: string | null
  notes: string | null
  tags: string[]
  metadata: Json
  is_active: boolean
  created_at: string
}

type EventRow = {
  id: string
  code: string
  title: string
  date_label: string | null
  description: string | null
  status: Database['public']['Enums']['event_status']
  voting_deadline: string | null
  expected_guests: number | null
  section_order: string[]
  contributions_enabled: boolean
  poster_config: Json
  created_by: string | null
  created_at: string
}

/** Note private dell'admin, fuori da events perché gli ospiti leggono events */
type EventAdminNotesRow = {
  event_id: string
  notes: string
  updated_at: string
}

type ParticipantRow = {
  id: string
  event_id: string
  user_id: string
  display_name: string
  plus_ones: number
  plus_one_names: string[]
  /** quando l'ospite ha confermato le sue scelte con submit_votes() */
  submitted_at: string | null
  created_at: string
}

type PollRow = {
  id: string
  event_id: string
  kind: Database['public']['Enums']['poll_kind']
  title: string
  mode: Database['public']['Enums']['poll_mode']
  visibility: Database['public']['Enums']['results_visibility']
  allow_guest_proposals: boolean
  deadline: string | null
  info_note: string | null
  position: number
}

type PollOptionRow = {
  id: string
  poll_id: string
  catalog_item_id: string | null
  label: string
  image_url: string | null
  metadata: Json
  proposed_by: string | null
  brought_by: string | null
  created_at: string
}

type VoteRow = {
  id: string
  poll_id: string
  option_id: string
  participant_id: string
  created_at: string
}

type ContributionSlotRow = {
  id: string
  event_id: string
  category: Database['public']['Enums']['contribution_category']
  label: string
  quantity_needed: number
  position: number
}

type ContributionRow = {
  id: string
  event_id: string
  participant_id: string
  slot_id: string | null
  category: Database['public']['Enums']['contribution_category']
  description: string | null
  created_at: string
}

type Table<R, Opt extends keyof R> = {
  Row: Row<R>
  Insert: Insert<R, Opt>
  Update: Partial<R>
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      admins: Table<AdminRow, 'created_at'>
      catalog_items: Table<CatalogItemRow, 'id' | 'image_url' | 'notes' | 'tags' | 'metadata' | 'is_active' | 'created_at'>
      events: Table<
        EventRow,
        | 'id' | 'code' | 'date_label' | 'description' | 'status' | 'voting_deadline' | 'expected_guests'
        | 'section_order' | 'contributions_enabled' | 'poster_config' | 'created_by' | 'created_at'
      >
      event_admin_notes: Table<EventAdminNotesRow, 'notes' | 'updated_at'>
      participants: Table<ParticipantRow, 'id' | 'plus_ones' | 'plus_one_names' | 'submitted_at' | 'created_at'>
      polls: Table<PollRow, 'id' | 'mode' | 'visibility' | 'allow_guest_proposals' | 'deadline' | 'info_note' | 'position'>
      poll_options: Table<
        PollOptionRow,
        'id' | 'catalog_item_id' | 'image_url' | 'metadata' | 'proposed_by' | 'brought_by' | 'created_at'
      >
      votes: Table<VoteRow, 'id' | 'created_at'>
      contribution_slots: Table<ContributionSlotRow, 'id' | 'quantity_needed' | 'position'>
      contributions: Table<ContributionRow, 'id' | 'slot_id' | 'description' | 'created_at'>
    }
    Views: { [_ in never]: never }
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean }
      peek_event: {
        Args: { p_code: string }
        Returns: {
          event_id: string
          title: string
          date_label: string | null
          status: Database['public']['Enums']['event_status']
        }[]
      }
      join_event: {
        Args: { p_code: string; p_name: string; p_plus_ones?: number; p_plus_one_names?: string[] }
        Returns: { event_id: string; participant_id: string }[]
      }
      cast_vote: { Args: { p_option_id: string }; Returns: boolean }
      submit_votes: { Args: { p_event_id: string; p_option_ids: string[] }; Returns: string }
      claim_slot: { Args: { p_slot_id: string; p_description?: string }; Returns: string }
      regenerate_event_code: { Args: { p_event_id: string }; Returns: string }
      admin_event_stats: {
        Args: Record<string, never>
        Returns: { event_id: string; participants_count: number; people_count: number; votes_count: number }[]
      }
      my_participant_id: { Args: { p_event_id: string }; Returns: string | null }
      poll_is_open: { Args: { p_poll_id: string }; Returns: boolean }
    }
    Enums: {
      catalog_kind: 'boardgame' | 'switch_game' | 'movie' | 'series' | 'dish'
      event_status: 'draft' | 'open' | 'closed' | 'archived'
      poll_kind: 'menu' | 'boardgame' | 'switch' | 'cinema' | 'custom'
      poll_mode: 'single' | 'multi'
      results_visibility: 'after_vote' | 'after_close' | 'always'
      contribution_category: 'antipasto' | 'primo' | 'secondo' | 'contorno' | 'dolce' | 'bevande' | 'vino' | 'altro'
    }
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicSchema = Database['public']
export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row']
export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update']
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T]
