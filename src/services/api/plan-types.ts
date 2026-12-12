/**
 * The research job as the server sends it (copilot/state.py builds `state`). Every field is optional:
 * a running job fills them in step by step, and older saved jobs lack newer fields. Only the fields the
 * app shows are typed; mappers in plans.ts make sure arrays are arrays.
 */
export type JobStatus = 'queued' | 'running' | 'done' | 'stopped' | 'failed' | 'answered' | 'clarify' | 'digest';

export type CandidateStatus =
  | 'discovered'
  | 'checking_regulations'
  | 'legal_open'
  | 'closed'
  | 'unresolved'
  | 'conditions_ok'
  | 'conditions_risk'
  | 'not_checked'
  | 'recommended';

export type VerdictKind = 'fishing' | 'scouting' | 'none' | 'species_absent';

export type Trip = {
  species?: string;
  location?: string;
  waterbody?: string;
  date?: string;
  date_defaulted?: boolean;
  method?: string;
  state?: string;
};

export type Quote = { quote?: string; url?: string };

export type Regulation = {
  status?: string;
  reach_name?: string;
  reach_url?: string;
  reach_boundaries_quote?: string;
  annual_rule_quote?: string;
  season_on_trip_date?: string;
  species_rule_summary?: string;
  gear_rules?: string;
  retention_rules?: string;
  license_requirements?: string;
  license_url?: string;
  emergency_effect?: string;
  emergency_quote?: string;
  emergency_url?: string;
  reasoning?: string;
  issues?: string[];
  in_language?: Partial<Record<'species_rule_summary' | 'gear_rules' | 'retention_rules' | 'license_requirements', string>>;
  emergency_review?: { state?: string; reason?: string; matches?: { title?: string; url?: string }[] };
};

export type HourlyWeather = {
  time: string;
  temp_f?: number;
  feels_f?: number;
  wind_mph?: number;
  gust_mph?: number;
  wind_dir?: number;
  rain_chance?: number;
  pressure_hpa?: number;
};

export type SeriesPoint = { time?: string; x?: string; value: number };

export type Conditions = {
  hazards?: string[];
  cautions?: string[];
  gaps?: string[];
  point?: { label?: string };
  weather?: {
    hours?: HourlyWeather[];
    sun?: { sunrise?: string; sunset?: string };
    moon?: { phase?: string; illumination?: number };
    past_72h_rain_in?: number;
  };
  river?: {
    station?: string;
    station_id?: string;
    distance_km?: number;
    series?: Record<string, { unit?: string; points: SeriesPoint[] }>;
  };
  tide?: { station?: string; station_id?: string; events: { type: string; time: string; height_ft?: number }[] };
  alerts?: { items?: { event?: string; headline?: string }[] };
};

export type Candidate = {
  id: string;
  name: string;
  rank?: number;
  status?: CandidateStatus | string;
  status_reason?: string;
  description?: string;
  history?: string[];
  coordinates?: { latitude: number; longitude: number; source?: string };
  place_precision?: string;
  regulation?: Regulation;
  conditions?: Conditions;
};

export type Recommendation = {
  kind?: VerdictKind;
  summary?: string;
  primary_id?: string;
  window?: { start: string; end: string; reason?: string };
  why?: string[];
  tips?: string[];
  options?: string[];
  alternative_notes?: Record<string, string>;
  next_questions?: string[];
  evidence?: Quote;
};

export type CatchReport = {
  posted_date?: string;
  location?: string;
  outcome?: string;
  technique?: string;
  quote?: string;
  url?: string;
  category?: string;
};

export type DigestPost = {
  platform?: string;
  posted_date?: string;
  outcome?: string;
  summary?: string;
  title?: string;
  location?: string;
  technique?: string;
  url?: string;
  relevant?: boolean;
};

export type RigComponent = {
  name: string;
  spec?: string;
  connection?: string;
  basis?: string;
  source_url?: string;
};

export type Setup = {
  rig_name?: string;
  summary?: string;
  components?: RigComponent[];
  steps?: string[];
  techniques?: string[];
  bait_options?: string[];
  gear_rule_check?: string;
  checks?: { problems?: string[]; repaired?: boolean; local_sources?: number };
};

export type Source = { title?: string; url: string; cited?: boolean };

export type JobState = {
  phase?: string;
  stage?: string;
  mode?: string;
  done_stages?: string[];
  trip?: Trip;
  candidates?: Candidate[];
  recommendation?: Recommendation;
  reports?: CatchReport[];
  social_digest?: { overall?: string; posts?: DigestPost[] };
  setup?: Setup;
  gaps?: string[];
  changes?: string[];
  refresh?: { date?: string; from_date?: string };
  run_phase?: { phase?: string; reasoning?: string; fish_now_at?: string[] };
  searches?: { query?: string; sources?: number }[];
  // Chat answers
  answer?: string;
  sources?: Source[] | Record<string, { state?: string }>;
  plan_offers?: { label: string; request: string; anyway?: boolean }[];
  /** Echo's daily briefing (copilot/digest.py), on a job whose status is digest. */
  digest?: { date?: string; headline?: string; spots?: DigestSpot[] };
  /** What Echo did for the user while answering (copilot/echo_tools.py), each with the page it links to. */
  echo?: { done?: { text: string; link?: string }[] };
  plan_offer?: { label: string; request: string; anyway?: boolean };
  off_topic?: boolean;
  next_questions?: string[];
  // Clarifying question
  question?: string;
  options?: string[];
};

export type JobEvent = { message: string; time?: number };

export type Job = {
  id: string;
  status: JobStatus;
  state: JobState;
  events: JobEvent[];
  error?: string;
  feedback?: { rating: 1 | -1; comment: string } | null;
};

export type Message = { role: 'user' | 'assistant'; content: string; job_id: string | null; created: number };

export type Conversation = { id: string; title: string; updated: number; messages: Message[] };

export type ConversationSummary = { id: string; title: string; updated: number };

export type SeasonPhase = 'early' | 'peak' | 'late' | 'closed' | 'off_season' | 'unknown';
export type DigestSpot = {
  water: string;
  species: string;
  phase?: SeasonPhase;
  phase_changed?: boolean;
  news?: boolean;
  line?: string;
  conversation_id: string;
};
