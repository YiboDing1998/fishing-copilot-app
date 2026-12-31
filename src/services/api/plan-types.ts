/**
 * The research job as the server sends it (copilot/state.py builds `state`). Every field is optional:
 * a running job fills them in step by step, and older saved jobs lack newer fields. Only the fields the
 * app shows are typed; mappers in plans.ts make sure arrays are arrays.
 */
/** A server-selected outing keeps its plan ID from Echo through to the saved catch. Older receipts have no ID. */
export type TripLog = { conversation_id: string; plan_job_id?: string; date?: string; water?: string; state?: string; skunk?: boolean };
export type TripChoice = Required<Pick<TripLog, 'conversation_id' | 'plan_job_id' | 'water' | 'date'>> & {
  reminder_id: string;
  state?: string;
  species?: string;
};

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
  | 'recommended'
  | 'infeasible';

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
  /** The limits in a few words, numbers checked against the rules (rule_language.py glance). */
  glance?: { daily_limit?: string; min_size?: string; gear?: string };
  in_language?: Partial<Record<'species_rule_summary' | 'gear_rules' | 'retention_rules' | 'license_requirements' | 'reasoning', string>>;
  emergency_review?: { state?: string; reason?: string; url?: string; pages_read?: number; matches?: { title?: string; url?: string; text?: string }[] };
  /** Toxins and pollution, for a shellfish trip (pipeline/shellfish.py): what the agency says, its words, where to ask. */
  shellfish?: { status?: string; note: { en: string; zh: string }; quote?: string; url?: string; link?: string };
  /** The place itself is shut (a pier, a park), whatever the season says: copilot/place_closed.py. */
  place_closed?: { note: { en: string; zh: string }; quote?: string; url?: string; read_on?: string };
  spot_in_reach?: string;
  placement_reasoning?: string;
  gear_quote?: string;
  retention_quote?: string;
  license_quote?: string;
  /** Where the rule text came from (the regulation knowledge base or the web), and what it cost. */
  knowledge_base?: { used?: boolean; entries?: string[]; pages_fetched?: number; tokens_in?: number; tokens_out?: number };
};

export type HourlyWeather = {
  time: string;
  /** WMO weather code (Open-Meteo). */
  code?: number;
  temp_f?: number;
  feels_f?: number;
  wind_mph?: number;
  gust_mph?: number;
  wind_dir?: number;
  rain_chance?: number;
  /** All precipitation; snow_in and liquid_in tell snow apart from rain (server 12/20). */
  rain_in?: number;
  snow_in?: number;
  liquid_in?: number | null;
  humidity?: number;
  pressure_hpa?: number;
};

export type SeriesPoint = { time?: string; x?: string; value: number };
export type TimedPoint = { time: string; value: number };
type Sourced = { sources?: Source[] };

export type Conditions = {
  hazards?: string[];
  cautions?: string[];
  gaps?: string[];
  regional?: boolean;
  point?: { label?: string; latitude?: number; longitude?: number };
  sources?: Source[];
  weather?: {
    hours?: HourlyWeather[];
    sun?: { sunrise?: string; sunset?: string };
    moon?: { phase?: string; illumination?: number };
    past_72h_rain_in?: number;
    past_72h_snow_in?: number;
    past_rain_days?: { day: string; rain_in?: number; snow_in?: number }[];
  };
  river?: Sourced & {
    station?: string;
    station_id?: string;
    distance_km?: number;
    series?: Record<string, { unit?: string; points: TimedPoint[]; week?: TimedPoint[] }>;
  };
  water_quality?: Sourced & {
    station?: string;
    station_id?: string;
    distance_km?: number;
    readings?: Record<string, { latest?: number; min_7d?: number; max_7d?: number; unit?: string }>;
  };
  tide?: Sourced & {
    station?: string;
    station_id?: string;
    distance_km?: number;
    events: { type: string; time: string; height_ft?: number }[];
    hourly?: { time: string; height_ft?: number }[];
  };
  waves?: Sourced & { hours?: { time: string; wave_ft?: number; swell_ft?: number; swell_period_s?: number; sst_f?: number }[] };
  alerts?: { items?: { event?: string; headline?: string }[] };
};

/** Reports about the water itself for one spot (copilot water quality research). */
export type WaterQuality = {
  spot_id?: string;
  clarity?: string;
  summary?: string;
  cautions?: string[];
  measured_notes?: string[];
  findings?: { kind: string; status?: string; date?: string; official?: boolean; summary?: string; quote?: string; url?: string }[];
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
  /** river | tidal_river | lake | coast: which condition cards lead. */
  water_type?: string;
  regulation?: Regulation;
  conditions?: Conditions;
  /** What the place is for the way of fishing (server 12/11): a spot, an access onto the ice, a launch, a charter. */
  place_kind?: 'spot' | 'access_point' | 'launch' | 'charter' | string;
  /** A charter operator's own website, phone and harbor, read on its page. */
  contact?: { website?: string; phone?: string; departs_from?: string };
  /** Can this way of fishing be done here on the trip date (copilot/pipeline/feasibility.py). */
  feasibility?: Feasibility;
};

export type Requirement = {
  need: string;
  verdict: 'met' | 'not_met' | 'unverified';
  critical?: boolean;
  reason?: string;
  quote?: string;
  evidence_date?: string;
};
export type Feasibility = { verdict: 'feasible' | 'unverified' | 'infeasible' | 'unchecked'; requirements: Requirement[] };

/** A next request the plan offers when no spot qualifies: its button label and the request it sends. */
export type PlanOption = { label: string; request: string };

export type Recommendation = {
  kind?: VerdictKind;
  summary?: string;
  primary_id?: string;
  window?: { start: string; end: string; reason?: string };
  why?: string[];
  tips?: string[];
  /** Servers before 12/8 sent plain strings; src/services/api/plans.ts turns both into PlanOption. */
  options?: PlanOption[];
  alternative_notes?: Record<string, string>;
  next_questions?: string[];
  evidence?: Quote;
  /** No spot qualifies (noplan.js): why, the open season and when it opens again, the spots checked. */
  case?: 'all_closed' | 'hazardous' | 'unresolved' | 'no_spots' | 'infeasible' | string;
  open_ranges?: { start: string; end: string }[];
  reopens?: string;
  spots?: { id: string; name?: string }[];
};

export type CatchReport = {
  posted_date?: string;
  location?: string;
  outcome?: string;
  technique?: string;
  quote?: string;
  url?: string;
  category?: string;
  platform?: string;
  title?: string;
  date_confirmed?: boolean;
  trip_date?: string;
  species?: string;
  candidate_id?: string;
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
  quote?: string;
  comments_read?: boolean;
};

export type RigComponent = {
  name: string;
  spec?: string;
  /** Where it goes on the rig: rod, reel, line, leader, hook… */
  placement?: string;
  connection?: string;
  basis?: string;
  source_url?: string;
};

export type Setup = {
  /** needs_recheck: the plan changed since the rig was chosen. */
  validity?: { status?: string };
  /** The way of fishing this rig is for, on a day the weather allows (the trip's own day is not safe). */
  weather_hold?: string;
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

/** A paid extra on a plan's rig (copilot/rig_*.py): real product photos, or a drawn picture of the rig. */
export type RigTask = { status?: 'running' | 'done' | 'failed'; started?: number; message?: string };
export type RigProduct = {
  component: number;
  component_name: string;
  title: string;
  url: string;
  brand?: string;
  variant?: string;
  price?: string;
  note?: string;
  photo_file?: string;
};
export type RigImage = RigTask & {
  file?: string;
  attempts?: unknown[];
  approved?: { file?: string } | null;
  check?: { checks?: Record<string, boolean | null>; matches?: boolean | null; problems?: string[]; error?: string } | null;
};
export type RigState = {
  products?: RigTask & { items?: RigProduct[]; gaps?: { component: number; reason: string }[] };
  image?: RigImage;
};

export type RunSummary = {
  seconds?: number;
  tokens: number;
  input: number;
  cached: number;
  output: number;
  calls: number;
  web_searches?: number;
  cost_usd: number;
  billed?: boolean;
  estimated_later?: boolean;
  models?: Record<string, string>;
  stages?: { stage: string; seconds?: number }[];
};

export type JobState = {
  /** The language the plan was written in. */
  language?: string;
  phase?: string;
  stage?: string;
  mode?: string;
  done_stages?: string[];
  trip?: Trip;
  candidates?: Candidate[];
  recommendation?: Recommendation;
  reports?: CatchReport[];
  social_digest?: { overall?: string; posts?: DigestPost[]; skimmed?: number };
  /** Which community sources were searched and how many posts were read (Reports tab). */
  social?: Record<string, { status?: string; posts?: number; threads?: number; reason?: string; queries?: string[] }>;
  monid_spent_usd?: number;
  setup_notes?: { topic?: string; detail?: string; quote?: string; url?: string }[];
  setup?: Setup;
  rig?: RigState;
  water_quality?: WaterQuality;
  gaps?: string[];
  changes?: string[];
  refresh?: { date?: string; from_date?: string };
  /** Made by the daily update of a followed spot (copilot/reminder_trips.py), not asked for. */
  auto_update?: unknown;
  /** What the run took; shown to admins only. */
  run_summary?: RunSummary;
  /** When each tab was last checked; a plan made before the server kept it has none. */
  tab_status?: Partial<Record<PlanTab | 'overview', TabStatus>>;
  run_phase?: {
    phase?: string;
    reasoning?: string;
    fish_now_at?: string[];
    no_fresh_catches?: boolean;
    evidence?: { date?: string; location?: string; quote?: string; url?: string }[];
  };
  species_presence?: { species_here?: string[] };
  searches?: { query?: string; sources?: number }[];
  // Chat answers
  answer?: string;
  /** The fish an Echo answer is about, two at most (copilot/grounded.py). */
  fish_photos?: FishPhoto[];
  sources?: Source[] | Record<string, { state?: string }>;
  plan_offers?: { label: string; request: string; anyway?: boolean }[];
  /** On Echo's receipt of a reply to its after-trip card: the trip the log form opens for (server echo_context.trip_response). */
  trip_response?: { log_draft?: TripLog };
  trip_choices?: TripChoice[];
  /** Echo's daily briefing (copilot/digest.py), on a job whose status is digest. */
  /** note: why part of the briefing is missing (the allowance is used up). */
  digest?: { date?: string; headline?: string; spots?: DigestSpot[]; note?: string };
  /** What Echo did for the user while answering (copilot/echo_tools.py), each with the page it links to. */
  echo?: { done?: { text: string; link?: string }[] };
  /** A step the server could not finish after its own second try (copilot/reliability.py, server V1.4): tried again only on the
   *  user's tap, in the same job. message and label are written by the server in the language of the request. */
  retry?: RetryStep;
  plan_offer?: { label: string; request: string; anyway?: boolean };
  off_topic?: boolean;
  next_questions?: string[];
  /** Only on an answer about a fish in a photo nobody has named yet; `choices` are its next_questions (server docs/S4_INPUTS.md). */
  species_to_confirm?: { names?: string[]; choices?: string[] };
  // Clarifying question
  question?: string;
  options?: string[];
};

/** A catalog photo: names in the answer's language, url on the server, aspect height / width. The license asks for the credit. */
export type FishPhoto = {
  name: string;
  scientific_name: string;
  url: string;
  /** Height over width. */
  aspect: number;
  /** The author and the license: always shown. */
  credit: string;
  /** A photo from Wikipedia: its article, that article's title, and the photo's own page. */
  article?: string;
  article_title?: string;
  page?: string;
  /** Up to four photos from the whole web, each with the page and the site it is on; the fields above hold the first. */
  pictures?: { url: string; page: string; title?: string; source: string }[];
};

/** What a failed step shows and what its retry sends back: the token is only ever sent, never shown. */
export type RetryStep = { stage?: string; message: string; label: string; token: string };

export type JobEvent = { message: string; stage: string; t?: number };

export type Job = {
  id: string;
  status: JobStatus;
  state: JobState;
  events: JobEvent[];
  created?: number;
  updated?: number;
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
  /** What Echo found different from the plan today, what it could not check, and the tabs worth updating (server docs/S1_TRACKING.md 2.7). */
  changes?: { id: string; level: 'important' | 'update'; text: string }[];
  unread_text?: string;
  suggest?: PlanTab[];
};

/** The tabs that can be updated on their own (server docs/S1_TRACKING.md 3.4); the Overview follows them. */
export type PlanTab = 'conditions' | 'reports' | 'regulations' | 'setup';
export type TabStatus = { checked_at: number | null; status: 'current' | 'maybe_outdated' | 'unverified'; reason: string };
